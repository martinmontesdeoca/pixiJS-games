import { penaltyThemeSchema } from './penaltyTheme';
import type { PenaltyTheme } from './penaltyTheme';
import type { ThemeResources } from './ThemeResources';

export const FOOTBALL_THEME = { id: 'penalty-arena', label: 'Penalty Arena', manifest: '/themes/penalty-arena/theme.json' } as const;

/** No slot catalog or textures are requested when opening football. */
export class PenaltyThemeLoader implements ThemeResources<PenaltyTheme> {
  async catalog() { return [FOOTBALL_THEME]; }
  async load(path: string): Promise<PenaltyTheme> {
    if (path !== FOOTBALL_THEME.manifest) throw new Error('Unknown football theme');
    const response = await fetch(path, { signal: AbortSignal.timeout(7000) });
    if (!response.ok) throw new Error('Football theme unavailable');
    const theme = penaltyThemeSchema.parse(await response.json());
    if (theme.id !== FOOTBALL_THEME.id) throw new Error('Football theme identifier mismatch');
    return theme;
  }
  async release(_theme: PenaltyTheme, _retained?: PenaltyTheme): Promise<void> {
    // Background is a browser-owned CSS image; game atlases belong to PenaltyArtLoader.
  }
}
