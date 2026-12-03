import type { GameStore, Session } from '../storage.js';
import { requireSession } from './sessionCommands.js';
import { orbitalSettlementDue, settleOrbital } from './orbitalSettlement.js';

/** Keep ordinary reads read-only; an expired flight settles atomically before projecting any wallet. */
export async function readSessionSnapshot<T>(store: GameStore, sessionId: string, project: (session: Session, nowMs: number) => T,
  now: () => number = Date.now): Promise<T> {
  const snapshot = await store.read((database) => {
    const session = requireSession(database.sessions[sessionId]), nowMs = now();
    return orbitalSettlementDue(session, nowMs) ? { kind: 'due' as const } : { kind: 'ready' as const, value: project(session, nowMs) };
  }, sessionId);
  if (snapshot.kind === 'ready') return snapshot.value;
  return store.transaction((database) => {
    const session = requireSession(database.sessions[sessionId]), nowMs = now();
    settleOrbital(session, nowMs);
    return project(session, nowMs);
  }, sessionId);
}
