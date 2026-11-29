import { PAYLINES } from '../../shared/protocol';
import type { SymbolId } from '../../shared/protocol';

/** Only stopped columns are supplied: never infer excitement from the hidden last result. */
export function hasLastReelChance(visibleColumns: readonly (readonly SymbolId[])[]): boolean {
  if (visibleColumns.length !== 4) return false;
  const scatters = visibleColumns.flat().filter((symbol) => symbol === 'scatter').length;
  if (scatters === 2) return true;
  return PAYLINES.some((line) => {
    const first = visibleColumns[0]?.[line[0]];
    return first !== undefined && first !== 'scatter' && visibleColumns.every((column, index) => column[line[index] ?? 0] === first);
  });
}
