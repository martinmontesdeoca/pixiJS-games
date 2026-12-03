import { ZodError } from 'zod';
import { GameError } from '../game/RoundService.js';
import type { RoundService } from '../game/RoundService.js';
import { dispatchCommand } from '../commands.js';
import { productionCsp } from '../http.js';
import { issueTicket } from '../realtime/tickets.js';
import { newSessionSchema } from '../../shared/protocol.js';
import { isSessionPath, SESSION_BOOTSTRAP_HEADER } from '../../shared/realtime.js';
import { sessionBootstrapHeaders } from '../realtime/sessionBootstrap.js';

export interface RequestQuota { accept(key: string, limit: number): Promise<boolean> }

export function createFunctionHandler(service: RoundService, origin: string, quota: RequestQuota, realtime?: { url: string; secret: string }) {
  return async (request: Request, ip: string): Promise<Response> => {
    const headers = new Headers({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store',
      'Content-Security-Policy': productionCsp, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
    const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });
    try {
      const path = new URL(request.url).pathname;
      if (request.headers.get('sec-fetch-site') === 'cross-site') throw new GameError('FORBIDDEN', 'Origen no permitido.', 403);
      if (request.method !== 'GET' && request.method !== 'POST') throw new GameError('METHOD', 'Método no permitido.', 405);
      if (request.method === 'POST' && (request.headers.get('origin') !== origin || request.headers.get('x-game-client') !== 'neon-vault-v1'))
        throw new GameError('FORBIDDEN', 'Origen no permitido.', 403);
      if (!await quota.accept(`ip:${ip}`, 180)) { headers.set('Retry-After', '60'); throw new GameError('RATE_LIMIT', 'Espera un minuto antes de continuar.', 429); }
      const sessionId = request.headers.get('cookie')?.match(/(?:^|;\s*)vault_session=([a-f0-9-]{36})(?:;|$)/)?.[1];
      if (isSessionPath(path) && request.method === 'GET') {
        let id = sessionId;
        if (!id) {
          if (!await quota.accept(`create:${ip}`, 20)) throw new GameError('RATE_LIMIT', 'Demasiadas sesiones nuevas.', 429);
          id = await service.createSession();
          headers.set('Set-Cookie', `vault_session=${id}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=86400`);
        }
        const snapshot = await (path === '/api/racing/session' ? service.raceSnapshot(id) : path === '/api/orbital/session' ? service.orbitalSnapshot(id) : path === '/api/penalties/session' ? service.penaltySnapshot(id) : service.snapshot(id));
        const requested = request.headers.get(SESSION_BOOTSTRAP_HEADER) === '1' && request.headers.get('x-game-client') === 'neon-vault-v1';
        for (const [name, value] of Object.entries(sessionBootstrapHeaders(id, realtime, requested))) headers.set(name, value);
        return reply(200, snapshot);
      }
      if (!sessionId && path !== '/api/session/new') throw new GameError('SESSION_REQUIRED', 'Carga primero una sesión.', 401);
      if (request.method !== 'POST') throw new GameError('NOT_FOUND', 'Ruta no disponible.', 404);
      if (request.headers.get('content-type') !== 'application/json') throw new GameError('CONTENT_TYPE', 'Se requiere JSON.', 415);
      const reader = request.body?.getReader();
      if (!reader) throw new GameError('INVALID_JSON', 'Mensaje vacío.', 400);
      const chunks: Uint8Array[] = [];
      let length = 0;
      try {
        for (;;) {
          const chunk = await reader.read();
          if (chunk.done) break;
          length += chunk.value.byteLength;
          if (length > 4096) { await reader.cancel(); throw new GameError('PAYLOAD_TOO_LARGE', 'Mensaje demasiado grande.', 413); }
          chunks.push(chunk.value);
        }
      } finally { reader.releaseLock(); }
      let body: unknown;
      try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown; }
      catch { throw new GameError('INVALID_JSON', 'JSON inválido.', 400); }
      if (path === '/api/session/new') {
        newSessionSchema.parse(body);
        if (!await quota.accept(`create:${ip}`, 20)) throw new GameError('RATE_LIMIT', 'Demasiadas sesiones nuevas.', 429);
        const id = await service.createSession();
        headers.set('Set-Cookie', `vault_session=${id}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=86400`);
        return reply(200, await service.snapshot(id));
      }
      if (!sessionId) throw new GameError('SESSION_REQUIRED', 'Carga primero una sesión.', 401);
      if (path === '/api/realtime-ticket' && realtime) {
        await service.snapshot(sessionId);
        return reply(200, { url: realtime.url, ticket: issueTicket(sessionId, realtime.secret) });
      }
      return reply(200, await dispatchCommand(service, sessionId, path, body, true));
    } catch (error) {
      if (error instanceof GameError) return reply(error.status, { error: { code: error.code, message: error.message } });
      if (error instanceof ZodError) return reply(400, { error: { code: 'INVALID_MESSAGE', message: 'Mensaje inválido.' } });
      // Never log connection strings or database error payloads.
      console.error('Game API unavailable');
      return reply(503, { error: { code: 'SERVICE_UNAVAILABLE', message: 'Servicio temporalmente no disponible. Recupera la ronda.' } });
    }
  };
}
