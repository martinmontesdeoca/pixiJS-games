import { z } from 'zod';
import spanish from '../../public/locales/es.json' with { type: 'json' };

const code = z.string().regex(/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/);
const placeholders = (text: string): string => [...new Set(text.match(/\{[a-zA-Z]+\}/g) ?? [])].sort().join(',');
export const localePackSchema = z.object({
  version: z.literal(1), code, label: z.string().min(1).max(40), locale: z.string().min(2).max(35),
  direction: z.enum(['ltr', 'rtl']), messages: z.record(z.string().regex(/^[a-zA-Z0-9_.-]+$/), z.string().min(1).max(3000)),
}).strict().superRefine((pack, context) => {
  try { new Intl.NumberFormat(pack.locale); } catch { context.addIssue({ code: 'custom', message: 'Invalid formatting locale' }); }
  for (const [key, source] of Object.entries(spanish.messages)) {
    const translated = pack.messages[key];
    if (!translated || placeholders(source) !== placeholders(translated))
      context.addIssue({ code: 'custom', message: `Missing message or mismatched placeholders: ${key}` });
  }
});
export const localeCatalogSchema = z.object({ version: z.literal(1), default: code,
  languages: z.array(z.object({ code, label: z.string().min(1).max(40),
    path: z.string().regex(/^\/locales\/[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*\.json$/) }).strict()).min(1).max(40),
}).strict().refine((catalog) => new Set(catalog.languages.map((language) => language.code)).size === catalog.languages.length &&
  catalog.languages.some((language) => language.code === catalog.default), 'Invalid language catalog');
export type LocalePack = z.infer<typeof localePackSchema>;
export type LocaleEntry = z.infer<typeof localeCatalogSchema>['languages'][number];
export type MessageKey = keyof typeof spanish.messages;
export const isMessageKey = (key: string): key is MessageKey => Object.hasOwn(spanish.messages, key);
