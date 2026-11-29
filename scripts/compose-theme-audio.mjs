import { readFile, writeFile } from 'node:fs/promises';
import { note, recipe, sequence, neonPluck, solarBell, wood } from './audio-instruments.mjs';
import { themeMusic, symbolScores } from './music-scores.mjs';

// Original procedural scores, freely distributable with this demo. This authoring
// script expands every note into JSON; the runtime never imports these profiles.
const loop = (intervalMs, steps, score, minIntervalMs = intervalMs) =>
  ({ intervalMs, minIntervalMs, steps, recipe: score });


const scores = {
  'neon-vault': {
    baseHz: 220, masterVolume: 0.65, spinningAmbientVolume: 0.25, maxVoices: 24, countIntervalMs: 85,
    cues: {
      enable: sequence([1, 1.5, 2], 75, 220, neonPluck),
      spin: recipe(note(1.5, 0, 360, 'sawtooth', 0.045, 2300, 0.25, 8), neonPluck(2, 80, 180)),
      stop: recipe(note(1.5, 0, 90, 'triangle', 0.085, 3200, 0.5), note(3, 8, 85, 'sine', 0.028, 6500)),
      line: sequence([1.5, 2, 2.3784], 65, 260, neonPluck),
      win: sequence([1, 1.1892, 1.5, 2], 110, 420, neonPluck),
      bigWin: sequence([1, 1.1892, 1.5, 2, 2.3784, 3], 100, 580, neonPluck),
      megaWin: recipe(sequence([1, 1.5, 2, 2.3784, 3, 4], 115, 760, neonPluck).notes,
        note(0.5, 0, 1300, 'triangle', 0.08, 700, 0.5, 25)),
      bonusEnter: recipe(sequence([0.5, 0.7492, 1, 1.4983, 2, 3], 150, 900, neonPluck).notes,
        note(0.25, 0, 1700, 'sawtooth', 0.03, 1100, 1, 180)),
      bonusOpen: sequence([2, 1.5, 1.1892, 1], 95, 470, neonPluck),
      bonusExit: sequence([1, 1.5, 2, 3], 70, 330, neonPluck),
      pick: sequence([2, 2.3784, 3, 4], 65, 430, neonPluck),
      count: recipe(note(3, 0, 60, 'sine', 0.024, 7000, 3.15)),
      countEnd: sequence([2, 3, 4], 60, 300, neonPluck),
    },
    loops: {
      ambient: loop(2200, [0.5, 0.5946, 0.7492, 0.6674], recipe(
        note(1, 0, 1500, 'triangle', 0.019, 950, 1, 220),
        note(1.5, 0, 1500, 'sine', 0.014, 1800, 1.5, 260),
        neonPluck(2, 600, 360))),
      bonus: loop(1000, [1, 1.1892, 1.5, 2, 1.5, 1.1892], recipe(neonPluck(1, 0, 600))),
      spin: loop(140, [0.5, 0.7492, 1, 0.7492], recipe(note(1, 0, 85, 'sawtooth', 0.022, 1250, 0.75))),
      mystery: loop(190, [1, 1.05946, 1.4983, 2], recipe(neonPluck(1, 0, 200)), 85),
    },
  },
  'solar-temple': {
    baseHz: 293.665, masterVolume: 0.7, spinningAmbientVolume: 0.4, maxVoices: 24, countIntervalMs: 110,
    cues: {
      enable: sequence([1, 1.3333, 1.6667], 100, 450, solarBell),
      spin: recipe(wood(0.5, 0, 220), wood(0.75, 65, 180), solarBell(1, 135, 300)),
      stop: recipe(wood(0.75, 0, 125), note(2, 8, 135, 'sine', 0.035, 4600, 1.9)),
      line: sequence([1.3333, 1.6667, 2], 100, 420, solarBell),
      win: sequence([1, 1.3333, 1.6667, 2], 145, 630, solarBell),
      bigWin: recipe(sequence([1, 1.3333, 1.6667, 2, 2.6667], 135, 900, solarBell).notes,
        wood(0.25, 0, 600), wood(0.5, 270, 450)),
      megaWin: recipe(sequence([1, 1.3333, 1.6667, 2, 2.6667, 3.3333], 150, 1300, solarBell).notes,
        wood(0.25, 0, 800), wood(0.5, 300, 650), wood(0.75, 600, 500)),
      bonusEnter: recipe(sequence([0.5, 0.6667, 1, 1.3333, 2, 2.6667], 180, 1200, solarBell).notes,
        wood(0.25, 0, 900), wood(0.5, 360, 650)),
      bonusOpen: sequence([2, 1.6667, 1.3333, 1], 145, 650, solarBell),
      bonusExit: sequence([1, 1.3333, 2], 120, 600, solarBell),
      pick: recipe(wood(0.5, 0, 160), sequence([1.3333, 2, 2.6667], 100, 800, solarBell).notes),
      count: recipe(wood(2, 0, 65)),
      countEnd: sequence([1.3333, 2, 2.6667], 90, 650, solarBell),
    },
    loops: {
      ambient: loop(2800, [0.5, 0.6667, 0.8333, 0.6667], recipe(
        note(1, 0, 1700, 'sine', 0.023, 1400, 1, 280),
        note(1.5, 0, 1600, 'triangle', 0.012, 1000, 1.5, 240),
        note(2, 1000, 900, 'sine', 0.021, 3600, 2, 8))),
      bonus: loop(1300, [1, 1.3333, 1.6667, 2, 1.6667, 1.3333], recipe(solarBell(1, 0, 1000))),
      spin: loop(210, [0.5, 0.75, 0.5, 1], recipe(wood(1, 0, 110))),
      mystery: loop(240, [0.5, 0.6667, 1, 1.125], recipe(solarBell(1, 0, 340)), 105),
    },
  },
};

for (const [id, sound] of Object.entries(scores)) {
  const path = new URL(`../public/themes/${id}/theme.json`, import.meta.url);
  const manifest = JSON.parse(await readFile(path, 'utf8'));
  manifest.version = 2;
  manifest.sound = { ...sound, music: themeMusic[id], symbolWins: symbolScores[id] };
  await writeFile(path, `${JSON.stringify(manifest, null, 2)}\n`);
}
console.log('Composed two original theme scores; all audio settings are in theme.json (v2).');
