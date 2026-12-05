export const COIN_FLIP_DEMO_ORIGIN = 'https://coinflip-challenge-montesdeoca.netlify.app';

export function isEmbeddedPath(path: string): boolean {
  return path === '/embedded/' || path === '/embedded/index.html';
}
export function isIntegrationPath(path: string): boolean {
  return path === '/integration/' || path === '/integration/index.html';
}

/** Only the dedicated embedded document permits our own origin as an ancestor. */
export function contentSecurityPolicy(path = '/', realtimeOrigin = ''): string {
  const frameSources = isIntegrationPath(path) ? `'self' ${COIN_FLIP_DEMO_ORIGIN}` : "'none'";
  return `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'${realtimeOrigin}; frame-src ${frameSources}; object-src 'none'; base-uri 'none'; frame-ancestors ${isEmbeddedPath(path) ? "'self'" : "'none'"}; form-action 'none'`;
}
