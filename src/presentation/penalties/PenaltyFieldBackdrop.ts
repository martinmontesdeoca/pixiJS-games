import { Container, Rectangle, Sprite, Texture } from 'pixi.js';

/** Extend only the lower pitch on portrait screens; stands and goal keep their proportions. */
export class PenaltyFieldBackdrop {
  readonly root = new Container();
  private readonly field: Sprite;
  private readonly textures: readonly Texture[];
  constructor(texture: Texture, width: number, private readonly splitY: number) {
    const splitPixels = Math.round(splitY / width * texture.width);
    const top = new Texture({ source: texture.source, frame: new Rectangle(0, 0, texture.width, splitPixels) });
    const bottom = new Texture({ source: texture.source, frame: new Rectangle(0, splitPixels, texture.width, texture.height - splitPixels) });
    this.textures = [top, bottom];
    const stands = new Sprite(top); stands.width = width; stands.height = splitY;
    this.field = new Sprite(bottom); this.field.width = width; this.field.y = splitY;
    this.root.addChild(stands, this.field);
  }
  resize(height: number): void { this.field.height = Math.max(1, height - this.splitY); }
  destroy(): void { for (const texture of this.textures) texture.destroy(false); }
}
