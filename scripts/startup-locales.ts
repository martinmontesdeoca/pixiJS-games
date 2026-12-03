import { readFile } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import type { Plugin } from 'vite';
import { localeCatalogSchema, localePackSchema } from '../src/localization/schema.ts';
import { STARTUP_MESSAGE_KEYS } from '../src/localization/startupLocale.ts';
import type { StartupLocales } from '../src/localization/startupLocale.ts';

const MODULE_ID = 'virtual:startup-locales';
const RESOLVED_ID = '\0' + MODULE_ID;
async function readJson(path: string): Promise<unknown> { return JSON.parse(await readFile(path, 'utf8')) as unknown; }

/** Extract a small subset; adding a language still requires only catalog/dictionary data. */
export async function readStartupLocales(publicDirectory: string): Promise<StartupLocales> {
  const catalog = localeCatalogSchema.parse(await readJson(join(publicDirectory, 'locales/index.json')));
  const languages = await Promise.all(catalog.languages.map(async (entry) => {
    const pack = localePackSchema.parse(await readJson(join(publicDirectory, entry.path.slice(1))));
    if (pack.code !== entry.code) throw new Error('Startup locale identifier mismatch');
    const messages = Object.fromEntries(STARTUP_MESSAGE_KEYS.map((key) => {
      const message = pack.messages[key];
      if (message === undefined) throw new Error(`Missing startup message: ${key}`);
      return [key, message];
    }));
    return { code: pack.code, direction: pack.direction, messages };
  }));
  return { default: catalog.default, languages };
}

export function startupLocales(): Plugin {
  let publicDirectory = '';
  return {
    name: 'startup-locale-subset',
    configResolved(config) { publicDirectory = config.publicDir; },
    resolveId(id) { return id === MODULE_ID ? RESOLVED_ID : null; },
    async load(id) {
      if (id !== RESOLVED_ID) return null;
      return `export default ${JSON.stringify(await readStartupLocales(publicDirectory))};`;
    },
    handleHotUpdate(context) {
      if (!resolve(context.file).startsWith(resolve(publicDirectory, 'locales') + sep)) return;
      const module = context.server.moduleGraph.getModuleById(RESOLVED_ID);
      if (module) context.server.moduleGraph.invalidateModule(module);
      context.server.ws.send({ type: 'full-reload' });
      return [];
    },
  };
}
