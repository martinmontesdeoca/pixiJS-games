import type { PenaltyKick, PenaltySnapshot } from '../../../shared/penalties';
import { penaltyKickSchema } from '../../../shared/penalties';
import type { PenaltyAim } from '../../../shared/penalties';
import type { PenaltyIntentStore, PenaltyPort, PenaltyPresentation, PenaltyState } from './PenaltyPort';

/** Coordinates one wager and its presentation, retaining uncertain intents for recovery. */
export class PenaltyController {
  private state: PenaltyState = { phase: 'loading' };
  private disposed = false;
  constructor(private readonly game: PenaltyPort, private readonly view: PenaltyPresentation,
    private readonly intents: PenaltyIntentStore, private readonly newId: () => string) {}
  get phase(): PenaltyState['phase'] { return this.state.phase; }
  get canConfigure(): boolean { return this.phase === 'ready'; }

  /** Replays a stored intent with its original key before accepting new wagers. */
  async recover(): Promise<void> {
    if (this.disposed || !['loading', 'ready', 'error'].includes(this.phase)) return;
    this.view.cancel();
    this.set({ phase: 'recovering' });
    try {
      let snapshot = await this.game.session();
      const pending = this.intents.read();
      if (pending && pending.walletRef === snapshot.walletRef) {
        // Resubmit the same intention: an absent history entry alone cannot disprove a late commit.
        await this.game.kick(pending.command);
        snapshot = await this.game.session();
      }
      if (this.disposed) return;
      this.intents.clear(); this.view.restore(snapshot.round);
      this.set({ phase: 'ready', snapshot });
    } catch (error) { this.fail(error); }
  }

  /**
   * Persists and submits one wager, then animates only the confirmed server result.
   * Concurrent calls outside ready are ignored; animation skips have no economic effect.
   */
  async shoot(betMinor: number, zone: number, aim?: PenaltyAim): Promise<void> {
    if (this.disposed || this.state.phase !== 'ready') return;
    const snapshot = this.state.snapshot;
    let latestSnapshot = snapshot;
    if (snapshot.slotBonusPending) return;
    try {
      const command: PenaltyKick = penaltyKickSchema.parse({ requestId: this.newId(), betMinor, zone, ...(aim ? { aim } : {}) });
      if (this.intents.read()) throw new Error('Unresolved penalty intention');
      // Persistence must succeed before issuing a wager that might outlive this page.
      this.intents.save({ walletRef: snapshot.walletRef, command });
      this.set({ phase: 'requesting', snapshot });
      const confirmed = await this.game.kick(command);
      if (this.disposed) return;
      const round = confirmed.round;
      if (!round || round.requestId !== command.requestId || round.zone !== command.zone ||
        round.betMinor !== command.betMinor || confirmed.walletRef !== snapshot.walletRef ||
        round.aim?.xPermille !== command.aim?.xPermille || round.aim?.yPermille !== command.aim?.yPermille) throw new Error('Mismatched penalty response');
      latestSnapshot = confirmed;
      this.intents.clear();
      this.set({ phase: 'animating', snapshot: confirmed, round });
      await this.view.play(round);
      if (!this.disposed) this.set({ phase: 'ready', snapshot: confirmed });
    } catch (error) { this.fail(error, latestSnapshot); }
  }
  destroy(): void { this.disposed = true; this.view.cancel(); }
  private set(state: PenaltyState): void { if (!this.disposed) { this.state = state; this.view.render(state); } }
  private fail(error: unknown, snapshot?: PenaltySnapshot): void {
    const code = error instanceof Error && 'code' in error && typeof error.code === 'string' ? error.code : 'PENALTY_UNCERTAIN';
    // These business rejections run AFTER the server's replay lookup. Gateway/auth/rate
    // errors may follow an earlier accepted attempt, so a generic 4xx proves nothing.
    if (['INSUFFICIENT_FUNDS', 'BONUS_PENDING', 'SESSION_LIMIT'].includes(code)) {
      try { this.intents.clear(); } catch { this.set({ phase: 'error', code: 'PENALTY_STORAGE' }); return; }
    }
    this.set({ phase: 'error', code, ...(snapshot ? { snapshot } : {}) });
  }
}
