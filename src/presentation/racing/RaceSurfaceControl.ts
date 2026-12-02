import type { Localizer } from '../../localization/Localizer';
import type { RaceTheme } from '../../themes/RaceThemeLoader';
import { element, textNode } from '../ui/dom';

/** Cosmetic surface selector; application composition owns persistence and scene changes. */
export class RaceSurfaceControl {
  private readonly select = element('race-surface', HTMLSelectElement);
  private selected: string;
  constructor(private readonly theme: RaceTheme, private readonly i18n: Localizer, selected: string,
    onChange: (id: string) => void, signal: AbortSignal) {
    if (!theme.surfaces.some((surface) => surface.id === selected)) throw new Error('Unknown selected race surface');
    this.selected = selected; this.refreshLocale();
    this.select.addEventListener('change', () => {
      const next = this.select.value;
      if (this.select.disabled || !theme.surfaces.some((surface) => surface.id === next)) { this.select.value = this.selected; return; }
      onChange(next); this.selected = next;
    }, { signal });
  }
  setLocked(locked: boolean): void { this.select.disabled = locked; }
  refreshLocale(): void {
    this.select.replaceChildren(...this.theme.surfaces.map((surface) => {
      const option = textNode('option', this.i18n.t(surface.label)); option.value = surface.id; return option;
    }));
    this.select.value = this.selected;
  }
}
