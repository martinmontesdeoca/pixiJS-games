import { createServer } from 'node:http';
import { ZodError } from 'zod';
import { dispatchCommand } from './commands.js';
import { GameError } from './game/RoundService.js';
import type { RoundService } from './game/RoundService.js';
import { RateLimiter, readJson, readSession, sendJson } from './http.js';
import { contentSecurityPolicy } from '../shared/securityPolicy.js';
import { serveStatic } from './static.js';
import { randomBytes } from 'node:crypto';
import { SocketHub } from './realtime/SocketHub.js';
import { issueTicket } from './realtime/tickets.js';
import { newSessionSchema } from '../shared/protocol.js';
import { isSessionPath, SESSION_BOOTSTRAP_HEADER } from '../shared/realtime.js';
import { sessionBootstrapHeaders } from './realtime/sessionBootstrap.js';

export function createGameServer(service: RoundService, origin: string, production: boolean) {
  const limiter = new RateLimiter();
  const secret = randomBytes(32).toString('hex');
  const allowedOrigins = new Set([origin]);
  if (!production && new URL(origin).hostname === '127.0.0.1') allowedOrigins.add(origin.replace('127.0.0.1', 'localhost'));
  const server = createServer((request, response) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    response.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (production) response.setHeader('Content-Security-Policy', contentSecurityPolicy(new URL(request.url ?? '/', origin).pathname));
    void (async () => {
      const path = new URL(request.url ?? '/', origin).pathname;
      if (!path.startsWith('/api/')) {
        if (!production || request.method !== 'GET') throw new GameError('NOT_FOUND', 'Ruta no disponible.', 404);
        await serveStatic(path, response);
        return;
      }
      if (request.headers['sec-fetch-site'] === 'cross-site') throw new GameError('FORBIDDEN', 'Origen no permitido.', 403);
      if (request.method === 'POST' && (!allowedOrigins.has(request.headers.origin ?? '') || request.headers['x-game-client'] !== 'neon-vault-v1'))
        throw new GameError('FORBIDDEN', 'Origen no permitido.', 403);
      let sessionId = readSession(request);
      if (!limiter.accept(sessionId ?? request.socket.remoteAddress ?? 'local')) {
        response.setHeader('Retry-After', '60');
        throw new GameError('RATE_LIMIT', 'Demasiadas solicitudes. Espera un minuto.', 429);
      }
      if (isSessionPath(path) && request.method === 'GET') {
        if (!sessionId) {
          sessionId = await service.createSession();
          response.setHeader('Set-Cookie', `vault_session=${sessionId}; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400${origin.startsWith('https:') ? '; Secure' : ''}`);
        }
        const snapshot = await (path === '/api/racing/session' ? service.raceSnapshot(sessionId) : path === '/api/orbital/session' ? service.orbitalSnapshot(sessionId) : path === '/api/penalties/session' ? service.penaltySnapshot(sessionId) : service.snapshot(sessionId));
        const requested = request.headers[SESSION_BOOTSTRAP_HEADER.toLowerCase()] === '1' && request.headers['x-game-client'] === 'neon-vault-v1';
        const endpoint = { url: origin.replace(/^http/, 'ws') + '/realtime', secret };
        for (const [name, value] of Object.entries(sessionBootstrapHeaders(sessionId, endpoint, requested))) response.setHeader(name, value);
        sendJson(response, 200, snapshot);
        if (path === '/api/orbital/session') hub.scheduleOrbital(sessionId, await service.orbitalDeadline(sessionId));
        return;
      }
      if (path === '/api/session/new' && request.method === 'POST') {
        newSessionSchema.parse(await readJson(request));
        const id = await service.createSession();
        response.setHeader('Set-Cookie', `vault_session=${id}; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400${origin.startsWith('https:') ? '; Secure' : ''}`);
        sendJson(response, 200, await service.snapshot(id));
        return;
      }
      if (!sessionId) throw new GameError('SESSION_REQUIRED', 'Carga primero una sesión.', 401);
      if (request.method !== 'POST') throw new GameError('NOT_FOUND', 'Ruta no disponible.', 404);
      const body = await readJson(request);
      if (path === '/api/realtime-ticket') {
        await service.snapshot(sessionId);
        sendJson(response, 200, { url: origin.replace(/^http/, 'ws') + '/realtime', ticket: issueTicket(sessionId, secret) });
        return;
      }
      sendJson(response, 200, await dispatchCommand(service, sessionId, path, body, production));
      hub.notify(sessionId);
      if (path.startsWith('/api/orbital/')) hub.scheduleOrbital(sessionId, await service.orbitalDeadline(sessionId));
    })().catch((error: unknown) => {
      if (response.headersSent) { response.destroy(); return; }
      if (error instanceof GameError) sendJson(response, error.status, { error: { code: error.code, message: error.message } });
      else if (error instanceof ZodError) sendJson(response, 400, { error: { code: 'INVALID_MESSAGE', message: 'Mensaje inválido.' } });
      else {
        console.error('Server operation failed:', error instanceof Error ? error.message : 'unknown error');
        sendJson(response, 500, { error: { code: 'SERVER_ERROR', message: 'No se pudo completar la operación. Recupera la ronda.' } });
      }
    });
  });
  server.requestTimeout = 10_000;
  const hub = new SocketHub(server, [...allowedOrigins], secret);
  server.on('close', () => hub.close());
  server.headersTimeout = 10_000;
  return server;
}
