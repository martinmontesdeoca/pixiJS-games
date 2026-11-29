import { localeCatalogSchema, localePackSchema } from './schema';
import type { LocaleEntry, LocalePack } from './schema';

export class LocaleLoader {
  constructor(private readonly transport: typeof fetch = (input, init) => fetch(input, init)) {}
  async catalog() { return localeCatalogSchema.parse(await this.read('/locales/index.json')); }
  async load(entry: LocaleEntry): Promise<LocalePack> {
    if (!/^\/locales\/[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*\.json$/.test(entry.path)) throw new Error('Invalid locale path');
    const pack = localePackSchema.parse(await this.read(entry.path));
    if (pack.code !== entry.code) throw new Error('Locale identifier mismatch');
    return pack;
  }
  private async read(path: string): Promise<unknown> {
    const response = await this.transport(path, { signal: AbortSignal.timeout(7000), credentials: 'same-origin' });
    if (!response.ok) throw new Error('Locale resource unavailable');
    const text = await response.text();
    if (text.length > 200_000) throw new Error('Locale resource too large');
    return JSON.parse(text) as unknown;
  }
}
