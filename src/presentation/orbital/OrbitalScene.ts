import { Application } from 'pixi.js';
import type { OrbitalSnapshot } from '../../../shared/orbital';
import type { OrbitalRound } from '../../../shared/orbital';
import { orbitalMultiplier } from '../../../shared/orbital';
import { Particles } from '../pixi/Particles';
import type { OrbitalTheme } from '../../themes/OrbitalThemeLoader';
import { OrbitalVisual } from './OrbitalVisual';
import { fitOrbitalViewport } from './orbitalViewport';
import { OrbitalRoundPresentation } from './OrbitalRoundPresentation';

interface OrbitalFrame { multiplierHundredths: number; countdownSeconds: number; elapsedSeconds: number }
/** One ticker owns visual time and sound updates. Snapshot time is aligned at receipt. */
export class OrbitalScene {
  private readonly app = new Application();
  private readonly visual: OrbitalVisual;
  private readonly motion = matchMedia('(prefers-reduced-motion: reduce)');
  private snapshot: OrbitalSnapshot | undefined;
  private shownRound: OrbitalRound | null = null;
  private receivedAtMs = 0;
  private resize: ResizeObserver | undefined;
  private readonly particles = new Particles(48);
  private lastStatus = '';
  private lastRound = '';
  private readonly visibility = (): void => { if (document.hidden) this.app.stop(); else this.app.start(); };
  constructor(private readonly theme: OrbitalTheme, private readonly frame: (frame: OrbitalFrame, deltaMs: number) => void,
    private readonly presentation = new OrbitalRoundPresentation()) { this.visual = new OrbitalVisual(theme); }
  async initialize(host: HTMLElement): Promise<void> {
    await this.app.init({ width: 1000, height: 550, backgroundAlpha: 0, preference: 'webgl', antialias: false,
      resolution: Math.min(devicePixelRatio || 1, 1.5), autoDensity: true });
    host.append(this.app.canvas); this.app.canvas.setAttribute('aria-hidden', 'true');
    this.app.canvas.style.width = '100%'; this.app.canvas.style.height = '100%';
    this.app.stage.addChild(this.visual.root, this.particles.root); this.app.ticker.maxFPS = 60;
    const layout = (): void => {
      const height = fitOrbitalViewport(host.clientWidth, host.clientHeight, this.app.canvas.style,
        (width, nextHeight) => this.app.renderer.resize(width, nextHeight));
      if (height !== undefined) this.visual.resize(height);
    };
    this.resize = new ResizeObserver(layout); this.resize.observe(host); layout();
    this.app.ticker.add(this.tick); document.addEventListener('visibilitychange', this.visibility); this.visibility();
  }
  selectShip(id: string): void {
    const selected = this.theme.ships.find((entry) => entry.id === id);
    if (!selected) throw new Error('Unknown Orbital ship');
    this.visual.selectShip(selected.src);
  }
  restore(snapshot: OrbitalSnapshot): void {
    const round = snapshot.round;
    this.shownRound = this.presentation.present(round);
    if (round && round.status !== 'flying' && this.lastRound === round.id && this.lastStatus === 'flying' && !this.motion.matches)
      this.particles.burst(this.visual.ship.x, this.visual.ship.y, 36, round.status === 'cashed' ? [this.theme.colors.accent, this.theme.colors.text] : [this.theme.colors.gold, this.theme.colors.secondary]);
    if (round?.id !== this.lastRound) this.particles.clear();
    this.lastRound = round?.id ?? ''; this.lastStatus = round?.status ?? '';
    this.snapshot = snapshot; this.receivedAtMs = performance.now();
  }
  destroy(): void { this.resize?.disconnect(); document.removeEventListener('visibilitychange', this.visibility); this.app.destroy(true, { children: true }); }
  private readonly tick = (): void => {
    const deltaMs = Math.min(50, Math.max(0, this.app.ticker.deltaMS));
    const round = this.shownRound;
    const now = (this.snapshot?.serverNowMs ?? 0) + performance.now() - this.receivedAtMs;
    const flying = round?.status === 'flying';
    const elapsedMs = round ? now - round.startsAtMs : 0;
    const multiplierHundredths = !round ? 100 : flying ? orbitalMultiplier(elapsedMs) : round.multiplierHundredths;
    const progress = Math.log(multiplierHundredths / 100) / Math.log(20);
    this.visual.update(deltaMs / 1000, progress, !!flying && elapsedMs >= 0, round?.status === 'crashed', this.motion.matches);
    this.particles.update(deltaMs / 1000);
    this.frame({ multiplierHundredths, elapsedSeconds: round ? Math.max(0, ((flying ? now : round.endedAtMs ?? round.startsAtMs) - round.startsAtMs) / 1000) : 0, countdownSeconds: flying ? Math.max(0, Math.ceil(-elapsedMs / 1000)) : 0 }, deltaMs);
  };
}
