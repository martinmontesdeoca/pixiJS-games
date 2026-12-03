import 'pixi.js/unsafe-eval';
import type { GameShell } from './GameShell';
import { SlotController } from '../application/SlotController';
import { HttpGameClient } from '../infrastructure/HttpGameClient';
import { SlotScene } from '../presentation/pixi/SlotScene';
import { SlotUi } from '../presentation/ui/SlotUi';
import { element } from '../presentation/ui/dom';
import { AutoPlay } from '../application/AutoPlay';
import { BrowserScheduler } from '../infrastructure/BrowserScheduler';
import { RealtimeClient } from '../infrastructure/RealtimeClient';
import { BonusEmblem } from '../presentation/pixi/BonusEmblem';
import { ReelImpulse } from '../presentation/pixi/ReelImpulse';
import { ChestAnimator } from '../presentation/ui/ChestAnimator';
import type { StartupObserver } from '../application/StartupObserver';
import type { StartupTransport } from '../infrastructure/StartupTransport';

export async function bootstrapSlot(shell: GameShell, startup?: StartupObserver, startupTransport?: StartupTransport): Promise<() => void> {
  const { i18n, sound } = shell;
  const scene = new SlotScene(shell.theme, () => sound.play('stop'), (deltaMs, progress) => sound.mystery(deltaMs, progress), (cue, stage) => sound.win(cue, stage), i18n);
  await scene.initialize(element('canvas-host', HTMLDivElement));
  scene.setBonusAnimation(new BonusEmblem(shell.theme));
  scene.setReelStartAnimation((reels) => new ReelImpulse(reels, shell.theme));
  const previewButton = element('bonus-preview', HTMLButtonElement);
  const previewBonus = (): void => scene.previewBonusAnimation();
  if (import.meta.env.DEV) {
    previewButton.hidden = false;
    previewButton.addEventListener('click', previewBonus);
  }
  const transport = new HttpGameClient(startupTransport);
  let disposed = false;
  let needsSync = false;
  const synchronize = (): void => {
    if (!needsSync || disposed || auto.running || !['ready', 'bonus', 'error'].includes(controller.phase)) return;
    needsSync = false;
    void controller.recover();
  };
  let connectionState: 'connecting' | 'connected' | 'reconnecting' | 'offline' = 'connecting';
  const paintConnection = (): void => { element('connection-status', HTMLElement).textContent = i18n.t(`connection.${connectionState}`); };
  const realtime = new RealtimeClient(() => { needsSync = true; queueMicrotask(synchronize); }, (state) => {
    connectionState = state; paintConnection();
    startup?.connection(state === 'connected');
    if (state === 'offline') startup?.failed();
  }, () => startupTransport?.takeTicket());
  const ui = new SlotUi(shell.theme, {
    spin: (betMinor, demoBonus) => { if (!shell.busy) void controller.spin(betMinor, demoBonus); },
    stopReels: () => controller.stopReels(),
    pick: (index) => { void controller.pick(index); },
    recover: () => { auto.stop(); void controller.recover(); },
    sound: () => shell.toggleSound(),
    volume: (channel, volume) => shell.volume(channel, volume),
    language: (code) => { void shell.changeLanguage(code); },
    reveal: (cue = 'pick') => sound.play(cue),
    auto: (betMinor) => {
      if (auto.running) auto.stop();
      else void auto.start(betMinor).catch(() => ui.showError(i18n.t('error.auto')));
    },
    completeBonus: () => { void controller.completeBonus(); },
    newSession: () => {
      auto.stop();
      const button = element('new-session', HTMLButtonElement);
      button.disabled = true;
      void transport.newSession().then(() => location.reload()).catch(() => {
        button.disabled = false; ui.showError(i18n.t('error.newSession'));
      });
    },
  }, i18n);
  ui.setBonusAnimator((targets) => new ChestAnimator(targets));
  scene.setUiAnimationTick((deltaMs, reducedMotion) => { ui.updateAnimations(deltaMs, reducedMotion); sound.update(deltaMs); });
  scene.setWinCount((roundId, amountMinor) => { ui.countWin(roundId, amountMinor); sound.count(amountMinor); });
  const controller = new SlotController(transport, {
    leaveBonus: () => ui.leaveBonus(),
    render: (state) => {
      sound.setMode(state.phase === 'requesting' || state.phase === 'animating' ? 'spinning'
        : state.phase === 'bonus' || state.phase === 'picking' || state.phase === 'bonusComplete' ? 'bonus' : 'idle');
      if ((state.phase === 'ready' || state.phase === 'bonus') && !needsSync) startup?.sessionReady();
      if (state.phase === 'error') startup?.failed();
      // A modal bonus must not cover the startup/error screen before authentication.
      if (state.phase !== 'bonus' || !startup || startup.complete) ui.render(state);
      if (state.phase === 'error') auto.stop();
      queueMicrotask(synchronize);
    },
    startSpin: () => { scene.startSpin(); sound.play('spin'); },
    stopSpin: (round) => scene.stopSpin(round),
    hurrySpin: () => scene.hurrySpin(),
    cancelSpin: () => scene.cancelSpin(),
    restore: (round) => scene.restore(round),
    celebrate: (round, mode) => scene.celebrate(round, mode),
  }, () => crypto.randomUUID());
  const auto = new AutoPlay(controller, new BrowserScheduler(), (state) => { ui.setAuto(state); if (!state.running) queueMicrotask(synchronize); });
  const stopHiddenAuto = (): void => { if (document.hidden) auto.stop(); };
  document.addEventListener('visibilitychange', stopHiddenAuto);
  shell.bind(ui, {
    canChange: () => controller.phase === 'ready' && !auto.running,
    applyTheme: (next) => scene.applyTheme(next),
    localeChanged: () => { scene.refreshLocale(); paintConnection(); },
  });
  element('loading', HTMLDivElement).hidden = true;
  await controller.recover();
  realtime.start();

  return () => {
    disposed = true;
    previewButton.removeEventListener('click', previewBonus);
    realtime.destroy();
    document.removeEventListener('visibilitychange', stopHiddenAuto);
    auto.stop();
    controller.destroy();
    transport.destroy();
    ui.destroy();
    scene.destroy();
    shell.destroy();
  };
}
