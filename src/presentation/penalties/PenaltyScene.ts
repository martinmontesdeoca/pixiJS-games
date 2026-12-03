import { Application, Container, Graphics, Text } from 'pixi.js';
import { creditEase } from '../ui/CreditBalance';
import type { Ticker } from 'pixi.js';
import type { PenaltyAim, PenaltyRound } from '../../../shared/penalties';
import { DEFAULT_AIM } from '../../application/penalties/penaltyAim';
import { penaltyFrame, penaltyResultTiming, penaltyResultVisible } from '../../application/penalties/penaltyTimeline';
import type { PenaltyTiming } from '../../application/penalties/penaltyTimeline';
import type { PenaltyTheme } from '../../themes/penaltyTheme';
import type { Localizer } from '../../localization/Localizer';
import type { KitColors } from '../../themes/penaltyArt';
import { Particles } from '../pixi/Particles';
import type { PenaltyVisual } from './PenaltyVisual';
import { penaltyViewport } from './penaltyViewport';

interface SceneEvents { sound(cue: 'kick' | 'goal' | 'save', celebrationMs?: number): void; count(amountMinor: number): void; tick(deltaMs: number): void; result(round: PenaltyRound | null): void }
interface Playback { round: PenaltyRound; elapsedMs: number; impacted: boolean; resolve(): void }

