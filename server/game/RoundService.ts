import { randomUUID } from 'node:crypto';
import type { DemoMode, PickCommand, Snapshot, SpinCommand } from '../../shared/protocol.js';
import type { GameStore, Session } from '../storage.js';
import { createBonusPrizes, resolveSpin, secureRandom } from './rules.js';
import type { RandomSource } from './rules.js';
import { MATH_VERSION } from './mathModel.js';
import { GameError } from './GameError.js';
export { GameError } from './GameError.js';
import { RaceService } from './RaceService.js';
import type { RaceBet } from '../../shared/racing.js';
import { OrbitalService } from './OrbitalService.js';
import type { OrbitalLaunch, OrbitalCashout } from '../../shared/orbital.js';
import { PenaltyService } from './PenaltyService.js';
import type { PenaltyKick } from '../../shared/penalties.js';
import { rememberCommand, replayCommand, requireSession } from './sessionCommands.js';
import { readSessionSnapshot } from './readSessionSnapshot.js';

/** Authoritative demo wallet: debit, resolution, payout and replay record share a transaction. */
export class RoundService {
  private readonly racing: RaceService;
  private readonly orbital: OrbitalService;
  private readonly penalties: PenaltyService;
  constructor(private readonly store: GameStore, private readonly demoTools: boolean, private readonly random: RandomSource = secureRandom) {
    this.racing = new RaceService(store, random);
    this.orbital = new OrbitalService(store, random);
    this.penalties = new PenaltyService(store, random);
  }
  raceSnapshot(sessionId: string) { return this.racing.snapshot(sessionId); }
  betRace(sessionId: string, command: RaceBet) { return this.racing.bet(sessionId, command); }
  orbitalDeadline(sessionId: string) { return this.store.read((db) => {
    const active = requireSession(db.sessions[sessionId]).orbital;
    return active?.public.status === 'flying' ? active.nextEventAtMs : undefined;
  }, sessionId); }
  orbitalSnapshot(sessionId: string) { return this.orbital.snapshot(sessionId); }
  launchOrbital(sessionId: string, command: OrbitalLaunch) { return this.orbital.launch(sessionId, command); }
  cashoutOrbital(sessionId: string, command: OrbitalCashout) { return this.orbital.cashout(sessionId, command); }
  penaltySnapshot(sessionId: string) { return this.penalties.snapshot(sessionId); }
  kickPenalty(sessionId: string, command: PenaltyKick) { return this.penalties.kick(sessionId, command); }

  /** Creates a bounded demo-credit session; the returned ID is a server-side credential. */
  async createSession(): Promise<string> {
    const id = randomUUID();
    return this.store.transaction((database) => {
      const now = Date.now();
      for (const [id, session] of Object.entries(database.sessions)) {
        if (now - session.updatedAt > 86_400_000) delete database.sessions[id];
      }
      if (Object.keys(database.sessions).length >= 100) throw new GameError('CAPACITY', 'Servidor demo ocupado.', 503);
      database.sessions[id] = { balanceMinor: 100_000, rounds: [], requests: {}, updatedAt: now };
      return id;
    }, id);
  }

  snapshot(sessionId: string): Promise<Snapshot> {
    return readSessionSnapshot(this.store, sessionId, (session) => this.toSnapshot(session));
  }

  /** Replays the original response for a matching request ID; conflicting payloads fail. */
  async spin(sessionId: string, command: SpinCommand, demoMode: DemoMode = false): Promise<Snapshot> {
    if (demoMode && !this.demoTools) throw new GameError('NOT_FOUND', 'Acción no disponible.', 404);
    return this.store.transaction((database) => {
      const session = this.getSession(database.sessions[sessionId]);
      const fingerprint = JSON.stringify({ action: 'spin', betMinor: command.betMinor, demoMode });
      const existing = this.replay(session, command.requestId, fingerprint);
      if (existing) return existing;
      if (session.orbital?.public.status === 'flying') throw new GameError('ROUND_PENDING', 'Finish Orbital flight');
      if (session.rounds[0]?.public.status === 'bonus') throw new GameError('BONUS_PENDING', 'Termina el bono pendiente.');
      if (session.balanceMinor < command.betMinor) throw new GameError('INSUFFICIENT_FUNDS', 'Créditos insuficientes.');
      const outcome = resolveSpin(command.betMinor, this.random, demoMode);
      session.balanceMinor += outcome.baseWinMinor - command.betMinor;
      session.rounds.unshift({
        public: { id: randomUUID(), mathVersion: MATH_VERSION, betMinor: command.betMinor, ...outcome, bonusWinMinor: 0, picks: [], createdAt: new Date().toISOString() },
        prizes: createBonusPrizes(command.betMinor, this.random),
      });
      session.rounds = session.rounds.slice(0, 20);
      return this.remember(session, command.requestId, fingerprint);
    }, sessionId);
  }

  /** Reveals and credits one server-owned bonus prize, at most once per option. */
  pick(sessionId: string, command: PickCommand): Promise<Snapshot> {
    return this.store.transaction((database) => {
      const session = this.getSession(database.sessions[sessionId]);
      const fingerprint = JSON.stringify({ action: 'pick', roundId: command.roundId, index: command.index });
      const existing = this.replay(session, command.requestId, fingerprint);
      if (existing) return existing;
      const current = session.rounds[0];
      if (!current || current.public.id !== command.roundId || current.public.status !== 'bonus')
        throw new GameError('INVALID_ROUND', 'El bono ya no está disponible.');
      if (current.public.picks.some((pick) => pick.index === command.index))
        throw new GameError('ALREADY_PICKED', 'Esa reliquia ya fue revelada.');
      const amountMinor = current.prizes[command.index];
      if (amountMinor === undefined) throw new GameError('INVALID_PICK', 'Selección inválida.', 400);
      current.public.picks.push({ index: command.index, amountMinor });
      current.public.bonusWinMinor += amountMinor;
      session.balanceMinor += amountMinor;
      if (current.public.picks.length === 3) current.public.status = 'settled';
      return this.remember(session, command.requestId, fingerprint);
    }, sessionId);
  }

  private getSession(session: Session | undefined): Session {
    return requireSession(session);
  }

  private toSnapshot(session: Session): Snapshot {
    return structuredClone({ version: 1, balanceMinor: session.balanceMinor, round: session.rounds[0]?.public ?? null,
      history: session.rounds.map((round) => round.public), demoTools: this.demoTools });
  }

  private replay(session: Session, requestId: string, fingerprint: string): Snapshot | undefined {
    const response = replayCommand(session, requestId, fingerprint);
    if (response && 'game' in response) throw new GameError('IDEMPOTENCY_CONFLICT', 'Different game');
    return response;
  }

  private remember(session: Session, requestId: string, fingerprint: string): Snapshot {
    const snapshot = this.toSnapshot(session);
    // Bound demo storage without permitting an old operation to be executed again.
    rememberCommand(session, requestId, fingerprint, snapshot);
    return snapshot;
  }
}
