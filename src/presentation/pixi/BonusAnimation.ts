import type { Container } from 'pixi.js';
import type { Theme } from '../../themes/schema';

/** Optional presentation only; has no access to round resolution or networking. */
export interface BonusAnimation {
  readonly root: Container;
  show(durationMs?: number): void;
  preview(): void;
  hide(): void;
  update(deltaMs: number, reducedMotion: boolean): void;
  applyTheme(theme: Theme): void;
  destroy(): void;
}
