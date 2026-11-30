import type { GameState } from '../../application/SlotController';
import type { ControlPolicy } from '../../application/controlPolicy';
import type { Theme } from '../../themes/schema';
import { element, textNode } from './dom';
import { Localizer } from '../../localization/Localizer';
import { DialogTransition } from './DialogTransition';
import { RevealCadence } from './RevealCadence';
import type { BonusCardAnimation, ChestMotionTarget } from './BonusCardAnimation';

export class BonusDialog {
  private readonly dialog = element('bonus-dialog', HTMLDialogElement);
  private readonly cards = element('bonus-cards', HTMLDivElement);
  private readonly closeButton = element('bonus-close', HTMLButtonElement);
  private readonly recoveryButton = element('bonus-recover', HTMLButtonElement);
  private readonly buttons: HTMLButtonElement[] = [];
  private readonly chestViews: { art: HTMLDivElement; base: HTMLImageElement; lid: HTMLImageElement; glow: HTMLDivElement }[] = [];
  private animator: BonusCardAnimation | undefined;
  private roundId: string | undefined;
  private lastPickCount = 0;
  private leaving: Promise<void> | undefined;
  private readonly reveal = new RevealCadence();
  private canPick = false;
  private canContinue = false;
  private readonly listeners = new AbortController();
  private readonly transition = new DialogTransition(this.dialog);

  constructor(private theme: Theme, onPick: (index: number) => void, onRecover: () => void, onContinue: () => void, onStopAuto: () => void, private readonly onReveal: (cue: 'pick' | 'bonusOpen' | 'bonusExit') => void, private readonly i18n = new Localizer()) {
    const signal = this.listeners.signal;
    for (let index = 0; index < 9; index++) {
      const button = document.createElement('button');
      button.className = 'bonus-card';
      button.style.setProperty('--card-index', String(index));
      const image = document.createElement('img');
      image.alt = '';
      image.draggable = false;
      const art = textNode('div', '');
      art.className = 'chest-assembly';
      const lid = document.createElement('img');
      lid.alt = '';
      lid.draggable = false;
      lid.className = 'chest-lid';
      image.className = 'chest-base';
      const glow = textNode('div', '');
      glow.className = 'chest-glow';
      art.append(glow, image, lid);
      this.chestViews.push({ art, base: image, lid, glow });
      const value = textNode('span', '');
      value.className = 'card-value';
      const label = textNode('span', this.i18n.t('bonus.relicLabel', { index: index + 1 }));
      label.className = 'card-label';
      button.append(art, value, label);
      button.addEventListener('click', () => { if (!button.disabled) onPick(index); }, { signal });
      const focus = (): void => { if (!button.disabled) this.animator?.focus(index); };
      const blur = (): void => this.animator?.focus(null);
      button.addEventListener('pointerenter', focus, { signal });
      button.addEventListener('pointerleave', blur, { signal });
      button.addEventListener('focus', focus, { signal });
      button.addEventListener('blur', blur, { signal });
      this.buttons.push(button);
      this.cards.append(button);
    }
    this.closeButton.addEventListener('click', () => { if (!this.closeButton.disabled) onContinue(); }, { signal });
    element('bonus-auto-stop', HTMLButtonElement).addEventListener('click', onStopAuto, { signal });
    this.recoveryButton.addEventListener('click', onRecover, { signal });
    this.dialog.addEventListener('cancel', (event) => { event.preventDefault(); if (!this.closeButton.hidden && !this.closeButton.disabled) onContinue(); }, { signal });
    this.applyTheme(theme);
  }

  applyTheme(theme: Theme): void {
    this.theme = theme;
    element('bonus-title', HTMLElement).textContent = this.i18n.theme(theme.id, 'bonusTitle', theme.bonusTitle);
    element('bonus-description', HTMLElement).textContent = this.i18n.theme(theme.id, 'bonusDescription', theme.bonusDescription);
    this.chestViews.forEach((view, index) => {
      view.base.src = theme.bonusChest?.base ?? theme.bonusCover;
      view.lid.hidden = !theme.bonusChest;
      if (theme.bonusChest) view.lid.src = theme.bonusChest.lid;
      const label = this.buttons[index]?.querySelector('.card-label');
      if (label) label.textContent = this.i18n.t(theme.bonusChest ? 'bonus.chestLabel' : 'bonus.relicLabel', { index: index + 1 });
    });
  }

