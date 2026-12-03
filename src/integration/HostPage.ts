import { gameMessageSchema, hostMessageSchema } from '../../shared/hostProtocol';
import type { HostCommand, GameMessage } from '../../shared/hostProtocol';
import { MessageInbox } from '../infrastructure/MessageInbox';
import type { Localizer } from '../localization/Localizer';
import type { LocaleEntry } from '../localization/schema';
import { element, textNode } from '../presentation/ui/dom';
import { directHref, embeddedHref, integrationHref } from './navigation';
import type { PlayRoute } from './navigation';

const HANDSHAKE_TIMEOUT_MS = 35_000;
const ACK_TIMEOUT_MS = 10_000;
const MAX_VISIBLE_EVENTS = 20;

export class HostPage {
  private readonly events = new AbortController();
  private readonly frame = element('host-game', HTMLIFrameElement);
  private readonly language = element('host-language', HTMLSelectElement);
  private readonly mute = element('host-mute', HTMLButtonElement);
  private readonly status = element('host-status', HTMLElement);
  private readonly log = element('host-events', HTMLOListElement);
  private inbox: MessageInbox<GameMessage> | undefined;
  private connectionId = '';
  private sequence = 0;
  private ready = false;
  private pending: { sequence: number; language?: string } | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private latestLocale: string | undefined;
  private localeRequest: string | undefined;
  private localeTask: Promise<void> | undefined;
  constructor(private readonly route: PlayRoute, private readonly i18n: Localizer, languages: readonly LocaleEntry[],
    private readonly changeLocale: (code: string) => Promise<void>) {
    const signal = this.events.signal;
    element('host-direct', HTMLAnchorElement).href = directHref(route);
    this.language.replaceChildren(...languages.map((entry) => { const option = textNode('option', entry.label); option.value = entry.code; return option; }));
    this.language.value = i18n.code;
    this.log.parentElement?.addEventListener('toggle', () => { this.log.scrollTop = this.log.scrollHeight; }, { signal });
    this.mute.addEventListener('click', () => this.command({ type: 'audio.mute', payload: {} }), { signal });
    this.language.addEventListener('change', () => this.command({ type: 'locale.set', payload: { code: this.language.value } }), { signal });
    window.addEventListener('message', (event: MessageEvent<unknown>) => {
      const message = this.inbox?.accept(event);
      if (message) this.receive(message);
    }, { signal });
    this.frame.addEventListener('load', this.connect, { signal });
    this.frame.src = embeddedHref(route);
  }
  destroy(): void {
    if (this.events.signal.aborted) return;
    this.events.abort(); clearTimeout(this.timer); this.frame.removeAttribute('src');
  }
  private readonly connect = (): void => {
    const peer = this.frame.contentWindow;
    if (!peer) { this.fail(); return; }
    this.connectionId = crypto.randomUUID(); this.sequence = 0; this.ready = false; this.pending = undefined; this.latestLocale = undefined;
    this.inbox = new MessageInbox(location.origin, peer, this.connectionId, (value) => gameMessageSchema.safeParse(value));
    this.lock(); this.status.dataset['state'] = 'loading'; this.status.textContent = this.i18n.t('integration.waiting');
    this.send({ type: 'host.connect', payload: {} });
    clearTimeout(this.timer); this.timer = setTimeout(() => this.fail(), HANDSHAKE_TIMEOUT_MS);
  };
  private command(message: HostCommand): void {
    if (!this.ready || this.pending || this.localeTask) return;
    const sequence = this.send(message);
    this.pending = { sequence, ...(message.type === 'locale.set' ? { language: message.payload.code } : {}) };
    this.lock(); clearTimeout(this.timer); this.timer = setTimeout(() => this.fail(), ACK_TIMEOUT_MS);
  }
  private receive(message: GameMessage): void {
    const detail = message.type === 'game.ack' ? ` · #${message.payload.requestSequence}: ${message.payload.status}`
      : message.type === 'game.locale.changed' ? ` · ${message.payload.code}`
      : message.type === 'game.audio.changed' ? ` · enabled=${message.payload.enabled}` : '';
    this.record(`← ${message.type} #${message.sequence}${detail}`);
    if (message.type === 'game.audio.changed') return;
    if (message.type === 'game.locale.changed') {
      this.latestLocale = message.payload.code;
      if (this.pending?.language !== message.payload.code) void this.synchronizeLocale(message.payload.code);
      return;
    }
    if (message.type === 'game.exit') { location.assign(message.payload.destination === 'home' ? '/' : directHref(this.route)); return; }
    if (message.type === 'game.navigate') { location.assign(integrationHref(message.payload.route)); return; }
    if (message.type === 'game.failed') { this.fail(); return; }
    if (message.type === 'game.ready') {
      if (message.payload.game !== this.route.kind || this.pending) return;
      clearTimeout(this.timer); this.ready = true; this.status.dataset['state'] = 'ready'; this.lock(); return;
    }
    if (message.type === 'game.ack' && message.payload.requestSequence === this.pending?.sequence) {
      clearTimeout(this.timer);
      void this.finishCommand(message.payload.status === 'applied' && this.pending.language ? this.latestLocale ?? this.pending.language : undefined);
    }
  }
  private async finishCommand(language?: string): Promise<void> {
    if (language) await this.synchronizeLocale(language);
    if (this.events.signal.aborted) return;
    this.pending = undefined; this.language.value = this.i18n.code; this.lock();
  }
  private synchronizeLocale(code: string): Promise<void> {
    // Coalesce to one latest locale instead of accumulating asynchronous work from notifications.
    this.localeRequest = code;
    this.localeTask ??= Promise.resolve().then(async () => {
      while (this.localeRequest && !this.events.signal.aborted) {
        const next = this.localeRequest; this.localeRequest = undefined;
        if (this.i18n.code !== next) await this.changeLocale(next);
      }
    }).catch(() => { this.localeRequest = undefined; if (!this.events.signal.aborted) this.fail(); }).finally(() => {
      this.localeTask = undefined;
      if (!this.events.signal.aborted) { this.language.value = this.i18n.code; this.lock(); }
    });
    this.lock(); return this.localeTask;
  }
  private send(message: HostCommand): number {
    const validated = hostMessageSchema.parse({ version: 1, channel: 'vault-games.host', connectionId: this.connectionId,
      sequence: ++this.sequence, ...message });
    this.frame.contentWindow?.postMessage(JSON.stringify(validated), location.origin);
    this.record(`→ ${message.type} #${validated.sequence}${message.type === 'locale.set' ? ` · ${message.payload.code}` : ''}`);
    return validated.sequence;
  }
  private record(text: string): void {
    this.log.append(textNode('li', text));
    if (this.log.children.length > MAX_VISIBLE_EVENTS) this.log.firstElementChild?.remove();
    this.log.scrollTop = this.log.scrollHeight;
  }
  private lock(): void { const locked = !this.ready || !!this.pending || !!this.localeTask; this.mute.disabled = locked; this.language.disabled = locked; }
  private fail(): void {
    clearTimeout(this.timer); this.ready = false; this.pending = undefined; this.lock();
    this.status.dataset['state'] = 'error'; this.status.textContent = this.i18n.t('integration.error');
  }
}
