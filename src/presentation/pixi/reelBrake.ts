export interface ReelBrake {
  readonly fromPx: number;
  readonly toPx: number;
  readonly durationMs: number;
  readonly initialSpeedPxPerMs: number;
  readonly exponent: number;
}

/** Aligns the strip without increasing its current speed, even when retargeting mid-brake. */
export function planReelBrake(fromPx: number, speedPxPerMs: number, requestedDurationMs: number, periodPx: number, mode: 'natural' | 'quick'): ReelBrake {
  if (![fromPx, speedPxPerMs, requestedDurationMs, periodPx].every(Number.isFinite) ||
      fromPx < 0 || speedPxPerMs <= 0 || requestedDurationMs <= 0 || periodPx <= 0) throw new Error('Invalid reel braking parameters');
  const nextAlignedPx = (Math.floor(fromPx / periodPx) + 1) * periodPx;
  const naturalTargetPx = Math.floor((fromPx + speedPxPerMs * requestedDurationMs / 2) / periodPx) * periodPx;
  const toPx = mode === 'quick' ? nextAlignedPx : Math.max(nextAlignedPx, naturalTargetPx);
  const distancePx = toPx - fromPx;
  // p >= 2 gives a monotone deceleration and zero final speed. Lengthen time if needed
  // instead of accelerating to cover an arbitrary number of extra strip revolutions.
  const durationMs = Math.max(requestedDurationMs, 2 * distancePx / speedPxPerMs);
  return { fromPx, toPx, durationMs, initialSpeedPxPerMs: speedPxPerMs,
    exponent: speedPxPerMs * durationMs / distancePx };
}

export function sampleReelBrake(brake: ReelBrake, elapsedMs: number) {
  const remaining = Math.max(0, 1 - Math.max(0, elapsedMs) / brake.durationMs);
  return {
    positionPx: brake.fromPx + (brake.toPx - brake.fromPx) * (1 - remaining ** brake.exponent),
    speedPxPerMs: brake.initialSpeedPxPerMs * remaining ** (brake.exponent - 1),
    complete: elapsedMs >= brake.durationMs,
  };
}
