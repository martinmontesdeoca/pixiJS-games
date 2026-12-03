import { raceSequence } from '../../application/racing/raceSequence';
import { raceStartSignal } from '../../application/racing/raceStartSignal';
import type { RaceStartSignal } from '../../application/racing/raceStartSignal';
import type { RaceSequence } from '../../application/racing/raceSequence';
import { Application } from 'pixi.js';
import { raceDisplayOrder } from '../../application/racing/raceTimeline';
import type { RaceSnapshot } from '../../../shared/racing';
import type { RaceTheme } from '../../themes/RaceThemeLoader';
import { RaceVisual } from './RaceVisual';
export interface RaceFrame { startSignal: RaceStartSignal; progress: number; order: readonly number[]; finished: boolean; sequence: RaceSequence; roundId: string; runnersRemaining?: number }
/** The single ticker presents an already committed server result; it never settles money. */
export class RaceScene {
  private readonly app = new Application();
  private readonly visual: RaceVisual;
  private readonly motion = matchMedia('(prefers-reduced-motion: reduce)');
  private snapshot: RaceSnapshot | undefined;
  private receivedAtMs = 0;
  private completed = '';
  private selected = 0;
  private resize: ResizeObserver | undefined;
  private readonly visibility = (): void => { if (document.hidden) this.app.stop(); else this.app.start(); };
  constructor(theme: RaceTheme, private readonly frame: (frame: RaceFrame, deltaMs: number) => void, private readonly complete: (id: string) => boolean) {
    this.visual = new RaceVisual(theme);
  }
  async initialize(host: HTMLElement): Promise<void> {
    await this.app.init({ width: 1000, height: 620, backgroundAlpha: 0, preference: 'webgl', antialias: false,
      resolution: Math.min(devicePixelRatio || 1, 1.5), autoDensity: true });
    host.append(this.app.canvas); this.app.canvas.setAttribute('aria-hidden', 'true');
    this.app.canvas.style.width = '100%'; this.app.canvas.style.height = '100%';
    const layout = (): void => {
      const mobile = matchMedia('(max-width:650px)').matches && host.clientHeight > 0;
      const width = mobile ? Math.max(560, Math.round(620 * host.clientWidth / host.clientHeight)) : 1000;
      const height = mobile ? Math.max(620, Math.round(width * host.clientHeight / host.clientWidth)) : 620;
      this.app.renderer.resize(width, height); this.visual.resize(width, height);
      if (!mobile) host.style.aspectRatio = '1000/620';
      this.app.canvas.style.width = '100%'; this.app.canvas.style.height = '100%';
    };
    this.resize = new ResizeObserver(layout); this.resize.observe(host); layout();
    this.app.stage.addChild(this.visual.root); this.app.ticker.maxFPS = 60; this.app.ticker.add(this.tick);
    document.addEventListener('visibilitychange', this.visibility); this.visibility();
  }
  select(id: number): void { this.selected = id; }
  setSurface(id: string): void { this.visual.setSurface(id); }
  restore(snapshot: RaceSnapshot): void { if (snapshot === this.snapshot) return; this.snapshot = snapshot; this.receivedAtMs = performance.now(); }
  destroy(): void {
    this.resize?.disconnect(); document.removeEventListener('visibilitychange', this.visibility);
    this.app.destroy(true, { children: true }); this.visual.destroy();
  }
  private readonly tick = (): void => {
    const deltaMs = Math.min(50, Math.max(0, this.app.ticker.deltaMS)), round = this.snapshot?.round ?? null;
    const now = (this.snapshot?.serverNowMs ?? 0) + performance.now() - this.receivedAtMs;
    const elapsedMs = round ? now - round.startsAtMs : 0;
    const sequence = raceSequence(round, now);
    const positions = this.visual.update(round, elapsedMs, this.selected, this.motion.matches, sequence);
    const finished = sequence.complete;
    const order = raceDisplayOrder(positions, round?.finishTimesMs);
    this.frame({ startSignal: raceStartSignal(round, now),
      progress: Math.max(...positions), order, finished, sequence, roundId: round?.id ?? '',
      runnersRemaining: round?.finishTimesMs.filter((time) => time > elapsedMs).length ?? 0 }, deltaMs);
    if (finished && round && this.completed !== round.id && this.complete(round.id)) this.completed = round.id;
  };
}
