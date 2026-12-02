import type { VolumeChannel } from '../../themes/soundSchema';
import { element, textNode } from './dom';
import { Localizer } from '../../localization/Localizer';
import type { LocaleEntry } from '../../localization/schema';

/** Owns preference controls; the composition root restores and persists their values. */
export class AudioControls {
  private readonly listeners = new AbortController();
  private readonly panel = element('audio-settings', HTMLDetailsElement);
  private readonly inputs: HTMLInputElement[] = [];
  private readonly language = element('language-select', HTMLSelectElement);

  constructor(onVolume: (channel: VolumeChannel, volume: number) => void, private readonly i18n = new Localizer(),
    onLanguage: (code: string) => void = () => undefined, historyId = 'history') {
    const history = element(historyId, HTMLButtonElement);
    history.className = 'text-button settings-history-button';
    element('settings-history', HTMLElement).replaceChildren(history);
    history.addEventListener('click', () => { this.panel.open = false; }, { signal: this.listeners.signal });
    for (const channel of ['music', 'effects'] as const) {
      const input = element(`${channel}-volume`, HTMLInputElement);
      const output = element(`${channel}-volume-value`, HTMLElement);
      this.inputs.push(input);
      input.addEventListener('input', () => {
        const percent = Number(input.value);
        if (!Number.isFinite(percent) || percent < 0 || percent > 100 || input.disabled) return;
        output.textContent = `${this.i18n.number(percent)}%`;
        input.setAttribute('aria-valuetext', output.textContent);
        onVolume(channel, percent / 100);
      }, { signal: this.listeners.signal });
    }
    this.language.addEventListener('change', () => { if (!this.language.disabled) onLanguage(this.language.value); }, { signal: this.listeners.signal });
    this.panel.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') { this.panel.open = false; this.panel.querySelector('summary')?.focus(); }
    }, { signal: this.listeners.signal });
  }
  restoreVolumes(music: number, effects: number): void {
    for (const [channel, value] of [['music', music], ['effects', effects]] as const) {
      const input = element(`${channel}-volume`, HTMLInputElement);
      input.value = String(Math.round(value * 100));
      const text = `${this.i18n.number(Math.round(value * 100))}%`;
      element(`${channel}-volume-value`, HTMLElement).textContent = text;
      input.setAttribute('aria-valuetext', text);
    }
  }
  catalog(entries: readonly LocaleEntry[], code: string): void {
    this.language.replaceChildren(...entries.map((entry) => {
      const option = textNode('option', entry.label); option.value = entry.code; return option;
    }));
    this.language.value = code;
  }

  setLocked(locked: boolean): void {
    this.panel.inert = locked;
    this.panel.setAttribute('aria-disabled', String(locked));
    this.inputs.forEach((input) => { input.disabled = locked; });
    this.language.disabled = locked;
    if (locked) this.panel.open = false;
  }

  destroy(): void { this.listeners.abort(); }
}
