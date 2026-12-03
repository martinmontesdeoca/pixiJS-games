import { realtimeMessageSchema, ticketResponseSchema } from '../../shared/realtime';
import type { RealtimeTicket } from '../../shared/realtime';

const TICKET_TIMEOUT_MS = 5000;
const WATCHDOG_INTERVAL_MS = 5000;
const HEARTBEAT_TIMEOUT_MS = 45_000;
const MAX_MESSAGE_LENGTH = 4096;
const MAX_RECONNECT_ATTEMPTS = 10;

export type ConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'offline';

/** Read-only notifications trigger REST recovery; they never apply economic deltas. */
export class RealtimeClient {
  private socket: WebSocket | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private watchdog: ReturnType<typeof setInterval> | undefined;
  private request: AbortController | undefined;
  private disposed = false;
  private started = false;
  private attempt = 0;
  private revision = 0;
  private lastMessage = 0;
  constructor(
    private readonly onSync: () => void,
    private readonly onState: (state: ConnectionState) => void,
    private readonly initialTicket?: () => RealtimeTicket | undefined,
  ) {}

  /** Starts one connection lifecycle; repeated calls do not create duplicate sockets. */
  start(): void {
    if (this.started || this.disposed) return;
    this.started = true;
    void this.connect();
  }

  /** Stops reconnects, heartbeat monitoring and all callbacks owned by this client. */
  destroy(): void {
    this.disposed = true;
    clearTimeout(this.timer);
    clearInterval(this.watchdog);
    this.request?.abort();
    this.socket?.close();
  }

  private async connect(): Promise<void> {
    if (this.disposed) return;
    this.onState(this.attempt ? 'reconnecting' : 'connecting');
    const request = new AbortController();
    this.request = request;
    const timeout = setTimeout(() => request.abort(), TICKET_TIMEOUT_MS);
    try {
      const reusedTicket = this.initialTicket?.();
      const ticket = reusedTicket ?? await this.requestTicket(request.signal);
      if (!ticket || this.disposed) return;
      const url = new URL(ticket.url);
      if (location.protocol === 'https:' && url.protocol !== 'wss:') throw new Error('Insecure socket rejected');
      if (this.disposed) return;
      const socket = new WebSocket(url);
      this.socket = socket;
      this.lastMessage = Date.now();
      socket.onopen = () => {
        if (!this.disposed && this.socket === socket) {
          socket.send(JSON.stringify({ version: 1, type: 'authenticate', ticket: ticket.ticket, supportsSessionRefresh: true }));
        }
      };
      socket.onmessage = (event) => {
        if (this.disposed || this.socket !== socket) return;
        try {
          if (typeof event.data !== 'string' || event.data.length > MAX_MESSAGE_LENGTH) throw new Error('Invalid event');
          const message = realtimeMessageSchema.parse(JSON.parse(event.data));
          this.lastMessage = Date.now();
          if (message.type === 'ready') {
            this.attempt = 0;
            this.revision = 0;
            this.onState('connected');
            this.onSync();
          }
          if (message.type === 'session.refresh') this.onSync();
          if (message.type === 'session.changed' && message.revision > this.revision) {
            this.revision = message.revision;
            // Includes gaps: always recover the authoritative snapshot instead of applying deltas.
            this.onSync();
          }
        } catch {
          socket.close(1008, 'Invalid protocol');
        }
      };
      socket.onerror = () => {
        if (!this.disposed && this.socket === socket) socket.close();
      };
      socket.onclose = (event) => {
        if (this.disposed || this.socket !== socket) return;
        this.socket = undefined;
        clearInterval(this.watchdog);
        // A short-lived bootstrap ticket may expire while assets/WS are loading.
        // Its one-time fallback fetches fresh credentials; normal auth rejection stays terminal.
        if (event.code === 1008 && !reusedTicket) this.onState('offline');
        else this.retry();
      };
      this.watchdog = setInterval(() => {
        if (Date.now() - this.lastMessage > HEARTBEAT_TIMEOUT_MS) socket.close();
      }, WATCHDOG_INTERVAL_MS);
    } catch {
      this.retry();
    } finally {
      clearTimeout(timeout);
      if (this.request === request) this.request = undefined;
    }
  }

  private async requestTicket(signal: AbortSignal): Promise<RealtimeTicket | undefined> {
    const response = await fetch('/api/realtime-ticket', {
      method: 'POST', credentials: 'same-origin', signal,
      headers: { 'Content-Type': 'application/json', 'X-Game-Client': 'neon-vault-v1' }, body: '{}',
    });
    if (this.disposed) return undefined;
    if (response.status === 401 || response.status === 403) { this.onState('offline'); return undefined; }
    if (!response.ok) throw new Error('Ticket unavailable');
    return ticketResponseSchema.parse(await response.json());
  }

  private retry(): void {
    if (this.disposed) return;
    if (this.attempt >= MAX_RECONNECT_ATTEMPTS) {
      this.onState('offline');
      return;
    }
    this.onState('reconnecting');
    clearTimeout(this.timer);
    const delayMs = Math.min(10_000, 500 * 2 ** Math.min(this.attempt++, 5)) + Math.random() * 300;
    this.timer = setTimeout(() => { void this.connect(); }, delayMs);
  }
}
