/** Owns native-dialog animations, cancellation and the lifetime of its top-layer presence. */
export class DialogTransition {
  private animation: Animation | undefined;
  private generation = 0;
  private disposed = false;
  private leaving: Promise<void> | undefined;
  constructor(private readonly dialog: HTMLDialogElement) {}

  enter(): void {
    if (this.disposed) return;
    const generation = ++this.generation;
    this.animation?.cancel();
    this.leaving = undefined;
    this.dialog.inert = false;
    if (!this.dialog.open) this.dialog.showModal();
    this.dialog.dataset['phase'] = 'entering';
    const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 620;
    const animation = this.dialog.animate([
      { opacity: 0, transform: 'translateY(36px) scale(0.86)', filter: 'blur(8px)' },
      { opacity: 1, transform: 'translateY(0) scale(1)', filter: 'blur(0)' },
    ], { duration, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    this.animation = animation;
    void animation.finished.then(() => {
      if (generation === this.generation && !this.disposed) this.dialog.dataset['phase'] = 'open';
    }).catch((error: unknown) => this.handleCancellation(error));
  }

  leave(): Promise<void> {
    if (this.disposed || !this.dialog.open) return Promise.resolve();
    if (this.leaving) return this.leaving;
    this.leaving = this.animateOut();
    return this.leaving;
  }

  destroy(): void {
    this.disposed = true;
    this.generation++;
    this.animation?.cancel();
    this.dialog.close();
  }

  private async animateOut(): Promise<void> {
    const generation = ++this.generation;
    this.animation?.cancel();
    this.dialog.inert = true;
    this.dialog.dataset['phase'] = 'exiting';
    const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 360;
    this.animation = this.dialog.animate([
      { opacity: 1, transform: 'translateY(0) scale(1)', filter: 'blur(0)' },
      { opacity: 0, transform: 'translateY(-24px) scale(1.08)', filter: 'blur(6px)' },
    ], { duration, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' });
    try { await this.animation.finished; }
    catch (error) { this.handleCancellation(error); }
    if (generation !== this.generation || this.disposed) return;
    this.dialog.close();
    this.animation.cancel();
    this.dialog.dataset['phase'] = 'closed';
    this.dialog.inert = false;
    this.leaving = undefined;
  }

  private handleCancellation(error: unknown): void {
    if (!(error instanceof DOMException && error.name === 'AbortError')) console.warn('Dialog animation failed');
  }
}
