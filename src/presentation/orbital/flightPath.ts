/** Visual travel is emphasized early; it conveys no probability or guaranteed flight duration. */
export function orbitalTravel(progress: number): number {
  const bounded = Math.min(1, Math.max(0, progress));
  return (1 - Math.exp(-3.5 * bounded)) / (1 - Math.exp(-3.5));
}
export function flightX(travel: number): number { return 340 + travel * 535; }
export function flightY(travel: number, height: number): number {
  const bottom = height - 78, top = Math.max(90, height * .22);
  return bottom - (bottom - top) * travel ** 1.65;
}