/** Owns the single clock; interchangeable visuals consume the settled round. */
export class PenaltyScene {
  private readonly app = new Application();
  private readonly world = new Container();
  private readonly particles = new Particles(60);
  private readonly resultBackdrop = new Graphics();
  private readonly result = new Text({ text: '', style: { fontFamily: 'Arial', fontWeight: '900', fontSize: 45, fill: '#ffffff', letterSpacing: 3 } });
  private readonly value = new Text({ text: '', style: { fontFamily: 'Arial', fontWeight: '700', fontSize: 24, fill: '#ffffff' } });
  private visual: PenaltyVisual;
  private host: HTMLElement | undefined;
  private resize: ResizeObserver | undefined;
  private playback: Playback | undefined;
  private timeSeconds = 0;
  private lastRound: PenaltyRound | null = null;
  private destroyed = false;
  private aim: PenaltyAim = DEFAULT_AIM;
  private interactive = false;
  private clothing: { striker: KitColors; keeper: KitColors } | undefined;
  private readonly motion = matchMedia('(prefers-reduced-motion: reduce)');
  private readonly visibility = (): void => { if (document.hidden) this.app.stop(); else this.app.start(); };
  constructor(private theme: PenaltyTheme, private readonly i18n: Localizer, private readonly events: SceneEvents, visual: PenaltyVisual) {
    this.visual = visual;
    this.result.anchor.set(.5); this.value.anchor.set(.5);
  }
  async initialize(host: HTMLElement): Promise<void> {
    this.host = host;
    await this.app.init({ width: this.visual.width, height: this.visual.height, backgroundAlpha: 0, preference: 'webgl', antialias: false,
      autoDensity: true, resolution: Math.min(devicePixelRatio || 1, 1.5) });
    host.append(this.app.canvas); this.app.canvas.setAttribute('aria-hidden', 'true');
    this.app.canvas.style.width = '100%'; this.app.canvas.style.height = '100%';
    this.app.stage.addChild(this.world);
    this.world.addChild(this.visual.root, this.particles.root, this.resultBackdrop, this.result, this.value);
    this.layout(); this.applyTheme(this.theme); this.restore(null);
    this.resize = new ResizeObserver(() => this.layout()); this.resize.observe(host);
    this.app.ticker.maxFPS = 60; this.app.ticker.add(this.tick);
    document.addEventListener('visibilitychange', this.visibility);
    if (document.hidden) this.app.stop();
  }
  setVisual(next: PenaltyVisual): void {
    if (this.playback || this.destroyed) throw new Error('Cannot replace penalty graphics during playback');
    const previous = this.visual;
    next.applyTheme(this.theme);
    if (this.clothing) next.kits(this.clothing.striker, this.clothing.keeper);
    next.selectAim(this.aim); next.setInteractive(this.interactive); next.reset();
    this.visual = next; previous.root.removeFromParent(); this.world.addChildAt(next.root, 0);
    previous.destroy(); this.layout();
  }
  applyTheme(theme: PenaltyTheme): void {
    this.theme = theme; this.visual.applyTheme(theme);
    if (this.clothing) this.visual.kits(this.clothing.striker, this.clothing.keeper);
    else this.visual.kits({ shirt: theme.penalties?.kit ?? theme.colors.accent, shorts: '#172438', socks: '#edf1f5' },
      { shirt: theme.penalties?.keeperKit ?? theme.colors.secondary, shorts: '#172438', socks: '#172438' });
    this.result.style.fill = theme.colors.accent; this.value.style.fill = theme.colors.gold;
    this.resultBackdrop.clear().roundRect(-215, -32, 430, 99, 14).fill({ color: theme.colors.background, alpha: .94 })
      .stroke({ color: theme.colors.accent, alpha: .65, width: 2 });
  }
  selectAim(aim: PenaltyAim): void { this.aim = { ...aim }; this.visual.selectAim(aim); }
  setKits(striker: KitColors, keeper: KitColors): void {
    this.clothing = { striker: { ...striker }, keeper: { ...keeper } }; this.visual.kits(striker, keeper);
  }
  setInteractive(enabled: boolean): void { this.interactive = enabled; this.visual.setInteractive(enabled); }
  refreshLocale(): void { this.showResult(this.lastRound); }
  play(round: PenaltyRound): Promise<void> {
    this.cancel(); this.visual.reset();
    return new Promise((resolve) => { this.playback = { round, elapsedMs: 0, impacted: false, resolve }; });
  }
  restore(_round: PenaltyRound | null): void {
    this.cancel(); this.visual.reset();
  }
  skip(): void {
    const active = this.playback;
    if (!active) return;
    const timing = this.timing(), elapsedMs = timing.contactMs + timing.flightMs + timing.celebrateMs;
    this.visual.animate(active.round, penaltyFrame(elapsedMs, timing), true);
    this.impact(active, true); this.events.count(active.round.payoutMinor); this.finish();
  }
  cancel(): void {
    const active = this.playback; this.playback = undefined; active?.resolve(); this.particles.clear(); this.showResult(null);
  }
  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true; this.cancel();
    this.resize?.disconnect();
    document.removeEventListener('visibilitychange', this.visibility);
    this.app.ticker.remove(this.tick); this.visual.root.removeFromParent(); this.visual.destroy();
    this.app.destroy(true, { children: true });
  }
  private layout(): void {
    const viewport = penaltyViewport(this.visual.width, this.visual.height, this.host?.clientWidth ?? 0, this.host?.clientHeight ?? 0,
      matchMedia('(max-width:650px)').matches);
    this.app.renderer.resize(viewport.width, viewport.height); this.world.x = -viewport.offsetX;
    this.visual.resize?.(viewport.height);
    // autoDensity writes pixel dimensions during resize; keep the CSS viewport responsive.
    this.app.canvas.style.width = '100%'; this.app.canvas.style.height = '100%';
    if (this.host) this.host.style.aspectRatio = viewport.width === this.visual.width ? `${viewport.width}/${viewport.height}` : 'auto';
    const centerX = viewport.offsetX + viewport.width / 2;
    const anchor = this.visual.resultAnchor?.() ?? { x: centerX, y: 48 };
    this.result.position.copyFrom(anchor); this.value.position.set(anchor.x, anchor.y + 39);
    this.resultBackdrop.position.copyFrom(anchor);
  }
  private timing(): PenaltyTiming {
    const timing = this.motion.matches ? { contactMs: 100, flightMs: 220, celebrateMs: 650 }
      : { contactMs: this.visual.contactMs, flightMs: this.theme.penalties?.flightMs ?? 740,
        celebrateMs: this.theme.penalties?.celebrateMs ?? 1250 };
    return penaltyResultTiming(timing, this.playback?.round.outcome ?? 'goal');
  }
  private showResult(round: PenaltyRound | null): void {
    this.lastRound = round;
    this.resultBackdrop.visible = !!round;
    this.result.text = round ? this.i18n.t(round.outcome === 'goal' ? 'penalty.goal' : 'penalty.save') : '';
    this.value.text = round?.payoutMinor ? `+${this.i18n.credits(round.payoutMinor)}` : '';
    this.events.result(round);
  }
  private impact(active: Playback, skipped = false): void {
    if (active.impacted) return;
    active.impacted = true; this.events.sound(active.round.outcome, skipped ? 0 : this.visual.celebrationDurationMs); this.showResult(active.round);
    if (active.round.outcome === 'goal' && !this.motion.matches) {
      const target = this.visual.target(active.round.zone, active.round.aim);
      this.particles.burst(target.x, target.y, this.theme.penalties?.particles ?? 32,
        [this.theme.colors.accent, this.theme.colors.gold, '#ffffff'], 'confetti');
    }
  }
  private finish(): void {
    const active = this.playback; this.playback = undefined;
    this.showResult(null); this.result.scale.set(1); this.visual.reset(); active?.resolve();
  }
  private readonly tick = (ticker: Ticker): void => {
    const deltaMs = Math.min(50, Math.max(0, ticker.deltaMS));
    this.timeSeconds += deltaMs / 1000;
    const reduced = this.motion.matches;
    this.visual.ambient(this.timeSeconds, reduced);
    this.particles.update(deltaMs / 1000); this.events.tick(deltaMs);
    const active = this.playback;
    if (!active) { this.visual.idle(this.timeSeconds, reduced); return; }
    const previousMs = active.elapsedMs; active.elapsedMs += deltaMs;
    const timing = this.timing(), frame = penaltyFrame(active.elapsedMs, timing);
    if (previousMs < timing.contactMs && frame.contact) this.events.sound('kick');
    this.visual.animate(active.round, frame, reduced);
    if (frame.impact) {
      this.impact(active);
      const amountMinor = Math.round(active.round.payoutMinor * creditEase(frame.count));
      this.events.count(amountMinor);
      if (this.lastRound && !penaltyResultVisible(active.round.outcome, frame)) this.showResult(null);
      if (this.lastRound && active.round.outcome === 'goal') this.value.text = `+${this.i18n.credits(amountMinor)}`;
      this.result.scale.set(reduced ? 1 : 1 + Math.sin(Math.min(1, frame.afterImpactMs / 400) * Math.PI) * .12);
      if (frame.complete) this.finish();
    }
  };
}
