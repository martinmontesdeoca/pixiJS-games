import type { StartupObserver } from '../../application/StartupObserver';
import { element } from './dom';

const STARTUP_TIMEOUT_MS = 30_000;

/** Owns the initial blocking screen; later reconnections belong to the game UI. */
export class StartupScreen implements StartupObserver {
  private readonly root = element('startup-screen', HTMLDivElement);
  private readonly content = element('app-content', HTMLElement);
  private readonly retry = element('startup-retry', HTMLButtonElement);
  private readonly listeners = new AbortController();
  private readonly timeout: ReturnType<typeof setTimeout>;
  private connected = false;
  private finished = false;
  get complete(): boolean { return this.finished; }

  constructor(onRetry: () => void, private readonly onReady: () => void = () => undefined,
    private readonly onFailure: () => void = () => undefined, private readonly requirements: { readonly realtime: boolean } = { realtime: true }) {
    this.root.hidden = false;
    this.root.dataset['state'] = 'loading';
    this.root.setAttribute('aria-busy', 'true');
    this.content.inert = true;
    document.documentElement.classList.add('starting-game');
    this.retry.addEventListener('click', onRetry, { signal: this.listeners.signal });
    this.timeout = setTimeout(() => this.failed(), STARTUP_TIMEOUT_MS);
  }

  // Playable games require authenticated realtime and its final REST sync.
  // Home only reads the shared wallet; it must not open a socket to finish loading.
  sessionReady(): void { if ((!this.requirements.realtime || this.connected) && !this.finished) { this.destroy(); this.onReady(); } }
  connection(connected: boolean): void { this.connected = connected; }
  failed(): void {
    if (this.finished || this.root.dataset['state'] === 'error') return;
    clearTimeout(this.timeout);
    this.root.dataset['state'] = 'error';
    this.root.setAttribute('aria-busy', 'false');
    element('startup-error', HTMLElement).hidden = false;
    element('startup-actions', HTMLElement).hidden = false;
    this.retry.focus();
    this.onFailure();
  }

  destroy(): void {
    if (this.finished) return;
    this.finished = true;
    clearTimeout(this.timeout);
    this.listeners.abort();
    this.root.hidden = true;
    this.root.setAttribute('aria-busy', 'false');
    this.content.inert = false;
    document.documentElement.classList.remove('starting-game');
  }
}
