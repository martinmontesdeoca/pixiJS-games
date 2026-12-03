import { createHash, randomUUID } from 'node:crypto';
import type { PenaltyKick, PenaltyRound, PenaltySnapshot } from '../../shared/penalties.js';
import type { GameStore, Session } from '../storage.js';
import type { RandomSource } from './rules.js';
import { GameError } from './GameError.js';
import { rememberCommand, replayCommand, requireSession } from './sessionCommands.js';
import { readSessionSnapshot } from './readSessionSnapshot.js';

const MODEL = { version: 'penalty96-v1', tickets: 100, goalTickets: 48, payoutMultiplier: 2, historyLimit: 20 } as const;

/** One intent atomically debits, resolves, pays and records. Animation has no economic effect. */
export class PenaltyService {
  constructor(private readonly store: GameStore, private readonly random: RandomSource) {}

  snapshot(sessionId: string): Promise<PenaltySnapshot> {
    return readSessionSnapshot(this.store, sessionId, (session) => this.view(session, sessionId));
  }
  kick(sessionId: string, command: PenaltyKick): Promise<PenaltySnapshot> {
    return this.store.transaction((database) => {
      const session = requireSession(database.sessions[sessionId]);
      const aim = command.aim ? { xPermille: command.aim.xPermille, yPermille: command.aim.yPermille } : undefined;
      const fingerprint = JSON.stringify({ action: 'penalty', betMinor: command.betMinor, zone: command.zone, ...(aim ? { aim } : {}) });
      const replay = replayCommand(session, command.requestId, fingerprint);
      if (replay) {
        if (!('game' in replay) || replay.game !== 'penalties') throw new GameError('IDEMPOTENCY_CONFLICT', 'Different game');
        return replay;
      }
      if (session.orbital?.public.status === 'flying') throw new GameError('ROUND_PENDING', 'Finish Orbital flight');
      if (session.rounds[0]?.public.status === 'bonus') throw new GameError('BONUS_PENDING', 'Finish slot bonus');
      if (session.balanceMinor < command.betMinor) throw new GameError('INSUFFICIENT_FUNDS', 'Insufficient credits');
      const goal = this.random.integer(MODEL.tickets) < MODEL.goalTickets;
      const payoutMinor = goal ? command.betMinor * MODEL.payoutMultiplier : 0;
      session.balanceMinor += payoutMinor - command.betMinor;
      const round: PenaltyRound = { id: randomUUID(), requestId: command.requestId, mathVersion: MODEL.version,
        betMinor: command.betMinor, payoutMinor, zone: command.zone, ...(aim ? { aim } : {}),
        keeperZone: goal ? (command.zone + 1 + this.random.integer(5)) % 6 : command.zone,
        outcome: goal ? 'goal' : 'save', createdAt: new Date().toISOString() };
      session.penaltyHistory = [round, ...(session.penaltyHistory ?? [])].slice(0, MODEL.historyLimit);
      const snapshot = this.view(session, sessionId);
      rememberCommand(session, command.requestId, fingerprint, snapshot);
      return snapshot;
    }, sessionId);
  }
  private view(session: Session, sessionId: string): PenaltySnapshot {
    return structuredClone({ version: 1, game: 'penalties',
      // Public correlation value, never usable as a session credential.
      walletRef: createHash('sha256').update(`penalties:${sessionId}`).digest('hex'),
      balanceMinor: session.balanceMinor, round: session.penaltyHistory?.[0] ?? null,
      history: session.penaltyHistory ?? [], slotBonusPending: session.rounds[0]?.public.status === 'bonus' });
  }
}