  setAnimator(create: (targets: readonly ChestMotionTarget[]) => BonusCardAnimation): void {
    this.animator?.destroy();
    this.animator = create(this.chestViews.map((view) => ({ paint: (pose) => {
      view.art.style.transform = `translateY(${-pose.liftPx}px) rotate(${-pose.angleDeg}deg) scale(${pose.scaleX},${pose.scaleY})`;
      view.lid.style.transform = `translateY(${-pose.lidLiftPx}px) rotate(${-pose.lidAngleDeg}deg)`;
      view.glow.style.opacity = String(pose.glow);
    } })));
    this.dialog.classList.add('animated-chests');
  }

  updateAnimations(deltaMs: number, reducedMotion: boolean): void {
    if (!this.dialog.open) { this.animator?.pause(); return; }
    this.animator?.update(deltaMs, reducedMotion);
    if (this.reveal.update(deltaMs, reducedMotion)) this.syncInteraction();
  }

  render(state: GameState, controls: ControlPolicy): void {
    this.recoveryButton.hidden = !controls.recover;
    this.canPick = controls.bonusPick;
    this.canContinue = controls.bonusContinue;
    this.closeButton.disabled = !this.canContinue || !this.reveal.ready;
    const round = 'snapshot' in state ? state.snapshot.round : null;
    if (state.phase === 'error' && this.dialog.open) {
      element('bonus-error', HTMLElement).hidden = false;
      element('bonus-error', HTMLElement).textContent = this.i18n.error(state.code);
      this.buttons.forEach((button) => { button.disabled = true; });
      this.recoveryButton.disabled = !controls.recover;
      return;
    }
    if (!round || !['bonus', 'picking', 'bonusComplete', 'ready'].includes(state.phase)) {
      if (this.dialog.open) this.recoveryButton.disabled = true;
      this.buttons.forEach((button) => { button.disabled = true; });
      return;
    }
    const hasBonus = round.status === 'bonus' || round.picks.length > 0;
    const newRound = this.roundId !== round.id;
    if (!hasBonus || (newRound && round.status === 'settled')) {
      if (this.dialog.open) void this.leave().catch(() => console.warn('Bonus exit failed'));
      return;
    }
    if (newRound) { this.roundId = round.id; this.lastPickCount = round.picks.length; this.reveal.reset(); }
    if (round.picks.length > this.lastPickCount) {
      this.onReveal('pick');
      this.reveal.start();
    }
    this.lastPickCount = round.picks.length;
    const opening = state.phase === 'bonus' && !this.dialog.open;
    if (opening) { this.leaving = undefined; this.transition.enter(); this.onReveal('bonusOpen'); }
    element('bonus-error', HTMLElement).hidden = true;
    this.recoveryButton.disabled = !controls.recover;
    this.buttons.forEach((button, index) => {
      const pick = round.picks.find((selected) => selected.index === index);
      button.disabled = !!pick || state.phase !== 'bonus';
      button.classList.toggle('revealed', !!pick);
      const chest = !!this.theme.bonusChest;
      button.setAttribute('aria-label', pick ? this.i18n.t(chest ? 'bonus.chestPrize' : 'bonus.relicPrize', { index: index + 1, amount: this.i18n.credits(pick.amountMinor) }) : this.i18n.t(chest ? 'bonus.openChest' : 'bonus.openRelic', { index: index + 1 }));
      const value = button.querySelector('.card-value');
      if (value) value.textContent = pick ? this.i18n.credits(pick.amountMinor) : '';
    });
    element('bonus-total', HTMLElement).textContent = this.i18n.credits(round.bonusWinMinor);
    element('bonus-remaining', HTMLElement).textContent = round.status === 'settled' ? this.i18n.t('bonus.completed') : this.i18n.t('bonus.remaining', { count: 3 - round.picks.length });
    this.closeButton.hidden = round.status !== 'settled';
    this.syncInteraction();
    this.animator?.sync(round.id, round.picks.map((pick) => pick.index));
    if (opening) {
      this.dialog.scrollTop = 0;
      this.buttons.find((button) => !button.disabled)?.focus({ preventScroll: true });
    }
    if (round.status === 'settled' && this.dialog.open) this.closeButton.focus();
  }

  leave(): Promise<void> {
    this.leaving ??= this.animateOut();
    return this.leaving;
  }
  private async animateOut(): Promise<void> {
    if (!this.dialog.open) return;
    await this.reveal.wait();
    if (this.dialog.open) this.onReveal('bonusExit');
    await this.transition.leave();
  }
  private syncInteraction(): void {
    this.buttons.forEach((button) => { button.disabled = !this.canPick || !this.reveal.ready || button.classList.contains('revealed'); });
    this.closeButton.disabled = !this.canContinue || !this.reveal.ready;
  }
  destroy(): void {
    this.reveal.destroy();
    this.listeners.abort(); this.animator?.destroy(); this.transition.destroy(); this.cards.replaceChildren();
  }
}
