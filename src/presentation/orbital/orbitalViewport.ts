/** Fits logical rendering to the host after autoDensity rewrites the canvas CSS size. */
export function fitOrbitalViewport(widthPx: number, heightPx: number,
  style: Pick<CSSStyleDeclaration, 'width' | 'height'>,
  resize: (logicalWidth: number, logicalHeight: number) => void): number | undefined {
  if (widthPx <= 0 || heightPx <= 0) return undefined;
  const logicalHeight = Math.max(200, Math.round(heightPx / widthPx * 1000));
  resize(1000, logicalHeight);
  style.width = '100%'; style.height = '100%';
  return logicalHeight;
}
