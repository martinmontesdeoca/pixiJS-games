/** Cosmetic gate: never changes a confirmed pick or its economic state. */
export class RevealCadence {
  private remainingMs = 0;
  private readonly waiters = new Set<() => void>();
  private disposed = false;
  get ready(): boolean { return this.remainingMs === 0; }

  start(): void {
    // Matches automatic selection: 750 ms opening plus 250 ms reading time.
    if (!this.disposed) this.remainingMs = 1000;
  }
  update(deltaMs: number, reducedMotion: boolean): boolean {
    if (this.ready) return false;
    this.remainingMs = Math.max(0, (reducedMotion ? Math.min(300, this.remainingMs) : this.remainingMs) - Math.max(0, deltaMs));
    if (this.ready) this.reset();
    return this.ready;
  }
  wait(): Promise<void> {
    if (this.ready) return Promise.resolve();
    return new Promise((resolve) => this.waiters.add(resolve));
  }
  reset(): void {
    this.remainingMs = 0;
    this.waiters.forEach((resolve) => resolve());
    this.waiters.clear();
  }
  destroy(): void { this.disposed = true; this.reset(); }
}
