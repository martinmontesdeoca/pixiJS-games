import { PAYLINES, PAYTABLE, PAYOUT_SCALE } from '../../../shared/protocol';
import type { Snapshot } from '../../../shared/protocol';
import type { Theme } from '../../themes/schema';
import { element, textNode } from './dom';
import { Localizer } from '../../localization/Localizer';

export class InfoDialog {
  private readonly dialog = element('info-dialog', HTMLDialogElement);
  private readonly content = element('info-content', HTMLDivElement);
  private readonly listeners = new AbortController();
  constructor(private readonly i18n = new Localizer()) { element('info-close', HTMLButtonElement).addEventListener('click', () => this.dialog.close(), { signal: this.listeners.signal }); }

  rules(theme: Theme): void {
    element('info-title', HTMLElement).textContent = this.i18n.t('info.title');
    this.content.replaceChildren(
      textNode('p', this.i18n.t('rules.base', { count: PAYLINES.length })),
      textNode('p', this.i18n.t('rules.bonus')),
    );
    const table = document.createElement('table');
    const header = document.createElement('tr');
    [this.i18n.t('info.symbol'), '3', '4', '5'].forEach((label) => header.append(textNode('th', label)));
    table.append(header);
    Object.entries(PAYTABLE).forEach(([id, multipliers]) => {
      const row = document.createElement('tr');
      const symbol = id as keyof typeof PAYTABLE;
      row.append(textNode('td', this.i18n.theme(theme.id, `symbol.${symbol}`, theme.symbols[symbol].label)));
      multipliers.forEach((value) => row.append(textNode('td', `${this.i18n.number(value / PAYOUT_SCALE)}×`)));
      table.append(row);
    });
    this.content.append(table,
      textNode('p', this.i18n.t('rules.lines')),
      textNode('p', this.i18n.t('rules.math')),
      textNode('p', this.i18n.t('rules.auto')),
      textNode('p', this.i18n.t('rules.demo')),
    );
    const lines = textNode('details', '');
    lines.append(textNode('summary', this.i18n.t('info.lines', { count: PAYLINES.length })));
    const list = document.createElement('ol');
    PAYLINES.forEach((line) => list.append(textNode('li', line.map((row) => row + 1).join(' → '))));
    lines.append(list);
    this.content.append(lines);
    this.dialog.showModal();
  }

  history(snapshot: Snapshot | undefined): void {
    element('info-title', HTMLElement).textContent = this.i18n.t('static.history');
    this.content.replaceChildren();
    if (!snapshot?.history.length) this.content.append(textNode('p', this.i18n.t('info.empty')));
    else {
      const table = document.createElement('table');
      const header = document.createElement('tr');
      (['info.time', 'info.bet', 'info.prize', 'info.state'] as const).forEach((key) => header.append(textNode('th', this.i18n.t(key))));
      table.append(header);
      snapshot.history.forEach((round) => {
        const row = document.createElement('tr');
        [this.i18n.time(round.createdAt), this.i18n.credits(round.betMinor), this.i18n.credits(round.baseWinMinor + round.bonusWinMinor), this.i18n.t(round.status === 'bonus' ? 'info.pending' : 'info.completed')].forEach((value) => row.append(textNode('td', value)));
        table.append(row);
      });
      this.content.append(table);
    }
    this.dialog.showModal();
  }
  close(): void { if (this.dialog.open) this.dialog.close(); }
  destroy(): void { this.listeners.abort(); this.dialog.close(); }
}
