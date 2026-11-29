import { Sprite } from 'pixi.js';
import type { LoadedPenaltyArt } from '../../themes/PenaltyArtLoader';

/** A sphere's panels turn in baked 3D while its light direction remains stable. */
export class BakedBall {
  readonly sprite = new Sprite();
  private last = '';
  constructor(private readonly art: LoadedPenaltyArt) { this.sprite.anchor.set(.5); this.show(0, art.manifest.ballRadius * 2); }
  show(spinRadians: number, diameter: number): void {
    const frames = this.art.manifest.clips['ball-roll']?.frames;
    const turns = ((spinRadians / (Math.PI * 2)) % 1 + 1) % 1;
    const name = frames?.[Math.floor(turns * frames.length)] ?? this.art.manifest.ballFrame;
    if (name !== this.last) {
      const texture = this.art.frames.get(name);
      if (!texture) throw new Error('Missing ball animation texture');
      this.sprite.texture = texture; this.last = name;
    }
    this.sprite.width = this.sprite.height = diameter;
  }
}
