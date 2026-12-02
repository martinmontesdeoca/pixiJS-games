import { Container, Graphics } from 'pixi.js';

/** One reusable, filter-free indicator follows the selected horse, independently of rank. */
export class RacePlayerMarker {
  readonly root = new Container();
  private readonly arrow: Graphics;
  constructor(color: string) {
    this.root.label = 'player-horse-marker';
    this.arrow = new Graphics().poly([15, -95, 35, -95, 25, -79]).fill(color)
      .stroke({ color: '#10291f', width: 3, join: 'round' });
    this.root.addChild(this.arrow); this.root.visible = false;
  }
  update(x: number, y: number, visible: boolean, elapsedMs: number, reducedMotion: boolean): void {
    this.root.position.set(x, y); this.root.visible = visible;
    this.arrow.y = reducedMotion ? 0 : Math.sin(elapsedMs / 250) * 2;
  }
}
