import { Sprite } from 'pixi.js';
import type { LoadedPenaltyArt } from '../../themes/PenaltyArtLoader';
import type { ArtClip, KitColors } from '../../themes/penaltyArt';
import { clipFrame } from '../../application/penalties/penaltyTimeline';
import { createKitShader } from './kitShader';

/** Trimmed sprites keep the filter bounded to the visible athlete, never the stadium. */
export class BakedActor {
  readonly sprite = new Sprite();
  private readonly kit = createKitShader();
  private last = '';
  private baseX = 0;
  private baseY = 0;
  constructor(private readonly art: LoadedPenaltyArt) { this.sprite.filters = [this.kit.filter]; }
  colors(colors: KitColors): void { this.kit.set(colors); }
  show(clip: ArtClip, elapsedMs: number, mirror = false): void {
    const name = clip.frames[clipFrame(elapsedMs, clip.fps, clip.frames.length, clip.loop)];
    if (!name || this.last === `${name}:${mirror}`) return;
    const frame = this.art.manifest.frames[name], texture = this.art.frames.get(name);
    if (!frame || !texture) throw new Error('Missing baked animation frame');
    this.sprite.texture = texture;
    this.sprite.scale.set(mirror ? -1 : 1, 1);
    this.baseX = mirror ? this.art.manifest.width - frame.offset.x : frame.offset.x; this.baseY = frame.offset.y;
    this.sprite.position.set(this.baseX, this.baseY);
    this.last = `${name}:${mirror}`;
  }
  offset(x: number, y: number): void { this.sprite.position.set(this.baseX + x, this.baseY + y); }
  destroy(): void { this.sprite.filters = []; this.kit.filter.destroy(); }
}
