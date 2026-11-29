import { realtimeMessageSchema, ticketResponseSchema } from '../../shared/realtime';

export type ConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'offline';
export class RealtimeClient {
  private socket: WebSocket | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private watchdog: ReturnType<typeof setInterval> | undefined;
  private request: AbortController | undefined;
  private disposed = false;
  private attempt = 0;
  private revision = 0;
  private lastMessage = 0;
  constructor(private readonly onSync: () => void, private readonly onState: (state: ConnectionState) => void) {}

  start(): void { void this.connect(); }
  destroy(): void {
    this.disposed = true;
    clearTimeout(this.timer); clearInterval(this.watchdog);
    this.request?.abort(); this.socket?.close();
  }
  private async connect(): Promise<void> {
    if (this.disposed) return;
    this.onState(this.attempt ? 'reconnecting' : 'connecting');
    const request = new AbortController(); this.request = request;
    const timeout = setTimeout(() => request.abort(), 5000);
    try {
      const response = await fetch('/api/realtime-ticket', { method: 'POST', credentials: 'same-origin', signal: request.signal,
        headers: { 'Content-Type': 'application/json', 'X-Game-Client': 'neon-vault-v1' }, body: '{}' });
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) { this.onState('offline'); return; }
        throw new Error('Ticket unavailable');
      }
      const ticket = ticketResponseSchema.parse(await response.json());
      const url = new URL(ticket.url);
      if (location.protocol === 'https:' && url.protocol !== 'wss:') throw new Error('Insecure socket rejected');
      if (this.disposed) return;
      const socket = new WebSocket(url);
      this.socket = socket;
      this.lastMessage = Date.now();
      socket.onopen = () => socket.send(JSON.stringify({ version: 1, type: 'authenticate', ticket: ticket.ticket }));
      socket.onmessage = (event) => {
        try {
          if (typeof event.data !== 'string' || event.data.length > 4096) throw new Error('Invalid event');
          const message = realtimeMessageSchema.parse(JSON.parse(event.data));
          this.lastMessage = Date.now();
          if (message.type === 'ready') { this.attempt = 0; this.revision = 0; this.onState('connected'); this.onSync(); }
          if (message.type === 'session.changed' && message.revision > this.revision) {
            this.revision = message.revision;
            // Includes gaps: always recover the authoritative snapshot instead of applying deltas.
            this.onSync();
          }
        } catch { socket.close(1008, 'Invalid protocol'); }
      };
      socket.onerror = () => socket.close();
      socket.onclose = (event) => { clearInterval(this.watchdog); if (event.code === 1008) this.onState('offline'); else this.retry(); };
      this.watchdog = setInterval(() => { if (Date.now() - this.lastMessage > 45_000) socket.close(); }, 5000);
    } catch { this.retry(); }
    finally { clearTimeout(timeout); }
  }
  private retry(): void {
    if (this.disposed) return;
    if (this.attempt >= 10) { this.onState('offline'); return; }
    this.onState('reconnecting');
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { void this.connect(); }, Math.min(10_000, 500 * 2 ** Math.min(this.attempt++, 5)) + Math.random() * 300);
  }
}
