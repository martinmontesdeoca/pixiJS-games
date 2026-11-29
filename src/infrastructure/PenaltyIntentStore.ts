import { z } from 'zod';
import { penaltyKickSchema } from '../../shared/penalties';
import type { PendingPenalty, PenaltyIntentStore as IntentPort } from '../application/penalties/PenaltyPort';

interface IntentStorage { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }
const schema = z.object({ walletRef: z.string().regex(/^[a-f0-9]{64}$/), command: penaltyKickSchema }).strict();
class PenaltyStorageError extends Error {
  readonly code = 'PENALTY_STORAGE';
  constructor(cause: unknown) { super('Pending penalty storage unavailable', { cause }); }
}

/** An intent is not a credential or an outcome; the server still validates and resolves it. */
export class PenaltyIntentStore implements IntentPort {
  constructor(private readonly storage: IntentStorage) {}
  read(): PendingPenalty | undefined {
    try {
      const raw = this.storage.getItem('penalties.pending');
      if (raw === null) return undefined;
      if (raw.length > 1024) throw new Error('Invalid pending penalty');
      const value: unknown = JSON.parse(raw);
      return schema.parse(value);
    } catch (error) { throw new PenaltyStorageError(error); }
  }
  save(intent: PendingPenalty): void {
    try { this.storage.setItem('penalties.pending', JSON.stringify(schema.parse(intent))); }
    catch (error) { throw new PenaltyStorageError(error); }
  }
  clear(): void {
    try { this.storage.removeItem('penalties.pending'); }
    catch (error) { throw new PenaltyStorageError(error); }
  }
}
