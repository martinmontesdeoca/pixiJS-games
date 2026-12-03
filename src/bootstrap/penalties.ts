import 'pixi.js/unsafe-eval';
import type { GameShell } from './GameShell';
import type { PenaltyTheme } from '../themes/penaltyTheme';
import { PenaltyController } from '../application/penalties/PenaltyController';
import { HttpPenaltyClient } from '../infrastructure/HttpPenaltyClient';
import { PenaltyIntentStore } from '../infrastructure/PenaltyIntentStore';
import { RealtimeClient } from '../infrastructure/RealtimeClient';
import { PenaltyScene } from '../presentation/penalties/PenaltyScene';
import { PenaltyUi } from '../presentation/penalties/PenaltyUi';
import { element } from '../presentation/ui/dom';
import { PenaltyAppearanceStore } from '../infrastructure/PenaltyAppearanceStore';
import { kitCatalogSchema } from '../presentation/penalties/PenaltyWardrobe';
import { PenaltyArtLoader } from '../themes/PenaltyArtLoader';
import type { LoadedPenaltyArt } from '../themes/PenaltyArtLoader';
import type { PenaltyStyle } from '../themes/penaltyArt';
import { BakedPenaltyVisual } from '../presentation/penalties/BakedPenaltyVisual';
import type { PenaltyVisual } from '../presentation/penalties/PenaltyVisual';
import { penaltyAimZone } from '../../shared/penalties';
import type { StartupObserver } from '../application/StartupObserver';
import type { StartupTransport } from '../infrastructure/StartupTransport';

