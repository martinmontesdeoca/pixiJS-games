import type { PenaltyAim } from '../../../shared/penalties';
export interface GoalBounds { readonly x: number; readonly y: number; readonly width: number; readonly height: number }
interface Point { readonly x: number; readonly y: number }
export const DEFAULT_AIM: PenaltyAim = { xPermille: 500, yPermille: 500 };
const clamp = (value: number): number => Math.max(0, Math.min(1000, Math.round(value)));
const INSET_PX = 10;

/** Keep the ball center clear of posts while allowing the entire interior to be aimed at. */
export function aimToPoint(aim: PenaltyAim, goal: GoalBounds): Point {
  const inset = INSET_PX;
  return { x: goal.x + inset + (goal.width - inset * 2) * aim.xPermille / 1000,
    y: goal.y + inset + (goal.height - inset * 2) * aim.yPermille / 1000 };
}
export function pointToAim(point: Point, goal: GoalBounds): PenaltyAim | undefined {
  if (goal.width <= INSET_PX * 2 || goal.height <= INSET_PX * 2 || !Number.isFinite(point.x) || !Number.isFinite(point.y) || point.x < goal.x || point.y < goal.y ||
    point.x > goal.x + goal.width || point.y > goal.y + goal.height) return undefined;
  return { xPermille: clamp((point.x - goal.x - INSET_PX) / (goal.width - INSET_PX * 2) * 1000),
    yPermille: clamp((point.y - goal.y - INSET_PX) / (goal.height - INSET_PX * 2) * 1000) };
}
