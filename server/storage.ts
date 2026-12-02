import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { z } from 'zod';
import { moneySchema, roundSchema, snapshotSchema } from '../shared/protocol.js';
import { raceRoundSchema, raceSnapshotSchema } from '../shared/racing.js';
import { orbitalRoundSchema, orbitalSnapshotSchema } from '../shared/orbital.js';
import { penaltyRoundSchema, penaltySnapshotSchema } from '../shared/penalties.js';

export const sessionSchema = z.object({
  balanceMinor: moneySchema,
  rounds: z.array(z.object({ public: roundSchema, prizes: z.array(moneySchema).length(9) })).max(20),
  requests: z.record(z.string(), z.object({ fingerprint: z.string(), response: z.union([snapshotSchema, penaltySnapshotSchema, orbitalSnapshotSchema, raceSnapshotSchema]) })),
  penaltyHistory: z.array(penaltyRoundSchema).max(20).optional(),
  orbital: z.object({ public: orbitalRoundSchema, crashHundredths: z.number().int().min(100).max(2001),
    crashAtMs: z.number().int().safe(), nextEventAtMs: z.number().int().safe() }).strict().optional(),
  orbitalHistory: z.array(orbitalRoundSchema).max(20).optional(),
  raceHistory: z.array(raceRoundSchema).max(20).optional(),
  updatedAt: z.number(),
});
const databaseSchema = z.object({ version: z.literal(1), sessions: z.record(z.string(), sessionSchema) });
export type Session = z.infer<typeof sessionSchema>;
export type Database = z.infer<typeof databaseSchema>;
/** Persistence boundary: callbacks are synchronous and must not retain mutable drafts. */
export interface GameStore {
  /** Reads an isolated snapshot; no mutations are published. */
  read<T>(reader: (snapshot: Database) => T, sessionId: string): Promise<T>;
  /** Commits the complete operation atomically, or publishes none of its changes. */
  transaction<T>(operation: (draft: Database) => T, sessionId: string): Promise<T>;
}

/** Single-process demo storage: publish the new state only after atomic file replacement. */
export class JsonStore {
  private state: Database = { version: 1, sessions: {} };
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly path: string | null) {}

  async initialize(): Promise<void> {
    if (!this.path) return;
    try { this.state = databaseSchema.parse(JSON.parse(await readFile(this.path, 'utf8'))); }
    catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
    }
  }

  read<T>(reader: (snapshot: Database) => T): Promise<T> {
    return this.queue.then(() => reader(structuredClone(this.state)));
  }

  transaction<T>(operation: (draft: Database) => T): Promise<T> {
    const pending = this.queue.then(async () => {
      const draft = structuredClone(this.state);
      const result = operation(draft);
      if (this.path) {
        await mkdir(dirname(this.path), { recursive: true });
        const temporary = `${this.path}.tmp`;
        await writeFile(temporary, JSON.stringify(draft), { mode: 0o600 });
        await this.replaceFile(temporary, this.path);
      }
      this.state = draft;
      return result;
    });
    // The caller receives failures; a rejected transaction must not poison the queue.
    this.queue = pending.then(() => undefined, () => undefined);
    return pending;
  }

  private async replaceFile(temporary: string, destination: string): Promise<void> {
    for (let attempt = 0; ; attempt++) {
      try { await rename(temporary, destination); return; }
      catch (error) {
        const transient = error instanceof Error && 'code' in error && ['EPERM', 'EACCES', 'EBUSY'].includes(String(error.code));
        if (!transient || attempt >= 5) throw error;
        // Antivirus and sync tools can briefly hold a Windows file handle.
        // Never delete the destination as a fallback: preserve the previous committed state.
        await new Promise((resolve) => setTimeout(resolve, 25 * 2 ** attempt));
      }
    }
  }
}
