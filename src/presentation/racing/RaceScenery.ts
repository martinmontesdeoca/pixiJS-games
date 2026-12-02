import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import { sceneryTiles } from './raceWorld';
interface Layer { readonly factor: number; texture: Texture; readonly sprites: readonly Sprite[] }
/** The complete world passes the tracking camera; foreground and distant stands have distinct depth. */
export class RaceScenery {
  readonly root = new Container();
  readonly foreground = new Container();
  private readonly layers: Layer[];
  private readonly ground: Layer;
  constructor(background: Texture, ground: Texture, standFactor: number, railTop: number) {
    const distant = this.layer(background, 0, railTop, standFactor), rail = this.layer(background, railTop, 210 - railTop, 1);
    this.ground = this.layer(ground, 0, 370, 1, this.root, 210);
    this.layers = [distant, rail, this.ground, this.layer(background, 580, 40, 1),
      this.layer(background, railTop, 210 - railTop, 1, this.foreground, 574)];
    this.update(0);
  }
  update(cameraX: number): void {
    for (const layer of this.layers) {
      const tiles = sceneryTiles(cameraX, layer.factor, 1000);
      layer.sprites.forEach((sprite, index) => {
        const tile = tiles[index]; if (!tile) return;
        sprite.scale.x = tile.mirrored ? -1 : 1;
        sprite.x = tile.x + (tile.mirrored ? 1000 : 0);
      });
    }
  }
  resize(height: number): void {
    for (const sprite of this.ground.sprites) sprite.height = height - 250;
    for (const sprite of this.layers[3]?.sprites ?? []) sprite.y = height - 40;
    for (const sprite of this.layers[4]?.sprites ?? []) sprite.y = height - 46;
  }
  destroy(): void { this.layers.forEach((layer) => layer.texture.destroy()); }
  setGround(source: Texture): void {
    const previous = this.ground.texture;
    if (source.source === previous.source) return;
    const next = new Texture({ source: source.source, frame: new Rectangle(0, 0, 1000, 370) });
    for (const sprite of this.ground.sprites) sprite.texture = next;
    this.ground.texture = next; previous.destroy();
  }
  private layer(background: Texture, y: number, height: number, factor: number, parent = this.root, targetY = y): Layer {
    const texture = new Texture({ source: background.source, frame: new Rectangle(0, y, 1000, height) });
    const sprites = Array.from({ length: 3 }, () => {
      const sprite = new Sprite(texture); sprite.y = targetY; parent.addChild(sprite); return sprite;
    });
    return { factor, texture, sprites };
  }
}
