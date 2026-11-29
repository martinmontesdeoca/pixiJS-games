import { randomInt } from 'node:crypto';
import type { DemoMode, Round } from '../../shared/protocol.js';
import { BONUS_MULTIPLIERS, OUTCOMES, outcomeForTicket, TICKET_COUNT } from './mathModel.js';
import { evaluateGrid, gridForOutcome } from './grid.js';

export interface RandomSource { integer(maxExclusive: number): number }
export const secureRandom: RandomSource = { integer: (max) => randomInt(max) };

export function resolveSpin(betMinor: number, random: RandomSource, demoMode: DemoMode = false): Pick<Round, 'grid' | 'wins' | 'baseWinMinor' | 'status'> {
  const forced = demoMode === true ? OUTCOMES.find((outcome) => outcome.kind === 'bonus')
    : demoMode === 'big' ? OUTCOMES.find((outcome) => outcome.kind === 'line' && outcome.symbol === 'crown' && outcome.count === 5)
    : demoMode === 'mega' ? OUTCOMES.find((outcome) => outcome.kind === 'full') : undefined;
  if (demoMode && !forced) throw new Error('Demo outcome is not configured');
  const outcome = forced ?? outcomeForTicket(random.integer(TICKET_COUNT));
  const grid = gridForOutcome(outcome, random);
  const wins = evaluateGrid(grid, betMinor);
  return {
    grid, wins, baseWinMinor: wins.reduce((sum, win) => sum + win.amountMinor, 0),
    status: outcome.kind === 'bonus' ? 'bonus' : 'settled',
  };
}

export function createBonusPrizes(betMinor: number, random: RandomSource): number[] {
  const prizes = BONUS_MULTIPLIERS.map((multiplier) => betMinor * multiplier);
  for (let index = prizes.length - 1; index > 0; index--) {
    const other = random.integer(index + 1);
    const current = prizes[index];
    const replacement = prizes[other];
    if (current === undefined || replacement === undefined) throw new Error('Invalid bonus shuffle');
    prizes[index] = replacement;
    prizes[other] = current;
  }
  return prizes;
}
