import { Container, Graphics, Rectangle, Texture, TilingSprite } from 'pixi.js';
import type { CrowdArt } from '../../themes/penaltyArt';

/** Reuse the stadium's upper band for extra seating tiers; no new artwork or filter. */
export class PenaltyStandExtension {
  readonly root = new Container();
  private readonly seating: TilingSprite;
  private readonly base = new Graphics().rect(0, 0, 1, 1).fill('#27342f');
  private readonly texture: Texture;
  constructor(source: Texture, width: number, goalTop: number, crowd?: CrowdArt) {
    const frame = crowd?.idle;
    const band = frame ? new Rectangle(frame.x, frame.y + Math.floor(frame.height * .42), frame.width, Math.floor(frame.height * .5))
      : new Rectangle(0, 0, source.width, Math.max(1, Math.floor(goalTop / width * source.width)));
    this.texture = new Texture({ source: source.source,
      frame: band });
    this.seating = new TilingSprite({ texture: this.texture, width, height: 1 });
    this.base.width = width; this.seating.tint = '#aebbb1'; this.root.addChild(this.base, this.seating);
    this.root.label = 'portrait-stadium-extension'; this.root.visible = false;
    this.seating.tileScale.set(width / band.width);
  }
  resize(height: number): void {
    this.root.visible = height > 0; this.base.height = Math.max(1, height); this.seating.height = Math.max(1, height);
    this.seating.tilePosition.y = height % (this.texture.height * this.seating.tileScale.y);
  }
  destroy(): void { this.texture.destroy(false); }
}
