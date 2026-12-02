import { Container, Graphics, Sprite } from 'pixi.js';
import type { OrbitalTheme } from '../../themes/OrbitalThemeLoader';

/** Geometry is built once; frames only transform pooled stars, the trail and the ship. */
export class OrbitalVisual {
  readonly root = new Container();
  readonly ship = new Container();
  private readonly layers: Container[] = [];
  private readonly flame: Sprite;
  private readonly trail: Graphics[] = [];
  private readonly shock: Graphics;
  private timeSeconds = 0;
  private height = 550;
  private readonly planet: Sprite;
  constructor(theme: OrbitalTheme) {
    this.shock = new Graphics().circle(0, 0, 1).stroke({ color: theme.colors.gold, width: .025 });
    this.flame = Sprite.from(theme.assets.flame); this.flame.anchor.set(1, .5);
    this.flame.position.set(-40, 0); this.flame.width = 75; this.flame.height = 22;
    for (let depth = 0; depth < 3; depth++) {
      const layer = new Container();
      for (let i = 0; i < 36; i++) {
        const star = new Graphics().circle(0, 0, depth === 2 ? 1.6 : .8).fill({ color: theme.colors.text, alpha: .18 + depth * .19 });
        star.position.set((i * 157.31 + depth * 79) % 1100, (i * 97.73 + depth * 61) % 600); layer.addChild(star);
      }
      this.layers.push(layer); this.root.addChild(layer);
    }
    const planet = this.planet = Sprite.from(theme.assets.planet); planet.anchor.set(.5);
    planet.position.set(100, 680); planet.width = 720; planet.height = 720;
    this.root.addChild(planet);
    for (let i = 0; i < 32; i++) {
      const dot = new Graphics().circle(0, 0, 3).fill(theme.colors.accent); dot.visible = false;
      this.trail.push(dot); this.root.addChild(dot);
    }
    const hull = Sprite.from(theme.assets.ship); hull.anchor.set(.5); hull.width = 130; hull.height = 80;
    this.ship.addChild(this.flame, hull); this.root.addChild(this.ship, this.shock); this.shock.visible = false;
  }
  resize(height: number): void {
    this.height = height; this.planet.y = height + 130;
    for (const layer of this.layers) for (const star of layer.children) star.y %= height;
  }
  update(deltaSeconds: number, progress: number, flying: boolean, crashed: boolean, reduced: boolean): void {
    this.timeSeconds += reduced ? 0 : deltaSeconds;
    for (let depth = 0; depth < this.layers.length; depth++) {
      const layer = this.layers[depth]; if (!layer || reduced) continue;
      for (const star of layer.children) {
        star.x -= deltaSeconds * (depth + 1) * (flying ? 23 : 4);
        if (star.x < 0) star.x += 1100;
      }
    }
    const t = Math.min(1, Math.max(0, progress));
    this.ship.position.set(420 + t * 450, this.height * (.71 - t * .37) + Math.sin(this.timeSeconds * 3) * (reduced ? 0 : 5));
    this.ship.rotation = -.18 - t * .18;
    this.ship.visible = !crashed;
    this.flame.visible = flying;
    this.flame.scale.x = 1 + Math.sin(this.timeSeconds * 29) * (reduced ? 0 : .15);
    for (let i = 0; i < this.trail.length; i++) {
      const dot = this.trail[i]; if (!dot) continue;
      const fraction = i / this.trail.length, p = t * fraction;
      dot.visible = flying && !reduced; dot.position.set(420 + p * 450, this.height * (.71 - p * .37));
      dot.alpha = .1 + fraction * .5; dot.scale.set(.35 + fraction * .5);
    }
    this.shock.visible = crashed && !reduced;
    if (crashed) { this.shock.position.copyFrom(this.ship.position); this.shock.scale.set(42 + Math.sin(this.timeSeconds) * 8); this.shock.alpha = .25; }
  }
}
