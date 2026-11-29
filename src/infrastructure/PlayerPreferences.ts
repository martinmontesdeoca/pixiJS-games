import { z } from 'zod';

export interface PreferenceStorage { getItem(key: string): string | null; setItem(key: string, value: string): void }
const volume = z.number().min(0).max(1);
export const playerSettingsSchema = z.object({ version: z.literal(1), soundEnabled: z.boolean(), musicVolume: volume,
  effectsVolume: volume, language: z.string().regex(/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/).max(35).nullable() }).strict();
export type PlayerSettings = z.infer<typeof playerSettingsSchema>;
const defaults = (): PlayerSettings => ({ version: 1, soundEnabled: false, musicVolume: 1, effectsVolume: 1, language: null });

/** Stores cosmetic preferences only; session credentials and round data never pass here. */
export class PlayerPreferences {
  constructor(private readonly storage: PreferenceStorage) {}
  read(): PlayerSettings {
    try {
      const raw = this.storage.getItem('slot.preferences');
      if (raw === null) return defaults();
      if (raw.length > 2048) throw new Error('Preference data too large');
      const data: unknown = JSON.parse(raw);
      const parsed = playerSettingsSchema.safeParse(data);
      if (!parsed.success) throw new Error('Invalid preferences');
      return parsed.data;
    } catch { console.warn('Player preferences unavailable or invalid'); return defaults(); }
  }
  save(settings: PlayerSettings): void {
    const validated = playerSettingsSchema.parse(settings);
    try { this.storage.setItem('slot.preferences', JSON.stringify(validated)); }
    catch { console.warn('Player preferences could not be saved'); }
  }
}
