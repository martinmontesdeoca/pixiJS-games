import 'pixi.js/unsafe-eval';
import type { GameShell } from './GameShell';
import type { RaceTheme } from '../themes/RaceThemeLoader';
import type { StartupObserver } from '../application/StartupObserver';
import { RaceController } from '../application/racing/RaceController';
import { HttpRaceClient } from '../infrastructure/HttpRaceClient';
import { RaceIntentStore } from '../infrastructure/RaceIntentStore';
import { RealtimeClient } from '../infrastructure/RealtimeClient';
import type { ConnectionState } from '../infrastructure/RealtimeClient';
import { RaceScene } from '../presentation/racing/RaceScene';
import { RaceUi } from '../presentation/racing/RaceUi';
import { RaceAudio } from '../presentation/racing/RaceAudio';
import { element } from '../presentation/ui/dom';
import { ThemePreference } from '../infrastructure/ThemePreference';
import type { StartupTransport } from '../infrastructure/StartupTransport';
export async function bootstrapRacing(shell: GameShell<RaceTheme>, startup?: StartupObserver, startupTransport?: StartupTransport): Promise<() => void> {
  const transport = new HttpRaceClient(startupTransport);
  const intents = new RaceIntentStore({ getItem: (key) => sessionStorage.getItem(key), setItem: (key, value) => sessionStorage.setItem(key, value),
    removeItem: (key) => sessionStorage.removeItem(key) });
  let phase = 'loading', disposed = false, connection: ConnectionState = 'connecting';
  const audio = new RaceAudio(shell.sound, shell.theme.sound.countIntervalMs);
  const surfacePreference = new ThemePreference({ getItem: (key) => localStorage.getItem(key), setItem: (key, value) => localStorage.setItem(key, value) }, 'racing.surface');
  const surfaceId = surfacePreference.read(shell.theme.surfaces.map((surface) => surface.id)) ?? shell.theme.defaultSurface;
  const paintConnection = (): void => { element('connection-status', HTMLElement).textContent = shell.i18n.t(`connection.${connection}`); };
  const scene = new RaceScene(shell.theme, (frame, deltaMs) => {
    audio.frame(frame, deltaMs); ui.frame(frame, deltaMs);
    shell.sound.update(deltaMs);
  }, (id) => {
    return phase === 'ready' || controller.complete(id);
  });
  scene.setSurface(surfaceId);
  const controller = new RaceController(transport, intents, (state) => {
    phase = state.phase; ui.render(state);
    if ((state.phase === 'ready' || state.phase === 'racing') && state.snapshot) {
      scene.restore(state.snapshot);
      shell.sound.setMode(state.phase === 'racing' ? 'spinning' : 'idle');
      startup?.sessionReady();
    }
    if (state.phase === 'error') startup?.failed();
  }, () => crypto.randomUUID());
  const ui = new RaceUi(shell.i18n, { bet: (bet, horse) => { audio.interact('bet'); void controller.bet(bet, horse); }, select: (id) => scene.select(id),
    feedback: () => audio.interact('select'), count: (amount, complete) => audio.count(amount, complete),
    surface: (id) => { if (phase !== 'ready' || shell.busy) return; scene.setSurface(id); surfacePreference.save(id); audio.interact('select'); },
    recover: () => { void controller.recover(); }, sound: () => shell.toggleSound(), volume: (channel, value) => shell.volume(channel, value),
    language: (code) => { void shell.changeLanguage(code); } }, shell.theme, surfaceId);
  const realtime = new RealtimeClient(() => { void controller.recover(); }, (state) => {
    connection = state; paintConnection(); startup?.connection(state === 'connected');
  }, () => startupTransport?.takeTicket());
  shell.bind(ui, { canChange: () => phase === 'ready' || phase === 'error', applyTheme: (theme) => ui.applyTheme(theme),
    localeChanged: () => { ui.refreshLocale(); paintConnection(); } });
  ui.applyTheme(shell.theme);
  try { await scene.initialize(element('race-canvas', HTMLDivElement)); }
  catch (error) { controller.destroy(); transport.destroy(); ui.destroy(); throw error; }
  element('loading', HTMLElement).hidden = true;
  await controller.recover(); realtime.start();
  const visibility = (): void => { if (!document.hidden && !disposed) void controller.recover(); };
  document.addEventListener('visibilitychange', visibility);
  return () => { disposed = true; document.removeEventListener('visibilitychange', visibility); realtime.destroy(); controller.destroy();
    transport.destroy(); ui.destroy(); scene.destroy(); shell.destroy(); };
}
