import { startupMessage } from '../../localization/startupLocale';
import type { StartupLocale } from '../../localization/startupLocale';

/** Startup and later complete localization come from the same dictionaries. */
export function localizeStartup(locale: StartupLocale, root: Pick<ParentNode, 'querySelectorAll'>): void {
  document.documentElement.lang = locale.code;
  document.documentElement.dir = locale.direction;
  for (const [binding, attribute] of [['data-i18n', null], ['data-i18n-aria', 'aria-label'], ['data-i18n-title', 'title']] as const) {
    for (const node of root.querySelectorAll<HTMLElement>(`[${binding}]`)) {
      const key = node.getAttribute(binding);
      if (key === null) throw new Error('Missing startup localization binding');
      const text = startupMessage(locale, key);
      if (attribute === null) node.textContent = text;
      else node.setAttribute(attribute, text);
    }
  }
}
