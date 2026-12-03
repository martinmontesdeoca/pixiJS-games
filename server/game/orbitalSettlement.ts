import { orbitalPayout } from './orbitalMath.js';
import type { Session } from '../storage.js';

export function orbitalSettlementDue(session: Session, nowMs: number): boolean {
  return session.orbital?.public.status === 'flying' && nowMs >= session.orbital.nextEventAtMs;
}

/** Shared wallet reads may settle a deadline, but only this server rule authorizes its payout. */
export function settleOrbital(session: Session, nowMs: number): void {
  const active = session.orbital;
  if (!active || !orbitalSettlementDue(session, nowMs)) return;
  const target = active.public.autoCashoutHundredths ?? 2000;
  const won = target < active.crashHundredths;
  finishOrbital(session, won ? 'cashed' : 'crashed', won ? target : active.crashHundredths, active.nextEventAtMs, nowMs);
}

export function finishOrbital(session: Session, status: 'cashed' | 'crashed', multiplierHundredths: number, endedAtMs: number, nowMs: number): void {
  const active = session.orbital;
  if (!active || active.public.status !== 'flying') return;
  const payoutMinor = status === 'cashed' ? orbitalPayout(active.public.betMinor, multiplierHundredths) : 0;
  active.public = { ...active.public, status, multiplierHundredths, payoutMinor, endedAtMs };
  session.balanceMinor += payoutMinor;
  session.orbitalHistory = [structuredClone(active.public), ...(session.orbitalHistory ?? [])].slice(0, 20);
  session.updatedAt = nowMs;
}
