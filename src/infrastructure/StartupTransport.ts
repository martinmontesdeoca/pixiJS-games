import type { RealtimeTicket } from '../../shared/realtime';
import { JsonHttpClient } from './JsonHttpClient';
import type { JsonTransport } from './JsonHttpClient';

type InitialResult = { kind: 'ready'; data: unknown } | { kind: 'failed'; error: unknown };
const TICKET_REUSE_MS = 20_000; // Server tickets live for 30s; keep a transport/clock margin.

/** One owned startup read overlaps assets. Credentials stay in memory, never in storage. */
export class StartupTransport implements JsonTransport {
  private readonly http: JsonHttpClient;
  private initial: Promise<InitialResult> | undefined;
  private ticket: { value: RealtimeTicket; receivedAtMs: number } | undefined;
  private consumed = false;
  constructor(private readonly path: string, private readonly now: () => number = Date.now) {
    this.http = new JsonHttpClient((value) => {
      if (!this.consumed) this.ticket = { value, receivedAtMs: this.now() };
    });
    this.initial = this.http.request(path, (data) => data).then(
      (data): InitialResult => ({ kind: 'ready', data }),
      (error: unknown): InitialResult => ({ kind: 'failed', error }),
    );
  }
  async request<T>(path: string, decode: (data: unknown) => T, body?: unknown, retry = true): Promise<T> {
    if (path === this.path && body === undefined && this.initial) {
      const initial = this.initial; this.initial = undefined;
      const result = await initial;
      if (result.kind === 'failed') throw result.error;
      return decode(result.data);
    }
    return this.http.request(path, decode, body, retry);
  }
  takeTicket(): RealtimeTicket | undefined {
    const ticket = this.ticket; this.ticket = undefined; this.consumed = true;
    const ageMs = ticket ? this.now() - ticket.receivedAtMs : -1;
    return ticket && ageMs >= 0 && ageMs < TICKET_REUSE_MS ? ticket.value : undefined;
  }
  destroy(): void { this.consumed = true; this.ticket = undefined; this.initial = undefined; this.http.destroy(); }
}
