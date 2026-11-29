import { buildWinCues, cuePresentation } from '../../application/winCues';
import type { CellPosition, CelebrationMode, WinCue } from '../../application/winCues';
import type { Round } from '../../../shared/protocol';
import { reducedWinTiming, timingDuration } from '../../application/winTiming';
import { element } from '../ui/dom';
import { Localizer } from '../../localization/Localizer';

export interface WinEffects {
  highlight(cells: readonly CellPosition[], bonus: boolean): void;
  celebrate(cue: WinCue): void;
  clear?(): void;
  totalCount?(roundId: string, amountMinor: number): void;
  reveal?(cue: WinCue): void;
}

/** Advances from the shared Pixi ticker; no extra animation loop or timers. */
export class WinDirector {
  private readonly overlay = element('win-overlay', HTMLDivElement);
  private readonly title = element('win-overlay-title', HTMLElement);
  private readonly value = element('win-overlay-value', HTMLElement);
  private readonly subtitle = element('win-overlay-subtitle', HTMLElement);
  private readonly skip = element('win-skip', HTMLButtonElement);
  private cues: readonly WinCue[] = [];
  private index = 0;
  private elapsedMs = 0;
  private counterMs = 0;
  private finish: (() => void) | undefined;
  private bonusStage = false;
  private roundId = '';
  private revealed = false;
  private resting = false;
  private lastAmountMinor = -1;
  private readonly onSkip = (): void => {
    if (this.skip.disabled || !this.finish || !this.canSkipToCount()) return;
    const totalIndex = this.cues.findIndex((cue, index) => index >= this.index && cue.kind === 'total');
    if (totalIndex < 0) return;
    this.index = totalIndex;
    this.enter(true);
    this.update(0);
  };

  constructor(private readonly effects: WinEffects, private readonly i18n = new Localizer()) { this.skip.addEventListener('click', this.onSkip); }
  setBonusStage(enabled: boolean): void { this.bonusStage = enabled; }

  play(round: Round, mode: CelebrationMode, reducedMotion: boolean): Promise<void> {
    this.cancel();
    this.roundId = round.id;
    this.cues = buildWinCues(round, mode).map((cue) => {
      const timing = reducedMotion ? reducedWinTiming(cue.timing) : cue.timing;
      return { ...cue, timing, durationMs: timingDuration(timing) };
    });
    if (!this.cues.length) return Promise.resolve();
    this.index = 0;
    const promise = new Promise<void>((resolve) => { this.finish = resolve; });
    this.enter();
    return promise;
  }

  update(deltaMs: number): void {
    const cue = this.cues[this.index];
    if (!cue || !this.finish) return;
    this.elapsedMs += Math.max(0, deltaMs);
    this.counterMs += Math.max(0, deltaMs);
    const presentation = cuePresentation(cue, this.elapsedMs);
    this.skip.hidden = this.skip.disabled || !this.canSkipToCount();
    this.overlay.hidden = !presentation.visible;
    if (presentation.visible && !this.revealed) { this.revealed = true; this.effects.reveal?.(cue); }
    if (presentation.phase === 'gap' && !this.resting) { this.resting = true; this.effects.clear?.(); }
    this.overlay.dataset['phase'] = presentation.phase;
    this.overlay.style.setProperty('--win-reveal', String(presentation.reveal));
    const progress = presentation.progress;
    if (this.counterMs >= 40 || progress === 1) {
      this.counterMs = 0;
      const eased = 1 - (1 - progress) ** 3;
      const amountMinor = Math.round(cue.amountMinor * eased);
      if (amountMinor !== this.lastAmountMinor) {
        this.lastAmountMinor = amountMinor;
        this.value.textContent = cue.kind === 'bonus' ? this.i18n.t('win.selections') : this.i18n.credits(amountMinor);
        if (cue.kind === 'total') this.effects.totalCount?.(this.roundId, amountMinor);
      }
    }
    this.overlay.style.setProperty('--win-progress', String(Math.max(0, Math.min(1, (this.elapsedMs - cue.introMs) / (cue.durationMs - cue.introMs)))));
    if (this.elapsedMs < cue.durationMs) return;
    const remainingMs = this.elapsedMs - cue.durationMs;
    this.index++;
    if (this.index >= this.cues.length) this.cancel(); else this.enter();
    if (remainingMs > 0) this.update(remainingMs);
  }

  cancel(): void {
    this.effects.clear?.();
    this.cues = [];
    this.overlay.hidden = true;
    this.skip.hidden = true;
    this.finish?.();
    this.finish = undefined;
  }

  destroy(): void { this.cancel(); this.skip.removeEventListener('click', this.onSkip); }

  private canSkipToCount(): boolean {
    const current = this.cues[this.index];
    if (!current) return false;
    if (current.kind === 'total') return this.elapsedMs < current.timing.introMs + current.timing.enterMs;
    return current.kind === 'line' && this.cues.some((cue, index) => index > this.index && cue.kind === 'total');
  }

  private enter(countOnly = false): void {
    const cue = this.cues[this.index];
    if (!cue) return;
    this.effects.clear?.();
    this.elapsedMs = countOnly ? cue.timing.introMs + cue.timing.enterMs : 0;
    this.counterMs = 0;
    this.revealed = false;
    this.resting = false;
    this.lastAmountMinor = 0;
    this.overlay.style.setProperty('--win-progress', '0');
    this.overlay.style.setProperty('--win-reveal', countOnly ? '1' : '0');
    this.skip.hidden = this.skip.disabled || !this.canSkipToCount();
    this.overlay.hidden = !countOnly && cue.introMs > 0;
    this.overlay.className = `win-overlay win-${cue.tier}${cue.kind === 'line' ? ' win-line' : cue.kind === 'bonus' ? ` win-bonus${this.bonusStage ? ' win-emblem' : ''}` : ''}`;
    const anchor = cue.kind === 'line' ? cue.cells[Math.floor(cue.cells.length / 2)] : undefined;
    this.overlay.style.left = anchor ? `${(124 + anchor.reel * 188) / 10}%` : '50%';
    this.overlay.style.top = anchor ? `${(90 + anchor.row * 140) / 5}%` : cue.kind === 'bonus' && this.bonusStage ? '86%' : '50%';
    this.title.textContent = cue.kind === 'line'
      ? this.i18n.t('win.lineTitle', { index: cue.ordinal ?? 1, count: cue.lineCount ?? 1 })
      : this.i18n.t(cue.kind === 'bonus' ? 'win.bonus' : cue.tier === 'mega' ? 'win.mega'
        : cue.tier === 'big' ? 'win.big' : cue.returnedStake ? 'win.returned' : 'win.total');
    this.value.textContent = cue.kind === 'bonus' ? this.i18n.t('win.selections') : this.i18n.credits(0);
    this.subtitle.textContent = this.i18n.t(cue.kind === 'line' ? 'win.lineSubtitle' : cue.kind === 'bonus' ? 'win.bonusSubtitle' : 'win.totalSubtitle');
    if (!countOnly) {
      this.effects.highlight(cue.cells, cue.kind === 'bonus');
      this.effects.celebrate(cue);
    }
    if (cue.kind === 'total') this.effects.totalCount?.(this.roundId, 0);
  }
}
