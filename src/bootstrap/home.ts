import { HomePage } from '../presentation/home/HomePage';
import { gameCatalogSchema } from '../themes/gameCatalog';
import { themeIndexSchema } from '../themes/schema';
import { PlayerPreferences } from '../infrastructure/PlayerPreferences';
import { Localizer } from '../localization/Localizer';
import { LocaleLoader } from '../localization/LocaleLoader';
import { localizeDom } from '../presentation/ui/localizeDom';
import { HomeWallet } from '../application/HomeWallet';
import { HttpGameClient } from '../infrastructure/HttpGameClient';
import type { StartupObserver } from '../application/StartupObserver';

export async function bootstrapHome(startup?: Pick<StartupObserver, 'sessionReady' | 'failed'>): Promise<() => void> {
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
  const events = new AbortController();
  const wallet = new HomeWallet(new HttpGameClient(), (state) => {
    view.setWallet(state);
    if (state.status === 'ready') startup?.sessionReady();
    else if (state.status === 'unavailable') startup?.failed();
  });
  const refreshWallet = (): void => { if (!document.hidden) void wallet.refresh(); };
  refreshWallet();
  document.addEventListener('visibilitychange', refreshWallet, { signal: events.signal });
  window.addEventListener('pageshow', refreshWallet, { signal: events.signal });
  async function changeLanguage(code: string): Promise<void> {
    const next = locales.languages.find((language) => language.code === code); if (!next || disposed || busy) return;
    busy = true; view.setBusy(true);
    try {
      const pack = await loader.load(next); if (disposed) return;
      i18n.activate(pack); localizeDom(i18n); settings = { ...settings, language: code }; preferences.save(settings);
    } catch { if (!disposed) view.showError(i18n.t('error.language')); }
    finally { if (!disposed) { view.render(); view.setBusy(false); } busy = false; }
  }
  return () => { disposed = true; events.abort(); wallet.destroy(); view.destroy(); };
}
