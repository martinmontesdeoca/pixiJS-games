import type { GameRoute } from '../application/gameNavigation';
import { gameRoute } from '../application/gameNavigation';
import { isEmbeddedPath } from '../../shared/securityPolicy';
import { GameHostBridge } from './GameHostBridge';
import { integrationHref } from './navigation';
import { element } from '../presentation/ui/dom';

export class GameModeNavigation {
  readonly bridge: GameHostBridge | undefined;
  private readonly events = new AbortController();
  constructor(route: GameRoute) {
    const link = element('integration-mode', HTMLAnchorElement);
    link.hidden = route.kind === 'home';
    if (route.kind === 'home') return;
    const embedded = isEmbeddedPath(location.pathname) && parent !== window;
    link.dataset['i18n'] = embedded ? 'integration.direct' : 'integration.open';
    if (!embedded) { link.href = integrationHref(route); return; }
    this.bridge = new GameHostBridge(route);
    // The sandbox never grants top-navigation: the trusted parent owns exiting.
    document.addEventListener('click', (event) => {
      const anchor = event.target instanceof Element ? event.target.closest('a') : null;
      if (!anchor || event.defaultPrevented) return;
      const home = anchor.getAttribute('href') === '/';
      if (anchor === link || home) { event.preventDefault(); this.bridge?.exit(home ? 'home' : 'game'); return; }
      const destination = new URL(anchor.href);
      if (destination.origin !== location.origin || destination.pathname !== '/') return;
      const target = gameRoute(destination.search);
      if (target.kind !== 'home') { event.preventDefault(); this.bridge?.navigate(target); }
    }, { signal: this.events.signal });
  }
  destroy(): void { this.events.abort(); this.bridge?.destroy(); }
}
