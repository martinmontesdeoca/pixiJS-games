import { Container, Sprite, Texture } from 'pixi.js';
/** Eight reusable textured puffs per horse. One scene ticker drives all emitters. */
export class RaceDust {
  readonly root = new Container();
  private readonly puffs: Sprite[];
  private sizeScale = 1;
  constructor(texture: Texture) {
    this.puffs = Array.from({ length: 8 }, () => {
      const puff = new Sprite(texture); puff.anchor.set(.5); this.root.addChild(puff); return puff;
    });
  }
  setSurface(tint: string, alpha: number, scale: number): void { this.root.tint = tint; this.root.alpha = alpha; this.sizeScale = scale; }
  update(elapsedMs: number, id: number, running: boolean, reducedMotion: boolean): void {
    this.root.visible = running && !reducedMotion;
    if (!this.root.visible) return;
    for (let index = 0; index < this.puffs.length; index++) {
      const puff = this.puffs[index]; if (!puff) continue;
      const age = ((elapsedMs + id * 73 + index * 103) % 760) / 760;
      const hoofX = index % 2 === 0 ? -37 : 25;
      puff.position.set(hoofX - age * 62, 3 - age * (10 + index % 3 * 4));
      puff.width = (16 + age * 54) * this.sizeScale; puff.height = (9 + age * 24) * this.sizeScale;
      puff.alpha = Math.sin(Math.PI * age) * .8;
      puff.rotation = (index % 3 - 1) * .15;
    }
  }
  destroy(): void { this.root.destroy({ children: true }); }
}