export async function bootstrapPenalties(shell: GameShell<PenaltyTheme>, startup?: StartupObserver, startupTransport?: StartupTransport): Promise<() => void> {
  const { sound, i18n } = shell;
  sound.setMode('penalties');
  const kitResponse = await fetch('/themes/football-kits.json');
  if (!kitResponse.ok) throw new Error('Uniform catalog unavailable');
  const kits = kitCatalogSchema.parse(await kitResponse.json());
  const artLoader = new PenaltyArtLoader(), styles = await artLoader.catalog();
  const defaultStyle = styles[0];
  if (!defaultStyle) throw new Error('Empty penalty style catalog');
  const preferences = new PenaltyAppearanceStore({ getItem: (key) => localStorage.getItem(key), setItem: (key, value) => localStorage.setItem(key, value) });
  let appearance = preferences.read({ version: 1, style: defaultStyle.id,
    striker: { shirt: shell.theme.penalties?.kit ?? shell.theme.colors.accent, shorts: '#172438', socks: '#edf1f5' },
    keeper: { shirt: shell.theme.penalties?.keeperKit ?? shell.theme.colors.secondary, shorts: '#172438', socks: '#172438' } }, styles.map((style) => style.id));
  const initialStyle = styles.find((entry) => entry.id === appearance.style) ?? defaultStyle;
  let activeStyle = initialStyle, loadedArt: LoadedPenaltyArt = await artLoader.load(initialStyle.manifest);
  let disposed = false, needsSync = false, changingStyle = false;
  let connection: 'connecting' | 'connected' | 'reconnecting' | 'offline' = 'connecting';
  const paintConnection = (): void => { element('connection-status', HTMLElement).textContent = i18n.t(`connection.${connection}`); };
  const sync = (): void => {
    if (!disposed && needsSync && !shell.busy && !changingStyle && controller.phase === 'ready') { needsSync = false; void controller.recover(); }
  };
  const transport = new HttpPenaltyClient(startupTransport);
  const scene = new PenaltyScene(shell.theme, i18n, {
    sound: (cue, durationMs) => sound.penalty(cue, durationMs),
    count: (amount) => ui.count(amount), tick: (deltaMs) => sound.update(deltaMs),
    result: (round) => ui.showResult(round),
  }, new BakedPenaltyVisual(loadedArt, shell.theme, (aim) => ui.chooseAim(aim)));
  // Read/write closures keep storage failures inside the recover/shoot state machine.
  const intents = new PenaltyIntentStore({ getItem: (key) => sessionStorage.getItem(key),
    setItem: (key, value) => sessionStorage.setItem(key, value), removeItem: (key) => sessionStorage.removeItem(key) });
  const controller = new PenaltyController(transport, {
    render: (state) => {
      ui.render(state); scene.setInteractive(!changingStyle && state.phase === 'ready' && !state.snapshot.slotBonusPending);
      if (state.phase === 'ready' && !needsSync) startup?.sessionReady();
      if (state.phase === 'error') startup?.failed();
      queueMicrotask(sync);
    },
    play: (round) => scene.play(round), restore: (round) => scene.restore(round), cancel: () => scene.cancel(),
  }, intents, () => crypto.randomUUID());
  const ui = new PenaltyUi(shell.theme, i18n, {
    shoot: (bet, aim) => { if (!shell.busy && !changingStyle) void controller.shoot(bet, penaltyAimZone(aim), aim); },
    aim: (aim) => { scene.selectAim(aim); sound.penalty('aim'); },
    recover: () => { void controller.recover(); }, skip: () => scene.skip(),
    sound: () => shell.toggleSound(),
    volume: (channel, value) => shell.volume(channel, value), language: (code) => { void shell.changeLanguage(code); },
    style: (id) => { void changeStyle(id); },
    outfit: (value) => {
      if (!controller.canConfigure || shell.busy || changingStyle) return;
      appearance = { ...value, style: activeStyle.id };
      scene.setKits(value.striker, value.keeper); preferences.save(appearance);
    },
  }, appearance, kits);
  const realtime = new RealtimeClient(() => { needsSync = true; queueMicrotask(sync); }, (state) => {
    connection = state; paintConnection(); startup?.connection(state === 'connected');
    if (state === 'offline') startup?.failed();
  }, () => startupTransport?.takeTicket());
  async function activateStyle(entry: PenaltyStyle): Promise<void> {
    const next = await artLoader.load(entry.manifest);
    if (disposed) { await artLoader.release(next); return; }
    let visual: PenaltyVisual | undefined;
    try {
      visual = new BakedPenaltyVisual(next, shell.theme, (aim) => ui.chooseAim(aim));
      scene.setVisual(visual);
    } catch (error) { visual?.destroy(); await artLoader.release(next); throw error; }
    const previous = loadedArt; loadedArt = next; activeStyle = entry;
    appearance = { ...appearance, style: entry.id }; preferences.save(appearance); ui.styles(styles, entry.id);
    await artLoader.release(previous);
  }
  async function changeStyle(id: string): Promise<void> {
    if (!controller.canConfigure || shell.busy || changingStyle || id === activeStyle.id) return;
    const entry = styles.find((style) => style.id === id); if (!entry) return;
    changingStyle = true; ui.setThemeBusy(true); scene.setInteractive(false);
    try { await activateStyle(entry); }
    catch (error) { console.error('Penalty art change failed', error); ui.showError(i18n.t('penalty.artError')); ui.styles(styles, activeStyle.id); }
    finally { changingStyle = false; if (!disposed) { ui.setThemeBusy(false); scene.setInteractive(controller.canConfigure); queueMicrotask(sync); } }
  }
  shell.bind(ui, { canChange: () => controller.canConfigure && !changingStyle, applyTheme: (theme) => scene.applyTheme(theme), localeChanged: () => { scene.refreshLocale(); paintConnection(); } });
  await scene.initialize(element('penalty-canvas', HTMLDivElement));
  scene.setKits(appearance.striker, appearance.keeper);
  preferences.save(appearance); ui.styles(styles, initialStyle.id);
  element('loading', HTMLDivElement).hidden = true;
  await controller.recover(); realtime.start();
  const visibility = (): void => { if (!document.hidden) { needsSync = true; queueMicrotask(sync); } };
  document.addEventListener('visibilitychange', visibility);
  return () => {
    disposed = true; document.removeEventListener('visibilitychange', visibility);
    realtime.destroy(); controller.destroy(); transport.destroy(); ui.destroy(); scene.destroy(); shell.destroy();
    void artLoader.release(loadedArt).catch((error: unknown) => console.error('Penalty art cleanup failed', error));
  };
}
