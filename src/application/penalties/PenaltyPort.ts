import type { PenaltyKick, PenaltyRound, PenaltySnapshot } from '../../../shared/penalties';

/** Network boundary for settled instant-game results; no rendering or client RNG. */
export interface PenaltyPort {
  /** Returns the authoritative wallet and bounded round history for recovery. */
  session(): Promise<PenaltySnapshot>;
  /** Reuses the complete command, including aim, when retrying an uncertain wager. */
  kick(command: PenaltyKick): Promise<PenaltySnapshot>;
}
/** Recoverable intention only: never stores credentials or an invented outcome. */
export interface PendingPenalty { walletRef: string; command: PenaltyKick }
export interface PenaltyIntentStore {
  /** Rejects corrupt data instead of treating an uncertain wager as absent. */
  read(): PendingPenalty | undefined;
  /** Must complete before the economic request is sent; storage errors block the wager. */
  save(intent: PendingPenalty): void;
  /** Removes a resolved intent or one proved irrelevant to the current wallet. */
  clear(): void;
}
export type PenaltyState =
  | { phase: 'loading' }
  | { phase: 'recovering'; snapshot?: PenaltySnapshot }
  | { phase: 'ready' | 'requesting'; snapshot: PenaltySnapshot }
  | { phase: 'animating'; snapshot: PenaltySnapshot; round: PenaltyRound }
  | { phase: 'error'; code: string; snapshot?: PenaltySnapshot };
export interface PenaltyPresentation {
  render(state: PenaltyState): void;
  play(round: PenaltyRound): Promise<void>;
  restore(round: PenaltyRound | null): void;
  cancel(): void;
}
