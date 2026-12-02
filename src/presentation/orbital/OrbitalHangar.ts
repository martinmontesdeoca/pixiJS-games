import type { Localizer } from '../../localization/Localizer';
import type { OrbitalShip } from '../../themes/OrbitalThemeLoader';
import { element, textNode } from '../ui/dom';

/** Purely cosmetic choices; the game composition root owns selection and persistence. */
export class OrbitalHangar {
  private readonly events = new AbortController();
  private readonly open = element('orbital-hangar', HTMLButtonElement);
  private readonly dialog = document.createElement('dialog');
  private readonly title = document.createElement('h2');
  private readonly hint = document.createElement('p');
  private readonly close = textNode('button', '×');
  private readonly cards: { ship: OrbitalShip; button: HTMLButtonElement }[] = [];
  private locked = true;
  constructor(ships: readonly OrbitalShip[], private selected: string, private readonly i18n: Localizer,
    select: (id: string) => void) {
    const signal = this.events.signal;
    this.dialog.className = 'info-dialog orbital-hangar'; this.dialog.id = 'orbital-hangar-dialog';
    this.title.id = 'orbital-hangar-title'; this.dialog.setAttribute('aria-labelledby', this.title.id);
    this.open.setAttribute('aria-controls', this.dialog.id);
    this.close.type = 'button'; this.close.className = 'dialog-close';
    this.close.addEventListener('click', () => this.dialog.close(), { signal });
    const grid = document.createElement('div'); grid.className = 'orbital-ship-grid';
    for (const ship of ships) {
      const button = document.createElement('button'), image = document.createElement('img');
      button.type = 'button'; button.className = 'orbital-ship-card';
      image.src = ship.src; image.alt = ''; image.width = 160; image.height = 100;
      button.append(image, textNode('strong', ship.name));
      button.addEventListener('click', () => {
        if (this.locked) return;
        select(ship.id); this.selected = ship.id; this.refreshLocale(); this.dialog.close();
      }, { signal });
      grid.append(button); this.cards.push({ ship, button });
    }
    this.dialog.append(this.close, this.title, this.hint, grid); document.body.append(this.dialog);
    this.open.addEventListener('click', () => { if (!this.locked) this.dialog.showModal(); }, { signal });
    this.refreshLocale();
  }
  setLocked(locked: boolean): void {
    this.locked = locked; this.open.disabled = locked;
    if (locked && this.dialog.open) this.dialog.close();
  }
  refreshLocale(): void {
    this.title.textContent = this.i18n.t('orbital.chooseShip'); this.hint.textContent = this.i18n.t('orbital.shipHint');
    this.close.setAttribute('aria-label', this.i18n.t('orbital.closeHangar'));
    const selected = this.cards.find((entry) => entry.ship.id === this.selected);
    this.open.textContent = this.i18n.t('orbital.shipChoice', { name: selected?.ship.name ?? '' });
    for (const { ship, button } of this.cards) button.setAttribute('aria-pressed', String(ship.id === this.selected));
  }
  destroy(): void { this.events.abort(); this.dialog.close(); this.dialog.remove(); }
}
