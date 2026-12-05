import { gameRoute } from '../application/gameNavigation';
import { LocaleLoader } from '../localization/LocaleLoader';
import { Localizer } from '../localization/Localizer';
import { PlayerPreferences } from '../infrastructure/PlayerPreferences';
import { localizeDom } from '../presentation/ui/localizeDom';
import { element } from '../presentation/ui/dom';
import { HostPage } from './HostPage';
import { readStartupLocale } from '../infrastructure/readStartupLocale';
import { localizeStartup } from '../presentation/ui/localizeStartup';
import { startupMessage } from '../localization/startupLocale';
import { COIN_FLIP_DEMO_ORIGIN } from '../../shared/securityPolicy';

const loader = new LocaleLoader();
const startupLocale = readStartupLocale();
localizeStartup(startupLocale, document);
document.documentElement.removeAttribute('data-startup-locale-pending');
document.title = `VAULT GAMES · ${startupMessage(startupLocale, 'integration.title')}`;
let page: HostPage | undefined, externalFrame: HTMLIFrameElement | undefined, disposed = false;

function openCoinFlip(): void {
  document.body.dataset['integration'] = 'coin-flip';
  document.title = 'VAULT GAMES · Coin Flip';
  element('host-title', HTMLElement).textContent = 'Coin Flip';
  element('host-direct', HTMLAnchorElement).href = COIN_FLIP_DEMO_ORIGIN;
  for (const id of ['host-mute', 'host-language', 'host-status', 'host-diagnostics']) {
    element(id, HTMLElement).hidden = true;
  }
  externalFrame = element('host-game', HTMLIFrameElement);
  externalFrame.title = 'Coin Flip';
  externalFrame.src = COIN_FLIP_DEMO_ORIGIN;
}

async function start(): Promise<void> {
  if (new URLSearchParams(location.search).get('game') === 'coin-flip') {
    openCoinFlip();
    return;
  }
  const preferences = new PlayerPreferences(localStorage), settings = preferences.read();
  const catalog = await loader.catalog();
  const language = catalog.languages.find((entry) => entry.code === settings.language)
    ?? catalog.languages.find((entry) => entry.code === catalog.default);
  if (!language) throw new Error('Missing host locale');
  const i18n = new Localizer(await loader.load(language));
  if (disposed) return;
  localizeDom(i18n); document.title = `VAULT GAMES · ${i18n.t('integration.title')}`;
  const requested = gameRoute(location.search), route = requested.kind === 'home' ? { kind: 'slot' as const, themeId: 'neon-vault' } : requested;
  page = new HostPage(route, i18n, catalog.languages, async (code) => {
    const entry = catalog.languages.find((item) => item.code === code);
    if (!entry || disposed) return;
    const pack = await loader.load(entry);
    if (!disposed) { i18n.activate(pack); localizeDom(i18n); document.title = `VAULT GAMES · ${i18n.t('integration.title')}`; }
  });
}
void start().catch(() => { if (!disposed) element('host-status', HTMLElement).textContent = startupMessage(startupLocale, 'integration.error'); });
const stop = (): void => {
  disposed = true;
  page?.destroy();
  externalFrame?.removeAttribute('src');
};
window.addEventListener('pagehide', (event) => { if (!event.persisted) stop(); });
if (import.meta.hot) import.meta.hot.dispose(stop);
