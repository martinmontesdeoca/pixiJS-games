import { createHash, randomUUID } from 'node:crypto';
import type { RaceBet, RaceRound, RaceSnapshot } from '../../shared/racing.js';
import { RACE_COUNTDOWN_MS } from '../../shared/racing.js';
import type { GameStore, Session } from '../storage.js';
import type { RandomSource } from './rules.js';
import { raceFinish, racePayout, raceWinner } from './raceMath.js';
import { GameError } from './GameError.js';
import { rememberCommand, replayCommand, requireSession } from './sessionCommands.js';
import { readSessionSnapshot } from './readSessionSnapshot.js';

/** One closed wager; debit, final result, award and replay record commit atomically. */
export class RaceService {
  constructor(private readonly store: GameStore, private readonly random: RandomSource, private readonly now: () => number = Date.now) {}
  snapshot(sessionId: string): Promise<RaceSnapshot> {
    return readSessionSnapshot(this.store, sessionId, (session) => this.view(session, sessionId), this.now);
  }
  bet(sessionId: string, command: RaceBet): Promise<RaceSnapshot> {
    return this.store.transaction((db) => {
      const session = requireSession(db.sessions[sessionId]);
      const fingerprint = JSON.stringify({ action: 'race.bet', betMinor: command.betMinor, horseId: command.horseId });
      const replay = replayCommand(session, command.requestId, fingerprint);
      if (replay) {
        if (!('game' in replay) || replay.game !== 'racing') throw new GameError('IDEMPOTENCY_CONFLICT', 'Different game');
        return { ...replay, serverNowMs: this.now() };
      }
      if (session.orbital?.public.status === 'flying') throw new GameError('ROUND_PENDING', 'Finish Orbital flight');
      if (session.rounds[0]?.public.status === 'bonus') throw new GameError('BONUS_PENDING', 'Finish slot bonus');
      if ((session.raceHistory?.[0]?.endsAtMs ?? 0) > this.now()) throw new GameError('RACE_PENDING', 'Race in progress');
      if (session.balanceMinor < command.betMinor) throw new GameError('INSUFFICIENT_FUNDS', 'Insufficient credits');
      const winner = raceWinner(this.random), finish = raceFinish(winner, this.random);
      const payoutMinor = racePayout(command.betMinor, command.horseId, winner), startsAtMs = this.now() + RACE_COUNTDOWN_MS;
      const round: RaceRound = { ...command, id: randomUUID(), mathVersion: 'race96-v1', payoutMinor, startsAtMs,
        endsAtMs: startsAtMs + Math.max(...finish.finishTimesMs), ...finish, presentationSeed: this.random.integer(2147483648) };
      const nextBalance = session.balanceMinor - command.betMinor + payoutMinor;
      if (!Number.isSafeInteger(nextBalance) || nextBalance < 0) throw new GameError('BALANCE_LIMIT', 'Balance outside supported range');
      session.balanceMinor = nextBalance;
      session.raceHistory = [round, ...(session.raceHistory ?? [])].slice(0, 20);
      const snapshot = this.view(session, sessionId);
      rememberCommand(session, command.requestId, fingerprint, snapshot);
      return snapshot;
    }, sessionId);
  }
  private view(session: Session, sessionId: string): RaceSnapshot {
    return structuredClone({ version: 1, game: 'racing', serverNowMs: this.now(),
      walletRef: createHash('sha256').update(`racing:${sessionId}`).digest('hex'), balanceMinor: session.balanceMinor,
      round: session.raceHistory?.[0] ?? null, history: session.raceHistory ?? [], slotBonusPending: session.rounds[0]?.public.status === 'bonus' });
  }
}
