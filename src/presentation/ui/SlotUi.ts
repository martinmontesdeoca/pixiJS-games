import { BETS, PAYLINES } from '../../../shared/protocol';
import type { DemoMode, Snapshot } from '../../../shared/protocol';
import type { GameState } from '../../application/SlotController';
import type { Theme } from '../../themes/schema';
import { element, textNode } from './dom';
import { BonusDialog } from './BonusDialog';
import { InfoDialog } from './InfoDialog';
import type { AutoPlayState } from '../../application/AutoPlay';
import type { BonusCardAnimation, ChestMotionTarget } from './BonusCardAnimation';
import { CreditCounter } from './CreditCounter';
import { controlPolicy } from '../../application/controlPolicy';
import { AudioControls } from './AudioControls';
import type { VolumeChannel } from '../../themes/soundSchema';
import { Localizer } from '../../localization/Localizer';
import type { LocaleEntry } from '../../localization/schema';

export interface UiActions {
  spin(betMinor: number, demoMode: DemoMode): void;
  stopReels(): void;
  pick(index: number): void;
  recover(): void;
  sound(): void;
  volume(channel: VolumeChannel, volume: number): void;
  language(code: string): void;
  reveal(cue?: 'pick' | 'bonusOpen' | 'bonusExit'): void;
  auto(betMinor: number): void;
  completeBonus(): void;
  newSession(): void;
}

export class SlotUi {
  private readonly listeners = new AbortController();
  private readonly spinButton = element('spin', HTMLButtonElement);
  private readonly minus = element('bet-minus', HTMLButtonElement);
  private readonly plus = element('bet-plus', HTMLButtonElement);
  private readonly bonus: BonusDialog;
  private readonly info: InfoDialog;
  private readonly credits = new CreditCounter();
  private readonly audio: AudioControls;
  private readonly balanceValue = element('balance', HTMLElement);
  private readonly winValue = element('win', HTMLElement);
  private paintedBalance: number | undefined;
  private paintedWin: number | undefined;
  private betIndex = 1;
  private state: GameState = { phase: 'loading' };
  private snapshot: Snapshot | undefined;
  private themeBusy = false;
  private autoState: AutoPlayState = { running: false, remaining: 0, bonusWaitSeconds: 0 };
  private theme: Theme;
  private soundEnabled = false;

  constructor(theme: Theme, private readonly actions: UiActions, private readonly i18n = new Localizer()) {
    this.theme = theme;
    this.info = new InfoDialog(i18n);
    this.audio = new AudioControls(actions.volume, i18n, actions.language);
    element('payline-count', HTMLElement).textContent = String(PAYLINES.length);
    element('demo-mega', HTMLButtonElement).textContent = this.i18n.t('demo.mega', { count: PAYLINES.length });
    this.bonus = new BonusDialog(theme, actions.pick, actions.recover, actions.completeBonus, () => actions.auto(this.betMinor), actions.reveal, i18n);
    const signal = this.listeners.signal;
    const syncVisibility = (): void => { document.documentElement.classList.toggle('page-hidden', document.hidden); };
    document.addEventListener('visibilitychange', syncVisibility, { signal });
    syncVisibility();
    this.spinButton.addEventListener('click', () => this.primaryAction(), { signal });
    element('auto', HTMLButtonElement).addEventListener('click', () => actions.auto(this.betMinor), { signal });
    element('demo-bonus', HTMLButtonElement).addEventListener('click', () => this.spin(true), { signal });
    element('demo-big', HTMLButtonElement).addEventListener('click', () => this.spin('big'), { signal });
    element('demo-mega', HTMLButtonElement).addEventListener('click', () => this.spin('mega'), { signal });
    this.minus.addEventListener('click', () => this.changeBet(-1), { signal });
    this.plus.addEventListener('click', () => this.changeBet(1), { signal });
    element('recover', HTMLButtonElement).addEventListener('click', actions.recover, { signal });
    element('new-session', HTMLButtonElement).addEventListener('click', actions.newSession, { signal });
    element('sound', HTMLButtonElement).addEventListener('click', actions.sound, { signal });
    element('slot-debug', HTMLDetailsElement).addEventListener('click', (event) => {
      if (event.target instanceof Element && event.target.closest('button')) element('slot-debug', HTMLDetailsElement).open = false;
    }, { signal });
    element('help', HTMLButtonElement).addEventListener('click', () => this.info.rules(this.theme), { signal });
    element('history', HTMLButtonElement).addEventListener('click', () => this.info.history(this.snapshot), { signal });
    document.addEventListener('keydown', (event) => {
      const target = event.target;
      if (event.code !== 'Space' || event.repeat || document.querySelector('dialog[open]') ||
          (target instanceof HTMLElement && (target.matches('button,input,select,textarea,a') || target.isContentEditable))) return;
      event.preventDefault();
      this.primaryAction();
    }, { signal });
    this.applyTheme(theme);
  }

