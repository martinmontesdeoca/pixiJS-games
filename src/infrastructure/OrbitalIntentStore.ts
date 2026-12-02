import { z } from 'zod';
import { orbitalLaunchSchema, orbitalCashoutSchema } from '../../shared/orbital';
import type { OrbitalIntents, OrbitalIntent } from '../application/orbital/OrbitalPort';

const walletRef = z.string().regex(/^[a-f0-9]{64}$/);
const schema = z.discriminatedUnion('kind', [
  z.object({ walletRef, kind: z.literal('launch'), command: orbitalLaunchSchema }).strict(),
  z.object({ walletRef, kind: z.literal('cashout'), command: orbitalCashoutSchema }).strict(),
]);
interface StoragePort { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }
/** Only a replayable intent is stored; session credentials remain in HttpOnly cookies. */
export class OrbitalIntentStore implements OrbitalIntents {
  constructor(private readonly storage: StoragePort) {}
  read(): OrbitalIntent | undefined {
    const raw = this.storage.getItem('orbital.pending');
    if (raw === null) return undefined;
    if (raw.length > 1024) throw new Error('Invalid pending Orbital intent');
    return schema.parse(JSON.parse(raw));
  }
  save(intent: OrbitalIntent): void { this.storage.setItem('orbital.pending', JSON.stringify(schema.parse(intent))); }
  clear(): void { this.storage.removeItem('orbital.pending'); }
}
