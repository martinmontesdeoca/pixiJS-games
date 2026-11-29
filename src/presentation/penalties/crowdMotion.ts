export interface CrowdMotionConfig {
  readonly idleAmplitudePx: number; readonly cheerAmplitudePx: number; readonly celebrateMs: number;
}

/** Deterministic cosmetic movement; sectors react with a short stagger after the goal. */
export function sampleCrowdMotion(timeSeconds: number, cheerElapsedMs: number, sector: number, config: CrowdMotionConfig, reduced: boolean) {
  if (reduced) return { offsetY: 0, stretchY: 1, cheering: false };
  const phase = sector * 2.399963;
  const elapsedMs = cheerElapsedMs - sector % 4 * 45;
  const active = cheerElapsedMs >= 0 && elapsedMs >= 0 && cheerElapsedMs < config.celebrateMs;
  const envelope = active ? Math.min(1, elapsedMs / 120, (config.celebrateMs - cheerElapsedMs) / 350) : 0;
  const jump = Math.abs(Math.sin(elapsedMs / 1000 * 10 + phase));
  return {
    offsetY: Math.sin(timeSeconds * 1.8 + phase) * config.idleAmplitudePx - jump * envelope * config.cheerAmplitudePx,
    stretchY: 1 + Math.sin(timeSeconds * 2.2 + phase) * .003 + jump * envelope * .025,
    cheering: active && envelope > .1,
  };
}
