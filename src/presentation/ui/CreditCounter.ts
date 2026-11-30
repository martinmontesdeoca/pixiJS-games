import type { Snapshot } from '../../../shared/protocol';
import type { GameState } from '../../application/SlotController';

type Count =
  | { kind: 'spin' | 'win'; roundId: string; fromBalance: number; fromWin: number; awardMinor: number; shownMinor: number }
  | { kind: 'pick'; elapsedMs: number; fromBalance: number; fromWin: number };

/** Transient display values only. The latest server snapshot remains authoritative. */
export class CreditCounter {
  private snapshot: Snapshot | undefined;
  private phase: GameState['phase'] = 'loading';
  private count: Count | undefined;
  private balanceMinor = 0;
  private winMinor = 0;

  get view() {
    return { balanceMinor: this.balanceMinor, winMinor: this.winMinor,
      counting: this.count?.kind === 'pick' || (this.count?.kind === 'win' && this.count.shownMinor > 0 && this.count.shownMinor < this.count.awardMinor) };
  }

  sync(state: GameState): void {
    const previousPhase = this.phase;
    this.phase = state.phase;
    if (!('snapshot' in state)) { this.settle(); return; }
    if (state.phase === 'requesting') {
      this.count = undefined;
      this.winMinor = 0;
      return;
    }
    const previous = this.snapshot;
    this.snapshot = state.snapshot;
    const round = state.snapshot.round;
    if (state.phase === 'animating') {
      if (round && round.id !== previous?.round?.id && state.snapshot.balanceMinor >= round.baseWinMinor) {
        // The response confirms the debit. Keep its already-paid award hidden until presentation.
        this.count = { kind: 'spin', roundId: round.id, fromBalance: state.snapshot.balanceMinor - round.baseWinMinor,
          fromWin: round.bonusWinMinor, awardMinor: round.baseWinMinor, shownMinor: 0 };
        this.balanceMinor = this.count.fromBalance;
      }
      return;
    }
    if (!previous || previousPhase === 'recovering') { this.settle(); return; }
    const sameRound = round?.id === previous.round?.id;
    const confirmedSpin = this.count?.kind === 'spin' && this.count.roundId === round?.id;
    if (state.phase === 'celebrating' && round && (!sameRound || confirmedSpin) && round.baseWinMinor > 0 && state.snapshot.balanceMinor >= round.baseWinMinor) {
      this.count = { kind: 'win', roundId: round.id, fromBalance: state.snapshot.balanceMinor - round.baseWinMinor,
        fromWin: round.bonusWinMinor, awardMinor: round.baseWinMinor, shownMinor: 0 };
      this.balanceMinor = this.count.fromBalance;
      this.winMinor = this.count.fromWin;
      return;
    }
    if (sameRound && round && ['bonus', 'bonusComplete'].includes(state.phase) &&
        round.bonusWinMinor > (previous.round?.bonusWinMinor ?? 0) && state.snapshot.balanceMinor > this.balanceMinor) {
      this.count = { kind: 'pick', elapsedMs: 0, fromBalance: this.balanceMinor, fromWin: this.winMinor };
      return;
    }
    const unchanged = sameRound && state.snapshot.balanceMinor === previous.balanceMinor &&
      round?.bonusWinMinor === previous.round?.bonusWinMinor;
    if (unchanged && (this.count?.kind === 'pick' || (this.count?.kind === 'win' && state.phase === 'celebrating'))) return;
    this.settle();
  }

  countWin(roundId: string, amountMinor: number): void {
    const count = this.count;
    if (count?.kind !== 'win' || count.roundId !== roundId || !Number.isFinite(amountMinor)) return;
    // Duplicate or older visual callbacks cannot replay already displayed credits.
    count.shownMinor = Math.max(count.shownMinor, Math.min(count.awardMinor, Math.max(0, Math.round(amountMinor))));
    this.balanceMinor = count.fromBalance + count.shownMinor;
    this.winMinor = count.fromWin + count.shownMinor;
    if (count.shownMinor === count.awardMinor) this.settle();
  }

  update(deltaMs: number, reducedMotion: boolean): void {
    if (this.phase === 'requesting') return;
    if (this.count?.kind === 'spin') return;
    if (reducedMotion) { this.settle(); return; }
    const count = this.count;
    if (count?.kind !== 'pick' || !this.snapshot) return;
    count.elapsedMs += Math.max(0, Math.min(deltaMs, 50));
    const progress = Math.min(1, count.elapsedMs / 650);
    const eased = 1 - (1 - progress) ** 3;
    this.balanceMinor = count.fromBalance + Math.round((this.snapshot.balanceMinor - count.fromBalance) * eased);
    this.winMinor = count.fromWin + Math.round((this.targetWin() - count.fromWin) * eased);
    if (progress === 1) this.settle();
  }

  private targetWin(): number {
    const round = this.snapshot?.round;
    return round ? round.baseWinMinor + round.bonusWinMinor : 0;
  }

  private settle(): void {
    this.count = undefined;
    if (!this.snapshot) return;
    this.balanceMinor = this.snapshot.balanceMinor;
    this.winMinor = this.targetWin();
  }
}
