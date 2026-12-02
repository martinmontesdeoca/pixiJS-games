import type { RaceRound } from '../../../shared/racing';
export const RUNOUT_MS = 1800;
export const PHOTO_MS = 2600;
export const CELEBRATION_MS = 3000;
export const RESULT_MS = 3200;
export const RESET_MS = 600;
export const CLOSE_FINISH_MS = 60;
export type RacePresentationPhase = 'gates' | 'countdown' | 'racing' | 'runout' | 'photo' | 'celebration' | 'result' | 'reset';
export interface RaceSequence { readonly phase: RacePresentationPhase; readonly progress: number; readonly complete: boolean }
export function finishMarginMs(round: RaceRound): number {
  const first = round.finishOrder[0], second = round.finishOrder[1];
  if (first === undefined || second === undefined) throw new Error('Missing finish order');
  return (round.finishTimesMs[second] ?? 0) - (round.finishTimesMs[first] ?? 0);
}
export function isPhotoFinish(round: RaceRound): boolean { return finishMarginMs(round) <= CLOSE_FINISH_MS; }
export function presentationEndsAtMs(round: RaceRound): number {
  return round.endsAtMs + RUNOUT_MS + (isPhotoFinish(round) ? PHOTO_MS : 0) + (round.payoutMinor > 0 ? CELEBRATION_MS : RESULT_MS) + RESET_MS;
}
/** Absolute server-aligned presentation timeline. No timer or settlement occurs here. */
export function raceSequence(round: RaceRound | null, nowMs: number): RaceSequence {
  if (!round || nowMs >= presentationEndsAtMs(round)) return { phase: 'gates', progress: 0, complete: !!round };
  if (nowMs < round.startsAtMs) return { phase: 'countdown', progress: 0, complete: false };
  if (nowMs < round.endsAtMs) return { phase: 'racing', progress: 0, complete: false };
  let elapsed = nowMs - round.endsAtMs;
  if (elapsed < RUNOUT_MS) return { phase: 'runout', progress: elapsed / RUNOUT_MS, complete: false };
  elapsed -= RUNOUT_MS;
  if (isPhotoFinish(round)) {
    if (elapsed < PHOTO_MS) return { phase: 'photo', progress: elapsed / PHOTO_MS, complete: false };
    elapsed -= PHOTO_MS;
  }
  const duration = round.payoutMinor > 0 ? CELEBRATION_MS : RESULT_MS;
  if (elapsed < duration) return { phase: round.payoutMinor > 0 ? 'celebration' : 'result', progress: elapsed / duration, complete: false };
  return { phase: 'reset', progress: (elapsed - duration) / RESET_MS, complete: false };
}
