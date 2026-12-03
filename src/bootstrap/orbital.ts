import 'pixi.js/unsafe-eval';
import type { GameShell } from './GameShell';
import type { OrbitalTheme } from '../themes/OrbitalThemeLoader';
import { OrbitalController } from '../application/orbital/OrbitalController';
import { OrbitalIntentStore } from '../infrastructure/OrbitalIntentStore';
import { HttpOrbitalClient } from '../infrastructure/HttpOrbitalClient';
import { RealtimeClient } from '../infrastructure/RealtimeClient';
import type { ConnectionState } from '../infrastructure/RealtimeClient';
import { OrbitalScene } from '../presentation/orbital/OrbitalScene';
import { OrbitalUi } from '../presentation/orbital/OrbitalUi';
import { element } from '../presentation/ui/dom';
import type { StartupObserver } from '../application/StartupObserver';
import { orbitalDuration } from '../../shared/orbital';
import { ThemePreference } from '../infrastructure/ThemePreference';
import { OrbitalAudio } from '../presentation/orbital/OrbitalAudio';
import { OrbitalRoundPresentation } from '../presentation/orbital/OrbitalRoundPresentation';
import type { StartupTransport } from '../infrastructure/StartupTransport';

export async function bootstrapOrbital(shell: GameShell<OrbitalTheme>, startup?: StartupObserver, startupTransport?: StartupTransport): Promise<() => void> {
  const transport = new HttpOrbitalClient(startupTransport);
  const shipPreference = new ThemePreference({ getItem: (key) => localStorage.getItem(key),
    setItem: (key, value) => localStorage.setItem(key, value) }, 'orbital.ship');
  const defaultShip = shell.theme.ships.find((ship) => ship.src === shell.theme.assets.ship);
  if (!defaultShip) throw new Error('Missing default Orbital ship');
  const selectedShip = shipPreference.read(shell.theme.ships.map((ship) => ship.id)) ?? defaultShip.id;
  const intents = new OrbitalIntentStore({ getItem: (key) => sessionStorage.getItem(key),
    setItem: (key, value) => sessionStorage.setItem(key, value), removeItem: (key) => sessionStorage.removeItem(key) });
  let disposed = false, phase = 'loading', timer: ReturnType<typeof setTimeout> | undefined;
  const audio = new OrbitalAudio(shell.sound);
  const presentation = new OrbitalRoundPresentation();
  let connection: ConnectionState = 'connecting';
  const paintConnection = (): void => { element('connection-status', HTMLElement).textContent = shell.i18n.t(`connection.${connection}`); };
  const scene = new OrbitalScene(shell.theme, (frame, deltaMs) => {
    ui.frame(frame.multiplierHundredths, frame.countdownSeconds, frame.elapsedSeconds, deltaMs);
    audio.frame(frame.multiplierHundredths, frame.countdownSeconds, frame.elapsedSeconds); shell.sound.update(deltaMs);
  }, presentation);
  const controller = new OrbitalController(transport, intents, (state) => {
    phase = state.phase; ui.render(state);
    if ((state.phase === 'ready' || state.phase === 'flying') && state.snapshot) {
      const snapshot = state.snapshot, round = snapshot.round;
      scene.restore(snapshot);
      audio.restore(snapshot);
      clearTimeout(timer);
      if (state.phase === 'flying' && round) {
        // One bounded safety wake-up, plus server WS deadlines; no polling per frame.
        const deadline = round.startsAtMs + orbitalDuration(round.autoCashoutHundredths ?? 2000);
        timer = setTimeout(() => { void controller.recover(); }, Math.max(0, deadline - snapshot.serverNowMs) + 500);
      }
    }
    if (state.phase === 'ready' || state.phase === 'flying') startup?.sessionReady();
    if (state.phase === 'error') startup?.failed();
  }, () => crypto.randomUUID());
  const ui = new OrbitalUi(shell.i18n, {
    launch: (bet, auto) => { void controller.launch(bet, auto); }, cashout: () => { void controller.cashout(); },
    recover: () => { void controller.recover(); }, sound: () => shell.toggleSound(),
    volume: (channel, value) => shell.volume(channel, value), language: (code) => { void shell.changeLanguage(code); },
    ship: (id) => { if (phase === 'ready') { scene.selectShip(id); shipPreference.save(id); shell.sound.orbital('select'); } },
  }, shell.theme.ships, selectedShip, presentation);
  const realtime = new RealtimeClient(() => { void controller.recover(); }, (state) => {
    connection = state; paintConnection();
    startup?.connection(state === 'connected');
  }, () => startupTransport?.takeTicket());
  shell.bind(ui, { canChange: () => phase === 'ready' || phase === 'error', applyTheme: (theme) => ui.applyTheme(theme), localeChanged: () => { ui.refreshLocale(); paintConnection(); } });
  ui.applyTheme(shell.theme);
  scene.selectShip(selectedShip);
  try { await scene.initialize(element('orbital-canvas', HTMLDivElement)); }
  catch (error) { controller.destroy(); transport.destroy(); ui.destroy(); throw error; }
  element('loading', HTMLElement).hidden = true;
  await controller.recover(); realtime.start();
  const visibility = (): void => { if (!document.hidden && !disposed) void controller.recover(); };
  document.addEventListener('visibilitychange', visibility);
  return () => {
    disposed = true; clearTimeout(timer); document.removeEventListener('visibilitychange', visibility);
    realtime.destroy(); controller.destroy(); transport.destroy(); ui.destroy(); scene.destroy(); shell.destroy();
  };
}
