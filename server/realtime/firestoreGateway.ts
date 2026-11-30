import { createServer } from 'node:http';
import { createFirestore } from '../persistence/firestoreClient.js';
import { FirestoreSessionFeed } from './FirestoreSessionFeed.js';
import { SocketHub } from './SocketHub.js';

const origin = new URL(process.env['APP_ORIGIN'] ?? '').origin;
const secret = process.env['REALTIME_SECRET'] ?? '';
if (!origin.startsWith('https://') || secret.length < 32) throw new Error('Secure gateway configuration required');
const firestore = createFirestore(process.env);
const feed = new FirestoreSessionFeed(firestore);
const server = createServer((request, response) => {
  response.writeHead(request.url === '/health' ? 200 : 404, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' });
  response.end(request.url === '/health' ? 'Realtime gateway' : 'Not found');
});
const hub = new SocketHub(server, origin, secret, feed);
let stopping = false;
function shutdown(): void {
  if (stopping) return;
  stopping = true;
  feed.close();
  hub.close();
  server.close();
  void firestore.terminate().then(() => process.exit(0), () => process.exit(1));
}
server.listen(Number(process.env['PORT'] ?? 8080), '0.0.0.0');
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
