import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import { FlightTrail } from './FlightTrail';
import { flightX, flightY, orbitalTravel } from './flightPath';
import type { OrbitalTheme } from '../../themes/OrbitalThemeLoader';

/** Geometry is built once; frames only transform pooled stars, the trail and the ship. */
export class OrbitalVisual {
  readonly root = new Container();
  readonly ship = new Container();
  private readonly layers: Container[] = [];
  private readonly flame: Sprite;
  private readonly hull: Sprite;
  private readonly trail: FlightTrail;
  private readonly flameScaleX: number;
  private readonly planetScale: number;
  private readonly shock: Graphics;
  private timeSeconds = 0;
  private height = 550;
  private readonly planet: Sprite;
  constructor(theme: OrbitalTheme) {
    this.shock = new Graphics().circle(0, 0, 1).stroke({ color: theme.colors.gold, width: .025 });
    this.flame = Sprite.from(theme.assets.flame); this.flame.anchor.set(1, .5);
    this.flame.position.set(-40, 0); this.flame.width = 75; this.flame.height = 22;
    this.flameScaleX = this.flame.scale.x;
    this.trail = new FlightTrail(theme.colors.accent, theme.colors.gold);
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
    this.planetScale = planet.scale.x;
    this.root.addChild(this.trail.root);
    const hull = this.hull = Sprite.from(theme.assets.ship); hull.anchor.set(.5); hull.width = 130; hull.height = 80;
    this.ship.addChild(this.flame, hull); this.root.addChild(this.ship, this.shock); this.shock.visible = false;
  }
  selectShip(src: string): void {
    this.hull.texture = Texture.from(src); this.hull.width = 130; this.hull.height = 80;
  }
  resize(height: number): void {
    this.height = height; this.planet.y = height + 130;
    for (const layer of this.layers) for (const star of layer.children) star.y %= height;
  }
  update(deltaSeconds: number, progress: number, flying: boolean, crashed: boolean, reduced: boolean): void {
    this.timeSeconds += reduced ? 0 : deltaSeconds;
    const t = orbitalTravel(progress);
    for (let depth = 0; depth < this.layers.length; depth++) {
      const layer = this.layers[depth]; if (!layer || reduced) continue;
      for (const star of layer.children) {
        star.x -= deltaSeconds * (depth + 1) * (flying ? 40 + t * 180 : 4);
        if (star.x < 0) star.x += 1100;
      }
    }
    this.planet.x = 100 - t * 180; this.planet.y = this.height + 130 + t * 40;
    this.planet.scale.set(this.planetScale * (1 - t * .12));
    this.trail.update(t, this.height, crashed);
    this.ship.position.set(flightX(t), flightY(t, this.height));
    this.ship.rotation = -.08 - t * .3;
    this.ship.visible = !crashed;
    this.flame.visible = flying;
    this.flame.scale.x = this.flameScaleX * (1 + t * .8) * (1 + Math.sin(this.timeSeconds * 29) * (reduced ? 0 : .12));
    this.shock.visible = crashed && !reduced;
    if (crashed) { this.shock.position.copyFrom(this.ship.position); this.shock.scale.set(42 + Math.sin(this.timeSeconds) * 8); this.shock.alpha = .25; }
  }
}
