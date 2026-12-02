import type { Texture } from 'pixi.js';
import { Assets } from 'pixi.js';
import { z } from 'zod';
import { themeSchema } from './schema';
import type { ThemeResources } from './ThemeResources';
import { isMessageKey } from '../localization/schema';
import type { MessageKey } from '../localization/schema';
const image = themeSchema.shape.background.refine((path) => /\.(png|webp|svg)$/.test(path));
const color = z.string().regex(/^#[a-fA-F0-9]{6}$/);
const surfaceSchema = z.object({ id: z.string().regex(/^[a-z0-9-]{1,40}$/),
  label: z.custom<MessageKey>((value) => typeof value === 'string' && isMessageKey(value)), ground: image,
  dustTint: color, dustAlpha: z.number().min(0).max(1), dustScale: z.number().min(.1).max(1.2) }).strict();
export type RaceSurface = z.infer<typeof surfaceSchema>;
export const raceThemeSchema = themeSchema.pick({ id: true, name: true, title: true, subtitle: true,
  background: true, colors: true, sound: true }).extend({ version: z.literal(3),
  sound: themeSchema.shape.sound.refine((sound) => !!sound.racing && !!sound.stadium?.start, 'Racing requires its score, crowd and start samples'),
  ground: image, dust: image, playerMarkerColor: color.default('#ff3b43'),
  defaultSurface: z.string(), surfaces: z.array(surfaceSchema).min(1).max(8),
  gates: z.object({ back: image, front: image, doors: image }).strict(),
  scenery: z.object({ standParallax: z.number().min(.2).max(.9), railTop: z.number().int().min(150).max(205) }).strict(),
  atlas: z.object({ src: image, frameWidth: z.number().int().min(64).max(512), frameHeight: z.number().int().min(64).max(512),
    columns: z.number().int().min(1).max(16), totalFrames: z.number().int().min(12).max(512),
    frames: z.number().int().min(2).max(64), idleFrame: z.number().int().min(0).max(64), pivotX: z.number().min(0).max(1), pivotY: z.number().min(0).max(1),
    logicalWidth: z.number().min(100).max(300), logicalHeight: z.number().min(100).max(250), fps: z.number().min(12).max(60) }).strict(),
  runners: z.array(z.object({ id: z.number().int().min(0).max(5), color,
    coat: z.enum(['chestnut', 'bay', 'gray', 'black', 'palomino', 'pinto']), coatColor: color, maneColor: color,
    frameOffset: z.number().int().min(0).max(511), portrait: image }).strict()).length(6),
}).strict().refine((theme) => new Set(theme.surfaces.map((surface) => surface.id)).size === theme.surfaces.length
  && theme.surfaces.some((surface) => surface.id === theme.defaultSurface && surface.ground === theme.ground), 'Invalid surface catalog or default')
  .refine((theme) => new Set(theme.runners.map((runner) => runner.id)).size === 6, 'Unique runner IDs required')
  .refine((theme) => {
    const span = Math.max(theme.atlas.frames, theme.atlas.idleFrame + 1);
    const indices = theme.runners.flatMap((runner) => Array.from({ length: span }, (_, frame) => runner.frameOffset + frame));
    return new Set(indices).size === indices.length && indices.every((frame) => frame < theme.atlas.totalFrames);
  }, 'Runner frame ranges must be disjoint and fit the atlas')
  .refine((theme) => theme.atlas.columns * theme.atlas.frameWidth <= 4096
    && Math.ceil(theme.atlas.totalFrames / theme.atlas.columns) * theme.atlas.frameHeight <= 4096, 'Racing atlas exceeds texture budget');
export type RaceTheme = z.infer<typeof raceThemeSchema>;
function artworkPaths(theme: RaceTheme): string[] {
  return [...new Set([theme.atlas.src, theme.background, theme.ground, theme.dust,
    ...Object.values(theme.gates), ...theme.runners.map((runner) => runner.portrait), ...theme.surfaces.map((surface) => surface.ground)])];
}
export class RaceThemeLoader implements ThemeResources<RaceTheme> {
  async catalog() { return [{ id: 'raceway', label: 'Royal Raceway', manifest: '/themes/raceway/theme.json' }]; }
  async load(path: string): Promise<RaceTheme> {
    if (path !== '/themes/raceway/theme.json') throw new Error('Unknown racing theme');
    const response = await fetch(path, { signal: AbortSignal.timeout(7000) });
    if (!response.ok) throw new Error('Racing theme unavailable');
    const theme = raceThemeSchema.parse(await response.json());
    const paths = artworkPaths(theme);
    const owned = paths.filter((asset) => !Assets.cache.has(asset));
    try {
      await Assets.load(paths.map((src) => ({ src, parser: 'texture' })));
      const background = Assets.get<Texture>(theme.background);
      if (background.width !== 1000 || background.height !== 620) throw new Error('Incompatible racing panorama');
      const ground = Assets.get<Texture>(theme.ground);
      if (ground.width !== 1000 || ground.height !== 370) throw new Error('Incompatible racing ground');
      for (const surface of theme.surfaces) {
        const texture = Assets.get<Texture>(surface.ground);
        if (texture.width !== 1000 || texture.height !== 370) throw new Error(`Incompatible racing surface: ${surface.id}`);
      }
      const atlas = Assets.get<Texture>(theme.atlas.src), spec = theme.atlas;
      const rows = Math.ceil(spec.totalFrames / spec.columns);
      if (atlas.width !== spec.columns * spec.frameWidth || atlas.height !== rows * spec.frameHeight || atlas.width > 4096 || atlas.height > 4096)
        throw new Error('Racing atlas dimensions disagree with manifest');
      for (const runner of theme.runners) {
        const portrait = Assets.get<Texture>(runner.portrait);
        if (portrait.width !== spec.frameWidth * 2 || portrait.height !== spec.frameHeight * 2)
          throw new Error('Incompatible runner portrait');
      }
      for (const [part, path] of Object.entries(theme.gates)) {
        const texture = Assets.get<Texture>(path);
        const width = part === 'doors' ? 1536 : 384, height = part === 'doors' ? 640 : 320;
        if (texture.width !== width || texture.height !== height) throw new Error('Incompatible starting-stall artwork');
      }
    }
    catch (error) {
      await Assets.unload(owned.filter((asset) => Assets.cache.has(asset)));
      throw new Error('Racing artwork unavailable', { cause: error });
    }
    return theme;
  }
  async release(theme: RaceTheme, retained?: RaceTheme): Promise<void> {
    const keep = new Set(retained ? artworkPaths(retained) : []);
    await Promise.all(artworkPaths(theme).filter((path) => !keep.has(path)).map((path) => Assets.unload(path)));
  }
}
