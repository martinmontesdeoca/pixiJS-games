import { z } from 'zod';
import { raceBetSchema } from '../../shared/racing';
import type { RaceIntent, RaceIntents } from '../application/racing/RacePort';
const schema = z.object({ walletRef: z.string().regex(/^[a-f0-9]{64}$/), command: raceBetSchema }).strict();
interface StoragePort { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }
/** Replay intent only: session authentication stays in the HttpOnly cookie. */
export class RaceIntentStore implements RaceIntents {
  constructor(private readonly storage: StoragePort) {}
  read(): RaceIntent | undefined {
    const raw = this.storage.getItem('racing.pending');
    if (raw === null) return undefined;
    if (raw.length > 1024) throw new Error('Invalid pending race intent');
    return schema.parse(JSON.parse(raw));
  }
  save(intent: RaceIntent): void { this.storage.setItem('racing.pending', JSON.stringify(schema.parse(intent))); }
  clear(): void { this.storage.removeItem('racing.pending'); }
}
