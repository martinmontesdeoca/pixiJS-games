import type { RaceRound } from '../../../shared/racing';
export type RaceStartSignal = { readonly kind: 'hidden' }
  | { readonly kind: 'countdown'; readonly value: 3 | 2 | 1; readonly progress: number }
  | { readonly kind: 'go'; readonly progress: number };
export const RACE_GO_MS = 550;

/** Derived from the server deadline: reconnecting never restarts or delays the race. */
export function raceStartSignal(round: RaceRound | null, nowMs: number): RaceStartSignal {
  if (!round) return { kind: 'hidden' };
  const remainingMs = round.startsAtMs - nowMs;
  if (remainingMs > 0) {
    const value = remainingMs > 2000 ? 3 : remainingMs > 1000 ? 2 : 1;
    return { kind: 'countdown', value, progress: Math.max(0, Math.min(1, 1 - (remainingMs - (value - 1) * 1000) / 1000)) };
  }
  return remainingMs > -RACE_GO_MS ? { kind: 'go', progress: Math.max(0, -remainingMs / RACE_GO_MS) } : { kind: 'hidden' };
}
