export const RACE_START_X = 100;
export const RACE_DISTANCE_PX = 4200;
export const RACE_NOSE_OFFSET_PX = 72.5;
export const RACE_FINISH_X = RACE_START_X + RACE_DISTANCE_PX + RACE_NOSE_OFFSET_PX;
/** Presentation coordinates clamp at the finish; elapsed time cannot move a finisher off-screen. */
export function raceTrackX(progress: number): number {
  return RACE_START_X + Math.min(1, Math.max(0, progress)) * RACE_DISTANCE_PX;
}
export function raceCameraX(progress: number, viewportWidth: number, runnerWidth: number): number {
  const safeFinishX = viewportWidth - runnerWidth / 2 - 32;
  const finalCamera = RACE_FINISH_X - safeFinishX;
  return Math.max(0, Math.min(finalCamera, raceTrackX(progress) - viewportWidth * .45));
}

/** Once its official crossing time passes, the runner keeps going beyond the camera. */
export function raceRunoutX(progress: number, afterFinishMs: number): number {
  return raceTrackX(progress) + Math.max(0, afterFinishMs) * .6;
}

/** Frame the whole pre-finish pack, rather than letting a temporary leader crop the rear. */
export function raceFieldCameraX(progresses: readonly number[], viewportWidth: number, runnerWidth: number): number {
  const leader = Math.max(0, ...progresses), last = Math.min(leader, ...progresses);
  const requested = raceCameraX(leader, viewportWidth, runnerWidth);
  if (leader >= 1) return requested;
  const minCamera = raceTrackX(leader) - (viewportWidth - runnerWidth / 2 - 12);
  const maxCamera = raceTrackX(last) - runnerWidth / 2 - 12;
  return Math.max(0, Math.min(maxCamera, Math.max(minCamera, requested)));
}
