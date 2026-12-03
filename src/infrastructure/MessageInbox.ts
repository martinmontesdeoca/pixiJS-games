import { decodeHostData } from '../../shared/hostProtocol';

interface Envelope { readonly connectionId: string; readonly sequence: number; readonly type: string }
interface IncomingMessage { readonly origin: string; readonly source: unknown; readonly data: unknown }
const MAX_MESSAGES_PER_SECOND = 20;

/** An origin is not identity: both the exact window and the versioned contract must match. */
export class MessageInbox<T extends Envelope> {
  private sequence = 0;
  private count = 0;
  private windowStartMs = 0;
  constructor(private readonly origin: string, private readonly peer: unknown,
    private connectionId: string | null, private readonly validate: (data: unknown) => { success: true; data: T } | { success: false },
    private readonly now: () => number = Date.now) {
    if (origin === 'null' || new URL(origin).origin !== origin || !peer) throw new Error('Invalid host channel endpoint');
  }
  accept(event: IncomingMessage): T | undefined {
    if (event.origin !== this.origin || event.source !== this.peer) return;
    const now = this.now();
    if (now - this.windowStartMs >= 1000) { this.windowStartMs = now; this.count = 0; }
    if (++this.count > MAX_MESSAGES_PER_SECOND) return;
    const message = decodeHostData(event.data, this.validate);
    if (!message || message.sequence <= this.sequence) return;
    if (this.connectionId === null) {
      if (message.type !== 'host.connect') return;
      this.connectionId = message.connectionId;
    }
    if (message.connectionId !== this.connectionId) return;
    this.sequence = message.sequence;
    return message;
  }
}
