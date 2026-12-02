/** Deterministic, monotone cosmetic pace. Every horse reaches the post at its server time. */
export function raceProgress(elapsedMs: number, finishTimeMs: number, horseId: number, seed: number): number {
  const t = Math.min(1, Math.max(0, elapsedMs / finishTimeMs));
  const pace = (t - .07 * (1 - Math.exp(-t / .07))) / (1 - .07 * (1 - Math.exp(-1 / .07)));
  const phase = (seed % 997) / 997 * Math.PI * 2 + horseId * 1.8;
  return Math.min(1, Math.max(0, pace + .004 * Math.sin(Math.PI * pace) * Math.sin(2 * Math.PI * pace + phase)));
}

/** Equal positions keep gate order until crossing; only finished runners use official times. */
export function raceDisplayOrder(positions: readonly number[], finishTimesMs: readonly number[] = []): number[] {
  return [0, 1, 2, 3, 4, 5].sort((a, b) => (positions[b] ?? 0) - (positions[a] ?? 0)
    || ((positions[a] ?? 0) >= 1 && (positions[b] ?? 0) >= 1
      ? (finishTimesMs[a] ?? a) - (finishTimesMs[b] ?? b) : a - b));
}
