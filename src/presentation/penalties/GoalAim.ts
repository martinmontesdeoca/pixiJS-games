import { Container, Graphics, Rectangle } from 'pixi.js';
import type { PenaltyAim } from '../../../shared/penalties';
import { aimToPoint, DEFAULT_AIM, pointToAim } from '../../application/penalties/penaltyAim';
import type { GoalBounds } from '../../application/penalties/penaltyAim';

/** A single target and one bounded hit area; no preset cells are drawn on the goal. */
export class GoalAim {
  readonly root = new Container({ eventMode: 'static', cursor: 'crosshair' });
  private readonly marker = new Graphics({ eventMode: 'none' });
  constructor(private readonly goal: GoalBounds, selected: (aim: PenaltyAim) => void) {
    this.root.hitArea = new Rectangle(goal.x, goal.y, goal.width, goal.height); this.root.zIndex = 28;
    this.root.addChild(this.marker);
    this.root.on('pointertap', (event) => { const aim = pointToAim(event.getLocalPosition(this.root), goal); if (aim) selected(aim); });
    this.select(DEFAULT_AIM);
  }
  color(accent: string): void {
    this.marker.clear().circle(0, 0, 17).fill({ color: '#071c25', alpha: .35 }).stroke({ color: accent, width: 2 });
    this.marker.circle(0, 0, 3).fill(accent);
    this.marker.moveTo(-26, 0).lineTo(-10, 0).moveTo(10, 0).lineTo(26, 0)
      .moveTo(0, -26).lineTo(0, -10).moveTo(0, 10).lineTo(0, 26).stroke({ color: accent, width: 2 });
  }
  select(aim: PenaltyAim): void { this.marker.position.copyFrom(aimToPoint(aim, this.goal)); }
  interactive(enabled: boolean): void { this.root.eventMode = enabled ? 'static' : 'none'; }
  visible(visible: boolean): void { this.marker.visible = visible; }
  update(timeSeconds: number, reduced: boolean): void { this.marker.scale.set(reduced ? 1 : 1 + Math.sin(timeSeconds * 3) * .025); }
}
