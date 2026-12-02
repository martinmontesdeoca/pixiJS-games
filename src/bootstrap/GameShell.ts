import { RaceThemeLoader } from '../themes/RaceThemeLoader';
import type { RaceTheme } from '../themes/RaceThemeLoader';
import { Assets } from 'pixi.js';
import { ThemeLoader } from '../themes/ThemeLoader';
import type { Theme } from '../themes/schema';
import { Sound } from '../presentation/audio/Sound';
import { ThemePreference } from '../infrastructure/ThemePreference';
import { PlayerPreferences } from '../infrastructure/PlayerPreferences';
import { Localizer } from '../localization/Localizer';
import { LocaleLoader } from '../localization/LocaleLoader';
import type { LocaleEntry } from '../localization/schema';
import type { VolumeChannel } from '../themes/soundSchema';
import { localizeDom } from '../presentation/ui/localizeDom';
import { selectThemePath } from '../themes/selectTheme';
import { OrbitalThemeLoader } from '../themes/OrbitalThemeLoader';
import type { OrbitalTheme } from '../themes/OrbitalThemeLoader';
import { PenaltyThemeLoader } from '../themes/PenaltyThemeLoader';
import type { PenaltyTheme } from '../themes/penaltyTheme';
import type { ShellTheme, ThemeEntry, ThemeResources } from '../themes/ThemeResources';

interface ShellView<T extends ShellTheme> {
  applyTheme(theme: T): void;
  refreshLocale(): void;
  setThemeBusy(busy: boolean, selectedPath?: string): void;
  setSound(enabled: boolean): void;
  restoreVolumes(music: number, effects: number): void;
  languages(entries: readonly LocaleEntry[], selected: string): void;
  showError(message: string): void;
}
interface GameHooks<T extends ShellTheme> { canChange(): boolean; applyTheme(theme: T): void; localeChanged(): void; themeChanged?(theme: T): void }
interface ShellOptions { themeId?: string; themeStorageKey?: 'slot.theme' | 'penalties.theme' | 'orbital.theme' | 'racing.theme' }

/** Shared preferences, assets and audio lifecycle for the game composition roots. */
export class GameShell<T extends ShellTheme = Theme> {
  private readonly localeLoader = new LocaleLoader();
  private readonly preferences = new PlayerPreferences({ getItem: (key) => localStorage.getItem(key), setItem: (key, value) => localStorage.setItem(key, value) });
  private settings = this.preferences.read();
  private view: ShellView<T> | undefined;
  private hooks: GameHooks<T> | undefined;
  private disposed = false;
  private readonly events = new AbortController();
  busy = false;

  private constructor(readonly i18n: Localizer, public theme: T, readonly sound: Sound,
    private readonly themes: readonly ThemeEntry[], private readonly languages: readonly LocaleEntry[],
    private currentPath: string, private readonly preference: ThemePreference, private readonly loader: ThemeResources<T>) {}

