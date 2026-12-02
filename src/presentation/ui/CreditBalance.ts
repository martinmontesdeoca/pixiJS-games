type Progress = { kind: 'held' } | { kind: 'external' } | { kind: 'timed'; elapsedMs: number; durationMs: number };
export const creditEase = (progress: number): number => 1 - (1 - Math.min(1, Math.max(0, progress))) ** 3;

/** Shared, purely visual balance. Only confirmed server targets can be presented. */
export class CreditBalance {
  private targetMinor: number | undefined;
  private fromMinor = 0;
  private valueMinor = 0;
  private key = '';
  private progress: Progress | undefined;
  get value(): number { return this.valueMinor; }
  get pending(): boolean { return !!this.progress; }
  get counting(): boolean { return !!this.progress && this.progress.kind !== 'held'; }
  get shownMinor(): number { return this.valueMinor - this.fromMinor; }
  get fraction(): number { const total = (this.targetMinor ?? 0) - this.fromMinor; return total > 0 ? this.shownMinor / total : 1; }

  snap(confirmedMinor: number): void {
    this.validate(confirmedMinor); this.targetMinor = confirmedMinor; this.valueMinor = confirmedMinor;
    this.fromMinor = confirmedMinor; this.progress = undefined; this.key = '';
  }
  /** Unchanged WS snapshots preserve progress; a different balance cancels stale animation. */
  reconcile(confirmedMinor: number): void {
    this.validate(confirmedMinor);
    if (this.targetMinor !== confirmedMinor) this.snap(confirmedMinor);
  }
  hold(key: string, confirmedMinor: number, awardMinor: number): void {
    this.validate(confirmedMinor); this.validate(awardMinor);
    if (awardMinor > confirmedMinor) throw new RangeError('Award exceeds confirmed balance');
    if (key === this.key && confirmedMinor === this.targetMinor) return;
    this.key = key; this.targetMinor = confirmedMinor; this.fromMinor = confirmedMinor - awardMinor;
    this.valueMinor = this.fromMinor; this.progress = awardMinor > 0 ? { kind: 'held' } : undefined;
  }
  animate(key: string, confirmedMinor: number, durationMs = 850): void {
    this.validate(confirmedMinor);
    if (key === this.key && confirmedMinor === this.targetMinor) return;
    if (this.targetMinor === undefined || confirmedMinor <= this.valueMinor) { this.snap(confirmedMinor); return; }
    const from = this.valueMinor;
    this.hold(key, confirmedMinor, confirmedMinor - from); this.start(key, durationMs);
  }
  start(key: string, durationMs = 850): void {
    if (!Number.isFinite(durationMs) || durationMs <= 0) throw new RangeError('Invalid credit duration');
    if (key === this.key && this.progress?.kind === 'held') this.progress = { kind: 'timed', elapsedMs: 0, durationMs };
  }
  /** Presentation progress from the slot total or penalty scene; never credits a wallet. */
  advance(key: string, shownMinor: number): void {
    if (key !== this.key || !this.progress || !Number.isFinite(shownMinor)) return;
    this.progress = { kind: 'external' };
    this.valueMinor = Math.max(this.valueMinor, Math.min(this.targetMinor ?? 0, this.fromMinor + Math.max(0, Math.round(shownMinor))));
    if (this.valueMinor === this.targetMinor) this.progress = undefined;
  }
  update(deltaMs: number, reducedMotion: boolean): void {
    const progress = this.progress;
    if (!progress || progress.kind === 'held') return;
    if (reducedMotion) { this.finish(); return; }
    if (progress.kind !== 'timed' || !Number.isFinite(deltaMs)) return;
    progress.elapsedMs += Math.min(50, Math.max(0, deltaMs));
    const fraction = Math.min(1, progress.elapsedMs / progress.durationMs);
    this.valueMinor = this.fromMinor + Math.round(((this.targetMinor ?? this.fromMinor) - this.fromMinor) * creditEase(fraction));
    if (fraction === 1) this.finish();
  }
  finish(): void { if (this.targetMinor !== undefined) this.valueMinor = this.targetMinor; this.progress = undefined; }
  private validate(amountMinor: number): void {
    if (!Number.isSafeInteger(amountMinor) || amountMinor < 0) throw new RangeError('Invalid confirmed credit amount');
  }
}
