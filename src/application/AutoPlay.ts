export interface DelayTask { promise: Promise<void>; cancel(): void }
export interface Scheduler { delay(durationMs: number): DelayTask }
export interface AutoPlayGame {
  readonly phase: string;
  spin(betMinor: number): Promise<void>;
  pick(index: number): Promise<void>;
  completeBonus(): Promise<void>;
  nextBonusIndex(): number | null;
}
export interface AutoPlayState { running: boolean; remaining: number; bonusWaitSeconds: number }

/** Sequential automation; stopping never cancels or invents an economic result. */
export class AutoPlay {
  private generation = 0;
  private active = false;
  private remaining = 0;
  private pending: DelayTask | undefined;
  get running(): boolean { return this.active; }

  constructor(private readonly game: AutoPlayGame, private readonly scheduler: Scheduler, private readonly onChange: (state: AutoPlayState) => void) {}

  async start(betMinor: number, count = 25): Promise<void> {
    if (this.active || !this.isReady() || !Number.isInteger(count) || count < 1 || count > 100) return;
    const generation = ++this.generation;
    this.active = true;
    this.remaining = count;
    this.emit();
    try {
      while (this.current(generation) && this.remaining > 0) {
        if (!this.isReady()) break;
        await this.game.spin(betMinor);
        if (!this.current(generation)) return;
        this.remaining--;
        this.emit();
        if (this.game.phase === 'bonus' || this.game.phase === 'bonusComplete' || this.game.phase === 'picking') await this.finishBonus(generation);
        if (!this.current(generation) || !this.isReady()) break;
        if (this.remaining > 0) await this.wait(650);
      }
    } finally { if (generation === this.generation) this.stop(); }
  }

  stop(): void {
    this.generation++;
    this.active = false;
    this.remaining = 0;
    this.pending?.cancel();
    this.pending = undefined;
    this.emit();
  }

  private async finishBonus(generation: number): Promise<void> {
    for (let seconds = 10; seconds > 0 && this.current(generation); seconds--) {
      if (this.game.phase === 'ready' || this.game.phase === 'error') return;
      this.emit(seconds);
      await this.wait(1000);
    }
    this.emit();
    while (this.current(generation)) {
      if (this.game.phase === 'bonusComplete') {
        await this.wait(1800);
        if (this.current(generation) && this.game.phase === 'bonusComplete') await this.game.completeBonus();
        continue;
      }
      if (this.game.phase === 'picking' || this.game.phase === 'celebrating') { await this.wait(100); continue; }
      if (this.game.phase !== 'bonus') return;
      const index = this.game.nextBonusIndex();
      if (index === null) return;
      await this.game.pick(index);
      if (this.current(generation) && this.game.phase === 'bonus') await this.wait(1000);
    }
  }

  private current(generation: number): boolean { return this.active && generation === this.generation; }
  private isReady(): boolean { return this.game.phase === 'ready'; }
  private emit(bonusWaitSeconds = 0): void { this.onChange({ running: this.active, remaining: this.remaining, bonusWaitSeconds }); }
  private async wait(durationMs: number): Promise<void> {
    const task = this.scheduler.delay(durationMs);
    this.pending = task;
    await task.promise;
    if (this.pending === task) this.pending = undefined;
  }
}
