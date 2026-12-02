import { createServer } from 'node:http';
import { Client } from 'pg';
import { z } from 'zod';
import { SocketHub } from './SocketHub.js';

const origin = new URL(process.env['APP_ORIGIN'] ?? '').origin;
const secret = process.env['REALTIME_SECRET'] ?? '';
if (!origin.startsWith('https://') || secret.length < 32) throw new Error('Secure gateway configuration required');
const connection = new URL(process.env['DATABASE_URL'] ?? process.env['NETLIFY_DB_URL'] ?? '');
for (const key of ['sslmode', 'sslcert', 'sslkey', 'sslrootcert']) connection.searchParams.delete(key);
// LISTEN requires a direct/session connection, not a transaction-pooling endpoint.
const client = new Client({ connectionString: connection.toString(), ssl: { rejectUnauthorized: true }, connectionTimeoutMillis: 5000 });
const server = createServer((_request, response) => { response.writeHead(200); response.end('Realtime gateway'); });
const hub = new SocketHub(server, origin, secret);
const changeSchema = z.object({ sessionId: z.string().uuid(), revision: z.number().int().positive(), orbitalEventAtMs: z.number().int().safe().optional() }).strict();
client.on('notification', (notification) => {
  try {
    const change = changeSchema.parse(JSON.parse(notification.payload ?? ''));
    hub.notify(change.sessionId, change.revision);
    hub.scheduleOrbital(change.sessionId, change.orbitalEventAtMs);
  } catch { console.error('Invalid database notification'); }
});
client.on('error', () => { console.error('Realtime listener lost; restart required'); shutdown(1); });
let stopping = false;
function shutdown(code: number): void {
  if (stopping) return;
  stopping = true;
  hub.close(); server.close();
  void client.end().finally(() => process.exit(code));
}
await client.connect();
await client.query('LISTEN slot_changes');
server.listen(Number(process.env['PORT'] ?? 8080), '0.0.0.0');
process.on('SIGTERM', () => shutdown(0));
process.on('SIGINT', () => shutdown(0));