  applyTheme(theme: Theme): void {
    this.theme = theme;
    element('demo-mega', HTMLButtonElement).textContent = this.i18n.t('demo.mega', { count: PAYLINES.length });
    Object.entries(theme.colors).forEach(([name, color]) => document.documentElement.style.setProperty(`--${name}`, color));
    document.documentElement.style.setProperty('--scene-background', `url("${theme.background}")`);
    element('ambient-art', HTMLDivElement).dataset['layered'] = String(!!theme.backgroundLayers);
    for (const depth of ['far', 'mid', 'near'] as const) {
      const path = theme.backgroundLayers?.[depth];
      document.documentElement.style.setProperty(`--scene-${depth}`, path ? `url("${path}")` : 'none');
    }
    const words = theme.title.split(' ');
    element('game-title', HTMLElement).replaceChildren(document.createTextNode(`${words.slice(0, -1).join(' ')} `), textNode('span', words.at(-1) ?? ''));
    element('game-subtitle', HTMLElement).textContent = this.i18n.theme(theme.id, 'subtitle', theme.subtitle);
    element('collection-label', HTMLElement).textContent = this.i18n.theme(theme.id, 'collectionLabel', theme.collectionLabel);
    document.title = `${theme.name} · VAULT GAMES`;
    this.bonus.applyTheme(theme);
  }

  setThemeBusy(busy: boolean): void {
    this.themeBusy = busy;
    this.render(this.state);
  }

  setSound(enabled: boolean): void {
    this.soundEnabled = enabled;
    const button = element('sound', HTMLButtonElement);
    button.setAttribute('aria-pressed', String(enabled));
    button.setAttribute('aria-label', this.i18n.t(enabled ? 'sound.mute' : 'sound.enable'));
    button.style.color = enabled ? 'var(--accent)' : '';
  }
  restoreVolumes(music: number, effects: number): void { this.audio.restoreVolumes(music, effects); }
  languages(entries: readonly LocaleEntry[], selected: string): void { this.audio.catalog(entries, selected); }
  refreshLocale(): void {
    this.paintedBalance = undefined; this.paintedWin = undefined;
    this.applyTheme(this.theme); this.render(this.state); this.setSound(this.soundEnabled);
  }

  setAuto(state: AutoPlayState): void {
    this.autoState = state;
    this.render(this.state);
  }

