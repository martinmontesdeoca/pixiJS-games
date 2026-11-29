import { PAYLINES, PAYOUT_SCALE, PAYTABLE } from '../../shared/protocol.js';
import type { Round, SymbolId } from '../../shared/protocol.js';
import type { Outcome } from './mathModel.js';
import type { RandomSource } from './rules.js';

const REGULAR: readonly Exclude<SymbolId, 'scatter'>[] = ['gem', 'orb', 'bolt', 'prism', 'crown'];

export function evaluateGrid(grid: readonly (readonly SymbolId[])[], betMinor: number): Round['wins'] {
  const wins: Round['wins'] = [];
  PAYLINES.forEach((line, lineIndex) => {
    const symbol = grid[0]?.[line[0]];
    if (!symbol || symbol === 'scatter') return;
    let count = 1;
    while (count < 5 && grid[count]?.[line[count] ?? 0] === symbol) count++;
    if (count < 3) return;
    const units = PAYTABLE[symbol][count - 3] ?? 0;
    wins.push({ line: lineIndex, count, amountMinor: (betMinor / PAYOUT_SCALE) * units });
  });
  return wins;
}

export function gridForOutcome(outcome: Outcome, random: RandomSource): SymbolId[][] {
  // All fifty targets have equal probability within each line bucket.
  const target = outcome.kind === 'line' ? PAYLINES[random.integer(PAYLINES.length)] : undefined;
  if (outcome.kind === 'line' && !target) throw new Error('Invalid target line');
  const palette = shuffledPalette(outcome.kind === 'line' ? outcome.symbol : undefined, random);
  const grid = fillerGrid(palette, random);
  if (outcome.kind === 'line' && target) {
    for (let reel = 0; reel < outcome.count; reel++) {
      const column = grid[reel];
      const row = target[reel];
      if (!column || row === undefined) throw new Error('Invalid line geometry');
      column[row] = outcome.symbol;
    }
  } else if (outcome.kind === 'triple' || outcome.kind === 'full') {
    grid.forEach((column) => {
      column[0] = outcome.kind === 'full' ? 'crown' : 'prism';
      column[1] = 'crown';
      column[2] = outcome.kind === 'full' ? 'crown' : 'bolt';
    });
  } else if (outcome.kind === 'bonus') {
    grid.slice(0, 3).forEach((column) => { column[1] = 'scatter'; });
  }
  const units = evaluateGrid(grid, 100).reduce((sum, win) => sum + win.amountMinor, 0);
  if (units !== outcome.payoutUnits) throw new Error('Grid payout does not match the selected math outcome');
  return grid;
}

function shuffledPalette(excluded: SymbolId | undefined, random: RandomSource): SymbolId[] {
  const palette: SymbolId[] = REGULAR.filter((symbol) => symbol !== excluded);
  for (let index = palette.length - 1; index > 0; index--) {
    const other = random.integer(index + 1);
    const current = palette[index];
    const replacement = palette[other];
    if (!current || !replacement) throw new Error('Invalid palette shuffle');
    palette[index] = replacement;
    palette[other] = current;
  }
  return palette;
}

function fillerGrid(palette: readonly SymbolId[], random: RandomSource): SymbolId[][] {
  // Adjacent palette pairs across the first three reels have no common symbol.
  // This prevents unintended wins without rejection loops or payout compensation.
  return Array.from({ length: 5 }, (_, reel) => {
    const first = palette[reel % palette.length];
    const second = palette[(reel + 1) % palette.length];
    if (!first || !second) throw new Error('Invalid filler palette');
    const offset = random.integer(2);
    return Array.from({ length: 3 }, (_, row) => row % 2 === offset ? first : second);
  });
}
