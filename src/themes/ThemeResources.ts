import type { Theme } from './schema';

export type ShellTheme = Pick<Theme, 'id' | 'name' | 'title' | 'subtitle' | 'background' | 'backgroundLayers' | 'colors' | 'sound'>;
export interface ThemeEntry { readonly id: string; readonly label: string; readonly manifest: string }
export interface ThemeResources<T extends ShellTheme> {
  catalog(): Promise<readonly ThemeEntry[]>;
  load(path: string): Promise<T>;
  release(theme: T, retained?: T): Promise<void>;
}
