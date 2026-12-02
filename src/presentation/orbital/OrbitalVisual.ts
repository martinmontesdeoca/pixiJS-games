import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import { FlightTrail } from './FlightTrail';
import { flightX, flightY, orbitalTravel } from './flightPath';
import type { OrbitalTheme } from '../../themes/OrbitalThemeLoader';
import { OrbitalBackdrop } from './OrbitalBackdrop';

/** Geometry is built once; frames only transform pooled stars, the trail and the ship. */
export class OrbitalVisual {
  readonly root = new Container();
  readonly ship = new Container();
  private readonly flame: Sprite;
  private readonly secondFlame: Sprite;
  private readonly hull: Sprite;
  private readonly trail: FlightTrail;
  private readonly flameScaleX: number;
  private readonly shock: Graphics;
  private timeSeconds = 0;
  private hoverMix = 1;
  private height = 550;
  private readonly backdrop: OrbitalBackdrop;
  constructor(private readonly theme: OrbitalTheme) {
    this.shock = new Graphics().circle(0, 0, 1).stroke({ color: theme.colors.gold, width: .025 });
    this.flame = Sprite.from(theme.assets.flame); this.flame.anchor.set(1, .5);
    this.flame.position.set(theme.visuals.engineX, -theme.visuals.engineSpacing); this.flame.width = 95; this.flame.height = 18;
    this.secondFlame = Sprite.from(theme.assets.flame); this.secondFlame.anchor.set(1, .5);
    this.secondFlame.position.set(theme.visuals.engineX, theme.visuals.engineSpacing); this.secondFlame.width = 95; this.secondFlame.height = 18;
    this.flameScaleX = this.flame.scale.x;
    this.trail = new FlightTrail(theme.colors.accent, theme.colors.gold);
    this.backdrop = new OrbitalBackdrop(theme); this.root.addChild(this.backdrop.root);
    this.root.addChild(this.trail.root);
    const hull = this.hull = Sprite.from(theme.assets.ship); hull.anchor.set(.5);
    hull.width = theme.visuals.shipWidth; hull.height = theme.visuals.shipHeight;
    this.ship.addChild(this.flame, this.secondFlame, hull);
    this.root.addChild(this.ship, this.shock); this.shock.visible = false;
  }
  selectShip(src: string): void {
    this.hull.texture = Texture.from(src); this.hull.width = this.theme.visuals.shipWidth; this.hull.height = this.theme.visuals.shipHeight;
  }
  resize(height: number): void {
    this.height = height; this.backdrop.resize(height);
  }
  update(deltaSeconds: number, progress: number, flying: boolean, crashed: boolean, reduced: boolean): void {
    this.timeSeconds += reduced ? 0 : deltaSeconds;
    const t = orbitalTravel(progress);
    this.backdrop.update(deltaSeconds, t, flying, reduced);
    this.trail.update(t, this.height, crashed);
    this.ship.position.set(flightX(t), flightY(t, this.height));
    this.ship.rotation = -.08 - t * .3;
    const hoverTarget = !flying && !crashed && !reduced ? 1 : 0;
    this.hoverMix = reduced ? 0 : this.hoverMix + (hoverTarget - this.hoverMix) * Math.min(1, deltaSeconds * 8);
    const hoverPhase = this.timeSeconds * Math.PI * 2 / (this.theme.visuals.hoverPeriodMs / 1000);
    this.ship.y += Math.sin(hoverPhase) * this.theme.visuals.hoverAmplitudePx * this.hoverMix;
    this.ship.x += Math.sin(hoverPhase * .7) * this.hoverMix * 1.5;
    this.ship.rotation += Math.sin(hoverPhase * .8) * this.hoverMix * .018;
    this.ship.visible = !crashed;
    this.flame.visible = flying;
    this.secondFlame.visible = flying;
    this.flame.scale.x = this.flameScaleX * (1 + t * .8) * (1 + Math.sin(this.timeSeconds * 29) * (reduced ? 0 : .12));
    this.secondFlame.scale.x = this.flame.scale.x * .94;
    this.shock.visible = crashed && !reduced;
    if (crashed) { this.shock.position.copyFrom(this.ship.position); this.shock.scale.set(42 + Math.sin(this.timeSeconds) * 8); this.shock.alpha = .25; }
  }
}
