import { RacePresentationUi } from './RacePresentationUi';
import { createRunnerMotion, RaceWinnerCards } from './RaceWinnerCards';
import { RaceSurfaceControl } from './RaceSurfaceControl';
import { BETS } from '../../../shared/protocol';
import { RACE_ENTRIES } from '../../../shared/racing';
import type { RaceState } from '../../application/racing/RacePort';
import type { Localizer } from '../../localization/Localizer';
import type { MessageKey } from '../../localization/schema';
import type { LocaleEntry } from '../../localization/schema';
import type { RaceTheme } from '../../themes/RaceThemeLoader';
import type { VolumeChannel } from '../../themes/soundSchema';
import { AudioControls } from '../ui/AudioControls';
import { CreditBalance } from '../ui/CreditBalance';
import { element, textNode } from '../ui/dom';
import type { RaceFrame } from './RaceScene';
const horseNames = ['race.horse0', 'race.horse1', 'race.horse2', 'race.horse3', 'race.horse4', 'race.horse5'] as const satisfies readonly MessageKey[];
interface Actions {
  bet(betMinor: number, horseId: number): void; recover(): void; select(id: number): void;
  sound(): void; volume(channel: VolumeChannel, value: number): void; language(code: string): void;
  count(amountMinor: number, complete: boolean): void;
  feedback(): void;
  surface(id: string): void;
}
export class RaceUi {
  private readonly events = new AbortController();
  private readonly audio: AudioControls;
  private readonly presentation: RacePresentationUi;
  private readonly bet = element('race-bet', HTMLSelectElement);
  private readonly start = element('race-start', HTMLButtonElement);
  private readonly dialog = element('info-dialog', HTMLDialogElement);
  private state: RaceState = { phase: 'loading' };
  private selected = 0;
  private busy = false;
  private soundEnabled = false;
  private lastFrame = '';
  private presentationPhase: RaceFrame['sequence']['phase'] = 'gates';
  private readonly credits = new CreditBalance();
  private readonly motion = matchMedia('(prefers-reduced-motion: reduce)');
  private readonly cards: HTMLButtonElement[] = [];
  private readonly winnerCards: RaceWinnerCards;
  private readonly surface: RaceSurfaceControl;
  private readonly ranks = Array.from({ length: 6 }, () => textNode('span', ''));
  constructor(private readonly i18n: Localizer, private readonly actions: Actions, private readonly theme: RaceTheme, surfaceId = theme.defaultSurface) {
    this.audio = new AudioControls(actions.volume, i18n, actions.language, 'race-history');
    this.presentation = new RacePresentationUi(i18n, theme);
    this.bet.replaceChildren(...BETS.map((amount) => { const option = textNode('option', i18n.credits(amount)); option.value = String(amount); return option; }));
    this.bet.value = '200';
    const signal = this.events.signal;
    this.surface = new RaceSurfaceControl(theme, i18n, surfaceId, actions.surface, signal);
    for (const entry of RACE_ENTRIES) {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'race-runner';
      button.style.setProperty('--runner', theme.runners.find((runner) => runner.id === entry.id)?.color ?? theme.colors.accent);
      button.addEventListener('click', () => { if (this.state.phase !== 'ready' || this.busy) return;
        actions.feedback(); this.selected = entry.id; actions.select(entry.id); this.render(this.state); }, { signal });
      this.cards.push(button);
    }
    element('race-runners', HTMLElement).replaceChildren(...this.cards);
    this.winnerCards = new RaceWinnerCards(this.cards, theme);
    element('race-order', HTMLElement).replaceChildren(...this.ranks);
    this.start.addEventListener('click', () => actions.bet(Number(this.bet.value), this.selected), { signal });
    this.bet.addEventListener('change', () => actions.feedback(), { signal });
    element('race-recover', HTMLButtonElement).addEventListener('click', actions.recover, { signal });
    element('race-history', HTMLButtonElement).addEventListener('click', () => this.info('history'), { signal });
    element('help', HTMLButtonElement).addEventListener('click', () => this.info('rules'), { signal });
    element('info-close', HTMLButtonElement).addEventListener('click', () => this.dialog.close(), { signal });
    element('sound', HTMLButtonElement).addEventListener('click', actions.sound, { signal });
    this.refreshLocale(); this.render(this.state);
  }
  render(state: RaceState): void {
    const previous = this.state;
    this.state = state;
    if (state.phase === 'requesting') this.winnerCards.reset();
    const snapshot = 'snapshot' in state ? state.snapshot : undefined, round = snapshot?.round;
    const previousSnapshot = 'snapshot' in previous ? previous.snapshot : undefined;
    if (snapshot) this.credits.reconcile(snapshot.balanceMinor);
    if (state.phase === 'racing' && previous.phase === 'requesting' && matchMedia('(max-width:650px)').matches)
      document.querySelector('.race-stage')?.scrollIntoView({ block: 'start', behavior: this.motion.matches ? 'instant' : 'smooth' });
    if (state.phase === 'racing' && previousSnapshot && snapshot && round && round.id !== previousSnapshot.round?.id && round.payoutMinor > 0)
      this.credits.hold(`racing:${round.id}`, snapshot.balanceMinor, round.payoutMinor);
    if (state.phase === 'ready' && previous.phase === 'racing' && round) this.credits.start(`racing:${round.id}`);
    const ready = state.phase === 'ready' && !this.busy && !this.credits.pending, inspecting = (state.phase === 'ready' || state.phase === 'error') && !this.busy;
    if (state.phase === 'racing' && round) { this.selected = round.horseId; this.bet.value = String(round.betMinor); this.actions.select(this.selected); }
    this.cards.forEach((button, id) => { button.disabled = !ready; button.setAttribute('aria-pressed', String(id === this.selected)); });
    this.bet.disabled = !ready; this.start.disabled = !ready || !!snapshot?.slotBonusPending;
    this.surface.setLocked(!ready);
    this.audio.setLocked(!inspecting);
    for (const id of ['help', 'race-history']) element(id, HTMLButtonElement).disabled = !inspecting;
    const recover = element('race-recover', HTMLButtonElement); recover.hidden = state.phase !== 'error'; recover.disabled = state.phase !== 'error';
    const error = element('race-error', HTMLElement); error.hidden = state.phase !== 'error'; error.textContent = state.phase === 'error' ? this.i18n.error(state.code) : '';
    element('race-bonus-link', HTMLElement).hidden = !snapshot?.slotBonusPending;
    if (snapshot) element('race-balance', HTMLElement).textContent = this.i18n.credits(this.credits.value);
    element('race-status', HTMLElement).textContent = this.i18n.t(state.phase === 'racing' ? `race.phase.${this.presentationPhase}` : `race.${state.phase}`);
    const result = element('race-result', HTMLElement);
    result.hidden = true;
    result.textContent = round ? this.i18n.t(round.payoutMinor > 0 ? 'race.won' : 'race.lost', {
      horse: String((round.finishOrder[0] ?? 0) + 1), amount: this.i18n.credits(round.payoutMinor) }) : '';
    if (!inspecting && this.dialog.open) this.dialog.close();
  }
  frame(frame: RaceFrame, deltaMs: number): void {
    if (frame.sequence.phase === 'celebration') this.credits.start(`racing:${frame.roundId}`);
    const counting = this.credits.counting;
    this.credits.update(deltaMs, this.motion.matches);
    if (counting) {
      element('race-balance', HTMLElement).textContent = this.i18n.credits(this.credits.value);
      this.actions.count(this.credits.shownMinor, !this.credits.pending);
      if (!this.credits.pending) this.render(this.state);
    }
    this.presentationPhase = frame.sequence.phase;
    const round = 'snapshot' in this.state ? this.state.snapshot?.round ?? null : null;
    // A background snapshot refresh must not blink an ongoing countdown or result.
    const presenting = this.state.phase === 'racing' || this.state.phase === 'recovering';
    this.presentation.frame(frame, round, presenting, this.motion.matches);
    this.winnerCards.frame(frame, round, presenting, deltaMs, this.motion.matches);
    const signature = `${frame.order.join(',')}:${Math.floor(frame.progress * 100)}:${frame.finished}:${frame.sequence.phase}:${frame.roundId}`;
    if (signature === this.lastFrame) return; this.lastFrame = signature;
    if (this.state.phase === 'racing') element('race-status', HTMLElement).textContent = this.i18n.t(`race.phase.${frame.sequence.phase}`);
    const positionsActive = frame.sequence.phase === 'racing';
    frame.order.forEach((id, rank) => {
      const node = this.ranks[rank]; if (!node) return;
      node.textContent = positionsActive ? `${rank + 1} · ${id + 1}` : '';
      node.style.setProperty('--runner', this.theme.runners.find((runner) => runner.id === id)?.color ?? this.theme.colors.accent);
      node.dataset['selected'] = String(positionsActive && id === this.selected);
    });
    const progress = positionsActive ? frame.progress : 0;
    element('race-progress', HTMLProgressElement).value = progress;
    element('race-distance', HTMLElement).textContent = this.i18n.t('race.distance', { meters: this.i18n.number(Math.floor(progress * 1000)) });
  }
  applyTheme(theme: RaceTheme): void {
    Object.entries(theme.colors).forEach(([key, value]) => document.documentElement.style.setProperty(`--${key}`, value));
    document.documentElement.style.setProperty('--scene-background', `url("${theme.background}")`);
    document.title = 'Royal Raceway · VAULT GAMES';
  }
  languages(entries: readonly LocaleEntry[], selected: string): void { this.audio.catalog(entries, selected); }
  restoreVolumes(music: number, effects: number): void { this.audio.restoreVolumes(music, effects); }
  setSound(enabled: boolean): void {
    this.soundEnabled = enabled; const button = element('sound', HTMLButtonElement);
    button.setAttribute('aria-pressed', String(enabled)); button.setAttribute('aria-label', this.i18n.t(enabled ? 'sound.mute' : 'sound.enable'));
  }
  setThemeBusy(busy: boolean): void { this.busy = busy; this.render(this.state); }
  refreshLocale(): void {
    this.surface.refreshLocale();
    for (const option of this.bet.options) option.textContent = this.i18n.credits(Number(option.value));
    this.cards.forEach((button, id) => {
      const entry = RACE_ENTRIES[id]; if (!entry) return;
      const appearance = this.theme.runners.find((runner) => runner.id === entry.id);
      if (!appearance) throw new Error(`Missing appearance for runner ${entry.id}`);
      const portrait = document.createElement('img');
      portrait.src = appearance.portrait; portrait.alt = ''; portrait.width = 480; portrait.height = 400;
      portrait.decoding = 'async'; portrait.draggable = false;
      const art = document.createElement('span'); art.className = 'race-runner-art';
      const number = textNode('span', String(id + 1)); number.className = 'race-number';
      art.append(portrait, createRunnerMotion(this.theme), number);
      const name = textNode('strong', this.i18n.t(`race.horse${entry.id}`));
      const odds = textNode('span', `${this.i18n.credits(entry.multiplierHundredths)}×`); odds.className = 'race-odds';
      const chance = textNode('small', this.i18n.t('race.chance', { percent: this.i18n.number(entry.probabilityPercent) }));
      const winner = textNode('span', this.i18n.t('race.cardWinner')); winner.className = 'race-card-winner';
      button.replaceChildren(art, name, odds, chance, winner);
    });
    this.lastFrame = ''; this.presentation.invalidate(); this.setSound(this.soundEnabled); this.render(this.state);
  }
  showError(message: string): void { const error = element('race-error', HTMLElement); error.hidden = false; error.textContent = message; }
  destroy(): void { this.events.abort(); this.audio.destroy(); this.dialog.close(); }
  private info(kind: 'rules' | 'history'): void {
    this.actions.feedback();
    const snapshot = 'snapshot' in this.state ? this.state.snapshot : undefined;
    const content = element('info-content', HTMLElement); content.replaceChildren();
    element('info-title', HTMLElement).textContent = this.i18n.t(kind === 'rules' ? 'info.title' : 'static.history');
    if (kind === 'rules') for (const key of ['race.rules', 'rules.math'] as const) content.append(textNode('p', this.i18n.t(key)));
    else if (!snapshot?.history.length) content.append(textNode('p', this.i18n.t('info.empty')));
    else {
      const table = document.createElement('table'), header = document.createElement('tr');
      for (const key of ['info.bet', 'info.prize', 'race.winner'] as const) header.append(textNode('th', this.i18n.t(key))); table.append(header);
      for (const round of snapshot.history) {
        const row = document.createElement('tr');
        for (const text of [this.i18n.credits(round.betMinor), this.i18n.credits(round.payoutMinor), this.i18n.t(horseNames[round.finishOrder[0] ?? 0] ?? 'race.horse0')]) row.append(textNode('td', text));
        table.append(row);
      }
      content.append(table);
    }
    if (!this.dialog.open) this.dialog.showModal();
  }
}
