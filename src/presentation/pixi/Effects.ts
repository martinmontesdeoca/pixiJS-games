import { Graphics } from 'pixi.js';
import type { Renderer, Texture } from 'pixi.js';
import type { Theme } from '../../themes/schema';
import type { WinCue } from '../../application/winCues';
import { Particles } from './Particles';

export class Effects {
  readonly particles = new Particles(180);
  private textures: Texture[] = [];
  private cue: WinCue | undefined;
  private elapsedMs = 0;
  private emittingMs = 0;
  private sparkMs = 0;
  constructor(private theme: Theme) {}

  initialize(renderer: Renderer): void {
    const star = new Graphics();
    star.circle(24, 24, 23).fill({ color: 0xffffff, alpha: 0.04 });
    star.circle(24, 24, 15).fill({ color: 0xffffff, alpha: 0.09 });
    star.poly([24, 2, 28, 20, 46, 24, 28, 28, 24, 46, 20, 28, 2, 24, 20, 20]).fill({ color: 0xffffff, alpha: 0.8 });
    star.circle(24, 24, 3).fill(0xffffff);
    const ring = new Graphics().circle(32, 32, 28).stroke({ color: 0xffffff, width: 4, alpha: 0.15 });
    ring.circle(32, 32, 28).stroke({ color: 0xffffff, width: 1.5, alpha: 0.9 });
    this.textures = [renderer.generateTexture({ target: star }), renderer.generateTexture({ target: ring })];
    star.destroy();
    ring.destroy();
    this.particles.setTextures(this.textures);
  }
  applyTheme(theme: Theme): void { this.theme = theme; this.clear(); }
  clear(): void { this.cue = undefined; this.elapsedMs = 0; this.emittingMs = 0; this.sparkMs = 0; this.particles.clear(); }

  anticipate(reel: number, deltaMs: number): void {
    this.sparkMs += deltaMs;
    if (this.sparkMs < 45) return;
    this.sparkMs = 0;
    const y = 70 + Math.random() * 350;
    this.particles.burst(40 + reel * 188, y, 3, this.colors);
    this.particles.burst(208 + reel * 188, y, 3, this.colors);
  }

  stopReel(index: number, reducedMotion: boolean): void {
    if (!reducedMotion) this.particles.burst(124 + index * 188, 440, 12, this.colors);
  }

  landing(reel: number, rows: readonly number[], bonus: boolean, reducedMotion: boolean): void {
    if (reducedMotion) return;
    rows.forEach((row) => {
      const x = 124 + reel * 188;
      const y = 110 + row * 140;
      this.particles.burst(x, y, bonus ? 16 : 7, this.colors);
      if (bonus) this.particles.burst(x, y, 1, this.colors, 'ring');
    });
  }

  celebrate(cue: WinCue, reducedMotion: boolean): void {
    this.cue = cue;
    this.elapsedMs = 0;
    this.emittingMs = cue.durationMs;
    if (reducedMotion) return;
    if (cue.kind === 'bonus') {
      this.particles.burst(500, 240, 3, this.colors, 'ring');
      this.particles.burst(500, 160, Math.min(100, this.theme.animation.particles), this.colors, 'confetti');
    }
    cue.cells.forEach((cell) => this.particles.burst(124 + cell.reel * 188, 110 + cell.row * 140, 5, this.colors));
    this.particles.burst(500, 250, 1, this.colors, 'ring');
    if (cue.kind === 'total') this.particles.burst(500, 230, Math.min(this.theme.animation.particles, cue.tier === 'mega' ? 100 : cue.tier === 'big' ? 70 : 25), this.colors, 'confetti');
  }

  update(deltaMs: number, reducedMotion: boolean): void {
    this.particles.update(deltaMs / 1000);
    if (reducedMotion || !this.cue || this.emittingMs <= 0) return;
    this.emittingMs -= deltaMs;
    this.elapsedMs += deltaMs;
    if (this.elapsedMs < 160) return;
    this.elapsedMs = 0;
    const cells = this.cue.cells;
    if (this.cue.kind === 'line' || this.cue.kind === 'bonus') {
      cells.forEach((cell) => this.particles.burst(124 + cell.reel * 188, 110 + cell.row * 140, 1, this.colors));
      if (this.cue.kind === 'bonus') {
        this.particles.burst(100, 430, 3, this.colors, 'confetti');
        this.particles.burst(900, 430, 3, this.colors, 'confetti');
      }
    } else if (this.cue.tier !== 'normal') {
      this.particles.burst(100, 430, 5, this.colors, 'confetti');
      this.particles.burst(900, 430, 5, this.colors, 'confetti');
      this.particles.burst(500, 250, 3, this.colors);
    }
  }

  destroy(): void { this.clear(); this.textures.forEach((texture) => texture.destroy(true)); }
  private get colors(): readonly string[] { return [this.theme.colors.accent, this.theme.colors.gold, this.theme.colors.secondary]; }
}
