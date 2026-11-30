import { BETS } from '../../../shared/protocol';
import type { PenaltySnapshot } from '../../../shared/penalties';
import { penaltyAimSchema } from '../../../shared/penalties';
import type { PenaltyAim } from '../../../shared/penalties';
import { DEFAULT_AIM } from '../../application/penalties/penaltyAim';
import type { PenaltyState } from '../../application/penalties/PenaltyPort';
import type { Localizer } from '../../localization/Localizer';
import type { LocaleEntry } from '../../localization/schema';
import type { PenaltyTheme } from '../../themes/penaltyTheme';
import type { VolumeChannel } from '../../themes/soundSchema';
import { AudioControls } from '../ui/AudioControls';
import { element, textNode } from '../ui/dom';
import { PenaltyWardrobe } from './PenaltyWardrobe';
import type { KitCatalog } from './PenaltyWardrobe';
import type { PenaltyAppearance, PenaltyStyle } from '../../themes/penaltyArt';

interface Actions {
  shoot(betMinor: number, aim: PenaltyAim): void; aim(aim: PenaltyAim): void; recover(): void; skip(): void;
  sound(): void; volume(channel: VolumeChannel, value: number): void; language(code: string): void;
  outfit(value: PenaltyAppearance): void;
  style(id: string): void;
}

