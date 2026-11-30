import { WebSocketServer, WebSocket } from 'ws';
import type { Server } from 'node:http';
import { authMessageSchema } from '../../shared/realtime.js';
import { verifyTicket } from './tickets.js';
import type { SessionFeed } from './SessionFeed.js';

export class SocketHub {
  private readonly server: WebSocketServer;
  private readonly sessions = new Map<WebSocket, string>();
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private readonly heartbeat: ReturnType<typeof setInterval>;
  private revision = 0;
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
      socket.on('close', () => { unsubscribe?.(); clearTimeout(timer); this.timers.delete(timer); this.sessions.delete(socket); });
      socket.on('message', (raw) => {
        try {
          if (this.sessions.has(socket)) throw new Error('Read-only channel');
          const auth = authMessageSchema.parse(JSON.parse(raw.toString()));
          const sessionId = verifyTicket(auth.ticket, secret);
          if ([...this.sessions.values()].filter((id) => id === sessionId).length >= 3) throw new Error('Connection limit');
          this.sessions.set(socket, sessionId);
          clearTimeout(timer); this.timers.delete(timer);
          socket.send(JSON.stringify({ version: 1, type: 'ready' }));
          unsubscribe = feed?.subscribe(sessionId, (revision) => this.publish(socket, revision),
            () => socket.close(1012, 'Resynchronization required'));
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
  notify(sessionId: string, revision = ++this.revision): void {
    for (const [socket, id] of this.sessions) if (id === sessionId && socket.readyState === WebSocket.OPEN)
      this.publish(socket, revision);
  }
  private publish(socket: WebSocket, revision: number): void {
    if (socket.bufferedAmount > 16_384) socket.terminate();
    else if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ version: 1, type: 'session.changed', revision }));
  }
  close(): void {
    clearInterval(this.heartbeat);
    this.timers.forEach(clearTimeout);
    this.server.clients.forEach((socket) => socket.terminate());
    this.server.close();
  }
}
