import { Application, Container, Graphics } from 'pixi.js';
import type { Ticker } from 'pixi.js';
import type { Round } from '../../../shared/protocol';
import type { SymbolId } from '../../../shared/protocol';
import type { Theme } from '../../themes/schema';
import { Reel, REEL_WIDTH, CELL_HEIGHT } from './Reel';
import { Effects } from './Effects';
import { createReelFilter } from './reelShader';
import { WinDirector } from '../wins/WinDirector';
import { Localizer } from '../../localization/Localizer';
import type { CellPosition, CelebrationMode, WinCue } from '../../application/winCues';
import { hasLastReelChance } from '../../application/anticipation';
import { landingHighlights } from '../../application/reelPresentation';
import type { BonusAnimation } from './BonusAnimation';
import type { ReelStartAnimation } from './ReelStartAnimation';
import { SlotViewport } from './SlotViewport';
import { idleReelSymbols } from './idleReels';

export class SlotScene {
  private readonly app = new Application();
  private readonly world = new Container();
  private readonly reelGroup = new Container();
  private readonly effectLayer = new Container();
  private readonly effects: Effects;
  private readonly wins: WinDirector;
  private readonly filter = createReelFilter();
  private readonly reels: Reel[] = [];
  private readonly beams: Graphics[] = [];
  private theme: Theme;
  private finishing: (() => void) | undefined;
  private timeSeconds = 0;
  private effectSeconds = 0;
  private spinning = false;
  private reducedMotion = false;
  private destroyed = false;
  private anticipation: { symbols: readonly SymbolId[]; elapsedMs: number | null } | undefined;
  private host: HTMLElement | undefined;
  private viewport: SlotViewport | undefined;
  private hostLabel = '';
  private landingRound: Round | undefined;
  private bonusAnimation: BonusAnimation | undefined;
  private reelStartAnimation: ReelStartAnimation | undefined;
  private uiAnimationTick: ((deltaMs: number, reducedMotion: boolean) => void) | undefined;
  private winCount: ((roundId: string, amountMinor: number) => void) | undefined;
  private readonly motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
  private readonly onMotion = (): void => { this.reducedMotion = this.motionQuery.matches; };
  private readonly onVisibility = (): void => {
    if (document.hidden) { this.app.stop(); this.effects.clear(); this.onMystery(0, 0); }
    else this.app.start();
  };

  constructor(theme: Theme, private readonly onReelStop: () => void, private readonly onMystery: (deltaMs: number, progress: number) => void = () => undefined, onWin: (cue: WinCue, stage: 'symbols' | 'reveal') => void = () => undefined, private readonly i18n = new Localizer()) {
    this.theme = theme;
    this.effects = new Effects(theme);
    this.wins = new WinDirector({ highlight: (cells, bonus) => this.highlight(cells, bonus), celebrate: (cue) => {
      this.effects.celebrate(cue, this.reducedMotion);
      if (cue.kind !== 'total') onWin(cue, 'symbols');
      if (cue.kind === 'bonus') this.bonusAnimation?.show(cue.durationMs - cue.timing.gapMs); else this.bonusAnimation?.hide();
    }, clear: () => {
      this.bonusAnimation?.hide(); this.effects.clear();
      this.reels.forEach((reel) => reel.setHighlights(null));
    }, reveal: (cue) => { if (cue.kind !== 'bonus') onWin(cue, 'reveal'); },
    totalCount: (roundId, amountMinor) => this.winCount?.(roundId, amountMinor) }, i18n);
  }

  async initialize(host: HTMLElement): Promise<void> {
    this.host = host;
    this.hostLabel = host.getAttribute('aria-label') ?? '';
    await this.app.init({ width: 1000, height: 500, backgroundAlpha: 0, preference: 'webgl',
      antialias: false, autoDensity: true, resolution: Math.min(devicePixelRatio || 1, 1.75) });
    host.append(this.app.canvas);
    this.app.canvas.setAttribute('aria-hidden', 'true');
    this.app.stage.addChild(this.world);
    this.world.addChild(this.reelGroup);
    for (let index = 0; index < 5; index++) {
      const reel = new Reel(this.theme, index);
      reel.root.position.set(36 + index * 188, 40);
      this.reels.push(reel);
      this.reelGroup.addChild(reel.root);
      const beam = new Graphics();
      beam.position.copyFrom(reel.root.position);
      this.beams.push(beam);
      this.effectLayer.addChild(beam);
    }
    this.effectLayer.filters = [this.filter];
    this.effects.initialize(this.app.renderer);
    this.world.addChild(this.effectLayer, this.effects.particles.root);
    this.applyTheme(this.theme);
    this.viewport = new SlotViewport(host, (width, height) => this.app.renderer.resize(width, height), this.world, this.reels);
    this.reducedMotion = this.motionQuery.matches;
    this.motionQuery.addEventListener('change', this.onMotion);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.app.ticker.add(this.tick);
  }

