import type { DemoMode, PickCommand, Snapshot, SpinCommand } from '../../shared/protocol';

/** Server-authoritative slot operations. All amounts use integer minor units. */
export interface GamePort {
  /** Reads current wallet/round state, including an interrupted selection bonus. */
  session(): Promise<Snapshot>;
  /** Submits one wager intent. Retries must preserve requestId, stake and demo mode. */
  spin(command: SpinCommand, demoMode: DemoMode): Promise<Snapshot>;
  /** Confirms one bonus selection; presentation never awards or recalculates its prize. */
  pick(command: PickCommand): Promise<Snapshot>;
}
