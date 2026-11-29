import type { DemoMode, PickCommand, Snapshot, SpinCommand } from '../../shared/protocol';

export interface GamePort {
  session(): Promise<Snapshot>;
  spin(command: SpinCommand, demoMode: DemoMode): Promise<Snapshot>;
  pick(command: PickCommand): Promise<Snapshot>;
}
