/** Only the text needed before the complete locale/theme downloads finish. */
export const STARTUP_MESSAGE_KEYS = ['startup.title', 'startup.homeTitle', 'startup.error', 'startup.retry',
  'nav.home', 'error.start', 'menu.language', 'integration.title', 'integration.frame', 'integration.mute',
  'integration.direct', 'integration.events', 'integration.waiting', 'integration.error'] as const;

export interface StartupLocale {
  readonly code: string;
  readonly direction: 'ltr' | 'rtl';
  readonly messages: Readonly<Record<string, string>>;
}
export interface StartupLocales { readonly default: string; readonly languages: readonly StartupLocale[] }

/** The build validates this data; saved preferences can only choose a listed language. */
export function selectStartupLocale(catalog: StartupLocales, language: string | null): StartupLocale {
  const selected = catalog.languages.find((entry) => entry.code === language)
    ?? catalog.languages.find((entry) => entry.code === catalog.default);
  if (!selected) throw new Error('Missing startup default locale');
  return selected;
}

export function startupMessage(locale: StartupLocale, key: string): string {
  if (!STARTUP_MESSAGE_KEYS.some((candidate) => candidate === key)) throw new Error(`Invalid startup binding: ${key}`);
  const value = locale.messages[key];
  if (value === undefined) throw new Error(`Missing startup translation: ${key}`);
  return value;
}
