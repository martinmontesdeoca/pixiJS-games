import type { LocaleLoader } from '../localization/LocaleLoader';
import type { ShellTheme, ThemeEntry, ThemeResources } from '../themes/ThemeResources';

interface ResourceOptions<T extends ShellTheme> {
  themes: ThemeResources<T>;
  locales: Pick<LocaleLoader, 'catalog' | 'load'>;
  language: string | undefined;
  selectTheme(themes: readonly ThemeEntry[]): string;
}

/** Locale and art have independent dependency chains and share no mutable state. */
export async function loadShellResources<T extends ShellTheme>(options: ResourceOptions<T>) {
  const localeTask = (async () => {
    const catalog = await options.locales.catalog();
    const entry = catalog.languages.find((item) => item.code === options.language) ?? catalog.languages.find((item) => item.code === catalog.default);
    if (!entry) throw new Error('Missing default locale');
    return { catalog, locale: await options.locales.load(entry) };
  })();
  const themeTask = (async () => {
    const themes = await options.themes.catalog(), path = options.selectTheme(themes);
    return { themes, path, theme: await options.themes.load(path) };
  })();
  const [locale, theme] = await Promise.allSettled([localeTask, themeTask]);
  if (locale.status === 'rejected') {
    if (theme.status === 'fulfilled') await options.themes.release(theme.value.theme);
    throw locale.reason;
  }
  if (theme.status === 'rejected') throw theme.reason;
  return { ...locale.value, ...theme.value };
}
