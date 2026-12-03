import type { GameRoute } from '../../application/gameNavigation';
import { element } from './dom';

const stages = { slot: ['slot-root', '.machine'], penalties: ['penalty-root', '.penalty-arena'],
  orbital: ['orbital-root', '.orbital-stage'], racing: ['race-root', '.race-stage'] } as const;
const canvasSelector = '.canvas-host,.race-canvas,#penalty-canvas,.orbital-canvas';

/** Resize-only layout budgets real controls and safe areas without clipping the game. */
export class GameViewportLayout {
  private readonly observer: ResizeObserver;
  private readonly events = new AbortController();
  private readonly root: HTMLElement;
  private readonly stage: HTMLElement;
  private readonly footer: HTMLElement;
  private frame = 0;
  constructor(private readonly route: Exclude<GameRoute['kind'], 'home'>) {
    const [id, selector] = stages[route]; this.root = element(id, HTMLElement);
    const stage = this.root.querySelector<HTMLElement>(selector), footer = document.querySelector<HTMLElement>('.footer');
    if (!stage || !footer) throw new Error('Missing game layout surface');
    this.stage = stage; this.footer = footer;
    this.observer = new ResizeObserver(this.schedule); this.observer.observe(this.root); this.observer.observe(this.footer);
    for (const child of this.root.children) if (child instanceof HTMLElement) this.observer.observe(child);
    window.addEventListener('resize', this.schedule, { signal: this.events.signal });
    window.visualViewport?.addEventListener('resize', this.schedule, { signal: this.events.signal });
    this.schedule();
  }
  destroy(): void { this.events.abort(); this.observer.disconnect(); cancelAnimationFrame(this.frame); }
  private readonly schedule = (): void => {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => { this.frame = 0; this.layout(); });
  };
  private layout(): void {
    if (!matchMedia('(max-width:650px)').matches) { this.desktop(); return; }
    this.root.style.removeProperty('--desktop-game-width');
    this.root.style.removeProperty('--desktop-stage-height');
    const stage = this.stage.getBoundingClientRect();
    let afterStage = false, contentBottom = stage.bottom, endMargin = 0;
    for (const child of this.root.children) {
      if (child === this.stage) { afterStage = true; continue; }
      if (!afterStage || !(child instanceof HTMLElement)) continue;
      const style = getComputedStyle(child), rect = child.getBoundingClientRect();
      if (style.position !== 'absolute' && style.position !== 'fixed' && rect.height > 0 && rect.bottom >= contentBottom) {
        contentBottom = rect.bottom; endMargin = parseFloat(style.marginBottom) || 0;
      }
    }
    const viewportHeight = window.visualViewport?.height ?? innerHeight;
    const safeBottom = parseFloat(getComputedStyle(document.querySelector('.game-shell') ?? this.root).paddingBottom) || 0;
    const canvas = this.stage.querySelector<HTMLElement>(canvasSelector)?.getBoundingClientRect() ?? stage;
    const frameHeight = this.route === 'slot' ? 0 : Math.max(0, stage.height - canvas.height);
    const belowStage = contentBottom - stage.bottom + endMargin + frameHeight + this.footer.getBoundingClientRect().height + safeBottom + 6;
    const height = Math.max(240, Math.floor(viewportHeight - (stage.top + window.scrollY) - belowStage));
    const value = `${height}px`;
    if (this.root.style.getPropertyValue('--mobile-stage-height') !== value) this.root.style.setProperty('--mobile-stage-height', value);
  }
  private desktop(): void {
    this.root.style.removeProperty('--mobile-stage-height');
    const stage = this.stage.getBoundingClientRect(), root = this.root.getBoundingClientRect(), footer = this.footer.getBoundingClientRect();
    const viewportHeight = window.visualViewport?.height ?? innerHeight;
    const footerSpace = Math.max(0, footer.top - root.bottom) + footer.height + 8;
    const height = Math.max(100, Math.floor(viewportHeight - root.top - window.scrollY - (root.height - stage.height) - footerSpace));
    // Preserve authored scene proportions; racing uses a compact selection column beside it.
    const canvas = this.stage.querySelector<HTMLElement>(canvasSelector)?.getBoundingClientRect() ?? stage;
    if (canvas.height <= 0 || canvas.width <= 0) return;
    const ratio = canvas.width / canvas.height;
    const canvasHeight = Math.max(1, height - Math.max(0, stage.height - canvas.height));
    const inset = Math.max(0, root.width - canvas.width);
    const width = this.route === 'orbital' ? '100%' : `${Math.floor(canvasHeight * ratio + inset)}px`;
    for (const [key, value] of [['--desktop-game-width', width], ['--desktop-stage-height', `${height}px`]] as const) {
      if (this.root.style.getPropertyValue(key) !== value) this.root.style.setProperty(key, value);
    }
  }
}
