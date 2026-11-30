import { element } from './dom';

/** Shared attribution window; static trusted markup retains every source and license. */
export class AssetCredits {
  private readonly dialog = element('asset-credits', HTMLDialogElement);
  private readonly events = new AbortController();
  constructor() {
    const signal = this.events.signal;
    document.querySelectorAll<HTMLButtonElement>('[data-open-credits]').forEach((button) => {
      button.addEventListener('click', () => { if (!this.dialog.open) this.dialog.showModal(); }, { signal });
    });
    element('asset-credits-close', HTMLButtonElement).addEventListener('click', () => this.dialog.close(), { signal });
  }
  destroy(): void { this.dialog.close(); this.events.abort(); }
}
