// Original procedural instruments. Used only by offline JSON authoring scripts.
/**
 * Authors one oscillator envelope. Timing is in milliseconds; ratio is relative to baseHz.
 * @param {number} ratio - Starting frequency multiplier.
 * @param {number} atMs - Offset from the start of the cue.
 * @param {number} durationMs - Note lifetime.
 * @param {'sine'|'triangle'|'sawtooth'|'square'} wave - Oscillator waveform.
 * @param {number} volume - Linear gain before channel/master volume.
 * @param {number} filterHz - Low-pass cutoff in hertz.
 * @param {number} [endRatio] - Ending frequency multiplier.
 * @param {number} [attackMs] - Attack duration.
 */
export const note = (ratio, atMs, durationMs, wave, volume, filterHz, endRatio = ratio, attackMs = 5) =>
  ({ atMs, durationMs, ratio, endRatio, volume, wave, attackMs, filterHz });
export const recipe = (...notes) => ({ notes: notes.flat() });
export const sequence = (ratios, spacingMs, durationMs, instrument) =>
  recipe(ratios.flatMap((ratio, index) => instrument(ratio, index * spacingMs, durationMs)));
export const neonPluck = (ratio, atMs = 0, durationMs = 240) => [
  note(ratio, atMs, durationMs, 'sawtooth', 0.026, 2800),
  note(Math.min(8, ratio * 2), atMs + 18, durationMs * 0.7, 'sine', 0.019, 6500),
];
export const solarBell = (ratio, atMs = 0, durationMs = 500) => [
  note(ratio, atMs, durationMs, 'sine', 0.065, 5200),
  note(Math.min(8, ratio * 2.76), atMs, durationMs * 0.48, 'sine', 0.012, 8000),
];
export const wood = (ratio, atMs = 0, durationMs = 150) =>
  note(ratio, atMs, durationMs, 'triangle', 0.07, 1400, ratio * 0.92);
