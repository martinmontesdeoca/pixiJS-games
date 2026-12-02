import type { GameRoute } from '../../application/gameNavigation';
import { element } from './dom';

const stages = { slot: ['slot-root', '.machine'], penalties: ['penalty-root', '.penalty-arena'],
  orbital: ['orbital-root', '.orbital-stage'], racing: ['race-root', '.race-stage'] } as const;

/** One-shot resize work gives the scene all space left by real controls and safe areas. */
export class MobileGameLayout {
  private readonly observer: ResizeObserver;
  private readonly events = new AbortController();
  private readonly root: HTMLElement;
  private readonly stage: HTMLElement;
  private readonly footer: HTMLElement;
  private frame = 0;
  constructor(route: Exclude<GameRoute['kind'], 'home'>) {
    const [id, selector] = stages[route]; this.root = element(id, HTMLElement);
    const stage = this.root.querySelector<HTMLElement>(selector), footer = document.querySelector<HTMLElement>('.footer');
    if (!stage || !footer) throw new Error('Missing mobile game layout surface');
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
    if (!matchMedia('(max-width:650px)').matches) { this.root.style.removeProperty('--mobile-stage-height'); return; }
    const stage = this.stage.getBoundingClientRect();
    let afterStage = false, contentBottom = stage.bottom;
    for (const child of this.root.children) {
      if (child === this.stage) { afterStage = true; continue; }
      if (!afterStage || !(child instanceof HTMLElement)) continue;
      const style = getComputedStyle(child), rect = child.getBoundingClientRect();
      if (style.position !== 'absolute' && style.position !== 'fixed' && rect.height > 0) contentBottom = Math.max(contentBottom, rect.bottom);
    }
    const viewportHeight = window.visualViewport?.height ?? innerHeight;
    const safeBottom = parseFloat(getComputedStyle(document.querySelector('.game-shell') ?? this.root).paddingBottom) || 0;
    const belowStage = contentBottom - stage.bottom + this.footer.getBoundingClientRect().height + safeBottom + 6;
    const height = Math.max(240, Math.floor(viewportHeight - (stage.top + window.scrollY) - belowStage));
    const value = `${height}px`;
    if (this.root.style.getPropertyValue('--mobile-stage-height') !== value) this.root.style.setProperty('--mobile-stage-height', value);
  }
}
