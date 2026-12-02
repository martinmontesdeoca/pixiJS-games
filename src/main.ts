import { gameRoute } from './application/gameNavigation';
import { element } from './presentation/ui/dom';
import { Localizer } from './localization/Localizer';
import { StartupScreen } from './presentation/ui/StartupScreen';
import { AssetCredits } from './presentation/ui/AssetCredits';
import { MobileGameLayout } from './presentation/ui/MobileGameLayout';

const route = gameRoute(location.search);
const startup = route.kind === 'home' ? undefined : new StartupScreen(() => location.reload());
const credits = new AssetCredits();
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
  if (route.kind === 'home') return (await import('./bootstrap/home')).bootstrapHome();
  // No renderer, game assets, audio graph or session is constructed for the Home.
  const { GameShell } = await import('./bootstrap/GameShell');
  if (route.kind === 'racing') {
    const shell = await GameShell.createRacing();
    try { return await (await import('./bootstrap/racing')).bootstrapRacing(shell, startup); }
    catch (error) { shell.destroy(); throw error; }
  }
  if (route.kind === 'orbital') {
    const shell = await GameShell.createOrbital();
    try { return await (await import('./bootstrap/orbital')).bootstrapOrbital(shell, startup); }
    catch (error) { shell.destroy(); throw error; }
  }
  if (route.kind === 'penalties') {
    const shell = await GameShell.createPenalties();
    try { return await (await import('./bootstrap/penalties')).bootstrapPenalties(shell, startup); }
    catch (error) { shell.destroy(); throw error; }
  }
  const shell = await GameShell.create({ ...(route.themeId ? { themeId: route.themeId } : {}), themeStorageKey: 'slot.theme' });
  try { return await (await import('./bootstrap/slot')).bootstrapSlot(shell, startup); }
  catch (error) { shell.destroy(); throw error; }
}

let cleanup: (() => void) | undefined;
let disposed = false;
const dispose = (): void => { disposed = true; cleanup?.(); cleanup = undefined; startup?.destroy(); credits.destroy(); };
void bootstrap().then((stop) => {
  if (disposed) { stop(); return; }
  cleanup = stop;
  const layout = route.kind === 'home' ? undefined : new MobileGameLayout(route.kind);
  cleanup = () => { layout?.destroy(); stop(); };
}).catch((error: unknown) => {
  if (disposed) return;
  console.error('Page initialization failed', error);
  startup?.failed();
  const target = element(route.kind === 'racing' ? 'race-error' : route.kind === 'orbital' ? 'orbital-error' : route.kind === 'home' ? 'home-error' : route.kind === 'penalties' ? 'penalty-error' : 'error', HTMLElement);
  target.hidden = false; target.textContent = new Localizer().t('error.start');
  element('loading', HTMLElement).hidden = true;
});
if (import.meta.hot) import.meta.hot.dispose(dispose);
window.addEventListener('pagehide', (event) => { if (!event.persisted) dispose(); });
