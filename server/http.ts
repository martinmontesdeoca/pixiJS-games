import type { IncomingMessage, ServerResponse } from 'node:http';
import { GameError } from './game/RoundService.js';

export const productionCsp = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";

export function sendJson(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(body));
}

export async function readJson(request: IncomingMessage): Promise<unknown> {
  if (request.headers['content-type'] !== 'application/json') throw new GameError('CONTENT_TYPE', 'Se requiere JSON.', 415);
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
    size += buffer.length;
    if (size > 4096) throw new GameError('PAYLOAD_TOO_LARGE', 'Mensaje demasiado grande.', 413);
    chunks.push(buffer);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown; }
  catch { throw new GameError('INVALID_JSON', 'JSON inválido.', 400); }
}

export function readSession(request: IncomingMessage): string | undefined {
  const match = request.headers.cookie?.match(/(?:^|;\s*)vault_session=([a-f0-9-]{36})(?:;|$)/);
  return match?.[1];
}

/** Bounded per-session limiter. This is deliberately not a distributed rate limiter. */
export class RateLimiter {
  private readonly windows = new Map<string, { count: number; until: number }>();
  accept(key: string): boolean {
    const now = Date.now();
    if (this.windows.size > 500) {
      for (const [id, window] of this.windows) if (window.until < now) this.windows.delete(id);
      if (this.windows.size > 500) return false;
    }
    const window = this.windows.get(key);
    if (!window || now > window.until) { this.windows.set(key, { count: 1, until: now + 60_000 }); return true; }
    return ++window.count <= 180;
  }
}
