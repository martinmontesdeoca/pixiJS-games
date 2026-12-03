const MOBILE_BREAKPOINT_PX = 650;
const MOBILE_WIDTH_FRACTION = .65;
const STRIKER_FOCUS = .4;

/** Crop peripheral stands on phones; actors, goal and pointer coordinates keep their scale. */
export function penaltyViewport(sourceWidth: number, sourceHeight: number, hostWidthPx: number, hostHeightPx = 0,
  compact = hostWidthPx <= MOBILE_BREAKPOINT_PX): {
  width: number; height: number; offsetX: number;
} {
  const width = hostWidthPx > 0 && compact
    ? Math.round(sourceWidth * MOBILE_WIDTH_FRACTION) : sourceWidth;
  const height = width < sourceWidth && hostWidthPx > 0 ? Math.max(sourceHeight, Math.round(hostHeightPx / hostWidthPx * width)) : sourceHeight;
  return { width, height, offsetX: (sourceWidth - width) * STRIKER_FOCUS };
}
