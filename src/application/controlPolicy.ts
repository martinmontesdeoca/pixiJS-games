import type { GameState } from './SlotController';

/** Presentation permissions. Economic commands are still guarded by the controller/server. */
export function controlPolicy(phase: GameState['phase'], autoRunning: boolean, themeBusy = false, stopRequested = false) {
  const manual = !autoRunning && !themeBusy;
  const play = manual && phase === 'ready';
  return {
    play,
    stopReels: manual && !stopRequested && (phase === 'requesting' || phase === 'animating'),
    skipWins: manual && phase === 'celebrating',
    inspect: manual && (phase === 'ready' || phase === 'error'),
    recover: manual && ['ready', 'bonus', 'error'].includes(phase),
    newSession: manual && phase === 'error',
    bonusPick: manual && phase === 'bonus',
    bonusContinue: manual && phase === 'bonusComplete',
    auto: play || autoRunning,
    stopAuto: autoRunning,
  };
}
export type ControlPolicy = ReturnType<typeof controlPolicy>;
