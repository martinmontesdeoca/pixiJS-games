export type GameRoute = { readonly kind: 'home' } | { readonly kind: 'penalties' } | { readonly kind: 'orbital' } | { readonly kind: 'racing' }
  | { readonly kind: 'slot'; readonly themeId: string | null };

export function gameRoute(search: string): GameRoute {
  const parameters = new URLSearchParams(search);
  if (parameters.get('game') === 'racing') return { kind: 'racing' };
  if (parameters.get('game') === 'orbital') return { kind: 'orbital' };
  if (parameters.get('game') === 'penalties') return { kind: 'penalties' };
  if (parameters.get('game') !== 'slot') return { kind: 'home' };
  const theme = parameters.get('theme');
  return { kind: 'slot', themeId: theme && /^[a-z0-9-]{1,64}$/.test(theme) ? theme : null };
}

export function gameHref(game: { readonly kind: 'slot'; readonly themeId: string } | { readonly kind: 'penalties' } | { readonly kind: 'orbital' } | { readonly kind: 'racing' }): string {
  return game.kind !== 'slot' ? `/?game=${game.kind}` : `/?game=slot&theme=${encodeURIComponent(game.themeId)}`;
}
