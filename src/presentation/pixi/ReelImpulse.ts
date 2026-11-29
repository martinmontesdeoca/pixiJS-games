import { Container, Graphics } from 'pixi.js';
import type { ReelStartAnimation } from './ReelStartAnimation';
import type { Theme } from '../../themes/schema';

/** Cosmetic group compression and energy frame; reel-local state stays intact. */
export class ReelImpulse implements ReelStartAnimation {
  readonly root = new Container();
  private readonly frame = new Graphics();
  private readonly left = new Graphics();
  private readonly right = new Graphics();
  private elapsedMs: number | undefined;

  constructor(private readonly reels: Container, theme: Theme) {
    this.root.position.set(500, 250);
    this.root.eventMode = 'none';
    this.root.addChild(this.frame, this.left, this.right);
    this.reels.pivot.set(500, 250);
    this.applyTheme(theme);
    this.cancel();
  }

  play(): void { this.elapsedMs = 0; this.root.visible = true; this.root.alpha = 0; }

  cancel(): void {
    this.elapsedMs = undefined;
    this.root.visible = false;
    this.reels.position.set(500, 250);
    this.reels.scale.set(1);
  }

  update(deltaMs: number, reducedMotion: boolean): void {
    if (this.elapsedMs === undefined) return;
    this.elapsedMs += Math.max(0, deltaMs);
    if (reducedMotion || this.elapsedMs >= 720) { this.cancel(); return; }
    const progress = this.elapsedMs / 720;
    const envelope = Math.sin(Math.PI * progress);
    const pulse = Math.sin(Math.PI * 2 * progress) * envelope;
    this.reels.scale.set(1 + pulse * 0.018, 1 - pulse * 0.035);
    this.reels.position.set(500, 250 - Math.sin(Math.PI * 3 * progress) * envelope * 5);
    this.frame.scale.set(1 + progress * 0.06);
    this.left.position.set(-466 + envelope * 20, 0);
    this.right.position.set(466 - envelope * 20, 0);
    this.left.scale.set(envelope);
    this.right.scale.set(envelope);
    this.root.alpha = Math.min(1, this.elapsedMs / 120) * Math.min(1, (720 - this.elapsedMs) / 300);
  }

  applyTheme(theme: Theme): void {
    this.frame.clear().roundRect(-470, -212, 940, 424, 18).stroke({ color: theme.colors.accent, width: 6, alpha: 0.85 });
    this.frame.roundRect(-480, -222, 960, 444, 22).stroke({ color: theme.colors.secondary, width: 3, alpha: 0.6 });
    [this.left, this.right].forEach((gate) => {
      gate.clear().poly([0, -140, 22, -65, 0, 0, 22, 65, 0, 140, -16, 0]).fill({ color: theme.colors.gold, alpha: 0.8 });
    });
  }

  destroy(): void {
    this.cancel();
    this.root.removeFromParent();
    this.root.destroy({ children: true, texture: false, textureSource: false });
  }
}
