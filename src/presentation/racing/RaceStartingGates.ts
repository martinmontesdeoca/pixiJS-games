import { Assets, Container, Rectangle, Sprite, Text, Texture } from 'pixi.js';
import type { RaceTheme } from '../../themes/RaceThemeLoader';
/** Original Cycles-baked stall frame and spring doors; shared textures for all six bays. */
export class RaceStartingGates {
  readonly back = new Container();
  readonly front = new Container();
  private readonly doors: Sprite[] = [];
  private readonly doorFrames: Texture[] = [];
  private readonly rows: { back: Sprite; front: Sprite; door: Sprite; number: Text }[] = [];
  constructor(theme: RaceTheme) {
    const source = Assets.get<Texture>(theme.gates.doors).source;
    for (let index = 0; index < 8; index++) this.doorFrames.push(new Texture({ source,
      frame: new Rectangle(index % 4 * 384, Math.floor(index / 4) * 320, 384, 320) }));
    const part = (texture: Texture, y: number): Sprite => {
      const sprite = new Sprite(texture); sprite.anchor.set(theme.atlas.pivotX, theme.atlas.pivotY);
      sprite.width = theme.atlas.logicalWidth; sprite.height = theme.atlas.logicalHeight; sprite.y = y; return sprite;
    };
    for (let id = 0; id < 6; id++) {
      const y = 258 + id * 58;
      const back = part(Assets.get<Texture>(theme.gates.back), y), front = part(Assets.get<Texture>(theme.gates.front), y);
      this.back.addChild(back); this.front.addChild(front);
      const door = part(this.doorFrames[0] ?? Texture.EMPTY, y); this.front.addChild(door); this.doors.push(door);
      const number = new Text({ text: String(id + 1), style: { fontFamily: 'Arial', fontSize: 12, fontWeight: 'bold', fill: '#ffedc0',
        stroke: { color: '#153a28', width: 4 } } });
      number.position.set(-83, y - 68); this.front.addChild(number);
      this.rows.push({ back, front, door, number });
    }
  }
  resize(height: number): void {
    this.rows.forEach((row, id) => {
      const y = 258 + id * (58 + (height - 620) / 5);
      row.back.y = y; row.front.y = y; row.door.y = y; row.number.y = y - 68;
    });
  }
  update(worldX: number, openness: number, visible: boolean): void {
    this.back.x = worldX; this.front.x = worldX; this.back.visible = visible; this.front.visible = visible;
    const frame = Math.min(7, Math.max(0, Math.round(openness * 7)));
    this.doors.forEach((door) => { door.texture = this.doorFrames[frame] ?? Texture.EMPTY; });
  }
  destroy(): void { this.doorFrames.forEach((frame) => frame.destroy()); }
}