  render(state: GameState): void {
    this.state = state;
    document.documentElement.dataset['gamePhase'] = state.phase;
    this.credits.sync(state);
    // CreditCounter shows a confirmed debit immediately; result details wait for stopped reels.
    if ('snapshot' in state && state.phase !== 'animating') this.snapshot = state.snapshot;
    const stopRequested = (state.phase === 'requesting' || state.phase === 'animating') && state.stopRequested;
    const controls = controlPolicy(state.phase, this.autoState.running, this.themeBusy, stopRequested);
    const ready = controls.play;
    element('game-navigation', HTMLElement).inert = !controls.inspect;
    this.audio.setLocked(!controls.inspect);
    const busy = ['loading', 'recovering', 'requesting', 'animating', 'celebrating', 'picking', 'bonusComplete'].includes(state.phase) || this.themeBusy;
    const autoButton = element('auto', HTMLButtonElement);
    autoButton.disabled = !controls.auto;
    autoButton.setAttribute('aria-pressed', String(this.autoState.running));
    const autoLabel = this.autoState.running ? this.i18n.t('auto.stopAccessible', { count: this.autoState.remaining }) : this.i18n.t('auto.accessible');
    autoButton.setAttribute('aria-label', autoLabel);
    element('auto-label', HTMLElement).textContent = this.i18n.t(this.autoState.running ? 'auto.stop' : 'auto.label');
    element('auto-count', HTMLElement).textContent = String(this.autoState.running ? this.autoState.remaining : 25);
    const autoStatus = element('bonus-auto-status', HTMLElement);
    autoStatus.hidden = !this.autoState.running;
    autoStatus.textContent = this.autoState.bonusWaitSeconds > 0 ? this.i18n.t('auto.wait', { seconds: this.autoState.bonusWaitSeconds }) : this.i18n.t('auto.pick');
    element('bonus-auto-stop', HTMLButtonElement).hidden = !this.autoState.running;
    element('bonus-auto-stop', HTMLButtonElement).disabled = !controls.stopAuto;
    for (const id of ['sound', 'help', 'history', 'info-close']) element(id, HTMLButtonElement).disabled = !controls.inspect;
    element('bonus-preview', HTMLButtonElement).disabled = !controls.play;
    element('win-skip', HTMLButtonElement).disabled = !controls.skipWins;
    element('new-session', HTMLButtonElement).disabled = !controls.newSession;
    const studio = document.querySelector<HTMLElement>('.studio');
    if (studio) { studio.inert = !controls.inspect; studio.setAttribute('aria-disabled', String(!controls.inspect)); }
    element('demo-tools', HTMLElement).inert = !ready;
    const debug = element('slot-debug', HTMLDetailsElement);
    debug.hidden = !this.snapshot?.demoTools && element('bonus-preview', HTMLButtonElement).hidden;
    debug.inert = !controls.play; if (!controls.play) debug.open = false;
    if (!controls.inspect) this.info.close();
    this.spinButton.disabled = !ready && !controls.stopReels;
    const spinning = state.phase === 'requesting' || state.phase === 'animating';
    this.spinButton.classList.toggle('spinning', spinning);
    this.spinButton.classList.toggle('reel-stop', spinning && !this.autoState.running);
    this.spinButton.setAttribute('aria-busy', String(spinning));
    this.minus.disabled = !ready || this.betIndex === 0;
    this.plus.disabled = !ready || this.betIndex === BETS.length - 1;
    const demoButton = element('demo-bonus', HTMLButtonElement);
    demoButton.hidden = !this.snapshot?.demoTools;
    demoButton.disabled = !ready;
    element('demo-tools', HTMLElement).hidden = !this.snapshot?.demoTools;
    element('demo-big', HTMLButtonElement).disabled = !ready;
    element('demo-mega', HTMLButtonElement).disabled = !ready;
    demoButton.title = this.i18n.t('demo.bet', { amount: this.i18n.credits(this.betMinor) });
    const recovery = element('recover', HTMLButtonElement);
    recovery.hidden = !controls.recover;
    recovery.disabled = !controls.recover;
    const spinKey = state.phase === 'bonus' ? 'spin.bonus' : spinning
      ? stopRequested ? 'spin.stopping' : controls.stopReels ? 'spin.stop' : 'spin.spinning'
      : state.phase === 'celebrating' ? 'spin.paying' : busy ? 'spin.loading' : 'spin.ready';
    const spinLabel = this.i18n.t(spinKey);
    element('spin-label', HTMLElement).textContent = spinLabel;
    this.spinButton.setAttribute('aria-label', spinKey === 'spin.ready' ? this.i18n.t('spin.accessible') : spinLabel);
    element('bet', HTMLElement).textContent = this.i18n.credits(this.betMinor);
    const status = this.i18n.t(`status.${state.phase}`);
    element('status', HTMLElement).textContent = this.themeBusy ? this.i18n.t('status.changing') : status;
    const error = element('error', HTMLElement);
    error.hidden = state.phase !== 'error';
    element('new-session', HTMLButtonElement).hidden = state.phase !== 'error';
    error.textContent = state.phase === 'error' ? this.i18n.error(state.code) : '';
    if (this.snapshot) {
      this.paintCredits();
      const round = this.snapshot.round;
      const amount = round ? round.baseWinMinor + round.bonusWinMinor : 0;
      if (state.phase === 'ready' || state.phase === 'bonus') {
        const description = round?.grid.map((column, index) => this.i18n.t('result.reel', { index: index + 1, symbols: column.map((id) => this.i18n.theme(this.theme.id, `symbol.${id}`, this.theme.symbols[id].label)).join(', ') })).join('. ');
        element('result', HTMLElement).textContent = description ? this.i18n.t('result.prize', { description, amount: this.i18n.credits(amount) }) : this.i18n.t('result.ready');
        if (state.phase === 'ready' && amount > 0) element('status', HTMLElement).textContent = amount === round?.betMinor
          ? this.i18n.t('status.returned', { amount: this.i18n.credits(amount) }) : this.i18n.t('status.won', { amount: this.i18n.credits(amount) });
      }
    }
    this.bonus.render(state, controls);
  }

