import { writeFile } from 'node:fs/promises';
let realtimeOrigin = '';
if (process.env.REALTIME_URL) {
  const url = new URL(process.env.REALTIME_URL);
  if (url.protocol !== 'wss:') throw new Error('REALTIME_URL must use WSS');
  realtimeOrigin = ` ${url.origin}`;
}
const policy = `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'${realtimeOrigin}; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`;
await writeFile('dist/_headers', `/*\n  Content-Security-Policy: ${policy}\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n`);
