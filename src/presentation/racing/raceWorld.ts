export interface SceneryTile { readonly x: number; readonly mirrored: boolean }
/** Mirrored adjacent panels share their border pixels: no reset at texture wrap. */
export function sceneryTiles(cameraX: number, factor: number, width: number): readonly SceneryTile[] {
  const distance = cameraX * factor;
  const first = Math.floor(distance / width);
  return [0, 1, 2].map((offset) => {
    const index = first + offset;
    return { x: index * width - distance, mirrored: index % 2 !== 0 };
  });
}