export class PenaltyUi {
  private readonly events = new AbortController();
  private readonly audio: AudioControls;
  private readonly wardrobe: PenaltyWardrobe;
  private readonly bet = element('penalty-bet', HTMLSelectElement);
  private readonly styleSelect = element('penalty-style', HTMLSelectElement);
  private styleCatalog: readonly PenaltyStyle[] = [];
  private readonly dialog = element('info-dialog', HTMLDialogElement);
  private readonly aimControl = element('penalty-aim-control', HTMLButtonElement);
  private state: PenaltyState = { phase: 'loading' };
  private snapshot: PenaltySnapshot | undefined;
  private busy = false;
  private soundEnabled = false;
  private aim: PenaltyAim = DEFAULT_AIM;
  private displayedCount = 0;
  private shownDialog: 'rules' | 'history' | undefined;
  constructor(private theme: PenaltyTheme, private readonly i18n: Localizer, private readonly actions: Actions,
    appearance: PenaltyAppearance, kits: KitCatalog) {
    this.audio = new AudioControls(actions.volume, i18n, actions.language);
    this.wardrobe = new PenaltyWardrobe(appearance, kits, i18n, actions.outfit);
    const signal = this.events.signal;
    this.bet.replaceChildren(...BETS.map((amount) => { const option = textNode('option', i18n.credits(amount)); option.value = String(amount); return option; }));
    this.bet.value = '200';
    element('penalty-shoot', HTMLButtonElement).addEventListener('click', () => this.shoot(), { signal });
    element('penalty-skip', HTMLButtonElement).addEventListener('click', actions.skip, { signal });
    element('penalty-recover', HTMLButtonElement).addEventListener('click', actions.recover, { signal });
    element('penalty-history', HTMLButtonElement).addEventListener('click', () => this.info('history'), { signal });
    element('help', HTMLButtonElement).addEventListener('click', () => this.info('rules'), { signal });
    element('info-close', HTMLButtonElement).addEventListener('click', () => this.dialog.close(), { signal });
    element('sound', HTMLButtonElement).addEventListener('click', actions.sound, { signal });
    this.styleSelect.addEventListener('change', () => { if (this.ready) actions.style(this.styleSelect.value); }, { signal });
    this.aimControl.addEventListener('keydown', (event) => {
      const step = event.shiftKey ? 50 : 10;
      const x = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
      const y = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
      if (!x && !y) return;
      event.preventDefault(); this.chooseAim({ xPermille: Math.max(0, Math.min(1000, this.aim.xPermille + x)),
        yPermille: Math.max(0, Math.min(1000, this.aim.yPermille + y)) });
    }, { signal });
    document.addEventListener('keydown', (event) => {
      const target = event.target;
      if (event.code !== 'Space' || event.repeat || this.dialog.open ||
        (target instanceof HTMLElement && (target.matches('button,input,select,textarea,a,summary') || target.isContentEditable))) return;
      event.preventDefault(); this.shoot();
    }, { signal });
    this.applyTheme(theme); this.render(this.state);
  }
  chooseAim(aim: PenaltyAim): void {
    if (!this.ready || this.snapshot?.slotBonusPending) return;
    const checked = penaltyAimSchema.safeParse(aim); if (!checked.success) return;
    this.aim = checked.data; this.paintAim(); this.actions.aim(this.aim);
  }
  render(state: PenaltyState): void {
    this.state = state;
    document.documentElement.dataset['gamePhase'] = state.phase;
    if ('snapshot' in state && state.snapshot) this.snapshot = state.snapshot;
    const inspecting = !this.busy && (state.phase === 'ready' || state.phase === 'error');
    element('game-navigation', HTMLElement).inert = !inspecting;
    const studio = document.querySelector<HTMLElement>('.studio'); if (studio) studio.inert = !inspecting;
    this.audio.setLocked(!inspecting);
    this.wardrobe.setLocked(!this.ready);
    for (const id of ['sound', 'help', 'penalty-history']) element(id, HTMLButtonElement).disabled = !inspecting;
    this.styleSelect.disabled = !this.ready;
    element('penalty-shoot', HTMLButtonElement).disabled = !this.ready || !!this.snapshot?.slotBonusPending;
    this.bet.disabled = !this.ready;
    this.aimControl.disabled = !this.ready || !!this.snapshot?.slotBonusPending;
    const recovery = element('penalty-recover', HTMLButtonElement);
    recovery.hidden = state.phase !== 'error';
    recovery.disabled = !inspecting || state.phase !== 'error';
    const skip = element('penalty-skip', HTMLButtonElement); skip.hidden = state.phase !== 'animating'; skip.disabled = state.phase !== 'animating';
    element('penalty-status', HTMLElement).textContent = this.i18n.t(`penalty.${state.phase}`);
    element('penalty-bonus-link', HTMLAnchorElement).hidden = !this.snapshot?.slotBonusPending;
    const error = element('penalty-error', HTMLElement);
    error.hidden = state.phase !== 'error'; error.textContent = state.phase === 'error' ? this.i18n.error(state.code) : '';
    if (!inspecting) this.dialog.close();
    if (state.phase === 'animating') { this.displayedCount = 0; this.count(0); }
    else if (this.snapshot) {
      element('penalty-balance', HTMLElement).textContent = this.i18n.credits(this.snapshot.balanceMinor);
      element('penalty-win', HTMLElement).textContent = this.i18n.credits(this.snapshot.round?.payoutMinor ?? 0);
    }
    const result = element('penalty-result', HTMLElement);
    result.textContent = state.phase === 'ready' && this.snapshot?.round ? this.i18n.t('penalty.result', {
      outcome: this.i18n.t(this.snapshot.round.outcome === 'goal' ? 'penalty.goal' : 'penalty.save'),
      amount: this.i18n.credits(this.snapshot.round.payoutMinor),
    }) : this.i18n.t(state.phase === 'animating' ? 'penalty.animating' : 'penalty.next');
    this.paintAim();
  }
  count(amountMinor: number): void {
    if (this.state.phase !== 'animating') return;
    const state = this.state;
    const next = Math.min(state.round.payoutMinor, Math.max(0, amountMinor));
    if (next === this.displayedCount && amountMinor !== 0) return;
    this.displayedCount = next;
    element('penalty-balance', HTMLElement).textContent = this.i18n.credits(state.snapshot.balanceMinor - state.round.payoutMinor + this.displayedCount);
    element('penalty-win', HTMLElement).textContent = this.i18n.credits(this.displayedCount);
  }
  applyTheme(theme: PenaltyTheme): void {
    this.theme = theme;
    Object.entries(theme.colors).forEach(([key, value]) => document.documentElement.style.setProperty(`--${key}`, value));
    document.documentElement.style.setProperty('--scene-background', `url("${theme.background}")`);
    element('ambient-art', HTMLDivElement).dataset['layered'] = String(!!theme.backgroundLayers);
    for (const depth of ['far', 'mid', 'near'] as const) {
      const path = theme.backgroundLayers?.[depth];
      document.documentElement.style.setProperty(`--scene-${depth}`, path ? `url("${path}")` : 'none');
    }
    const title = this.i18n.theme(theme.id, 'penaltyTitle', theme.penalties?.title ?? this.i18n.t('penalty.title'));
    element('penalty-title', HTMLElement).textContent = title; document.title = `${title} · Vault Studio`;
  }
  languages(entries: readonly LocaleEntry[], selected: string): void { this.audio.catalog(entries, selected); }
  styles(entries: readonly PenaltyStyle[], selected: string): void {
    this.styleCatalog = entries;
    element('penalty-style-control', HTMLElement).hidden = entries.length < 2;
    this.styleSelect.replaceChildren(...entries.map((entry) => {
      const option = textNode('option', this.i18n.theme('football', `style.${entry.id}`, entry.label)); option.value = entry.id; return option;
    }));
    this.styleSelect.value = selected;
  }
  restoreVolumes(music: number, effects: number): void { this.audio.restoreVolumes(music, effects); }
  setSound(enabled: boolean): void {
    this.soundEnabled = enabled;
    const button = element('sound', HTMLButtonElement);
    button.setAttribute('aria-pressed', String(enabled)); button.setAttribute('aria-label', this.i18n.t(enabled ? 'sound.mute' : 'sound.enable'));
    button.style.color = enabled ? 'var(--accent)' : '';
  }
  setThemeBusy(busy: boolean): void { this.busy = busy; this.render(this.state); }
  refreshLocale(): void {
    const selectedBet = this.bet.value;
    for (const option of this.bet.options) option.textContent = this.i18n.credits(Number(option.value));
    this.bet.value = selectedBet; this.applyTheme(this.theme); this.setSound(this.soundEnabled); this.render(this.state);
    this.wardrobe.refreshLocale();
    this.styles(this.styleCatalog, this.styleSelect.value);
    if (this.dialog.open && this.shownDialog) this.info(this.shownDialog);
  }
  showError(message: string): void { const error = element('penalty-error', HTMLElement); error.textContent = message; error.hidden = false; }
  destroy(): void { this.events.abort(); this.audio.destroy(); this.wardrobe.destroy(); this.dialog.close(); }
  private get ready(): boolean { return !this.busy && this.state.phase === 'ready'; }
  private shoot(): void {
    if (this.ready && !this.snapshot?.slotBonusPending) this.actions.shoot(Number(this.bet.value), this.aim);
  }
  private paintAim(): void {
    this.aimControl.setAttribute('aria-label', this.i18n.t('penalty.aimPosition', {
      horizontal: Math.round(this.aim.xPermille / 10), vertical: Math.round(this.aim.yPermille / 10) }));
    element('penalty-target-label', HTMLElement).textContent = this.i18n.t('penalty.aimChosen');
  }
  private info(kind: 'rules' | 'history'): void {
    if (this.busy || !['ready', 'error'].includes(this.state.phase)) return;
    this.shownDialog = kind;
    const content = element('info-content', HTMLDivElement);
    element('info-title', HTMLElement).textContent = this.i18n.t(kind === 'rules' ? 'penalty.title' : 'static.history');
    content.replaceChildren();
    if (kind === 'rules') {
      for (const key of ['penalty.rules', 'penalty.server', 'penalty.recovery'] as const) content.append(textNode('p', this.i18n.t(key)));
    } else if (!this.snapshot?.history.length) content.append(textNode('p', this.i18n.t('info.empty')));
    else {
      const table = document.createElement('table'), header = document.createElement('tr');
      for (const key of ['info.time', 'info.bet', 'info.prize', 'info.state'] as const) header.append(textNode('th', this.i18n.t(key)));
      table.append(header);
      for (const round of this.snapshot.history) {
        const row = document.createElement('tr');
        for (const value of [this.i18n.time(round.createdAt), this.i18n.credits(round.betMinor), this.i18n.credits(round.payoutMinor), this.i18n.t(round.outcome === 'goal' ? 'penalty.goal' : 'penalty.save')]) row.append(textNode('td', value));
        table.append(row);
      }
      content.append(table);
    }
    if (!this.dialog.open) this.dialog.showModal();
  }
}
