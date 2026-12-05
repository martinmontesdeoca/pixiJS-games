import type { Localizer } from '../../localization/Localizer';
import type { LocaleEntry } from '../../localization/schema';
import type { GameCard } from '../../themes/gameCatalog';
import { gameHref } from '../../application/gameNavigation';
import { element, textNode } from '../ui/dom';
import type { HomeWalletState } from '../../application/HomeWallet';

const coinFlipCard = {
  id: 'coin-flip',
  kind: 'external',
  href: '/integration/?game=coin-flip',
  title: 'home.coinFlip.title',
  description: 'home.coinFlip.description',
  category: 'home.instant',
  detail: 'home.coinFlip.detail',
  accent: '#e9c477',
  artwork: '/themes/home/coin-flip.svg',
} as const;

/** HTML cards remain native links: keyboard, middle click and browser history work normally. */
export class HomePage {
  private readonly events = new AbortController();
  private readonly language = element('home-language', HTMLSelectElement);
  private wallet: HomeWalletState = { status: 'loading' };
  constructor(private readonly games: readonly GameCard[], private readonly i18n: Localizer,
    languages: readonly LocaleEntry[], onLanguage: (code: string) => void) {
    this.language.replaceChildren(...languages.map((entry) => {
      const option = textNode('option', entry.label); option.value = entry.code; return option;
    }));
    this.language.addEventListener('change', () => onLanguage(this.language.value), { signal: this.events.signal });
    this.language.disabled = false;
    this.render();
  }
  render(): void {
    this.renderWallet();
    this.language.value = this.i18n.code;
    document.title = this.i18n.t('home.pageTitle');
    const cards = [...this.games, coinFlipCard];
    element('home-count', HTMLElement).textContent = this.i18n.t('home.count', { count: cards.length });
    element('game-cards', HTMLElement).replaceChildren(...cards.map((game, index) => this.card(game, index)));
  }
  setBusy(busy: boolean): void { this.language.disabled = busy; }
  setWallet(state: HomeWalletState): void { this.wallet = state; this.renderWallet(); }
  showError(message: string): void { const error = element('home-error', HTMLElement); error.hidden = false; error.textContent = message; }
  destroy(): void { this.events.abort(); }

  private renderWallet(): void {
    const container = element('home-wallet', HTMLElement);
    container.setAttribute('aria-busy', String(this.wallet.status === 'loading'));
    container.title = this.i18n.t(this.wallet.status === 'unavailable' ? 'home.walletUnavailable' : 'static.credits');
    element('home-balance', HTMLElement).textContent = this.wallet.status === 'ready' ? this.i18n.credits(this.wallet.balanceMinor) : '—';
  }

  private card(game: GameCard | typeof coinFlipCard, index: number): HTMLLIElement {
    const item = document.createElement('li'), link = document.createElement('a');
    link.className = `game-card game-card--${game.kind}`;
    link.href = game.kind === 'external' ? game.href : gameHref(game);
    link.style.setProperty('--card-accent', game.accent);
    link.setAttribute('aria-labelledby', `card-${game.id}-title`);
    const art = document.createElement('div'); art.className = 'game-card-art'; art.setAttribute('aria-hidden', 'true');
    const background = document.createElement('img'); background.src = game.artwork; background.alt = '';
    background.className = 'game-card-backdrop'; background.decoding = 'async'; background.width = 720; background.height = 548;
    art.append(background);
    if (game.kind === 'orbital') for (const layer of game.artLayers ?? []) {
      const image = document.createElement('img'); image.src = layer.src; image.alt = ''; image.decoding = 'async';
      image.className = 'game-card-layer'; image.width = 512; image.height = 288;
      image.style.setProperty('--art-x', `${layer.x}%`); image.style.setProperty('--art-y', `${layer.y}%`);
      image.style.setProperty('--art-width', `${layer.width}%`); image.style.setProperty('--art-rotation', `${layer.rotation}deg`);
      art.append(image);
    }
    if (game.kind === 'slot') {
      const symbols = document.createElement('div'); symbols.className = 'game-card-symbols';
      for (const src of game.symbols) { const image = document.createElement('img'); image.src = src; image.alt = ''; image.width = 200; image.height = 200; symbols.append(image); }
      art.append(symbols);
    }
    const badge = textNode('span', this.i18n.t(game.category)); badge.className = 'game-card-category'; art.append(badge);
    const number = textNode('span', String(index + 1).padStart(2, '0')); number.className = 'game-card-number'; art.append(number);
    const content = document.createElement('div'); content.className = 'game-card-content';
    const detail = textNode('p', this.i18n.t(game.detail)); detail.className = 'game-card-detail';
    const title = textNode('h2', this.i18n.t(game.title)); title.id = `card-${game.id}-title`;
    const description = textNode('p', this.i18n.t(game.description)); description.className = 'game-card-description';
    const cta = textNode('span', this.i18n.t('home.play')); cta.className = 'game-card-play';
    const arrow = textNode('span', '↗'); arrow.setAttribute('aria-hidden', 'true'); cta.append(arrow);
    content.append(detail, title, description, cta); link.append(art, content); item.append(link); return item;
  }
}
