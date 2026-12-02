import type { RandomSource } from './rules.js';

/** A ticket above the survival boundary collapses first; 2001 represents survival to the 20x cap. */
export function sampleOrbitalCrash(random: RandomSource): number {
  const ticket = 1 + random.integer(1_000_000);
  return Math.min(2001, Math.max(100, Math.ceil(96_000_000 / ticket)));
}
