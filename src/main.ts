import { gameRoute } from './application/gameNavigation';
import { element } from './presentation/ui/dom';
import { startupMessage } from './localization/startupLocale';
import { readStartupLocale } from './infrastructure/readStartupLocale';
import { localizeStartup } from './presentation/ui/localizeStartup';
import { StartupScreen } from './presentation/ui/StartupScreen';
import { AssetCredits } from './presentation/ui/AssetCredits';
import { GameViewportLayout } from './presentation/ui/GameViewportLayout';
import { StartupTransport } from './infrastructure/StartupTransport';
import { SESSION_PATHS } from '../shared/realtime';
import { prepareGame } from './bootstrap/prepareGame';
import { GameModeNavigation } from './integration/GameModeNavigation';

const route = gameRoute(location.search);
const modeNavigation = new GameModeNavigation(route);
const startupLocale = readStartupLocale();
const startupTitleKey = route.kind === 'home' ? 'startup.homeTitle' : 'startup.title';
const startupTitle = element('startup-title', HTMLElement);
startupTitle.dataset['i18n'] = startupTitleKey;
localizeStartup(startupLocale, element('startup-screen', HTMLDivElement));
const startup = new StartupScreen(() => location.reload(),
  () => modeNavigation.bridge?.ready(), () => modeNavigation.bridge?.fail(), { realtime: route.kind !== 'home' });
const credits = new AssetCredits();
const startupTransport = route.kind === 'home' ? undefined : new StartupTransport(SESSION_PATHS[route.kind]);
document.body.dataset['view'] = route.kind;
for (const [id, visible] of [['home-root', route.kind === 'home'], ['slot-root', route.kind === 'slot'],
  ['race-root', route.kind === 'racing'], ['penalty-root', route.kind === 'penalties'], ['orbital-root', route.kind === 'orbital'], ['home-toolbar', route.kind === 'home'],
  ['game-toolbar', route.kind !== 'home'], ['game-navigation', route.kind !== 'home'],
  ['penalty-wardrobe-open', route.kind === 'penalties']] as const) {
  element(id, HTMLElement).hidden = !visible;
}
// Reveal only the selected route after the document's stylesheet has loaded.
element('app-content', HTMLElement).hidden = false;

async function bootstrap(): Promise<() => void> {
  if (route.kind === 'home') return (await import('./bootstrap/home')).bootstrapHome(startup);
  // Home reads the shared wallet without constructing a renderer, game assets or an audio graph.
  const { GameShell } = await import('./bootstrap/GameShell');
  if (route.kind === 'racing') {
    return prepareGame(GameShell.createRacing(modeNavigation.bridge), import('./bootstrap/racing'), (shell, module) => module.bootstrapRacing(shell, startup, startupTransport));
  }
  if (route.kind === 'orbital') {
    return prepareGame(GameShell.createOrbital(modeNavigation.bridge), import('./bootstrap/orbital'), (shell, module) => module.bootstrapOrbital(shell, startup, startupTransport));
  }
  if (route.kind === 'penalties') {
    return prepareGame(GameShell.createPenalties(modeNavigation.bridge), import('./bootstrap/penalties'), (shell, module) => module.bootstrapPenalties(shell, startup, startupTransport));
  }
  return prepareGame(GameShell.create({ ...(route.themeId ? { themeId: route.themeId } : {}), themeStorageKey: 'slot.theme' }, modeNavigation.bridge),
    import('./bootstrap/slot'), (shell, module) => module.bootstrapSlot(shell, startup, startupTransport));
}

let cleanup: (() => void) | undefined;
let disposed = false;
const dispose = (): void => { disposed = true; cleanup?.(); cleanup = undefined; startupTransport?.destroy(); startup?.destroy(); credits.destroy(); modeNavigation.destroy(); };
void bootstrap().then((stop) => {
  if (disposed) { stop(); return; }
  cleanup = stop;
  const layout = route.kind === 'home' ? undefined : new GameViewportLayout(route.kind);
  cleanup = () => { layout?.destroy(); stop(); };
}).catch((error: unknown) => {
  startupTransport?.destroy();
  if (disposed) return;
  console.error('Page initialization failed', error);
  startup?.failed();
  const target = element(route.kind === 'racing' ? 'race-error' : route.kind === 'orbital' ? 'orbital-error' : route.kind === 'home' ? 'home-error' : route.kind === 'penalties' ? 'penalty-error' : 'error', HTMLElement);
  target.hidden = false; target.textContent = startupMessage(startupLocale, 'error.start');
  element('loading', HTMLElement).hidden = true;
});
if (import.meta.hot) import.meta.hot.dispose(dispose);
window.addEventListener('pagehide', (event) => { if (!event.persisted) dispose(); });
