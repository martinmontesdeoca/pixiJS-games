import type { SymbolId } from '../../shared/protocol.js';

export const MATH_VERSION = 'nv96-v3' as const;
export const TICKET_COUNT = 100_000;
export const BONUS_MULTIPLIERS = [1, 1, 2, 2, 3, 4, 5, 10, 20] as const;
type PaySymbol = Exclude<SymbolId, 'scatter'>;
export type Outcome =
  | { kind: 'loss' | 'bonus' | 'triple' | 'full'; weight: number; payoutUnits: number }
  | { kind: 'line'; weight: number; payoutUnits: number; symbol: PaySymbol; count: 3 | 4 | 5 };

// Independent, fixed-weight draws. No balancing against player history or balance.
// The bucket determines an outcome; its grid must evaluate to this exact payout.
export const OUTCOMES: readonly Outcome[] = [
  { kind: 'loss', weight: 58_000, payoutUnits: 0 },
  { kind: 'line', symbol: 'gem', count: 3, weight: 10_000, payoutUnits: 100 },
  { kind: 'line', symbol: 'gem', count: 4, weight: 15_526, payoutUnits: 125 },
  { kind: 'line', symbol: 'gem', count: 5, weight: 10_060, payoutUnits: 150 },
  { kind: 'line', symbol: 'orb', count: 3, weight: 2000, payoutUnits: 200 },
  { kind: 'line', symbol: 'orb', count: 4, weight: 1000, payoutUnits: 250 },
  { kind: 'line', symbol: 'orb', count: 5, weight: 500, payoutUnits: 400 },
  { kind: 'line', symbol: 'bolt', count: 3, weight: 200, payoutUnits: 300 },
  { kind: 'line', symbol: 'bolt', count: 4, weight: 150, payoutUnits: 450 },
  { kind: 'line', symbol: 'prism', count: 3, weight: 300, payoutUnits: 400 },
  { kind: 'line', symbol: 'prism', count: 4, weight: 80, payoutUnits: 700 },
  { kind: 'line', symbol: 'crown', count: 3, weight: 200, payoutUnits: 800 },
  { kind: 'line', symbol: 'crown', count: 4, weight: 20, payoutUnits: 1400 },
  { kind: 'line', symbol: 'bolt', count: 5, weight: 364, payoutUnits: 950 },
  { kind: 'line', symbol: 'prism', count: 5, weight: 220, payoutUnits: 1700 },
  { kind: 'line', symbol: 'crown', count: 5, weight: 360, payoutUnits: 3400 },
  { kind: 'triple', weight: 19, payoutUnits: 6050 },
  { kind: 'full', weight: 1, payoutUnits: 150_000 },
  { kind: 'bonus', weight: 1000, payoutUnits: 0 },
];

export function outcomeForTicket(ticket: number): Outcome {
  if (!Number.isInteger(ticket) || ticket < 0 || ticket >= TICKET_COUNT) throw new Error('Invalid outcome ticket');
  let cumulative = 0;
  for (const outcome of OUTCOMES) {
    cumulative += outcome.weight;
    if (ticket < cumulative) return outcome;
  }
  throw new Error('Outcome weights do not cover the ticket range');
}

export function payoutFrequencies() {
  let zero = 0; let returned = 0; let net = 0; let below = 0;
  // Enumerate the 84 equally likely sets of three bonus positions as well as base buckets.
  for (const outcome of OUTCOMES) for (let a = 0; a < 7; a++) for (let b = a + 1; b < 8; b++) for (let c = b + 1; c < 9; c++) {
    const units = outcome.payoutUnits + (outcome.kind === 'bonus'
      ? ((BONUS_MULTIPLIERS[a] ?? 0) + (BONUS_MULTIPLIERS[b] ?? 0) + (BONUS_MULTIPLIERS[c] ?? 0)) * 100 : 0);
    if (units === 0) zero += outcome.weight;
    else if (units === 100) returned += outcome.weight;
    else if (units > 100) net += outcome.weight;
    else below += outcome.weight;
  }
  const denominator = TICKET_COUNT * 84;
  return { zeroPayoutRate: zero / denominator, stakeReturnRate: returned / denominator,
    netWinRate: net / denominator, belowStakeRate: below / denominator };
}

export function theoreticalReturn() {
  const totalWeight = OUTCOMES.reduce((sum, outcome) => sum + outcome.weight, 0);
  if (totalWeight !== TICKET_COUNT) throw new Error('Invalid math model weight total');
  const baseUnits = OUTCOMES.reduce((sum, outcome) => sum + BigInt(outcome.weight) * BigInt(outcome.payoutUnits), 0n);
  const bonusWeight = OUTCOMES.filter((outcome) => outcome.kind === 'bonus').reduce((sum, outcome) => sum + outcome.weight, 0);
  const bagUnits = BONUS_MULTIPLIERS.reduce((sum, value) => sum + value * 100, 0);
  // E[three distinct choices from nine shuffled prizes] = sum(bag) * 3/9.
  const numerator = baseUnits * 9n + BigInt(bonusWeight * bagUnits * 3);
  const denominator = BigInt(TICKET_COUNT * 100 * 9);
  return {
    numerator, denominator, rtp: Number(numerator) / Number(denominator),
    baseRtp: Number(baseUnits) / (TICKET_COUNT * 100),
    bonusRtp: bonusWeight / TICKET_COUNT * (bagUnits / 100 / 3),
    hitRate: OUTCOMES.filter((outcome) => outcome.kind !== 'loss').reduce((sum, outcome) => sum + outcome.weight, 0) / TICKET_COUNT,
    ...payoutFrequencies(),
  };
}
