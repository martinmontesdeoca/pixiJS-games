import type { PenaltyKick, PenaltyRound, PenaltySnapshot } from '../../../shared/penalties';

export interface PenaltyPort {
  session(): Promise<PenaltySnapshot>;
  kick(command: PenaltyKick): Promise<PenaltySnapshot>;
}
export interface PendingPenalty { walletRef: string; command: PenaltyKick }
export interface PenaltyIntentStore { read(): PendingPenalty | undefined; save(intent: PendingPenalty): void; clear(): void }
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
