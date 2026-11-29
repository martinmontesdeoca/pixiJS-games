import type { Localizer } from '../../localization/Localizer';
import { isMessageKey } from '../../localization/schema';

/** Only trusted markup declares bindings; translated strings are always text, never HTML. */
export function localizeDom(i18n: Localizer): void {
  document.documentElement.lang = i18n.code;
  document.documentElement.dir = i18n.direction;
  for (const [binding, attribute] of [['data-i18n', null], ['data-i18n-aria', 'aria-label'], ['data-i18n-title', 'title']] as const) {
    document.querySelectorAll<HTMLElement>(`[${binding}]`).forEach((node) => {
      const key = node.getAttribute(binding);
      if (key === null || !isMessageKey(key)) throw new Error(`Invalid localization binding: ${key}`);
      if (attribute === null) node.textContent = i18n.t(key); else node.setAttribute(attribute, i18n.t(key));
    });
  }
}
