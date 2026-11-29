import { PAYLINES } from '../../shared/protocol';
import type { Round, SymbolId } from '../../shared/protocol';
import { BONUS_TIMING, LINE_TIMING, TOTAL_TIMINGS, presentWin, timingDuration } from './winTiming';
import type { WinTiming } from './winTiming';

export type WinTier = 'normal' | 'big' | 'mega';
export interface CellPosition { reel: number; row: number }
interface WinCueBase {
  title: string; amountMinor: number;
  tier: WinTier; cells: readonly CellPosition[]; durationMs: number;
  introMs: number;
  timing: Readonly<WinTiming>;
}
export type WinCue = WinCueBase & ({ kind: 'line'; symbol: SymbolId; ordinal?: number; lineCount?: number } |
  { kind: 'bonus'; symbol: 'scatter' } | { kind: 'total'; returnedStake?: boolean });
export type CelebrationMode = 'base' | 'bonus-total';
export const BONUS_INTRO_MS = BONUS_TIMING.introMs;
export const BONUS_CELEBRATION_MS = timingDuration(BONUS_TIMING);
export function classifyWin(amountMinor: number, betMinor: number): WinTier {
  if (betMinor <= 0) return 'normal';
  if (amountMinor >= betMinor * 50) return 'mega';
  if (amountMinor >= betMinor * 15) return 'big';
  return 'normal';
}

export function buildWinCues(round: Round, mode: CelebrationMode): WinCue[] {
  const cues: WinCue[] = [];
  const allCells = new Map<string, CellPosition>();
  round.wins.forEach((win, index) => {
    const line = PAYLINES[win.line];
    const cells: CellPosition[] = [];
    for (let reel = 0; reel < win.count; reel++) {
      const row = line?.[reel];
      if (row === undefined) continue;
      cells.push({ reel, row });
      allCells.set(`${reel}:${row}`, { reel, row });
    }
    const symbol = round.grid[0]?.[line?.[0] ?? -1];
    if (!symbol) throw new Error('Winning presentation references a missing symbol');
    if (mode === 'base') cues.push({ kind: 'line', symbol, ordinal: index + 1, lineCount: round.wins.length, title: `COMBINACIÓN ${index + 1} DE ${round.wins.length}`,
      amountMinor: win.amountMinor, tier: 'normal', cells, timing: LINE_TIMING,
      introMs: LINE_TIMING.introMs, durationMs: timingDuration(LINE_TIMING) });
  });
  const scatters: CellPosition[] = [];
  round.grid.forEach((column, reel) => column.forEach((symbol, row) => { if (symbol === 'scatter') scatters.push({ reel, row }); }));
  if (mode === 'bonus-total') scatters.forEach((cell) => allCells.set(`${cell.reel}:${cell.row}`, cell));
  const amountMinor = mode === 'bonus-total' ? round.baseWinMinor + round.bonusWinMinor : round.baseWinMinor;
  if (amountMinor > 0) {
    const tier = classifyWin(amountMinor, round.betMinor);
    const timing = { ...TOTAL_TIMINGS[tier], introMs: mode === 'bonus-total' ? 1500 : TOTAL_TIMINGS[tier].introMs };
    cues.push({ kind: 'total', returnedStake: amountMinor === round.betMinor, title: tier === 'mega' ? 'MEGA WIN' : tier === 'big' ? 'BIG WIN' : amountMinor === round.betMinor ? 'APUESTA RECUPERADA' : 'PREMIO TOTAL',
      amountMinor, tier, cells: [...allCells.values()], timing, introMs: timing.introMs,
      durationMs: timingDuration(timing) });
  }
  if (mode === 'base' && round.status === 'bonus') cues.push({ kind: 'bonus', symbol: 'scatter', title: 'BONO DESBLOQUEADO', amountMinor: 0,
    tier: 'normal', cells: scatters, timing: BONUS_TIMING, introMs: BONUS_INTRO_MS, durationMs: BONUS_CELEBRATION_MS });
  return cues;
}

export function cuePresentation(cue: WinCue, elapsedMs: number) {
  return presentWin(cue.timing, elapsedMs);
}
