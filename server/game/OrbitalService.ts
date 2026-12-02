import { createHash, randomUUID } from 'node:crypto';
import { ORBITAL, orbitalDuration, orbitalMultiplier } from '../../shared/orbital.js';
import type { OrbitalCashout, OrbitalLaunch, OrbitalSnapshot } from '../../shared/orbital.js';
import type { GameStore, Session } from '../storage.js';
import type { RandomSource } from './rules.js';
import { orbitalPayout, sampleOrbitalCrash } from './orbitalMath.js';
import { GameError } from './GameError.js';
import { rememberCommand, replayCommand, requireSession } from './sessionCommands.js';

/** No resident game loop: deadlines survive cold starts and settle atomically on observation. */
export class OrbitalService {
  constructor(private readonly store: GameStore, private readonly random: RandomSource, private readonly now: () => number = Date.now) {}

  async snapshot(sessionId: string): Promise<OrbitalSnapshot> {
    const snapshot = await this.store.read((db) => {
      const session = requireSession(db.sessions[sessionId]);
      return this.due(session, this.now()) ? null : this.view(session, this.now(), sessionId);
    }, sessionId);
    if (snapshot) return snapshot;
    return this.store.transaction((db) => {
      const session = requireSession(db.sessions[sessionId]);
      this.settle(session, this.now());
      return this.view(session, this.now(), sessionId);
    }, sessionId);
  }

  launch(sessionId: string, command: OrbitalLaunch): Promise<OrbitalSnapshot> {
    return this.command(sessionId, command.requestId, JSON.stringify({ action: 'orbital.launch', ...command }), (session, now) => {
      if (session.orbital?.public.status === 'flying') throw new GameError('ROUND_PENDING', 'Recover active flight');
      if (session.rounds[0]?.public.status === 'bonus') throw new GameError('BONUS_PENDING', 'Finish slot bonus');
      if (session.balanceMinor < command.betMinor) throw new GameError('INSUFFICIENT_FUNDS', 'Insufficient credits');
      // Discrete inverse survival distribution: P(crash >= x) approximates .96 / x.
      // The private result and its deadline are never serialized to a live client.
      const crashHundredths = sampleOrbitalCrash(this.random);
      const startsAtMs = now + ORBITAL.countdownMs;
      const crashAtMs = startsAtMs + orbitalDuration(crashHundredths);
      const autoAtMs = startsAtMs + orbitalDuration(command.autoCashoutHundredths ?? 2000);
      session.balanceMinor -= command.betMinor;
      session.orbital = { crashHundredths, crashAtMs, nextEventAtMs: Math.min(crashAtMs, autoAtMs), public: {
        id: randomUUID(), requestId: command.requestId, mathVersion: ORBITAL.mathVersion, betMinor: command.betMinor,
        startsAtMs, autoCashoutHundredths: command.autoCashoutHundredths, status: 'flying', multiplierHundredths: 100,
        payoutMinor: 0, endedAtMs: null,
      } };
    });
  }

  cashout(sessionId: string, command: OrbitalCashout): Promise<OrbitalSnapshot> {
    return this.command(sessionId, command.requestId, JSON.stringify({ action: 'orbital.cashout', ...command }), (session, now) => {
      const active = session.orbital;
      if (!active || active.public.id !== command.roundId) throw new GameError('INVALID_ROUND', 'Flight not found');
      if (active.public.status !== 'flying') return;
      if (now < active.public.startsAtMs) throw new GameError('NOT_STARTED', 'Flight not started');
      this.finish(session, 'cashed', orbitalMultiplier(now - active.public.startsAtMs), now);
    });
  }

  private command(sessionId: string, requestId: string, fingerprint: string, apply: (session: Session, now: number) => void): Promise<OrbitalSnapshot> {
    const now = this.now();
    return this.store.transaction((db) => {
      const session = requireSession(db.sessions[sessionId]);
      const replay = replayCommand(session, requestId, fingerprint);
      if (replay) {
        if (!('game' in replay) || replay.game !== 'orbital') throw new GameError('IDEMPOTENCY_CONFLICT', 'Different game');
        this.settle(session, now);
        return this.view(session, now, sessionId);
      }
      this.settle(session, now);
      apply(session, now);
      const snapshot = this.view(session, now, sessionId);
      rememberCommand(session, requestId, fingerprint, snapshot);
      return snapshot;
    }, sessionId);
  }

  private due(session: Session, now: number): boolean {
    return session.orbital?.public.status === 'flying' && now >= session.orbital.nextEventAtMs;
  }
  private settle(session: Session, now: number): void {
    const active = session.orbital;
    if (!active || !this.due(session, now)) return;
    const auto = active.public.autoCashoutHundredths ?? 2000;
    const won = auto < active.crashHundredths;
    this.finish(session, won ? 'cashed' : 'crashed', won ? auto : active.crashHundredths, active.nextEventAtMs);
  }
  private finish(session: Session, status: 'cashed' | 'crashed', multiplierHundredths: number, endedAtMs: number): void {
    const active = session.orbital;
    if (!active || active.public.status !== 'flying') return;
    const payoutMinor = status === 'cashed' ? orbitalPayout(active.public.betMinor, multiplierHundredths) : 0;
    active.public = { ...active.public, status, multiplierHundredths, payoutMinor, endedAtMs };
    session.balanceMinor += payoutMinor;
    session.orbitalHistory = [structuredClone(active.public), ...(session.orbitalHistory ?? [])].slice(0, 20);
    session.updatedAt = this.now();
  }
  private view(session: Session, now: number, sessionId: string): OrbitalSnapshot {
    const round = session.orbital?.public;
    return structuredClone({ version: 1, game: 'orbital', serverNowMs: now, walletRef: createHash('sha256').update(`orbital:${sessionId}`).digest('hex'), balanceMinor: session.balanceMinor,
      round: round ? { ...round, multiplierHundredths: round.status === 'flying' ? orbitalMultiplier(now - round.startsAtMs) : round.multiplierHundredths } : null,
      history: session.orbitalHistory ?? [], slotBonusPending: session.rounds[0]?.public.status === 'bonus' });
  }
}
