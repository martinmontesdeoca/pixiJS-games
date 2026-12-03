import type { GameRoute } from '../application/gameNavigation';
export type PlayRoute = Exclude<GameRoute, { kind: 'home' }>;
export function directHref(route: PlayRoute): string {
  const query = new URLSearchParams({ game: route.kind });
  if (route.kind === 'slot' && route.themeId) query.set('theme', route.themeId);
  return `/?${query}`;
}
export const integrationHref = (route: PlayRoute): string => `/integration/${directHref(route).slice(1)}`;
export const embeddedHref = (route: PlayRoute): string => `/embedded/${directHref(route).slice(1)}`;
