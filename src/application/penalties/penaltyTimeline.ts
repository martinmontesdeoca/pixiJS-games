export interface PenaltyTiming { contactMs: number; flightMs: number; celebrateMs: number }
export interface PenaltyFrame { contact: boolean; impact: boolean; complete: boolean; windup: number; flight: number; flightDurationMs: number; count: number; afterImpactMs: number; elapsedMs: number }
const clamp = (value: number): number => Math.min(1, Math.max(0, value));
export const SAVE_RESULT_DURATION_MS = 2000;

export function penaltyResultTiming(timing: PenaltyTiming, outcome: 'goal' | 'save'): PenaltyTiming {
  return outcome === 'save' ? { ...timing, celebrateMs: Math.max(SAVE_RESULT_DURATION_MS, timing.celebrateMs) } : timing;
}

/** A goal clears at the end of credit counting; a save stays for two visible seconds. */
export function penaltyResultVisible(outcome: 'goal' | 'save', frame: PenaltyFrame): boolean {
  return frame.impact && (outcome === 'goal' ? frame.count < 1 : frame.afterImpactMs < SAVE_RESULT_DURATION_MS);
}

/** Pure presentation clock: the result is already settled before any frame is sampled. */
export function penaltyFrame(elapsedMs: number, timing: PenaltyTiming): PenaltyFrame {
  const afterContactMs = Math.max(0, elapsedMs - timing.contactMs);
  const afterImpactMs = Math.max(0, afterContactMs - timing.flightMs);
  return { elapsedMs, flightDurationMs: timing.flightMs, contact: elapsedMs >= timing.contactMs, impact: elapsedMs >= timing.contactMs + timing.flightMs,
    complete: elapsedMs >= timing.contactMs + timing.flightMs + timing.celebrateMs,
    windup: timing.contactMs > 0 ? clamp(elapsedMs / timing.contactMs) : 1,
    flight: elapsedMs < timing.contactMs ? 0 : timing.flightMs > 0 ? clamp(afterContactMs / timing.flightMs) : 1,
    count: timing.celebrateMs > 0 ? clamp(afterImpactMs / Math.min(900, timing.celebrateMs)) : 1, afterImpactMs };
}
export function clipFrame(elapsedMs: number, fps: number, length: number, loop: boolean): number {
  const frame = Math.max(0, Math.floor(elapsedMs / 1000 * fps));
  return loop ? frame % length : Math.min(length - 1, frame);
}
