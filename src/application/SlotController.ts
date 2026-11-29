import type { DemoMode, Round, Snapshot } from '../../shared/protocol';
import type { GamePort } from './GamePort';
import type { CelebrationMode } from './winCues';

export type GameState =
  | { phase: 'loading' | 'recovering' }
  | { phase: 'requesting' | 'animating'; snapshot: Snapshot; stopRequested: boolean }
  | { phase: 'ready' | 'celebrating' | 'bonus' | 'picking' | 'bonusComplete'; snapshot: Snapshot }
  | { phase: 'error'; message: string; code?: string };

export interface SlotPresentation {
  render(state: GameState): void;
  startSpin(): void;
  stopSpin(round: Round): Promise<void>;
  hurrySpin(): void;
  cancelSpin(): void;
  restore(round: Round | null): void;
  celebrate(round: Round, mode: CelebrationMode): Promise<void>;
  leaveBonus?(): Promise<void>;
}

/** Orchestrates a round without knowing about Pixi, DOM, fetch or payout rules. */
export class SlotController {
  private state: GameState = { phase: 'loading' };
  private generation = 0;
  private disposed = false;

  constructor(private readonly game: GamePort, private readonly view: SlotPresentation, private readonly newId: () => string) {}
  get phase(): GameState['phase'] { return this.state.phase; }
  private get reelStopRequested(): boolean {
    return (this.state.phase === 'requesting' || this.state.phase === 'animating') && this.state.stopRequested;
  }

  /** Restores the latest server snapshot without placing another wager or replaying a payout. */
  async recover(): Promise<void> {
    if (this.disposed || !['loading', 'ready', 'bonus', 'error'].includes(this.state.phase)) return;
    const generation = ++this.generation;
    this.set({ phase: 'recovering' });
    this.view.cancelSpin();
    try {
      const snapshot = await this.game.session();
      if (this.disposed || generation !== this.generation) return;
      this.view.restore(snapshot.round);
      this.set({ phase: snapshot.round?.status === 'bonus' ? 'bonus' : 'ready', snapshot });
    } catch (error) { if (!this.disposed && generation === this.generation) this.fail(error); }
  }

  /** Submits one intent, presents its result and reconciles the wallet before enabling play. */
  async spin(betMinor: number, demoMode: DemoMode = false): Promise<void> {
    if (this.disposed || this.state.phase !== 'ready') return;
    const previous = this.state.snapshot;
    this.set({ phase: 'requesting', snapshot: previous, stopRequested: false });
    this.view.startSpin();
    try {
      const snapshot = await this.game.spin({ requestId: this.newId(), betMinor }, demoMode);
      if (this.disposed) return;
      if (!snapshot.round) throw new Error('El servidor no devolvió una ronda.');
      const stopRequested = this.reelStopRequested;
      this.set({ phase: 'animating', snapshot, stopRequested });
      const animation = this.view.stopSpin(snapshot.round);
      if (stopRequested) this.view.hurrySpin();
      await animation;
      if (this.disposed) return;
      this.set({ phase: 'animating', snapshot, stopRequested: true });
      // Reconcile in case a retry returned an older idempotent snapshot or another tab changed state.
      const current = await this.game.session();
      if (this.disposed) return;
      if (current.round?.id !== snapshot.round.id) this.view.restore(current.round);
      else {
        this.set({ phase: 'celebrating', snapshot: current });
        await this.view.celebrate(current.round, 'base');
        if (this.disposed) return;
      }
      this.set({ phase: current.round?.status === 'bonus' ? 'bonus' : 'ready', snapshot: current });
    } catch (error) {
      if (this.disposed) return;
      this.view.cancelSpin();
      this.view.restore(previous.round);
      this.fail(error);
    }
  }

  /** Accelerates presentation only; a pending request still waits for server confirmation. */
  stopReels(): void {
    if (this.disposed || (this.state.phase !== 'requesting' && this.state.phase !== 'animating') || this.state.stopRequested) return;
    const state = this.state;
    this.set({ ...state, stopRequested: true });
    // A stop before confirmation is remembered; it never cancels or replaces the request.
    if (state.phase === 'animating') this.view.hurrySpin();
  }

  /** Requests one unrevealed bonus option and reads the resulting authoritative snapshot. */
  async pick(index: number): Promise<void> {
    if (this.disposed || this.state.phase !== 'bonus' || !this.state.snapshot.round) return;
    const previous = this.state.snapshot;
    const round = previous.round;
    if (!round || round.picks.some((pick) => pick.index === index)) return;
    this.set({ phase: 'picking', snapshot: previous });
    try {
      await this.game.pick({ requestId: this.newId(), roundId: round.id, index });
      const snapshot = await this.game.session();
      if (this.disposed) return;
      if (snapshot.round?.id !== round.id) {
        this.view.restore(snapshot.round);
        this.set({ phase: snapshot.round?.status === 'bonus' ? 'bonus' : 'ready', snapshot });
      } else this.set({ phase: snapshot.round.status === 'bonus' ? 'bonus' : 'bonusComplete', snapshot });
    } catch (error) { if (!this.disposed) this.fail(error); }
  }

  nextBonusIndex(): number | null {
    if (this.state.phase !== 'bonus' || !this.state.snapshot.round) return null;
    const picks = this.state.snapshot.round.picks;
    for (let index = 0; index < 9; index++) if (!picks.some((pick) => pick.index === index)) return index;
    return null;
  }

  /** Presents the already credited bonus total; never submits a payment command. */
  async completeBonus(): Promise<void> {
    if (this.disposed || this.state.phase !== 'bonusComplete' || !this.state.snapshot.round) return;
    const snapshot = this.state.snapshot;
    const round = snapshot.round;
    if (!round) return;
    this.set({ phase: 'celebrating', snapshot });
    try {
      await this.view.leaveBonus?.();
      if (this.disposed) return;
      await this.view.celebrate(round, 'bonus-total');
      if (!this.disposed) this.set({ phase: 'ready', snapshot });
    } catch (error) { if (!this.disposed) this.fail(error); }
  }

  destroy(): void { this.disposed = true; this.generation++; this.view.cancelSpin(); }
  private set(state: GameState): void { this.state = state; this.view.render(state); }
  private fail(error: unknown): void {
    const code = error instanceof Error && 'code' in error && typeof error.code === 'string' ? error.code : undefined;
    this.set({ phase: 'error', message: error instanceof Error ? error.message : 'Error inesperado. Recupera la ronda antes de continuar.', ...(code ? { code } : {}) });
  }
}
