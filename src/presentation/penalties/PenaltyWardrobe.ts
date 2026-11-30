import { z } from 'zod';
import type { Localizer } from '../../localization/Localizer';
import { kitSchema } from '../../themes/penaltyArt';
import type { PenaltyAppearance } from '../../themes/penaltyArt';
import { element, textNode } from '../ui/dom';

export const kitCatalogSchema = z.object({ version: z.literal(1),
  kits: z.array(kitSchema.extend({ id: z.string().regex(/^[a-z][a-z0-9-]{0,30}$/), name: z.string().min(1).max(40) }).strict()).min(1).max(24),
}).strict().refine((value) => new Set(value.kits.map((kit) => kit.id)).size === value.kits.length && value.kits.every((kit) => kit.id !== 'custom'), 'Invalid kit identifiers');
export type KitCatalog = z.infer<typeof kitCatalogSchema>;
const roles = ['striker', 'keeper'] as const;
const garments = ['shirt', 'shorts', 'socks'] as const;

/** Independent cosmetic uniforms; no access to the wallet, transport or round commands. */
export class PenaltyWardrobe {
  private readonly events = new AbortController();
  private readonly panel = element('penalty-wardrobe', HTMLDialogElement);
  private readonly trigger = element('penalty-wardrobe-open', HTMLButtonElement);
  private locked = true;
  get isOpen(): boolean { return this.panel.open; }
  constructor(private appearance: PenaltyAppearance, private readonly catalog: KitCatalog,
    private readonly i18n: Localizer, private readonly changed: (value: PenaltyAppearance) => void) {
    const signal = this.events.signal;
    this.trigger.addEventListener('click', () => {
      if (!this.locked && !this.panel.open) { this.panel.showModal(); this.trigger.setAttribute('aria-expanded', 'true'); }
    }, { signal });
    element('penalty-wardrobe-close', HTMLButtonElement).addEventListener('click', () => this.panel.close(), { signal });
    this.panel.addEventListener('close', () => this.trigger.setAttribute('aria-expanded', 'false'), { signal });
    for (const role of roles) {
      const preset = element(`kit-${role}-preset`, HTMLSelectElement);
      preset.addEventListener('change', () => {
        if (this.locked) return;
        const selected = catalog.kits.find((kit) => kit.id === preset.value);
        if (!selected) return;
        this.appearance = { ...this.appearance, [role]: { shirt: selected.shirt, shorts: selected.shorts, socks: selected.socks } };
        this.paint(); this.changed(structuredClone(this.appearance));
      }, { signal });
      for (const garment of garments) {
        const input = element(`kit-${role}-${garment}`, HTMLInputElement);
        input.addEventListener('input', () => {
          if (this.locked) return;
          const kit = kitSchema.safeParse({ ...this.appearance[role], [garment]: input.value });
          if (!kit.success) return;
          this.appearance = { ...this.appearance, [role]: kit.data };
          this.paint(); this.changed(structuredClone(this.appearance));
        }, { signal });
      }
    }
    this.refreshLocale(); this.setLocked(true);
  }
  setLocked(locked: boolean): void {
    this.locked = locked; this.panel.inert = locked;
    this.trigger.disabled = locked;
    this.panel.setAttribute('aria-disabled', String(locked));
    this.panel.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input,select').forEach((input) => { input.disabled = locked; });
    if (locked && this.panel.open) this.panel.close();
  }
  refreshLocale(): void {
    for (const role of roles) {
      const select = element(`kit-${role}-preset`, HTMLSelectElement);
      const custom = textNode('option', this.i18n.t('penalty.kitCustom')); custom.value = 'custom';
      select.replaceChildren(custom, ...this.catalog.kits.map((kit) => {
        const option = textNode('option', this.i18n.theme('football', `kit.${kit.id}`, kit.name)); option.value = kit.id; return option;
      }));
    }
    this.paint();
  }
  destroy(): void { this.panel.close(); this.events.abort(); }
  private paint(): void {
    for (const role of roles) {
      const selected = this.catalog.kits.find((kit) => garments.every((garment) => kit[garment].toLowerCase() === this.appearance[role][garment].toLowerCase()));
      element(`kit-${role}-preset`, HTMLSelectElement).value = selected?.id ?? 'custom';
      for (const garment of garments) element(`kit-${role}-${garment}`, HTMLInputElement).value = this.appearance[role][garment];
    }
  }
}
