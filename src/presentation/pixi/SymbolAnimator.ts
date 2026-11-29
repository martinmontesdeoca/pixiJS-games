import type { Sprite } from 'pixi.js';
import type { Theme } from '../../themes/schema';

export function animateSymbol(sprite: Sprite, definition: Theme['symbols']['gem'], timeSeconds: number, seed: number, winning: boolean, reducedMotion: boolean): void {
  const motion = definition.motion;
  const base = 122 * definition.scale / Math.max(sprite.texture.width, sprite.texture.height);
  const intensity = reducedMotion ? 0 : winning ? 1 : 0.16;
  const time = timeSeconds * motion.speed + seed;
  const wave = Math.sin(time);
  const amplitude = motion.amplitude * intensity;
  let sx = 1;
  let sy = 1;
  sprite.rotation = 0;
  switch (motion.kind) {
    case 'float': sprite.y += wave * amplitude; sx = sy = 1 + Math.sin(time * 1.5) * 0.05 * intensity; break;
    case 'orbit': sprite.x += Math.cos(time) * amplitude; sprite.y += wave * amplitude * 0.65; sprite.rotation = wave * 0.12 * intensity; break;
    case 'electric': sprite.x += Math.sin(time * 13) * amplitude * 0.5; sx = 1 + Math.sin(time * 7) * 0.09 * intensity; sy = 1 - Math.sin(time * 7) * 0.06 * intensity; break;
    case 'prism': sprite.rotation = wave * 0.15 * intensity; sx = 1 - (1 - Math.cos(time)) * 0.12 * intensity; sprite.y += Math.cos(time * 2) * amplitude * 0.4; break;
    case 'royal': sprite.y += wave * amplitude; sprite.rotation = Math.sin(time * 0.5) * 0.07 * intensity; sx = sy = 1 + (wave + 1) * 0.025 * intensity; break;
    case 'portal': sx = sy = 1 + wave * 0.09 * intensity; sprite.rotation = Math.sin(time * 0.7) * 0.06 * intensity; break;
  }
  sprite.scale.set(base * sx, base * sy);
}
