import { Rectangle, Texture } from 'pixi.js';
import type { RaceTheme } from '../../themes/RaceThemeLoader';

/** One identity catalog for gates, racing, photo-finish and victory. Owns only atlas views. */
export class RaceRunnerArt {
  private readonly frames = new Map<number, readonly Texture[]>();
  constructor(theme: RaceTheme, atlas: Texture, private readonly portraits: ReadonlyMap<number, Texture>) {
    const spec = theme.atlas;
    const span = Math.max(spec.frames, spec.idleFrame + 1);
    for (const runner of theme.runners) {
      if (!portraits.has(runner.id)) throw new Error(`Missing portrait for runner ${runner.id}`);
      const frames = Array.from({ length: span }, (_, localFrame) => {
        const index = runner.frameOffset + localFrame;
        return new Texture({ source: atlas.source, frame: new Rectangle(
          index % spec.columns * spec.frameWidth, Math.floor(index / spec.columns) * spec.frameHeight,
          spec.frameWidth, spec.frameHeight) });
      });
      this.frames.set(runner.id, frames);
    }
  }
  frame(runnerId: number, localFrame: number): Texture {
    const frame = this.frames.get(runnerId)?.[localFrame];
    if (!frame) throw new Error(`Unknown runner frame: ${runnerId}/${localFrame}`);
    return frame;
  }
  portrait(runnerId: number): Texture {
    const portrait = this.portraits.get(runnerId);
    if (!portrait) throw new Error(`Unknown runner portrait: ${runnerId}`);
    return portrait;
  }
  destroy(): void {
    for (const frames of this.frames.values()) for (const frame of frames) frame.destroy();
    this.frames.clear();
  }
}
