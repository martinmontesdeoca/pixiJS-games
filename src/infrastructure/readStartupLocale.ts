import locales from 'virtual:startup-locales';
import { selectStartupLocale } from '../localization/startupLocale';
import type { StartupLocale } from '../localization/startupLocale';
import { PlayerPreferences } from './PlayerPreferences';

/** Read validated cosmetic preferences before revealing any loader text. */
export function readStartupLocale(): StartupLocale {
  const settings = new PlayerPreferences({ getItem: key => localStorage.getItem(key),
    setItem: (key, value) => localStorage.setItem(key, value) }).read();
  return selectStartupLocale(locales, settings.language);
}
