import { Assets, Container, Graphics, Sprite, Texture } from 'pixi.js';
import type { BonusAnimation } from './BonusAnimation';
import type { Theme } from '../../themes/schema';
import { BONUS_INTRO_MS, BONUS_CELEBRATION_MS } from '../../application/winCues';

/** Original procedural animation, advanced only by the scene ticker. */
export class BonusEmblem implements BonusAnimation {
  readonly root = new Container();
  private readonly figure = new Container();
  private readonly core = new Sprite();
  private readonly halo = new Graphics();
  private readonly left = new Graphics();
  private readonly right = new Graphics();
  private playback: { elapsedMs: number; introMs: number; durationMs: number } | undefined;

  constructor(theme: Theme) {
    this.root.visible = false;
    this.root.eventMode = 'none';
    this.root.addChild(this.figure);
    this.figure.addChild(this.halo, this.left, this.right, this.core);
    this.core.anchor.set(0.5);
    this.applyTheme(theme);
  }

  show(durationMs = BONUS_CELEBRATION_MS): void {
    this.root.position.set(500, 200);
    this.root.scale.set(1.05);
    this.start(BONUS_INTRO_MS, durationMs);
  }

  preview(): void {
    this.root.position.set(500, 250);
    this.root.scale.set(1.3);
    this.start(0, 7000);
    this.root.visible = true;
  }

  private start(introMs: number, durationMs: number): void {
    this.playback = { elapsedMs: 0, introMs, durationMs };
    this.root.visible = false;
    this.pose(0, false);
  }

  hide(): void { this.playback = undefined; this.root.visible = false; }

  update(deltaMs: number, reducedMotion: boolean): void {
    const playback = this.playback;
    if (!playback) return;
    playback.elapsedMs += Math.max(0, deltaMs);
    if (playback.elapsedMs >= playback.durationMs) { this.hide(); return; }
    this.root.visible = playback.elapsedMs >= playback.introMs;
    if (!this.root.visible) return;
    this.pose((playback.elapsedMs - playback.introMs) / 1000, reducedMotion);
    this.root.alpha *= Math.min(1, (playback.durationMs - playback.elapsedMs) / 250);
  }

  private pose(seconds: number, reducedMotion: boolean): void {
    const entry = Math.min(1, seconds / 0.9);
    const spring = entry >= 1 ? 1 : 1 - Math.exp(-6 * entry) * Math.cos(8 * entry);
    const spread = reducedMotion ? 1 : 1 - (1 - entry) ** 3;
    this.figure.scale.set(reducedMotion ? 1 : 0.18 + spring * 0.82);
    this.figure.rotation = reducedMotion ? 0 : -0.22 * (1 - entry) + 0.035 * Math.sin(seconds * 2);
    this.root.alpha = reducedMotion ? 1 : Math.min(1, entry * 5);
    this.halo.rotation = reducedMotion ? 0 : seconds * 1.4;
    this.core.y = reducedMotion ? 0 : -6 * Math.sin(seconds * 3);
    this.left.position.set(-110 * spread, 0);
    this.right.position.set(110 * spread, 0);
    this.left.rotation = reducedMotion ? 0 : (1 - spread) * 1.2 + Math.sin(seconds * 4) * 0.14;
    this.right.rotation = -this.left.rotation;
  }

  applyTheme(theme: Theme): void {
    const texture: unknown = Assets.get(theme.symbols.scatter.src);
    if (!(texture instanceof Texture)) throw new Error('Missing bonus symbol texture');
    this.core.texture = texture;
    this.core.scale.set(130 / Math.max(texture.width, texture.height));
    this.halo.clear().circle(0, 0, 132).fill({ color: theme.colors.panel, alpha: 0.94 });
    this.halo.circle(0, 0, 128).stroke({ color: theme.colors.accent, width: 5, alpha: 0.6 });
    this.halo.circle(0, 0, 108).stroke({ color: theme.colors.accent, width: 3 });
    this.halo.star(0, 0, 12, 144, 120).stroke({ color: theme.colors.gold, width: 3 });
    [this.left, this.right].forEach((wing, index) => {
      wing.clear().poly([0, -56, 42, 0, 0, 56, -42, 0]).fill({ color: theme.colors.secondary, alpha: 0.8 });
      wing.circle(0, 0, 15).fill({ color: index === 0 ? theme.colors.accent : theme.colors.gold });
    });
  }

  destroy(): void {
    this.hide();
    this.root.removeFromParent();
    this.root.destroy({ children: true, texture: false, textureSource: false });
  }
}
