import { writeFile, readFile, mkdir } from 'node:fs/promises';
import { contentSecurityPolicy } from '../shared/securityPolicy.ts';
let realtimeOrigin = '';
if (process.env.REALTIME_URL) {
  const url = new URL(process.env.REALTIME_URL);
  if (url.protocol !== 'wss:') throw new Error('REALTIME_URL must use WSS');
  realtimeOrigin = ` ${url.origin}`;
}
await mkdir('dist/embedded', { recursive: true });
await writeFile('dist/embedded/index.html', await readFile('dist/index.html'));
// Exact document rules avoid merging a denying wildcard CSP with the embedded exception.
const documents = ['/', '/index.html', '/integration/', '/integration/index.html', '/embedded/', '/embedded/index.html'];
const rules = documents.map(path => `${path}\n  Content-Security-Policy: ${contentSecurityPolicy(path, realtimeOrigin)}\n`).join('\n');
await writeFile('dist/_headers', `/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n\n${rules}`);
