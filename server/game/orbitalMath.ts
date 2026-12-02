import type { RandomSource } from './rules.js';

/** A ticket above the survival boundary collapses first; 2001 represents survival to the 20x cap. */
export function sampleOrbitalCrash(random: RandomSource): number {
  const ticket = 1 + random.integer(1_000_000);
  return Math.min(2001, Math.max(100, Math.ceil(96_000_000 / ticket)));
}

/** Integer minor units; shared by settlement and the exhaustive model verifier. */
export function orbitalPayout(betMinor: number, multiplierHundredths: number): number {
  if (!Number.isSafeInteger(betMinor) || betMinor < 0 || !Number.isInteger(multiplierHundredths)
    || multiplierHundredths < 100 || multiplierHundredths > 2000) throw new RangeError('Invalid Orbital payout inputs');
  const scaledAmount = betMinor * multiplierHundredths;
  if (!Number.isSafeInteger(scaledAmount)) throw new RangeError('Unsafe Orbital payout');
  const amountMinor = Math.floor(scaledAmount / 100);
  return amountMinor;
}
