import type { OrbitalSnapshot } from '../../../shared/orbital';
import type { OrbitalClient, OrbitalIntents, OrbitalState, OrbitalIntent } from './OrbitalPort';

/** Serializes commands and recovery. Presentation clocks never authorize a withdrawal. */
export class OrbitalController {
  private state: OrbitalState = { phase: 'loading' };
  private snapshot: OrbitalSnapshot | undefined;
  private busy = false;
  private needsSync = false;
  private disposed = false;
  constructor(private readonly client: OrbitalClient, private readonly intents: OrbitalIntents,
    private readonly render: (state: OrbitalState) => void, private readonly requestId: () => string) {}

  async recover(): Promise<void> {
    if (this.disposed) return;
    if (this.busy) { this.needsSync = true; return; }
    this.busy = true;
    if (this.snapshot) this.set({ phase: 'recovering', snapshot: this.snapshot });
    try {
      let snapshot = await this.client.snapshot();
      const pending = this.intents.read();
      if (pending && pending.walletRef === snapshot.walletRef) {
        await this.send(pending);
        snapshot = await this.client.snapshot();
      }
      if (pending) this.intents.clear();
      this.accept(snapshot);
    } catch (error) { this.fail(error); }
    finally { this.finish(); }
  }
  launch(betMinor: number, autoCashoutHundredths: number | null): Promise<void> {
    if (this.state.phase !== 'ready' || !this.snapshot || this.snapshot.slotBonusPending) return Promise.resolve();
    return this.execute({ kind: 'launch', walletRef: this.snapshot.walletRef,
      command: { requestId: this.requestId(), betMinor, autoCashoutHundredths } });
  }
  cashout(): Promise<void> {
    const round = this.snapshot?.round;
    if (this.state.phase !== 'flying' || !this.snapshot || !round) return Promise.resolve();
    return this.execute({ kind: 'cashout', walletRef: this.snapshot.walletRef,
      command: { requestId: this.requestId(), roundId: round.id } });
  }
  destroy(): void { this.disposed = true; }
  private async execute(intent: OrbitalIntent): Promise<void> {
    if (this.busy || this.disposed || !this.snapshot) return;
    this.busy = true; this.set({ phase: 'requesting', snapshot: this.snapshot });
    try {
      this.intents.save(intent);
      const snapshot = await this.send(intent);
      this.intents.clear(); this.accept(snapshot);
    } catch (error) { this.fail(error); }
    finally { this.finish(); }
  }
  private send(intent: OrbitalIntent): Promise<OrbitalSnapshot> {
    return intent.kind === 'launch' ? this.client.launch(intent.command) : this.client.cashout(intent.command);
  }
  private accept(snapshot: OrbitalSnapshot): void {
    this.snapshot = snapshot;
    this.set({ phase: snapshot.round?.status === 'flying' ? 'flying' : 'ready', snapshot });
  }
  private fail(error: unknown): void {
    const code = error instanceof Error && 'code' in error && typeof error.code === 'string' ? error.code : 'RECOVERY_REQUIRED';
    // Definitive rejections cannot have applied an economic command; uncertain failures retain it.
    const definitive = error instanceof Error && 'status' in error && typeof error.status === 'number' && error.status >= 400 && error.status < 500 && error.status !== 429;
    if (definitive) {
      try { this.intents.clear(); } catch { this.set({ phase: 'error', code: 'ORBITAL_STORAGE', ...(this.snapshot ? { snapshot: this.snapshot } : {}) }); return; }
    }
    this.set({ phase: 'error', code, ...(this.snapshot ? { snapshot: this.snapshot } : {}) });
  }
  private set(state: OrbitalState): void { if (!this.disposed) { this.state = state; this.render(state); } }
  private finish(): void {
    this.busy = false;
    if (this.needsSync && !this.disposed && this.state.phase !== 'error') { this.needsSync = false; void this.recover(); }
  }
}
