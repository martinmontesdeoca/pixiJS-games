import type { Container } from 'pixi.js';
import type { Theme } from '../../themes/schema';

export interface ReelStartAnimation {
  readonly root: Container;
  play(): void;
  cancel(): void;
  update(deltaMs: number, reducedMotion: boolean): void;
  applyTheme(theme: Theme): void;
  destroy(): void;
}
