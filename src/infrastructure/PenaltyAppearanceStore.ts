import { appearanceSchema } from '../themes/penaltyArt';
import type { PenaltyAppearance } from '../themes/penaltyArt';
import type { PreferenceStorage } from './PlayerPreferences';

/** Cosmetic choices only. Never stores sessions, wagers or outcomes. */
export class PenaltyAppearanceStore {
  constructor(private readonly storage: PreferenceStorage) {}
  read(fallback: PenaltyAppearance, availableStyles?: readonly string[]): PenaltyAppearance {
    try {
      const raw = this.storage.getItem('penalties.appearance');
      if (raw === null) return fallback;
      if (raw.length > 1024) throw new Error('Appearance data too large');
      const data: unknown = JSON.parse(raw);
      const appearance = appearanceSchema.parse(data);
      return availableStyles && !availableStyles.includes(appearance.style) ? { ...appearance, style: fallback.style } : appearance;
    } catch { console.warn('Penalty appearance unavailable or invalid'); return fallback; }
  }
  save(value: PenaltyAppearance): void {
    const valid = appearanceSchema.parse(value);
    try { this.storage.setItem('penalties.appearance', JSON.stringify(valid)); }
    catch { console.warn('Penalty appearance could not be saved'); }
  }
}
