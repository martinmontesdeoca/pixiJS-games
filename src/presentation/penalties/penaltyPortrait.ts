const SHOT_EXTENSION_FRACTION = .25;

/** Extra portrait height belongs mostly to the stadium, keeping the kick-to-goal gap bounded. */
export function penaltyPortrait(sourceHeight: number, viewportHeight: number): {
  shotExtensionPx: number; stadiumExtensionPx: number; pitchHeight: number;
} {
  const extraHeight = Math.max(0, viewportHeight - sourceHeight);
  const shotExtensionPx = Math.min(extraHeight * SHOT_EXTENSION_FRACTION, sourceHeight * SHOT_EXTENSION_FRACTION);
  return { shotExtensionPx, stadiumExtensionPx: extraHeight - shotExtensionPx, pitchHeight: sourceHeight + shotExtensionPx };
}
