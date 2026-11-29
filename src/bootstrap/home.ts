import { HomePage } from '../presentation/home/HomePage';
import { gameCatalogSchema } from '../themes/gameCatalog';
import { themeIndexSchema } from '../themes/schema';
import { PlayerPreferences } from '../infrastructure/PlayerPreferences';
import { Localizer } from '../localization/Localizer';
import { LocaleLoader } from '../localization/LocaleLoader';
import { localizeDom } from '../presentation/ui/localizeDom';

export async function bootstrapHome(): Promise<() => void> {
  const preferences = new PlayerPreferences({ getItem: (key) => localStorage.getItem(key), setItem: (key, value) => localStorage.setItem(key, value) });
  let settings = preferences.read();
  const loader = new LocaleLoader();
  const [locales, gamesResponse, themesResponse] = await Promise.all([loader.catalog(),
    fetch('/games.json', { signal: AbortSignal.timeout(7000) }), fetch('/themes/index.json', { signal: AbortSignal.timeout(7000) })]);
  if (!gamesResponse.ok || !themesResponse.ok) throw new Error('Game catalog unavailable');
  const catalog = gameCatalogSchema.parse(await gamesResponse.json());
  const themes = themeIndexSchema.parse(await themesResponse.json());
  if (catalog.games.some((game) => game.kind === 'slot' && !themes.some((theme) => theme.id === game.themeId))) throw new Error('Unknown game theme');
  const entry = locales.languages.find((language) => language.code === settings.language)
    ?? locales.languages.find((language) => language.code === locales.default);
  if (!entry) throw new Error('Missing home language');
  const i18n = new Localizer(await loader.load(entry)); localizeDom(i18n);
  let disposed = false, busy = false;
  const view = new HomePage(catalog.games, i18n, locales.languages, (code) => { void changeLanguage(code); });
  async function changeLanguage(code: string): Promise<void> {
    const next = locales.languages.find((language) => language.code === code); if (!next || disposed || busy) return;
    busy = true; view.setBusy(true);
    try {
      const pack = await loader.load(next); if (disposed) return;
      i18n.activate(pack); localizeDom(i18n); settings = { ...settings, language: code }; preferences.save(settings);
    } catch { if (!disposed) view.showError(i18n.t('error.language')); }
    finally { if (!disposed) { view.render(); view.setBusy(false); } busy = false; }
  }
  return () => { disposed = true; view.destroy(); };
}
