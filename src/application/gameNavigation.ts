export type GameRoute = { readonly kind: 'home' } | { readonly kind: 'penalties' }
  | { readonly kind: 'slot'; readonly themeId: string | null };

export function gameRoute(search: string): GameRoute {
  const parameters = new URLSearchParams(search);
  if (parameters.get('game') === 'penalties') return { kind: 'penalties' };
  if (parameters.get('game') !== 'slot') return { kind: 'home' };
  const theme = parameters.get('theme');
  return { kind: 'slot', themeId: theme && /^[a-z0-9-]{1,64}$/.test(theme) ? theme : null };
}

export function gameHref(game: { readonly kind: 'slot'; readonly themeId: string } | { readonly kind: 'penalties' }): string {
  return game.kind === 'penalties' ? '/?game=penalties' : `/?game=slot&theme=${encodeURIComponent(game.themeId)}`;
}
