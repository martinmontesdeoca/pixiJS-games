import { Assets } from 'pixi.js';
import { z } from 'zod';
import { themeSchema } from './schema';
import type { ThemeResources } from './ThemeResources';

const schema = themeSchema.pick({ version: true, id: true, name: true, title: true, subtitle: true,
  background: true, colors: true, sound: true }).extend({ id: z.literal('orbital'), assets: z.object({ ship: themeSchema.shape.background, planet: themeSchema.shape.background, flame: themeSchema.shape.background }).strict().refine((assets) => Object.values(assets).every((path) => /\.(svg|png|webp)$/.test(path)), 'Image assets required') }).strict();
export type OrbitalTheme = ReturnType<typeof schema.parse>;

/** Orbital loads its own small manifest; slot textures and football renders stay unloaded. */
export class OrbitalThemeLoader implements ThemeResources<OrbitalTheme> {
  async catalog() { return [{ id: 'orbital', label: 'Orbital', manifest: '/themes/orbital/theme.json' }]; }
  async load(path: string): Promise<OrbitalTheme> {
    if (path !== '/themes/orbital/theme.json') throw new Error('Unknown Orbital theme');
    const response = await fetch(path, { signal: AbortSignal.timeout(7000) });
    if (!response.ok) throw new Error('Orbital theme unavailable');
    const theme = schema.parse(await response.json());
    const paths = [...new Set(Object.values(theme.assets))];
    const owned = paths.filter((asset) => !Assets.cache.has(asset));
    try { await Assets.load(paths.map((src) => ({ src, parser: src.endsWith('.svg') ? 'svg' : 'texture' }))); }
    catch (error) {
      await Assets.unload(owned.filter((asset) => Assets.cache.has(asset)));
      throw new Error('Orbital artwork unavailable', { cause: error });
    }
    return theme;
  }
  async release(theme: OrbitalTheme, retained?: OrbitalTheme): Promise<void> {
    const keep = new Set(retained ? Object.values(retained.assets) : []);
    await Promise.all(Object.values(theme.assets).filter((path) => !keep.has(path)).map((path) => Assets.unload(path)));
  }
}
