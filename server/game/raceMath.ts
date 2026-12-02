import { RACE_ENTRIES } from '../../shared/racing.js';
import type { RandomSource } from './rules.js';

export function raceWinner(random: RandomSource): number {
  const ticket = random.integer(100);
  if (!Number.isInteger(ticket) || ticket < 0 || ticket >= 100) throw new RangeError('Invalid random race ticket');
  let boundary = 0;
  for (const entry of RACE_ENTRIES) {
    boundary += entry.probabilityPercent;
    if (ticket < boundary) return entry.id;
  }
  throw new RangeError('Invalid random race ticket');
}
export function racePayout(betMinor: number, chosen: number, winner: number): number {
  const entry = RACE_ENTRIES.find((horse) => horse.id === chosen);
  if (!entry || !RACE_ENTRIES.some((horse) => horse.id === winner) || !Number.isSafeInteger(betMinor) || betMinor < 0) throw new RangeError('Invalid race payout inputs');
  const scaled = betMinor * entry.multiplierHundredths;
  if (!Number.isSafeInteger(scaled)) throw new RangeError('Unsafe race payout');
  return chosen === winner ? Math.floor(scaled / 100) : 0;
}
/** Remaining places are cosmetic ranking; only the sampled winner determines payout. */
export function raceFinish(winner: number, random: RandomSource): { finishOrder: number[]; finishTimesMs: number[] } {
  const others = RACE_ENTRIES.filter((entry) => entry.id !== winner).map((entry) => entry.id);
  for (let i = others.length - 1; i > 0; i--) {
    const j = random.integer(i + 1), left = others[i], right = others[j];
    if (left === undefined || right === undefined) throw new RangeError('Invalid race shuffle');
    others[i] = right; others[j] = left;
  }
  const finishOrder = [winner, ...others], finishTimesMs = new Array<number>(6).fill(0);
  let timeMs = 7600 + random.integer(800);
  for (const id of finishOrder) { finishTimesMs[id] = timeMs; timeMs += 35 + random.integer(70); }
  return { finishOrder, finishTimesMs };
}
