import { clipFrame } from './penaltyTimeline';
import { sampleBallTrajectory } from './ballTrajectory';
import type { BallTrajectoryInput } from './ballTrajectory';

interface Point { readonly x: number; readonly y: number }
export interface KeeperClip {
  readonly frames: readonly string[]; readonly fps: number; readonly contactFrame?: number | undefined;
  readonly handPositions?: readonly Point[] | undefined; readonly saveStyle?: 'hold' | 'parry' | undefined;
}
const PARRY_CONTACT_MS = 70;
const ZERO = { x: 0, y: 0 };

export function keeperAimOffset(clip: KeeperClip, width: number, mirror: boolean, target: Point): Point {
  const contact = palmAt(clip, clip.contactFrame ?? Math.floor(clip.frames.length / 2), width, mirror);
  return contact ? { x: target.x - contact.x, y: target.y - contact.y } : ZERO;
}

function palmAt(clip: KeeperClip, index: number, width: number, mirror: boolean): Point | undefined {
  const point = clip.handPositions?.[index];
  return point ? { x: mirror ? width - point.x : point.x, y: point.y } : undefined;
}

/** Uses the same discrete frame as the sprite, including reflected right-hand saves. */
export function sampleKeeperPose(clip: KeeperClip, progress: number, afterImpactMs: number, width: number, mirror: boolean, reduced: boolean, aimOffset: Point = ZERO) {
  const contactIndex = clip.contactFrame ?? Math.floor(clip.frames.length / 2);
  const contactMs = contactIndex * 1000 / clip.fps;
  const elapsedMs = reduced ? progress >= 1 ? contactMs : 0 : Math.min(1, Math.max(0, progress)) * contactMs + Math.max(0, afterImpactMs);
  const index = clipFrame(elapsedMs, clip.fps, clip.frames.length, false);
  const t = Math.min(1, Math.max(0, progress)), slide = t * t * (3 - 2 * t);
  const offset = { x: aimOffset.x * slide, y: aimOffset.y * slide };
  const hand = palmAt(clip, index, width, mirror), contact = palmAt(clip, contactIndex, width, mirror);
  return { elapsedMs, frameIndex: index, offset,
    hand: hand ? { x: hand.x + offset.x, y: hand.y + offset.y } : undefined,
    contact: contact ? { x: contact.x + aimOffset.x, y: contact.y + aimOffset.y } : undefined };
}

/** Catch/release is presentation only; it cannot turn a settled goal into a save. */
export function sampleKeeperBall(clip: KeeperClip, input: BallTrajectoryInput, width: number, mirror: boolean, aimOffset: Point = ZERO) {
  const pose = sampleKeeperPose(clip, input.progress, input.afterImpactMs, width, mirror, input.reducedMotion, aimOffset);
  const trajectory = input.outcome === 'save' && pose.contact ? { ...input, target: pose.contact } : input;
  if (input.outcome !== 'save' || input.progress < 1 || !pose.hand) return sampleBallTrajectory(trajectory);
  const hold = clip.saveStyle === 'hold';
  if (hold || input.afterImpactMs <= PARRY_CONTACT_MS || input.reducedMotion) {
    const ball = sampleBallTrajectory({ ...trajectory, afterImpactMs: 0 });
    return { ...ball, x: pose.hand.x, y: pose.hand.y, shadowX: pose.hand.x,
      shadowY: Math.max(ball.shadowY, pose.hand.y + ball.radiusPx) };
  }
  const release = sampleKeeperPose(clip, 1, PARRY_CONTACT_MS, width, mirror, false, aimOffset).hand ?? pose.contact ?? input.target;
  const radiusAtGoal = input.radiusPx * 5.3 / 16;
  return sampleBallTrajectory({ ...trajectory, target: release,
    goalFloorY: Math.max(input.goalFloorY, release.y + radiusAtGoal), afterImpactMs: input.afterImpactMs - PARRY_CONTACT_MS });
}
