import { Container, Graphics } from 'pixi.js';
import { flightX, flightY } from './flightPath';

/** A continuous curve made from prebuilt segments: frames transform geometry instead of rebuilding it. */
export class FlightTrail {
  readonly root = new Container();
  private readonly segments: Graphics[] = [];
  private readonly origin: Graphics;
  private lastTravel = -1;
  private height = 0;
  constructor(private readonly color: string, private readonly crashColor: string) {
    this.origin = new Graphics().circle(0, 0, 5).fill('#ffffff').circle(0, 0, 12).stroke({ color: '#ffffff', alpha: .35, width: 1 });
    this.root.addChild(this.origin);
    for (let i = 0; i < 48; i++) {
      const segment = new Graphics().rect(0, -.5, 1, 1).fill('#ffffff');
      this.segments.push(segment); this.root.addChild(segment);
    }
  }
  update(travel: number, height: number, crashed: boolean): void {
    this.root.tint = crashed ? this.crashColor : this.color;
    const quantized = Math.round(travel * 1000) / 1000;
    if (quantized === this.lastTravel && height === this.height) return;
    this.lastTravel = quantized; this.height = height;
    this.origin.position.set(flightX(0), flightY(0, height));
    for (let i = 0; i < this.segments.length; i++) {
      const segment = this.segments[i]; if (!segment) continue;
      const from = quantized * i / this.segments.length, to = quantized * (i + 1) / this.segments.length;
      const x = flightX(from), y = flightY(from, height), dx = flightX(to) - x, dy = flightY(to, height) - y;
      segment.visible = quantized > 0;
      segment.position.set(x, y); segment.rotation = Math.atan2(dy, dx);
      segment.scale.set(Math.hypot(dx, dy) + .5, 3); segment.alpha = .35 + i / this.segments.length * .6;
    }
  }
}
