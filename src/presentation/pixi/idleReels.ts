import type { SymbolId } from '../../../shared/protocol';

// Decorative idle layout only. The first three reels share no common symbol,
// so no left-to-right payline can suggest an unplayed win in either theme.
const IDLE_REELS = [
  ['gem', 'orb', 'bolt'],
  ['crown', 'prism', 'gem'],
  ['orb', 'bolt', 'crown'],
  ['prism', 'gem', 'orb'],
  ['bolt', 'crown', 'prism'],
] as const satisfies readonly (readonly SymbolId[])[];

export function idleReelSymbols(index: number): readonly SymbolId[] {
  const symbols = IDLE_REELS[index];
  if (!symbols) throw new Error('Invalid idle reel index');
  return symbols;
}
