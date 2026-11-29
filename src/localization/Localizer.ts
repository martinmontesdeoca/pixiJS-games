import spanish from '../../public/locales/es.json';
import { isMessageKey, localePackSchema } from './schema';
import type { LocalePack, MessageKey } from './schema';

/** Explicitly injected translation state. Locale changes never touch game outcomes. */
export class Localizer {
  private pack: LocalePack;
  private creditFormat: Intl.NumberFormat;
  private numberFormat: Intl.NumberFormat;
  constructor(pack = localePackSchema.parse(spanish)) {
    this.pack = pack;
    this.creditFormat = new Intl.NumberFormat(pack.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    this.numberFormat = new Intl.NumberFormat(pack.locale);
  }
  get code(): string { return this.pack.code; }
  get direction(): 'ltr' | 'rtl' { return this.pack.direction; }
  activate(pack: LocalePack): void {
    this.pack = pack;
    this.creditFormat = new Intl.NumberFormat(pack.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    this.numberFormat = new Intl.NumberFormat(pack.locale);
  }
  t(key: MessageKey, values: Readonly<Record<string, string | number>> = {}): string {
    const message = this.pack.messages[key];
    if (message === undefined) throw new Error(`Missing translation: ${key}`);
    return message.replace(/\{([a-zA-Z]+)\}/g, (_match: string, name: string) => {
      const value = values[name];
      if (value === undefined) throw new Error(`Missing translation parameter: ${key}.${name}`);
      return String(value);
    });
  }
  theme(id: string, field: string, fallback: string): string { return this.pack.messages[`theme.${id}.${field}`] ?? fallback; }
  error(code?: string): string { const key = `error.${code}`; return this.t(isMessageKey(key) ? key : 'error.recover'); }
  credits(amountMinor: number): string { return this.creditFormat.format(amountMinor / 100); }
  number(value: number): string { return this.numberFormat.format(value); }
  time(iso: string): string { return new Date(iso).toLocaleTimeString(this.pack.locale); }
}
