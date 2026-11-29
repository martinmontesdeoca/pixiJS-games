import { MATH_VERSION, OUTCOMES, theoreticalReturn } from '../server/game/mathModel.js';
import { PAYLINES } from '../shared/protocol.js';
import { createBonusPrizes, resolveSpin } from '../server/game/rules.js';
import type { RandomSource } from '../server/game/rules.js';

const theory = theoreticalReturn();
if (theory.numerator * 100n !== theory.denominator * 96n) throw new Error('Theoretical RTP is not exactly 96%');
let state = 0x9e3779b9;
const random: RandomSource = {
  integer: (max) => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed);
    return Math.floor(((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296 * max);
  },
};
const rounds = Number(process.argv[2] ?? 1_000_000);
if (!Number.isSafeInteger(rounds) || rounds < 1 || rounds > 10_000_000) throw new Error('Rounds must be between 1 and 10000000');
let total = 0;
let sumSquares = 0;
let hits = 0;
let bonuses = 0;
let fullGrids = 0;
let netWins = 0;
let stakeReturns = 0;
let zeroRun = 0;
let noProfitRun = 0;
let longestZeroRun = 0;
let longestNoProfitRun = 0;
for (let index = 0; index < rounds; index++) {
  const round = resolveSpin(100, random);
  if (round.wins.length === PAYLINES.length) fullGrids++;
  let payout = round.baseWinMinor;
  if (round.status === 'bonus') {
    bonuses++;
    payout += createBonusPrizes(100, random).slice(0, 3).reduce((sum, amount) => sum + amount, 0);
  }
  if (payout > 0) hits++;
  if (payout > 100) netWins++;
  if (payout === 100) stakeReturns++;
  zeroRun = payout === 0 ? zeroRun + 1 : 0;
  noProfitRun = payout <= 100 ? noProfitRun + 1 : 0;
  longestZeroRun = Math.max(longestZeroRun, zeroRun);
  longestNoProfitRun = Math.max(longestNoProfitRun, noProfitRun);
  total += payout;
  sumSquares += (payout / 100) ** 2;
}
const observed = total / (rounds * 100);
const standardError = Math.sqrt((sumSquares / rounds - observed ** 2) / rounds);
console.log(JSON.stringify({
  model: MATH_VERSION, paylines: PAYLINES.length, theoreticalRtpPercent: theory.rtp * 100, baseRtpPercent: theory.baseRtp * 100,
  bonusRtpPercent: theory.bonusRtp * 100, theoreticalHitRatePercent: theory.hitRate * 100,
  theoreticalNetWinPercent: theory.netWinRate * 100, theoreticalStakeReturnPercent: theory.stakeReturnRate * 100,
  theoreticalZeroPayoutPercent: theory.zeroPayoutRate * 100,
  rounds, observedRtpPercent: observed * 100, observedHitRatePercent: hits / rounds * 100,
  observedNetWinPercent: netWins / rounds * 100, observedStakeReturnPercent: stakeReturns / rounds * 100,
  longestZeroRun, longestNoProfitRun,
  bonuses, fullGrids, confidence95Percent: [(observed - 1.96 * standardError) * 100, (observed + 1.96 * standardError) * 100],
  buckets: OUTCOMES.length, note: 'Seeded regression simulation, not independent certification.',
}, null, 2));
