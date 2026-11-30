import { createHash } from 'node:crypto';
import { Pool } from 'pg';
import { RoundService } from '../game/RoundService.js';
import { PostgresStore } from '../persistence/PostgresStore.js';
import { createFunctionHandler } from './handler.js';
import { createFirestore } from '../persistence/firestoreClient.js';
import { FirestoreStore } from '../persistence/FirestoreStore.js';
import { FirestoreQuota } from '../persistence/FirestoreQuota.js';

export function createRuntime(env: NodeJS.ProcessEnv) {
  const origin = new URL(env['APP_ORIGIN'] ?? '').origin;
  if (!origin.startsWith('https://')) throw new Error('APP_ORIGIN must be HTTPS');
  const secret = env['REALTIME_SECRET'] ?? '';
  const realtimeUrl = new URL(env['REALTIME_URL'] ?? '');
  if (secret.length < 32 || realtimeUrl.protocol !== 'wss:') throw new Error('Secure realtime configuration required');
  if (env['GAME_STORAGE'] === 'firestore') {
    const firestore = createFirestore(env);
    const handler = createFunctionHandler(new RoundService(new FirestoreStore(firestore), false), origin,
      new FirestoreQuota(firestore), { url: realtimeUrl.toString(), secret });
    return { handler, close: () => firestore.terminate() };
  }
  if (env['GAME_STORAGE'] && env['GAME_STORAGE'] !== 'postgres') throw new Error('Unsupported GAME_STORAGE');
  const connection = new URL(env['DATABASE_URL'] ?? env['NETLIFY_DB_URL'] ?? '');
  // pg connection-string SSL options must not override certificate verification.
  for (const key of ['sslmode', 'sslcert', 'sslkey', 'sslrootcert']) connection.searchParams.delete(key);
  const pool = new Pool({ connectionString: connection.toString(), ssl: { rejectUnauthorized: true },
    max: 2, connectionTimeoutMillis: 3000, idleTimeoutMillis: 10_000, allowExitOnIdle: true,
    statement_timeout: 5000 });
  pool.on('error', () => console.error('Database pool connection failed'));
  const service = new RoundService(new PostgresStore(pool), false);
  const handler = createFunctionHandler(service, origin, {
    accept: async (key, limit) => {
      const hash = createHash('sha256').update(key).digest('hex');
      const bucket = Math.floor(Date.now() / 60_000);
      const result = await pool.query<{ count: number }>(`INSERT INTO slot_rate_limits (key, bucket, count) VALUES ($1, $2, 1)
        ON CONFLICT (key, bucket) DO UPDATE SET count = slot_rate_limits.count + 1 RETURNING count`, [hash, bucket]);
      return (result.rows[0]?.count ?? limit + 1) <= limit;
    },
  }, { url: realtimeUrl.toString(), secret });
  return { handler, close: () => pool.end() };
}
