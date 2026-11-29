interface PreferenceStorage { getItem(key: string): string | null; setItem(key: string, value: string): void }
export class ThemePreference {
  constructor(private readonly storage: PreferenceStorage, private readonly key = 'slot.theme') {}
  read(paths: readonly string[]): string | undefined {
    try { const path = this.storage.getItem(this.key); return paths.find((candidate) => candidate === path); }
    catch { console.warn('Theme preference unavailable'); return undefined; }
  }
  save(path: string): void {
    try { this.storage.setItem(this.key, path); }
    catch { console.warn('Theme preference could not be saved'); }
  }
}
