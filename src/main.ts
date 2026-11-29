import './style.css';
import './presentation/ui/controls.css';
import './presentation/ui/ambient.css';
import './presentation/ui/audio.css';
import './presentation/penalties/penalties.css';
import './presentation/home/home.css';
import { gameRoute } from './application/gameNavigation';
import { element } from './presentation/ui/dom';
import { Localizer } from './localization/Localizer';

const route = gameRoute(location.search);
document.body.dataset['view'] = route.kind;
for (const [id, visible] of [['home-root', route.kind === 'home'], ['slot-root', route.kind === 'slot'],
  ['penalty-root', route.kind === 'penalties'], ['home-toolbar', route.kind === 'home'],
  ['game-toolbar', route.kind !== 'home'], ['game-navigation', route.kind !== 'home']] as const) {
  element(id, HTMLElement).hidden = !visible;
}

async function bootstrap(): Promise<() => void> {
  if (route.kind === 'home') return (await import('./bootstrap/home')).bootstrapHome();
  // No renderer, game assets, audio graph or session is constructed for the Home.
  const { GameShell } = await import('./bootstrap/GameShell');
  if (route.kind === 'penalties') {
    const shell = await GameShell.createPenalties();
    try { return await (await import('./bootstrap/penalties')).bootstrapPenalties(shell); }
    catch (error) { shell.destroy(); throw error; }
  }
  const shell = await GameShell.create({ ...(route.themeId ? { themeId: route.themeId } : {}), themeStorageKey: 'slot.theme' });
  try { return await (await import('./bootstrap/slot')).bootstrapSlot(shell); }
  catch (error) { shell.destroy(); throw error; }
}

let cleanup: (() => void) | undefined;
let disposed = false;
const dispose = (): void => { disposed = true; cleanup?.(); cleanup = undefined; };
void bootstrap().then((stop) => { if (disposed) stop(); else cleanup = stop; }).catch((error: unknown) => {
  if (disposed) return;
  console.error('Page initialization failed', error);
  const target = element(route.kind === 'home' ? 'home-error' : route.kind === 'penalties' ? 'penalty-error' : 'error', HTMLElement);
  target.hidden = false; target.textContent = new Localizer().t('error.start');
  element('loading', HTMLElement).hidden = true;
});
if (import.meta.hot) import.meta.hot.dispose(dispose);
window.addEventListener('pagehide', (event) => { if (!event.persisted) dispose(); });