  static create(options: ShellOptions = {}): Promise<GameShell> { return this.initialize(new ThemeLoader(), options); }
  static createRacing(): Promise<GameShell<RaceTheme>> { return this.initialize(new RaceThemeLoader(), { themeStorageKey: 'racing.theme' }); }
  static createOrbital(): Promise<GameShell<OrbitalTheme>> { return this.initialize(new OrbitalThemeLoader(), { themeId: 'orbital', themeStorageKey: 'orbital.theme' }); }
  static createPenalties(): Promise<GameShell<PenaltyTheme>> {
    return this.initialize(new PenaltyThemeLoader(), { themeStorageKey: 'penalties.theme' });
  }
  private static async initialize<TTheme extends ShellTheme>(loader: ThemeResources<TTheme>, options: ShellOptions): Promise<GameShell<TTheme>> {
    // Pixi's inline image worker needs blob: script permission. Decode the small
    // atlas set with createImageBitmap directly to preserve the deployed CSP.
    Assets.setPreferences({ preferWorkers: false });
    const localeLoader = new LocaleLoader();
    const preferences = new PlayerPreferences({ getItem: (key) => localStorage.getItem(key), setItem: (key, value) => localStorage.setItem(key, value) });
    const settings = preferences.read();
    const catalog = await localeLoader.catalog();
    const entry = catalog.languages.find((item) => item.code === settings.language) ?? catalog.languages.find((item) => item.code === catalog.default);
    if (!entry) throw new Error('Missing default locale');
    const i18n = new Localizer(await localeLoader.load(entry));
    localizeDom(i18n);
    const themes = await loader.catalog();
    const preference = new ThemePreference({ getItem: (key) => localStorage.getItem(key), setItem: (key, value) => localStorage.setItem(key, value) }, options.themeStorageKey);
    const path = selectThemePath(themes, options.themeId ?? null, preference.read(themes.map((item) => item.manifest)));
    const theme = await loader.load(path);
    if (themes.length === 1 || options.themeId === theme.id) preference.save(path);
    const sound = new Sound(theme);
    sound.restoreEnabled(settings.soundEnabled);
    sound.setVolume('music', settings.musicVolume); sound.setVolume('effects', settings.effectsVolume);
    return new GameShell(i18n, theme, sound, themes, catalog.languages, path, preference, loader);
  }
  bind(view: ShellView<T>, hooks: GameHooks<T>): void {
    this.view = view; this.hooks = hooks;
    view.setSound(this.settings.soundEnabled); view.restoreVolumes(this.settings.musicVolume, this.settings.effectsVolume);
    view.languages(this.languages, this.i18n.code);
    const unlock = (event: Event): void => {
      if (!event.isTrusted || (event.target instanceof Element && event.target.closest('#sound'))) return;
      void this.sound.unlock().catch(() => { if (!this.disposed) view.showError(this.i18n.t('error.audio')); });
    };
    document.addEventListener('pointerdown', unlock, { signal: this.events.signal });
    document.addEventListener('keydown', unlock, { signal: this.events.signal });
    const visibility = (): void => { document.documentElement.classList.toggle('page-hidden', document.hidden); };
    visibility(); document.addEventListener('visibilitychange', visibility, { signal: this.events.signal });
  }
  async changeTheme(path: string): Promise<void> {
    if (!this.hooks?.canChange() || this.busy || this.disposed || !this.themes.some((entry) => entry.manifest === path)) return;
    this.busy = true; this.view?.setThemeBusy(true);
    let failure: string | undefined;
    try {
      const next = await this.loader.load(path);
      if (this.disposed) { await this.loader.release(next); return; }
      const previous = this.theme;
      this.hooks.applyTheme(next); this.sound.applyTheme(next); this.view?.applyTheme(next);
      this.theme = next; this.currentPath = path; this.preference.save(path);
      this.hooks.themeChanged?.(next);
      await this.loader.release(previous, next);
    } catch { failure = this.i18n.t('error.theme'); }
    finally {
      this.busy = false;
      if (!this.disposed) { this.view?.setThemeBusy(false, this.currentPath); if (failure) this.view?.showError(failure); }
    }
  }
  async changeLanguage(code: string): Promise<void> {
    const entry = this.languages.find((item) => item.code === code);
    if (!entry || !this.hooks?.canChange() || this.busy || this.disposed) return;
    this.busy = true; this.view?.setThemeBusy(true);
    let failure: string | undefined;
    try {
      const next = await this.localeLoader.load(entry);
      if (this.disposed) return;
      this.i18n.activate(next); localizeDom(this.i18n); this.view?.refreshLocale(); this.hooks.localeChanged();
      this.settings = { ...this.settings, language: code }; this.preferences.save(this.settings);
    } catch { failure = this.i18n.t('error.language'); }
    finally {
      this.busy = false;
      if (!this.disposed) { this.view?.languages(this.languages, this.i18n.code); this.view?.setThemeBusy(false); if (failure) this.view?.showError(failure); }
    }
  }
  toggleSound(): void {
    void this.sound.toggle().then((enabled) => {
      if (this.disposed) return;
      this.view?.setSound(enabled); this.settings = { ...this.settings, soundEnabled: enabled }; this.preferences.save(this.settings);
    }).catch(() => this.view?.showError(this.i18n.t('error.audio')));
  }
  volume(channel: VolumeChannel, volume: number): void {
    this.sound.setVolume(channel, volume);
    this.settings = { ...this.settings, [channel === 'music' ? 'musicVolume' : 'effectsVolume']: volume }; this.preferences.save(this.settings);
  }
  destroy(): void {
    if (this.disposed) return;
    this.disposed = true; this.events.abort();
    void this.sound.destroy().catch(() => console.warn('Audio cleanup failed'));
    void this.loader.release(this.theme).catch(() => console.warn('Theme cleanup failed'));
  }
}
