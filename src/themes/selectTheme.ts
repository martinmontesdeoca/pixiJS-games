interface ThemeEntry { readonly id: string; readonly manifest: string }

/** A card may select a catalog ID, never a caller-supplied asset URL. */
export function selectThemePath(entries: readonly ThemeEntry[], requestedId: string | null, preferredPath: string | undefined): string {
  const selected = entries.find((entry) => entry.id === requestedId)
    ?? entries.find((entry) => entry.manifest === preferredPath) ?? entries[0];
  if (!selected) throw new Error('Missing themes');
  return selected.manifest;
}
