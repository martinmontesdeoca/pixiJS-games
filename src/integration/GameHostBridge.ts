import { gameMessageSchema, hostMessageSchema } from '../../shared/hostProtocol';
import type { GameEvent, HostCommandStatus, HostMessage } from '../../shared/hostProtocol';
import type { GameHostControls, GameHostPort } from '../application/GameHostPort';
import { MessageInbox } from '../infrastructure/MessageInbox';
import type { PlayRoute } from './navigation';

/** Parent commands are cosmetic. No message can place a wager, set a result or credit a wallet. */
export class GameHostBridge implements GameHostPort {
  private readonly events = new AbortController();
  private readonly inbox: MessageInbox<HostMessage>;
  private controls: GameHostControls | undefined;
  private connectionId: string | undefined;
  private sequence = 0;
  private loaded = false;
  private failed = false;
  private pending = false;
  private disposed = false;
  constructor(private readonly route: PlayRoute, private readonly peer: Window = parent,
    private readonly origin = location.origin) {
    this.inbox = new MessageInbox(origin, peer, null, (value) => hostMessageSchema.safeParse(value));
    window.addEventListener('message', (event: MessageEvent<unknown>) => {
      const message = this.inbox.accept(event);
      if (message) void this.receive(message);
    }, { signal: this.events.signal });
  }
  bind(controls: GameHostControls): () => void {
    this.controls = controls;
    return () => { if (this.controls === controls) this.controls = undefined; };
  }
  ready(): void { this.loaded = true; this.failed = false; this.publishState(); }
  fail(): void { this.loaded = false; this.failed = true; this.publishState(); }
  exit(destination: 'home' | 'game'): void {
    this.send({ type: 'game.exit', payload: { destination } });
  }
  navigate(route: PlayRoute): void { this.send({ type: 'game.navigate', payload: { route } }); }
  audioChanged(enabled: boolean): void { this.send({ type: 'game.audio.changed', payload: { enabled } }); }
  localeChanged(code: string): void { this.send({ type: 'game.locale.changed', payload: { code } }); }
  destroy(): void { this.disposed = true; this.events.abort(); this.controls = undefined; }
  private async receive(message: HostMessage): Promise<void> {
    if (message.type === 'host.connect') { this.connectionId = message.connectionId; this.publishState(); return; }
    if (!this.connectionId || this.disposed) return;
    let status: HostCommandStatus = 'unavailable';
    if (this.pending) status = 'busy';
    else if (this.loaded && this.controls) {
      this.pending = true;
      try { status = await (message.type === 'audio.mute' ? this.controls.mute() : this.controls.language(message.payload.code)); }
      catch { status = 'failed'; }
      finally { this.pending = false; }
    }
    this.send({ type: 'game.ack', payload: { requestSequence: message.sequence, status } });
  }
  private publishState(): void {
    if (this.failed) this.send({ type: 'game.failed', payload: {} });
    else if (this.loaded) this.send({ type: 'game.ready', payload: { game: this.route.kind } });
  }
  private send(message: GameEvent): void {
    if (!this.connectionId || this.disposed) return;
    const validated = gameMessageSchema.parse({ version: 1, channel: 'vault-games.host', connectionId: this.connectionId,
      sequence: ++this.sequence, ...message });
    this.peer.postMessage(JSON.stringify(validated), this.origin);
  }
}
