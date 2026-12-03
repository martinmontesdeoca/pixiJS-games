import { RACE_ENTRIES } from '../../../shared/racing';
import type { RaceRound } from '../../../shared/racing';
import { finishMarginMs } from '../../application/racing/raceSequence';
import type { Localizer } from '../../localization/Localizer';
import type { RaceTheme } from '../../themes/RaceThemeLoader';
import { element } from '../ui/dom';
import type { RaceFrame } from './RaceScene';

/** Accessible result and start overlays. All timing comes from the scene's clock. */
export class RacePresentationUi {
  private resultKey = '';
  private signalKey = '';
  constructor(private readonly i18n: Localizer, private readonly theme: RaceTheme) {}
  invalidate(): void { this.resultKey = ''; this.signalKey = ''; }
  frame(frame: RaceFrame, round: RaceRound | null, active: boolean, reducedMotion: boolean): void {
    this.start(frame, active, reducedMotion);
    const phase = frame.sequence.phase;
    const key = `${active}:${round?.id}:${phase}`;
    if (key === this.resultKey) return;
    this.resultKey = key;
    const hideTelemetry = ['runout', 'photo', 'celebration', 'result'].includes(phase);
    element('race-telemetry', HTMLElement).hidden = hideTelemetry;
    element('race-progress', HTMLProgressElement).hidden = hideTelemetry;
    element('race-order', HTMLElement).hidden = phase !== 'racing';
    const panel = element('race-presentation', HTMLElement), card = element('race-winner-card', HTMLElement);
    panel.hidden = !active || !round || !['photo', 'celebration'].includes(phase);
    panel.dataset['phase'] = phase;
    card.hidden = !active || !round || phase !== 'result';
    if (!round) return;
    const winner = round.finishOrder[0];
    if (winner === undefined) throw new Error('Missing official race winner');
    const entry = RACE_ENTRIES.find((runner) => runner.id === winner);
    if (!entry) throw new Error('Unknown official race winner');
    if (!card.hidden) {
      const appearance = this.theme.runners.find((runner) => runner.id === winner);
      if (!appearance) throw new Error('Missing winner presentation');
      card.style.setProperty('--runner', appearance.color);
      element('race-winner-portrait', HTMLImageElement).src = appearance.portrait;
      element('race-winner-number', HTMLElement).textContent = `#${winner + 1}`;
      element('race-winner-name', HTMLElement).textContent = this.i18n.t(`race.horse${entry.id}`);
      element('race-winner-stats', HTMLElement).textContent = this.i18n.t('race.winnerStats', {
        multiplier: this.i18n.credits(entry.multiplierHundredths), percent: this.i18n.number(entry.probabilityPercent) });
    }
    if (panel.hidden) return;
    element('race-presentation-title', HTMLElement).textContent = this.i18n.t(phase === 'photo' ? 'race.photoTitle' : 'race.winTitle');
    const detail = phase === 'photo'
      ? this.i18n.t('race.photoDetail', { first: winner + 1, second: (round.finishOrder[1] ?? 0) + 1, gap: this.i18n.number(finishMarginMs(round) / 1000) })
      : this.i18n.t('race.winDetail', { horse: this.i18n.t(`race.horse${entry.id}`), number: winner + 1, amount: this.i18n.credits(round.payoutMinor) });
    element('race-presentation-detail', HTMLElement).textContent = detail;
  }
  private start(frame: RaceFrame, active: boolean, reducedMotion: boolean): void {
    const signal = frame.startSignal, panel = element('race-countdown', HTMLElement);
    if (!active || signal.kind === 'hidden') { panel.hidden = true; this.signalKey = ''; return; }
    const progress = reducedMotion ? 1 : signal.progress;
    panel.style.setProperty('--start-progress', String(progress));
    const key = signal.kind === 'countdown' ? String(signal.value) : 'go';
    if (key !== this.signalKey) {
      this.signalKey = key; panel.dataset['signal'] = signal.kind;
      element('race-start-label', HTMLElement).textContent = this.i18n.t(signal.kind === 'go' ? 'race.startSignal' : 'race.readySignal');
      element('race-start-value', HTMLElement).textContent = signal.kind === 'countdown' ? String(signal.value) : this.i18n.t('race.go');
    }
    // Publish a complete signal in one paint; never reveal the empty or previous dial.
    panel.hidden = false;
  }
}
