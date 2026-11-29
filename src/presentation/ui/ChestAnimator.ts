import type { BonusCardAnimation, ChestMotionTarget, ChestPose } from './BonusCardAnimation';

interface ChestMotion {
  target: ChestMotionTarget; pose: ChestPose; phase: 'enter' | 'idle' | 'focus' | 'open';
  elapsedMs: number; revealed: boolean;
}
const clamp = (value: number): number => Math.max(0, Math.min(1, value));
const easeOut = (value: number): number => 1 - (1 - clamp(value)) ** 3;

/** Original timed transforms for theme-owned chest parts, with no external runtime. */
export class ChestAnimator implements BonusCardAnimation {
  private readonly chests: readonly ChestMotion[];
  private roundId: string | undefined;
  private active = false;
  private focused: number | null = null;

  constructor(targets: readonly ChestMotionTarget[]) {
    this.chests = targets.map((target) => ({ target, phase: 'enter', elapsedMs: 0, revealed: false,
      pose: { liftPx: 0, angleDeg: 0, scaleX: 1, scaleY: 1, lidAngleDeg: 0, lidLiftPx: 0, glow: 0 } }));
  }

  sync(roundId: string, pickedIndices: readonly number[]): void {
    this.active = true;
    if (roundId !== this.roundId) {
      this.roundId = roundId;
      this.focused = null;
      this.chests.forEach((chest, index) => {
        chest.revealed = pickedIndices.includes(index);
        chest.phase = chest.revealed ? 'open' : 'enter';
        chest.elapsedMs = chest.revealed ? 750 : -index * 55;
        this.paint(chest);
      });
      return;
    }
    pickedIndices.forEach((index) => {
      const chest = this.chests[index];
      if (!chest || chest.revealed) return;
      chest.revealed = true;
      chest.phase = 'open';
      chest.elapsedMs = 0;
    });
  }

  focus(index: number | null): void {
    if (index === this.focused) return;
    this.focused = index;
    const chest = index === null ? undefined : this.chests[index];
    if (!this.active || !chest || chest.revealed) return;
    chest.phase = 'focus';
    chest.elapsedMs = 0;
  }

  update(deltaMs: number, reducedMotion: boolean): void {
    if (!this.active) return;
    this.chests.forEach((chest) => {
      chest.elapsedMs += Math.max(0, Math.min(deltaMs, 50));
      if (reducedMotion) {
        chest.phase = chest.revealed ? 'open' : 'idle';
        chest.elapsedMs = chest.revealed ? 750 : 0;
      } else if ((chest.phase === 'enter' && chest.elapsedMs >= 460) || (chest.phase === 'focus' && chest.elapsedMs >= 300)) {
        chest.phase = 'idle';
        chest.elapsedMs = 0;
      }
      this.paint(chest);
    });
  }

  private paint(chest: ChestMotion): void {
    const pose = chest.pose;
    Object.assign(pose, { liftPx: 0, angleDeg: 0, scaleX: 1, scaleY: 1, lidAngleDeg: 0, lidLiftPx: 0, glow: 0 });
    const time = Math.max(0, chest.elapsedMs);
    if (chest.phase === 'enter') {
      const progress = clamp(time / 460);
      const spring = progress >= 1 ? 1 : 1 - Math.exp(-6 * progress) * Math.cos(8 * progress);
      pose.scaleX = pose.scaleY = 0.55 + 0.45 * spring;
      pose.liftPx = -20 * (1 - progress) ** 2 + 7 * Math.sin(Math.PI * progress);
    } else if (chest.phase === 'idle') pose.liftPx = Math.sin(time / 1100 * Math.PI) * 2;
    else if (chest.phase === 'focus') {
      const progress = clamp(time / 300);
      pose.angleDeg = Math.sin(progress * Math.PI * 4) * Math.sin(progress * Math.PI) * 4;
      pose.scaleX = pose.scaleY = 1 + Math.sin(progress * Math.PI) * 0.07;
    } else {
      const progress = clamp(time / 750);
      const bounce = Math.sin(progress * Math.PI * 2) * (1 - progress) * 0.1;
      pose.scaleX = 1 + bounce;
      pose.scaleY = 1 - bounce;
      pose.lidAngleDeg = 32 * easeOut((time - 90) / 550);
      pose.lidLiftPx = 14 * easeOut((time - 120) / 450);
      pose.glow = clamp(pose.lidAngleDeg / 32);
    }
    chest.target.paint(pose);
  }

  pause(): void { this.active = false; this.focused = null; }
  destroy(): void { this.pause(); }
}
