import { note, recipe, neonPluck, solarBell, wood } from './audio-instruments.mjs';

const softer = (notes, gain) => notes.map((value) => ({ ...value, volume: value.volume * gain }));

/** Original 8-bar compositions with melody, harmonic progression, bass and pulse. */
function track({ bpm, roots, melody, rhythm, instrument, warm, bonus }) {
  const events = [];
  const beatMs = 60_000 / bpm;
  for (let bar = 0; bar < 8; bar++) {
    const root = roots[bar % roots.length];
    const start = bar * 4;
    const chord = warm ? [1, 1.3333, 1.6667] : [1, 1.1892, 1.5];
    events.push({ beat: start, recipe: recipe(chord.map((ratio) =>
      note(root * ratio * 0.5, 0, Math.min(1900, beatMs * 3), warm ? 'sine' : 'triangle', 0.012, warm ? 1600 : 950, root * ratio * 0.5, 100))) });
    for (const beat of [0, 2]) events.push({ beat: start + beat,
      recipe: recipe(note(root * 0.25, 0, beatMs * 0.7, 'triangle', 0.038, 650)) });
    rhythm.forEach((beat, index) => {
      const ratio = root * melody[(bar * 3 + index) % melody.length];
      events.push({ beat: start + beat, recipe: recipe(softer(instrument(ratio, 0, bonus ? 180 : 300), warm ? 0.5 : 0.75)) });
    });
    for (const beat of [1, 3]) events.push({ beat: start + beat,
      recipe: warm ? recipe({ ...wood(bonus ? 0.75 : 0.5, 0, 90), volume: 0.026 })
        : recipe(note(0.5, 0, 65, 'square', 0.009, 1800, 0.25)) });
  }
  return { bpm, beats: 32, events: events.sort((left, right) => left.beat - right.beat) };
}

export const themeMusic = {
  'neon-vault': {
    volume: 0.62, maxVoices: 8, crossfadeMs: 650,
    base: track({ bpm: 104, roots: [1, 0.7492, 0.5946, 0.6674],
      melody: [2, 2.3784, 3, 2.9966, 2.3784, 3.5636, 3, 2.3784],
      rhythm: [0, 1.5, 2, 3.5], instrument: neonPluck, warm: false, bonus: false }),
    bonus: track({ bpm: 132, roots: [1, 0.6674, 0.7492, 0.5946],
      melody: [2, 3, 4, 3.5636, 3, 2.3784, 3, 4],
      rhythm: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], instrument: neonPluck, warm: false, bonus: true }),
  },
  'solar-temple': {
    volume: 0.64, maxVoices: 8, crossfadeMs: 900,
    base: track({ bpm: 86, roots: [1, 0.75, 0.8889, 0.6667],
      melody: [2, 2.25, 2.6667, 3, 3.3333, 3, 2.6667, 2.25],
      rhythm: [0, 0.75, 2, 3.5], instrument: solarBell, warm: true, bonus: false }),
    bonus: track({ bpm: 112, roots: [1, 0.8889, 0.75, 1],
      melody: [2, 2.6667, 3.3333, 4, 3.3333, 3, 2.6667, 3],
      rhythm: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], instrument: solarBell, warm: true, bonus: true }),
  },
};

export const symbolScores = {
  'neon-vault': {
    gem: recipe(neonPluck(3, 0, 500), neonPluck(4, 100, 420)),
    orb: recipe(note(1, 0, 700, 'sine', 0.075, 1600, 2, 80), note(1.5, 120, 500, 'triangle', 0.028, 2200, 1, 90)),
    bolt: recipe(note(4, 0, 220, 'sawtooth', 0.055, 7000, 0.5), note(3, 95, 180, 'square', 0.025, 4000, 0.75)),
    prism: recipe(neonPluck(2.3784, 0, 700), neonPluck(3.5636, 50, 620)),
    crown: recipe(note(1.5, 0, 560, 'triangle', 0.065, 2400), note(2, 100, 560, 'sawtooth', 0.032, 2800), neonPluck(3, 210, 550)),
    scatter: recipe(note(0.5, 0, 1100, 'sawtooth', 0.035, 1600, 2, 160), note(3, 0, 950, 'sine', 0.04, 6000, 1.5, 100)),
  },
  'solar-temple': {
    gem: recipe(solarBell(2, 0, 720), { ...wood(2.6667, 95, 250), volume: 0.045 }),
    orb: recipe(note(2, 0, 900, 'sine', 0.075, 4800, 2, 20), note(4, 0, 650, 'sine', 0.025, 6500)),
    bolt: recipe(wood(0.5, 0, 400), wood(1, 90, 300), wood(2, 180, 220)),
    prism: recipe(note(1.3333, 0, 850, 'triangle', 0.052, 2200), solarBell(2.6667, 140, 700)),
    crown: recipe(solarBell(1.6667, 0, 800), solarBell(3.3333, 160, 850)),
    scatter: recipe(note(0.25, 0, 1200, 'triangle', 0.08, 800, 0.5, 60), note(2, 100, 1000, 'sine', 0.07, 4000, 4, 80)),
  },
};