  applyTheme(theme: Theme): void {
    this.theme = theme;
    this.reels.forEach((reel) => reel.applyTheme(theme));
    this.beams.forEach((beam) => {
      beam.clear().roundRect(0, 0, REEL_WIDTH, CELL_HEIGHT * 3, 12).fill({ color: theme.colors.accent, alpha: 0.18 });
      beam.roundRect(2, 2, REEL_WIDTH - 4, CELL_HEIGHT * 3 - 4, 12).stroke({ color: theme.colors.accent, width: 3 });
      beam.visible = false;
    });
    this.wins.cancel();
    this.effects.applyTheme(theme);
    this.bonusAnimation?.applyTheme(theme);
    this.reelStartAnimation?.applyTheme(theme);
  }

  setBonusAnimation(animation: BonusAnimation): void {
    this.bonusAnimation?.destroy();
    this.bonusAnimation = animation;
    this.wins.setBonusStage(true);
    this.world.addChild(animation.root);
  }

  previewBonusAnimation(): void { this.bonusAnimation?.preview(); }

  setReelStartAnimation(create: (reels: Container) => ReelStartAnimation): void {
    this.reelStartAnimation?.destroy();
    this.reelStartAnimation = create(this.reelGroup);
    this.world.addChild(this.reelStartAnimation.root);
  }

  setUiAnimationTick(tick: (deltaMs: number, reducedMotion: boolean) => void): void { this.uiAnimationTick = tick; }
  setWinCount(listener: (roundId: string, amountMinor: number) => void): void { this.winCount = listener; }
  refreshLocale(): void { this.hostLabel = this.i18n.t('static.canvas'); this.host?.setAttribute('aria-label', this.hostLabel); }

  startSpin(): void {
    this.cancelSpin();
    if (!this.reducedMotion) this.reelStartAnimation?.play();
    this.spinning = true;
    this.effects.clear();
    this.effectSeconds = 0;
    this.reels.forEach((reel) => reel.start());
    this.beams.forEach((beam) => { beam.visible = false; });
  }

  stopSpin(round: Round): Promise<void> {
    if (this.destroyed) return Promise.resolve();
    this.landingRound = round;
    const anticipate = !this.reducedMotion && hasLastReelChance(round.grid.slice(0, 4));
    this.anticipation = anticipate ? { symbols: round.grid[4] ?? ['gem', 'orb', 'bolt'], elapsedMs: null } : undefined;
    this.reels.forEach((reel, index) => {
      if (index === 4 && anticipate) return;
      reel.stopAt(round.grid[index] ?? ['gem', 'orb', 'bolt'], this.reducedMotion ? 160 + index * 40 : this.theme.animation.spinMs + index * this.theme.animation.staggerMs);
    });
    return new Promise((resolve) => { this.finishing = resolve; });
  }

  hurrySpin(): void {
    const round = this.landingRound;
    if (!this.spinning || !round || !this.finishing) return;
    this.reelStartAnimation?.cancel();
    this.anticipation = undefined;
    this.onMystery(0, 0);
    this.host?.setAttribute('aria-label', this.hostLabel);
    this.effects.clear();
    this.beams.forEach((beam) => { beam.visible = false; });
    this.reels.forEach((reel, index) => {
      const symbols = round.grid[index];
      if (reel.moving && symbols) reel.stopAt(symbols, 100 + index * 25, 'quick');
    });
  }

  cancelSpin(): void {
    this.reelStartAnimation?.cancel();
    this.bonusAnimation?.hide();
    this.landingRound = undefined;
    this.host?.setAttribute('aria-label', this.hostLabel);
    this.anticipation = undefined;
    this.onMystery(0, 0);
    this.wins.cancel();
    this.spinning = false;
    this.reels.forEach((reel) => reel.cancel());
    this.finishing?.();
    this.finishing = undefined;
  }

