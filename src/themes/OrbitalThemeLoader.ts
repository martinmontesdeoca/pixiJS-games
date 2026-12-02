import { Assets } from 'pixi.js';
import { z } from 'zod';
import { themeSchema } from './schema';
import type { ThemeResources } from './ThemeResources';

const image = themeSchema.shape.background.refine((path) => /\.(svg|png|webp)$/.test(path), 'Image asset required');
const ship = z.object({ id: z.string().regex(/^[a-z0-9-]{1,40}$/), name: z.string().min(1).max(30), src: image }).strict();
export const orbitalThemeSchema = themeSchema.pick({ version: true, id: true, name: true, title: true, subtitle: true,
  background: true, colors: true, sound: true }).extend({ version: z.literal(5), id: z.literal('orbital'),
    sound: themeSchema.shape.sound.refine((sound) => !!sound.orbital && !!sound.flightEngine && !!sound.music,
      'Orbital requires its own music, sound score and flight engine'),
    assets: z.object({ ship: image, planet: image, flame: image, space: image }).strict(),
    visuals: z.object({ shipWidth: z.number().min(100).max(200), shipHeight: z.number().min(50).max(110),
      engineX: z.number().min(-100).max(-30), engineSpacing: z.number().min(0).max(24),
      planetDiameter: z.number().min(400).max(900), starCount: z.number().int().min(12).max(96),
      speedLineCount: z.number().int().min(0).max(24), hoverAmplitudePx: z.number().min(0).max(8).default(4),
      hoverPeriodMs: z.number().min(2000).max(10000).default(4500) }).strict(),
    ships: z.array(ship).min(1).max(12),
  }).strict().refine((theme) => new Set(theme.ships.map((entry) => entry.id)).size === theme.ships.length
    && theme.ships.some((entry) => entry.src === theme.assets.ship), 'Unique ship IDs and a catalog default are required');
export type OrbitalTheme = ReturnType<typeof orbitalThemeSchema.parse>;
export type OrbitalShip = OrbitalTheme['ships'][number];
const assetPaths = (theme: OrbitalTheme): string[] => [...new Set([...Object.values(theme.assets), ...theme.ships.map((entry) => entry.src)])];

/** Orbital loads its own small manifest; slot textures and football renders stay unloaded. */
export class OrbitalThemeLoader implements ThemeResources<OrbitalTheme> {
  async catalog() { return [{ id: 'orbital', label: 'Orbital', manifest: '/themes/orbital/theme.json' }]; }
  async load(path: string): Promise<OrbitalTheme> {
    if (path !== '/themes/orbital/theme.json') throw new Error('Unknown Orbital theme');
    const response = await fetch(path, { signal: AbortSignal.timeout(7000) });
    if (!response.ok) throw new Error('Orbital theme unavailable');
    const theme = orbitalThemeSchema.parse(await response.json());
    const paths = assetPaths(theme);
    const owned = paths.filter((asset) => !Assets.cache.has(asset));
    try { await Assets.load(paths.map((src) => ({ src, parser: src.endsWith('.svg') ? 'svg' : 'texture' }))); }
    catch (error) {
      await Assets.unload(owned.filter((asset) => Assets.cache.has(asset)));
      throw new Error('Orbital artwork unavailable', { cause: error });
    }
    return theme;
  }
  async release(theme: OrbitalTheme, retained?: OrbitalTheme): Promise<void> {
    const keep = new Set(retained ? assetPaths(retained) : []);
    await Promise.all(assetPaths(theme).filter((path) => !keep.has(path)).map((path) => Assets.unload(path)));
  }
}
