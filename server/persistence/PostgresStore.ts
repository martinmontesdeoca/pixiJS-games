import { sessionSchema } from '../storage.js';
import type { Database, GameStore } from '../storage.js';

export interface SqlConnection {
  query(sql: string, parameters?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
  release(destroy?: boolean): void;
}
export interface SqlPool {
  query(sql: string, parameters?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
  connect(): Promise<SqlConnection>;
}

/** Each session is a transaction boundary, shared across function instances. */
export class PostgresStore implements GameStore {
  constructor(private readonly pool: SqlPool) {}

  async read<T>(reader: (snapshot: Database) => T, sessionId: string): Promise<T> {
    const result = await this.pool.query('SELECT data FROM slot_sessions WHERE id = $1', [sessionId]);
    return reader(this.database(sessionId, result.rows[0]?.data));
  }

  async transaction<T>(operation: (draft: Database) => T, sessionId: string): Promise<T> {
    const client = await this.pool.connect();
    let released = false;
    try {
      await client.query('BEGIN');
      await client.query("SET LOCAL lock_timeout = '3s'");
      await client.query("SET LOCAL statement_timeout = '5s'");
      await client.query('INSERT INTO slot_sessions (id, data) VALUES ($1, NULL) ON CONFLICT (id) DO NOTHING', [sessionId]);
      const result = await client.query('SELECT data FROM slot_sessions WHERE id = $1 FOR UPDATE', [sessionId]);
      const draft = this.database(sessionId, result.rows[0]?.data);
      const response = operation(draft);
      const session = draft.sessions[sessionId];
      if (!session) throw new Error('Transaction did not produce a session');
      const updated = await client.query('UPDATE slot_sessions SET data = $2::jsonb, expires_at = $3, revision = revision + 1 WHERE id = $1 RETURNING revision',
        [sessionId, JSON.stringify(session), new Date(session.updatedAt + 86_400_000)]);
      const revision = Number(updated.rows[0]?.revision);
      if (!Number.isSafeInteger(revision) || revision < 1) throw new Error('Invalid database revision');
      await client.query("SELECT pg_notify('slot_changes', $1)", [JSON.stringify({ sessionId, revision, ...(session.orbital?.public.status === 'flying' ? { orbitalEventAtMs: session.orbital.nextEventAtMs } : {}) })]);
      await client.query('COMMIT');
      return response;
    } catch (error) {
      try { await client.query('ROLLBACK'); }
      catch { client.release(true); released = true; throw new Error('Database rollback failed', { cause: error }); }
      throw error;
    } finally {
      // A failed rollback releases the broken connection in the catch branch.
      if (!released) client.release();
    }
  }

  private database(id: string, data: unknown): Database {
    return { version: 1, sessions: data == null ? {} : { [id]: sessionSchema.parse(data) } };
  }
}
