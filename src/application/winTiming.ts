export interface WinTiming {
  introMs: number;
  enterMs: number;
  countMs: number;
  holdMs: number;
  exitMs: number;
  gapMs: number;
}

export const LINE_TIMING: Readonly<WinTiming> = {
  introMs: 1500, enterMs: 140, countMs: 360, holdMs: 320, exitMs: 180, gapMs: 140,
};
export const BONUS_TIMING: Readonly<WinTiming> = {
  introMs: 1500, enterMs: 300, countMs: 0, holdMs: 2940, exitMs: 320, gapMs: 140,
};
export const TOTAL_TIMINGS = {
  normal: { introMs: 240, enterMs: 220, countMs: 900, holdMs: 680, exitMs: 260, gapMs: 160 },
  big: { introMs: 240, enterMs: 260, countMs: 1600, holdMs: 1000, exitMs: 300, gapMs: 160 },
  mega: { introMs: 240, enterMs: 300, countMs: 2400, holdMs: 1200, exitMs: 340, gapMs: 160 },
} as const satisfies Record<string, WinTiming>;

export function timingDuration(timing: WinTiming): number {
  return timing.introMs + timing.enterMs + timing.countMs + timing.holdMs + timing.exitMs + timing.gapMs;
}

export function reducedWinTiming(timing: WinTiming): WinTiming {
  return { ...timing, enterMs: 0, countMs: 0, holdMs: 650, exitMs: 0, gapMs: 100 };
}

export type WinPhase = 'symbols' | 'enter' | 'count' | 'hold' | 'exit' | 'gap' | 'complete';
const PHASE_FIELDS = [['symbols', 'introMs'], ['enter', 'enterMs'], ['count', 'countMs'],
  ['hold', 'holdMs'], ['exit', 'exitMs'], ['gap', 'gapMs']] as const;

/** One timeline controls the banner, credit counter and effect lifetime. */
export function presentWin(timing: WinTiming, elapsedMs: number) {
  let remainingMs = Math.max(0, elapsedMs);
  for (const [phase, field] of PHASE_FIELDS) {
    const durationMs = timing[field];
    if (remainingMs < durationMs) {
      const fraction = remainingMs / durationMs;
      return { phase, visible: phase !== 'symbols' && phase !== 'gap',
        progress: phase === 'symbols' || phase === 'enter' ? 0 : phase === 'count' ? fraction : 1,
        reveal: phase === 'enter' ? fraction : phase === 'exit' ? 1 - fraction : 1,
        complete: false };
    }
    remainingMs -= durationMs;
  }
  return { phase: 'complete' as const, visible: false, progress: 1, reveal: 0, complete: true };
}
