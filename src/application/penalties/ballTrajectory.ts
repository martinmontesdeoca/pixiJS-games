/** Deterministic visual ballistics. The server has already decided goal/save. */
export interface BallPhysics {
  readonly curveMeters: number; readonly restitution: number; readonly spinRadiansPerSecond: number;
}
export const DEFAULT_BALL_PHYSICS: BallPhysics = Object.freeze({ curveMeters: .24, restitution: .46, spinRadiansPerSecond: 24 });
interface Point { readonly x: number; readonly y: number }
export interface BallTrajectoryInput {
  readonly origin: Point; readonly target: Point; readonly goalFloorY: number; readonly radiusPx: number;
  readonly progress: number; readonly flightDurationMs: number; readonly afterImpactMs: number;
  readonly outcome: 'goal' | 'save'; readonly reducedMotion: boolean; readonly physics?: BallPhysics;
  /** Camera-space depth of the contact plane; goals default to the goal line. */
  readonly targetDistanceMeters?: number;
}
const GRAVITY_METERS_PER_SECOND_SQUARED = 9.81;
const BALL_RADIUS_METERS = .11;
export const NEAR_DISTANCE_METERS = 5.3;
export const GOAL_DISTANCE_METERS = 16;
const clamp = (value: number): number => Math.min(1, Math.max(0, value));

/** Analytic impacts keep skip, low FPS and high FPS on the same trajectory. */
export function bouncingHeight(seconds: number, initialHeightMeters: number, upwardSpeed: number, restitution: number): number {
  let remaining = Math.max(0, seconds), height = Math.max(0, initialHeightMeters), velocity = upwardSpeed;
  for (let impact = 0; impact < 8; impact++) {
    const fallSpeed = Math.sqrt(velocity * velocity + 2 * GRAVITY_METERS_PER_SECOND_SQUARED * height);
    const impactSeconds = (velocity + fallSpeed) / GRAVITY_METERS_PER_SECOND_SQUARED;
    if (remaining <= impactSeconds) return Math.max(0, height + velocity * remaining - .5 * GRAVITY_METERS_PER_SECOND_SQUARED * remaining * remaining);
    remaining -= impactSeconds; height = 0; velocity = fallSpeed * restitution;
    if (velocity < .03) return 0;
  }
  return 0;
}

export function sampleBallTrajectory(input: BallTrajectoryInput) {
  const physics = input.physics ?? DEFAULT_BALL_PHYSICS;
  const targetDistanceMeters = input.targetDistanceMeters ?? GOAL_DISTANCE_METERS;
  if (!Number.isFinite(targetDistanceMeters) || targetDistanceMeters <= NEAR_DISTANCE_METERS) throw new RangeError('Invalid contact depth');
  const progress = clamp(input.progress);
  const flightSeconds = Math.max(0, input.flightDurationMs) / 1000;
  const afterSeconds = progress >= 1 && !input.reducedMotion ? Math.max(0, input.afterImpactMs) / 1000 : 0;
  const focalPixels = input.radiusPx * NEAR_DISTANCE_METERS / BALL_RADIUS_METERS;
  const horizontalMeters = (input.target.x - input.origin.x) * targetDistanceMeters / focalPixels;
  const targetHeight = Math.max(0, (input.goalFloorY - input.target.y) * targetDistanceMeters / focalPixels - BALL_RADIUS_METERS);
  const direction = Math.sign(horizontalMeters) || 1;
  let distance = NEAR_DISTANCE_METERS + (targetDistanceMeters - NEAR_DISTANCE_METERS) * progress;
  let horizontal = horizontalMeters * progress;
  let height = targetHeight * progress;
  let spin = physics.spinRadiansPerSecond * flightSeconds * progress;
  if (!input.reducedMotion) {
    height += .5 * GRAVITY_METERS_PER_SECOND_SQUARED * flightSeconds * flightSeconds * progress * (1 - progress);
    horizontal += physics.curveMeters * direction * 4 * progress * (1 - progress);
  }
  if (afterSeconds > 0) {
    const save = input.outcome === 'save';
    const drag = save ? 1.8 : 6;
    const displacement = (1 - Math.exp(-drag * afterSeconds)) / drag;
    distance += (save ? -5 : 3) * displacement;
    horizontal += direction * (save ? 1.6 : .18) * displacement;
    height = bouncingHeight(afterSeconds, targetHeight, save ? .8 : 0, physics.restitution);
    spin += physics.spinRadiansPerSecond * (1 - Math.exp(-4 * afterSeconds)) / 4;
  }
  const scale = NEAR_DISTANCE_METERS / distance;
  const perspective = targetDistanceMeters * (distance - NEAR_DISTANCE_METERS) /
    (distance * (targetDistanceMeters - NEAR_DISTANCE_METERS));
  const floorY = input.origin.y + input.radiusPx + (input.goalFloorY - input.origin.y - input.radiusPx) * perspective;
  const radius = input.radiusPx * scale;
  const x = input.origin.x + horizontal * focalPixels / distance;
  return { x, y: floorY - (height + BALL_RADIUS_METERS) * focalPixels / distance, scale, distanceMeters: distance,
    spinRadians: input.reducedMotion ? 0 : spin, heightMeters: height,
    shadowX: x, shadowY: floorY, shadowScale: scale * (1 + Math.min(2, height) * .14),
    shadowAlpha: .32 / (1 + height * 1.2), radiusPx: radius };
}
