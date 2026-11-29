import { Assets } from 'pixi.js';
import { themeAssetPaths, themeBackgroundPaths, themeIndexSchema, themeSchema } from './schema';
import type { Theme } from './schema';

export class ThemeLoader {
  async catalog() {
    const response = await fetch('/themes/index.json');
    if (!response.ok) throw new Error('No se pudo cargar el catálogo de temas.');
    return themeIndexSchema.parse(await response.json());
  }

  async load(path: string): Promise<Theme> {
    if (!/^\/themes\/[a-z0-9-]+\/theme\.json$/.test(path)) throw new Error('Ruta de tema inválida.');
    const response = await fetch(path);
    if (!response.ok) throw new Error('No se pudo cargar el tema.');
    const theme = themeSchema.parse(await response.json());
    await Assets.load(themeAssetPaths(theme));
    // At most four background images; verify every declared layer before committing.
    await Promise.all(themeBackgroundPaths(theme).map((path) => new Promise<void>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('El fondo del tema no está disponible.'));
      image.src = path;
    })));
    return theme;
  }

  async release(theme: Theme, retained?: Theme): Promise<void> {
    const keep = new Set(retained ? themeAssetPaths(retained) : []);
    await Assets.unload(themeAssetPaths(theme).filter((path) => !keep.has(path)));
  }
}