  showError(message: string): void {
    element('error', HTMLElement).hidden = false;
    element('error', HTMLElement).textContent = message;
  }
  leaveBonus(): Promise<void> { return this.bonus.leave(); }
  setBonusAnimator(create: (targets: readonly ChestMotionTarget[]) => BonusCardAnimation): void { this.bonus.setAnimator(create); }
  countWin(roundId: string, amountMinor: number): void { this.credits.countWin(roundId, amountMinor); this.paintCredits(); }
  updateAnimations(deltaMs: number, reducedMotion: boolean): void {
    this.bonus.updateAnimations(deltaMs, reducedMotion);
    this.credits.update(deltaMs, reducedMotion);
    if (this.snapshot) this.paintCredits();
  }
  private paintCredits(): void {
    const view = this.credits.view;
    if (view.balanceMinor !== this.paintedBalance) { this.balanceValue.textContent = this.i18n.credits(view.balanceMinor); this.paintedBalance = view.balanceMinor; }
    if (view.winMinor !== this.paintedWin) { this.winValue.textContent = this.i18n.credits(view.winMinor); this.paintedWin = view.winMinor; }
    this.balanceValue.classList.toggle('counting-credits', view.counting);
    this.winValue.classList.toggle('counting-credits', view.counting);
  }
  destroy(): void { this.listeners.abort(); this.bonus.destroy(); this.info.destroy(); this.audio.destroy(); }
  private get betMinor(): number { return BETS[this.betIndex] ?? 200; }
  private changeBet(delta: number): void { this.betIndex = Math.min(BETS.length - 1, Math.max(0, this.betIndex + delta)); this.render(this.state); }
  private primaryAction(): void {
    if (this.spinButton.disabled) return;
    if (this.state.phase === 'requesting' || this.state.phase === 'animating') this.actions.stopReels();
    else this.spin(false);
  }
  private spin(demoMode: DemoMode): void {
    if (controlPolicy(this.state.phase, this.autoState.running, this.themeBusy).play) this.actions.spin(this.betMinor, demoMode);
  }
}
