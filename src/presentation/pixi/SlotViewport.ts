import type { Container } from 'pixi.js';
import type { Reel } from './Reel';

/** Taller reel windows on phones; each symbol's holder cancels the vertical stretch. */
export class SlotViewport {
  private readonly observer: ResizeObserver;
  private stretch = 0;
  constructor(host: HTMLElement, resize: (width: number, height: number) => void, world: Container, reels: readonly Reel[]) {
    const layout = (): void => {
      const stretch = matchMedia('(max-width:650px)').matches ? 1.5 : 1;
      if (stretch === this.stretch) return;
      this.stretch = stretch; resize(1000, 500 * stretch); world.scale.y = stretch;
      host.style.aspectRatio = `1000/${500 * stretch}`;
      for (const reel of reels) reel.setVerticalStretch(stretch);
    };
    this.observer = new ResizeObserver(layout); this.observer.observe(host); layout();
  }
  destroy(): void { this.observer.disconnect(); }
}