  restore(round: Round | null): void {
    this.spinning = false;
    this.beams.forEach((beam) => { beam.visible = false; });
    this.reels.forEach((reel, index) => {
      const symbols = round ? round.grid[index] : idleReelSymbols(index);
      if (!symbols) throw new Error('Missing confirmed reel');
      reel.restore(symbols);
    });
  }

  celebrate(round: Round, mode: CelebrationMode): Promise<void> { return this.wins.play(round, mode, this.reducedMotion); }

  private highlight(cells: readonly CellPosition[], bonus = false): void {
    this.reels.forEach((reel, index) => reel.setHighlights(cells.filter((cell) => cell.reel === index).map((cell) => cell.row), bonus));
  }

  private updateAnticipation(deltaMs: number): void {
    const pending = this.anticipation;
    const reel = this.reels[4];
    if (!pending || !reel) return;
    if (pending.elapsedMs === null) {
      if (!this.reels.slice(0, 4).every((stopped) => stopped.stopped)) return;
      pending.elapsedMs = 0;
      this.host?.setAttribute('aria-label', this.i18n.t('anticipation.label'));
      reel.accelerate(this.theme.animation.anticipationSpeed);
    }
    pending.elapsedMs += deltaMs;
    if (!this.reducedMotion) {
      const beam = this.beams[4];
      if (beam) beam.visible = true;
      this.effectSeconds = 0.7;
      this.effects.anticipate(4, deltaMs);
      this.onMystery(deltaMs, pending.elapsedMs / this.theme.animation.anticipationMs);
    }
    if (this.reducedMotion || pending.elapsedMs >= this.theme.animation.anticipationMs) {
      reel.stopAt(pending.symbols, this.reducedMotion ? 160 : 650);
      this.anticipation = undefined;
      this.host?.setAttribute('aria-label', this.hostLabel);
      this.onMystery(0, 0);
    }
  }

  destroy(): void {
    this.destroyed = true;
    this.viewport?.destroy();
    this.cancelSpin();
    this.motionQuery.removeEventListener('change', this.onMotion);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.app.ticker.remove(this.tick);
    this.wins.destroy();
    this.filter.destroy();
    this.effects.destroy();
    this.bonusAnimation?.destroy();
    this.reelStartAnimation?.destroy();
    this.uiAnimationTick = undefined;
    this.winCount = undefined;
    this.app.destroy(true, { children: true, texture: false, textureSource: false });
  }

  private readonly tick = (ticker: Ticker): void => {
    const deltaMs = Math.min(ticker.deltaMS, 50);
    this.timeSeconds += deltaMs / 1000;
    this.reels.forEach((reel, index) => {
      if (reel.update(deltaMs, this.reducedMotion)) {
        if (this.landingRound) {
          const landing = landingHighlights(this.landingRound, index);
          reel.setHighlights(landing.rows, landing.bonus);
          this.effects.landing(index, landing.rows, landing.bonus, this.reducedMotion);
        }
        this.onReelStop();
        const beam = this.beams[index];
        if (beam) beam.visible = true;
        this.effectSeconds = 0.4;
        this.effects.stopReel(index, this.reducedMotion);
      }
      reel.animate(this.timeSeconds, deltaMs, this.reducedMotion);
    });
    this.updateAnticipation(deltaMs);
    if (this.finishing && this.reels.every((reel) => reel.stopped)) {
      this.spinning = false;
      const finish = this.finishing;
      this.finishing = undefined;
      finish();
    }
    this.effectSeconds = Math.max(0, this.effectSeconds - deltaMs / 1000);
    this.effectLayer.visible = this.effectSeconds > 0;
    this.effectLayer.alpha = this.reducedMotion ? 0.25 : Math.min(1, this.effectSeconds * 2);
    this.filter.resources['pulseUniforms'].uniforms.uTime = this.reducedMotion ? 0 : this.timeSeconds;
    this.wins.update(deltaMs);
    this.effects.update(deltaMs, this.reducedMotion);
    this.bonusAnimation?.update(deltaMs, this.reducedMotion);
    this.reelStartAnimation?.update(deltaMs, this.reducedMotion);
    this.uiAnimationTick?.(deltaMs, this.reducedMotion);
  };
}
