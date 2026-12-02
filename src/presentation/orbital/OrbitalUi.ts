import { BETS } from '../../../shared/protocol';
import type { OrbitalState } from '../../application/orbital/OrbitalPort';
import type { Localizer } from '../../localization/Localizer';
import type { LocaleEntry } from '../../localization/schema';
import type { OrbitalTheme } from '../../themes/OrbitalThemeLoader';
import type { OrbitalShip } from '../../themes/OrbitalThemeLoader';
import { OrbitalHangar } from './OrbitalHangar';
import type { VolumeChannel } from '../../themes/soundSchema';
import { AudioControls } from '../ui/AudioControls';
import { CreditBalance } from '../ui/CreditBalance';
import { element, textNode } from '../ui/dom';
import { OrbitalRoundPresentation } from './OrbitalRoundPresentation';

interface Actions {
  launch(betMinor: number, auto: number | null): void; cashout(): void; recover(): void;
  sound(): void; volume(channel: VolumeChannel, value: number): void; language(code: string): void;
  ship(id: string): void;
}
export class OrbitalUi {
  private readonly events = new AbortController();
  private readonly audio: AudioControls;
  private readonly hangar: OrbitalHangar;
  private readonly bet = element('orbital-bet', HTMLSelectElement);
  private readonly auto = element('orbital-auto', HTMLSelectElement);
  private readonly launch = element('orbital-launch', HTMLButtonElement);
  private readonly cashout = element('orbital-cashout', HTMLButtonElement);
  private readonly multiplier = element('orbital-multiplier', HTMLElement);
  private readonly dialog = element('info-dialog', HTMLDialogElement);
  private state: OrbitalState = { phase: 'loading' };
  private busy = false;
  private soundEnabled = false;
  private countdown = 0;
  private lastDisplay = '';
  private lastSecond = -1;
  private readonly credits = new CreditBalance();
  private readonly motion = matchMedia('(prefers-reduced-motion: reduce)');
  private readonly milestones = [100, 150, 200, 300, 500, 1000, 2000]
    .map((value) => ({ value, node: document.createElement('span') }));
  constructor(private readonly i18n: Localizer, actions: Actions, ships: readonly OrbitalShip[], selectedShip: string,
    private readonly presentation = new OrbitalRoundPresentation()) {
    this.audio = new AudioControls(actions.volume, i18n, actions.language, 'orbital-history');
    this.hangar = new OrbitalHangar(ships, selectedShip, i18n, actions.ship);
    this.bet.replaceChildren(...BETS.map((amount) => { const option = textNode('option', i18n.credits(amount)); option.value = String(amount); return option; }));
    this.bet.value = '200';
    element('orbital-milestones', HTMLElement).replaceChildren(...this.milestones.map((entry) => entry.node));
    const signal = this.events.signal;
    this.launch.addEventListener('click', () => actions.launch(Number(this.bet.value), this.auto.value === 'off' ? null : Number(this.auto.value)), { signal });
    this.cashout.addEventListener('click', actions.cashout, { signal });
    element('orbital-recover', HTMLButtonElement).addEventListener('click', actions.recover, { signal });
    element('orbital-history', HTMLButtonElement).addEventListener('click', () => this.info('history'), { signal });
    element('help', HTMLButtonElement).addEventListener('click', () => this.info('rules'), { signal });
    element('info-close', HTMLButtonElement).addEventListener('click', () => this.dialog.close(), { signal });
    element('sound', HTMLButtonElement).addEventListener('click', actions.sound, { signal });
    document.addEventListener('keydown', (event) => {
      if (event.code !== 'Space' || event.repeat || document.querySelector('dialog[open]') ||
        (event.target instanceof HTMLElement && event.target.matches('button,input,select,textarea,a,summary'))) return;
      event.preventDefault();
      if (!this.cashout.hidden && !this.cashout.disabled) actions.cashout();
      else if (!this.launch.disabled) this.launch.click();
    }, { signal });
    this.refreshLocale(); this.render(this.state);
  }
  render(state: OrbitalState): void {
    const previous = 'snapshot' in this.state ? this.state.snapshot : undefined;
    this.state = state;
    const snapshot = 'snapshot' in state ? state.snapshot : undefined;
    const round = this.presentation.present(snapshot?.round ?? null);
    if (snapshot) {
      if (round?.status === 'cashed' && round.payoutMinor > 0 && previous?.round?.id === round.id && previous.round.status !== 'cashed')
        this.credits.animate(`orbital:${round.id}`, snapshot.balanceMinor);
      else this.credits.reconcile(snapshot.balanceMinor);
    }
    if (round?.status === 'flying') { this.bet.value = String(round.betMinor); this.auto.value = round.autoCashoutHundredths === null ? 'off' : String(round.autoCashoutHundredths); }
    const ready = state.phase === 'ready' && !this.busy && !this.credits.pending;
    const inspecting = (state.phase === 'ready' || state.phase === 'error') && !this.busy;
    this.hangar.setLocked(!ready);
    this.bet.disabled = !ready; this.auto.disabled = !ready;
    this.launch.hidden = round?.status === 'flying'; this.cashout.hidden = !this.launch.hidden;
    this.launch.disabled = !ready || !!snapshot?.slotBonusPending;
    this.cashout.disabled = state.phase !== 'flying' || this.countdown > 0 || (!!round && !!snapshot && snapshot.serverNowMs < round.startsAtMs);
    this.audio.setLocked(!inspecting);
    for (const id of ['help', 'orbital-history']) element(id, HTMLButtonElement).disabled = !inspecting;
    const recovery = element('orbital-recover', HTMLButtonElement);
    recovery.hidden = state.phase !== 'error'; recovery.disabled = state.phase !== 'error';
    const error = element('orbital-error', HTMLElement);
    error.hidden = state.phase !== 'error'; error.textContent = state.phase === 'error' ? this.i18n.error(state.code) : '';
    element('orbital-bonus-link', HTMLElement).hidden = !snapshot?.slotBonusPending;
    if (snapshot) element('orbital-balance', HTMLElement).textContent = this.i18n.credits(this.credits.value);
    element('orbital-status', HTMLElement).textContent = this.i18n.t(`orbital.${state.phase}`);
    const result = element('orbital-result', HTMLElement);
    result.hidden = !round || round.status === 'flying';
    result.textContent = round?.status === 'cashed' ? this.i18n.t('orbital.paid', { amount: this.i18n.credits(round.payoutMinor) }) : this.i18n.t('orbital.crashed');
    element('orbital-stage', HTMLElement).dataset['outcome'] = round?.status ?? 'idle';
    if (!inspecting && this.dialog.open) this.dialog.close();
  }
  frame(multiplierHundredths: number, countdownSeconds: number, elapsedSeconds: number, deltaMs: number): void {
    const counting = this.credits.counting;
    this.credits.update(deltaMs, this.motion.matches);
    if (counting) {
      element('orbital-balance', HTMLElement).textContent = this.i18n.credits(this.credits.value);
      if (!this.credits.pending) this.render(this.state);
    }
    this.countdown = countdownSeconds;
    const label = countdownSeconds > 0 ? String(countdownSeconds) : `${this.i18n.credits(multiplierHundredths)}×`;
    if (label !== this.lastDisplay) { this.multiplier.textContent = label; this.lastDisplay = label; }
    const second = Math.floor(elapsedSeconds);
    if (second !== this.lastSecond) {
      this.lastSecond = second;
      element('orbital-elapsed', HTMLElement).textContent = this.i18n.t('orbital.elapsed', { seconds: this.i18n.number(second) });
    }
    for (const entry of this.milestones) {
      const reached = String(multiplierHundredths >= entry.value);
      if (entry.node.dataset['reached'] !== reached) entry.node.dataset['reached'] = reached;
    }
    this.cashout.disabled = this.state.phase !== 'flying' || countdownSeconds > 0;
  }
  applyTheme(theme: OrbitalTheme): void {
    Object.entries(theme.colors).forEach(([key, value]) => document.documentElement.style.setProperty(`--${key}`, value));
    document.documentElement.style.setProperty('--scene-background', `url("${theme.background}")`);
    document.title = 'Orbital · VAULT GAMES';
  }
  languages(entries: readonly LocaleEntry[], selected: string): void { this.audio.catalog(entries, selected); }
  restoreVolumes(music: number, effects: number): void { this.audio.restoreVolumes(music, effects); }
  setSound(enabled: boolean): void {
    this.soundEnabled = enabled;
    const button = element('sound', HTMLButtonElement);
    button.setAttribute('aria-pressed', String(enabled)); button.setAttribute('aria-label', this.i18n.t(enabled ? 'sound.mute' : 'sound.enable'));
  }
  setThemeBusy(busy: boolean): void { this.busy = busy; this.render(this.state); }
  refreshLocale(): void {
    this.hangar.refreshLocale();
    this.lastSecond = -1;
    for (const entry of this.milestones) entry.node.textContent = `${this.i18n.number(entry.value / 100)}×`;
    for (const option of this.bet.options) option.textContent = this.i18n.credits(Number(option.value));
    const value = this.auto.value || '200';
    this.auto.replaceChildren(...[null, 150, 200, 300, 500, 1000, 2000].map((amount) => {
      const option = textNode('option', amount === null ? this.i18n.t('orbital.manual') : `${this.i18n.credits(amount)}×`);
      option.value = amount === null ? 'off' : String(amount); return option;
    }));
    this.auto.value = value; this.lastDisplay = ''; this.setSound(this.soundEnabled); this.render(this.state);
  }
  showError(message: string): void { const error = element('orbital-error', HTMLElement); error.hidden = false; error.textContent = message; }
  destroy(): void { this.events.abort(); this.audio.destroy(); this.hangar.destroy(); this.dialog.close(); }
  private info(kind: 'rules' | 'history'): void {
    const snapshot = 'snapshot' in this.state ? this.state.snapshot : undefined;
    const content = element('info-content', HTMLElement); content.replaceChildren();
    element('info-title', HTMLElement).textContent = this.i18n.t(kind === 'rules' ? 'info.title' : 'static.history');
    if (kind === 'rules') {
      for (const key of ['orbital.rules', 'orbital.server', 'orbital.recovery', 'rules.demo'] as const) content.append(textNode('p', this.i18n.t(key)));
    } else if (!snapshot?.history.length) content.append(textNode('p', this.i18n.t('info.empty')));
    else {
      const table = document.createElement('table');
      const header = document.createElement('tr');
      for (const key of ['info.bet', 'info.prize', 'info.state'] as const) header.append(textNode('th', this.i18n.t(key)));
      table.append(header);
      for (const round of snapshot.history) {
        const row = document.createElement('tr');
        const status = this.i18n.t(round.status === 'cashed' ? 'orbital.cashed' : 'orbital.crashed');
        const separator = round.status === 'cashed' ? ' - ' : ' · ';
        for (const text of [this.i18n.credits(round.betMinor), this.i18n.credits(round.payoutMinor), `${status}${separator}${this.i18n.credits(round.multiplierHundredths)}×`]) row.append(textNode('td', text));
        table.append(row);
      }
      content.append(table);
    }
    if (!this.dialog.open) this.dialog.showModal();
  }
}
