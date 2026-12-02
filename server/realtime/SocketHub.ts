import { WebSocketServer, WebSocket } from 'ws';
import type { Server } from 'node:http';
import { authMessageSchema } from '../../shared/realtime.js';
import { verifyTicket } from './tickets.js';
import { OrbitalDeadline } from './OrbitalDeadline.js';
import type { SessionFeed } from './SessionFeed.js';

// Five game views plus bounded room for reloads and portfolio review windows.
export const MAX_SESSION_CONNECTIONS = 8;

export class SocketHub {
  private readonly server: WebSocketServer;
  private readonly refreshClients = new Set<WebSocket>();
  private readonly sessions = new Map<WebSocket, string>();
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private readonly heartbeat: ReturnType<typeof setInterval>;
  private revision = 0;
  private readonly deadlines = new Map<string, OrbitalDeadline>();
  constructor(server: Server, origin: string | readonly string[], secret: string, feed?: SessionFeed) {
    const origins = new Set(typeof origin === 'string' ? [origin] : origin);
    this.server = new WebSocketServer({ noServer: true, maxPayload: 4096 });
    server.on('upgrade', (request, socket, head) => {
      if (request.url !== '/realtime' || !origins.has(request.headers.origin ?? '') || this.server.clients.size >= 200) {
        socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'); socket.destroy(); return;
      }
      this.server.handleUpgrade(request, socket, head, (websocket) => this.server.emit('connection', websocket, request));
    });
    this.server.on('connection', (socket) => {
      let unsubscribe: (() => void) | undefined;
      const timer = setTimeout(() => socket.close(1008, 'Authentication required'), 5000);
      this.timers.add(timer);
      socket.on('error', () => socket.terminate());
      socket.on('close', () => { unsubscribe?.(); clearTimeout(timer); this.timers.delete(timer); this.sessions.delete(socket); this.refreshClients.delete(socket); });
      socket.on('message', (raw) => {
        try {
          if (this.sessions.has(socket)) throw new Error('Read-only channel');
          const auth = authMessageSchema.parse(JSON.parse(raw.toString()));
          const sessionId = verifyTicket(auth.ticket, secret);
          if ([...this.sessions.values()].filter((id) => id === sessionId).length >= MAX_SESSION_CONNECTIONS) {
            clearTimeout(timer); this.timers.delete(timer);
            socket.close(1013, 'Session connection capacity reached');
            return;
          }
          this.sessions.set(socket, sessionId);
          if (auth.supportsSessionRefresh) this.refreshClients.add(socket);
          clearTimeout(timer); this.timers.delete(timer);
          socket.send(JSON.stringify({ version: 1, type: 'ready' }));
          unsubscribe = feed?.subscribe(sessionId, (revision) => this.publish(socket, revision),
            () => socket.close(1012, 'Resynchronization required'), () => {
              if (this.refreshClients.has(socket) && socket.readyState === WebSocket.OPEN && socket.bufferedAmount <= 16_384)
                socket.send(JSON.stringify({ version: 1, type: 'session.refresh' }));
            });
        } catch { socket.close(1008, 'Invalid authentication or message'); }
      });
    });
    this.heartbeat = setInterval(() => {
      for (const [socket] of this.sessions) {
        if (socket.bufferedAmount > 16_384) socket.terminate();
        else if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ version: 1, type: 'heartbeat' }));
      }
    }, 20_000);
    this.heartbeat.unref();
  }
  scheduleOrbital(sessionId: string, atMs: number | undefined): void {
    this.deadlines.get(sessionId)?.clear(); this.deadlines.delete(sessionId);
    if (atMs === undefined) return;
    const deadline = new OrbitalDeadline(); this.deadlines.set(sessionId, deadline);
    deadline.schedule(atMs, () => {
      this.deadlines.delete(sessionId);
      for (const [socket, id] of this.sessions) if (id === sessionId && this.refreshClients.has(socket) && socket.readyState === WebSocket.OPEN && socket.bufferedAmount <= 16_384)
        socket.send(JSON.stringify({ version: 1, type: 'session.refresh' }));
    });
  }
  notify(sessionId: string, revision = ++this.revision): void {
    for (const [socket, id] of this.sessions) if (id === sessionId && socket.readyState === WebSocket.OPEN)
      this.publish(socket, revision);
  }
  private publish(socket: WebSocket, revision: number): void {
    if (socket.bufferedAmount > 16_384) socket.terminate();
    else if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ version: 1, type: 'session.changed', revision }));
  }
  close(): void {
    this.deadlines.forEach((deadline) => deadline.clear()); this.deadlines.clear();
    clearInterval(this.heartbeat);
    this.timers.forEach(clearTimeout);
    this.server.clients.forEach((socket) => socket.terminate());
    this.server.close();
  }
}
