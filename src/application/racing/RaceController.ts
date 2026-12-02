import { presentationEndsAtMs } from './raceSequence';
import type { RaceSnapshot } from '../../../shared/racing';
import type { RaceClient, RaceIntent, RaceIntents, RaceState } from './RacePort';

/** Serializes closed wagers. Skipping the presentation never changes the committed award. */
export class RaceController {
  private state: RaceState = { phase: 'loading' };
  private snapshot: RaceSnapshot | undefined;
  private busy = false;
  private needsSync = false;
  private disposed = false;
  private completedRound = '';
  constructor(private readonly client: RaceClient, private readonly intents: RaceIntents,
    private readonly render: (state: RaceState) => void, private readonly requestId: () => string) {}
  async recover(): Promise<void> {
    if (this.disposed) return;
    if (this.busy) { this.needsSync = true; return; }
    this.busy = true;
    if (this.snapshot) this.set({ phase: 'recovering', snapshot: this.snapshot });
    try {
      let snapshot = await this.client.snapshot();
      const pending = this.intents.read();
      if (pending && pending.walletRef === snapshot.walletRef) {
        this.validate(await this.client.bet(pending.command), pending);
        snapshot = await this.client.snapshot();
      }
      if (pending) this.intents.clear();
      this.accept(snapshot);
    } catch (error) { this.fail(error); }
    finally { this.finish(); }
  }
  async bet(betMinor: number, horseId: number): Promise<void> {
    if (this.busy || this.disposed || this.state.phase !== 'ready' || !this.snapshot || this.snapshot.slotBonusPending) return;
    const intent = { walletRef: this.snapshot.walletRef, command: { requestId: this.requestId(), betMinor, horseId } };
    this.busy = true; this.set({ phase: 'requesting', snapshot: this.snapshot });
    try {
      this.intents.save(intent);
      const snapshot = await this.client.bet(intent.command);
      this.validate(snapshot, intent); this.intents.clear(); this.accept(snapshot);
    } catch (error) { this.fail(error); }
    finally { this.finish(); }
  }
  complete(roundId: string): boolean {
    if (this.state.phase !== 'racing' || this.snapshot?.round?.id !== roundId) return false;
    this.completedRound = roundId;
    this.set({ phase: 'ready', snapshot: this.snapshot });
    return true;
  }
  destroy(): void { this.disposed = true; }
  private validate(snapshot: RaceSnapshot, intent: RaceIntent): void {
    const round = snapshot.round, command = intent.command;
    if (snapshot.walletRef !== intent.walletRef || !round || round.requestId !== command.requestId ||
      round.betMinor !== command.betMinor || round.horseId !== command.horseId) throw new Error('Invalid race command response');
  }
  private accept(snapshot: RaceSnapshot): void {
    this.snapshot = snapshot;
    const active = snapshot.round && snapshot.round.id !== this.completedRound && snapshot.serverNowMs < presentationEndsAtMs(snapshot.round);
    this.set({ phase: active ? 'racing' : 'ready', snapshot });
  }
  private fail(error: unknown): void {
    const code = error instanceof Error && 'code' in error && typeof error.code === 'string' ? error.code : 'RECOVERY_REQUIRED';
    const definitive = error instanceof Error && 'status' in error && typeof error.status === 'number' && error.status >= 400 &&
      error.status < 500 && error.status !== 401 && error.status !== 429;
    if (definitive) {
      try { this.intents.clear(); } catch { this.set({ phase: 'error', code: 'RACE_STORAGE', ...(this.snapshot ? { snapshot: this.snapshot } : {}) }); return; }
    }
    this.set({ phase: 'error', code, ...(this.snapshot ? { snapshot: this.snapshot } : {}) });
  }
  private set(state: RaceState): void { if (!this.disposed) { this.state = state; this.render(state); } }
  private finish(): void {
    this.busy = false;
    if (this.needsSync && !this.disposed && this.state.phase !== 'error') { this.needsSync = false; void this.recover(); }
  }
}
