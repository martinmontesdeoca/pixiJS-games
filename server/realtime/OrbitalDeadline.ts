/** Advisory wake-up only; durable settlement still happens inside the wallet transaction. */
export class OrbitalDeadline {
  private timer: ReturnType<typeof setTimeout> | undefined;
  schedule(atMs: number | undefined, refresh: () => void): void {
    this.clear();
    if (atMs === undefined) return;
    this.timer = setTimeout(refresh, Math.max(0, atMs - Date.now()) + 20);
    this.timer.unref();
  }
  clear(): void { clearTimeout(this.timer); this.timer = undefined; }
}
