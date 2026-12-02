import { z } from 'zod';
import { symbolSchema } from '../../shared/protocol';

export const SOUND_CUES = ['enable', 'spin', 'stop', 'line', 'win', 'bigWin', 'megaWin',
  'bonusEnter', 'bonusOpen', 'bonusExit', 'pick', 'count', 'countEnd'] as const;
export type SoundCue = typeof SOUND_CUES[number];
export const RACE_SOUND_CUES = ['select', 'bet', 'countdown3', 'countdown2', 'countdown1', 'start',
  'finish', 'photo', 'loss', 'win', 'reset', 'credit', 'creditEnd'] as const;
export type RaceSoundCue = typeof RACE_SOUND_CUES[number];
export const ORBITAL_SOUND_CUES = ['select', 'countdown', 'launch', 'milestone', 'cashout', 'crash'] as const;
export type OrbitalSoundCue = typeof ORBITAL_SOUND_CUES[number];

const ratio = z.number().min(0.125).max(8);
const noteSchema = z.object({
  atMs: z.number().min(0).max(2400), durationMs: z.number().min(20).max(2000),
  ratio, endRatio: ratio, volume: z.number().min(0.001).max(0.16),
  wave: z.enum(['sine', 'triangle', 'square', 'sawtooth']),
  attackMs: z.number().min(2).max(300), filterHz: z.number().min(100).max(12000),
}).strict().refine((note) => note.attackMs < note.durationMs, 'Attack must be shorter than the note');
const recipeSchema = z.object({ notes: z.array(noteSchema).min(1).max(16) }).strict();
const sampleSchema = z.object({
  src: z.string().regex(/^\/themes\/[a-z0-9-]+\/[a-z0-9-]+\.mp3$/),
  volume: z.number().min(0).max(1), rate: z.number().min(.8).max(1.2),
}).strict();
const stadiumSchema = z.object({ ambient: sampleSchema, cheer: sampleSchema, kick: sampleSchema.optional(),
  save: sampleSchema.optional(), net: sampleSchema.optional(), start: sampleSchema.optional(), running: sampleSchema.optional() }).strict();
const musicTrackSchema = z.object({
  bpm: z.number().min(60).max(180), beats: z.number().int().min(8).max(64),
  events: z.array(z.object({ beat: z.number().min(0).max(64), recipe: recipeSchema }).strict()).min(1).max(128),
}).strict().refine((track) => track.events.every((event, index) => event.beat < track.beats &&
  (index === 0 || event.beat >= (track.events[index - 1]?.beat ?? 0))), 'Music events must be ordered and inside the loop');
const musicSchema = z.object({
  volume: z.number().min(0).max(1), maxVoices: z.number().int().min(2).max(8),
  crossfadeMs: z.number().min(200).max(1500), base: musicTrackSchema, bonus: musicTrackSchema,
}).strict();
const flightEngineSchema = z.object({ lowHz: z.number().min(30).max(100), highHz: z.number().min(100).max(240),
  volume: z.number().min(.01).max(.5), filterHz: z.number().min(400).max(4000) }).strict();
const loopSchema = z.object({
  intervalMs: z.number().min(80).max(8000), minIntervalMs: z.number().min(60).max(8000),
  steps: z.array(ratio).min(1).max(16), recipe: recipeSchema,
}).strict().refine((loop) => loop.minIntervalMs <= loop.intervalMs, 'Invalid loop tempo range');

/** All creative audio parameters are data. Limits bound scheduling and mobile polyphony. */
export const soundSchema = z.object({
  baseHz: z.number().min(100).max(1000), masterVolume: z.number().min(0).max(1),
  spinningAmbientVolume: z.number().min(0).max(1),
  maxVoices: z.number().int().min(8).max(24), countIntervalMs: z.number().min(60).max(250),
  cues: z.record(z.enum(SOUND_CUES), recipeSchema),
  symbolWins: z.record(symbolSchema, recipeSchema).optional(),
  racing: z.record(z.enum(RACE_SOUND_CUES), recipeSchema).optional(),
  orbital: z.record(z.enum(ORBITAL_SOUND_CUES), recipeSchema).optional(),
  flightEngine: flightEngineSchema.optional(),
  penalties: z.object({ aim: recipeSchema, kick: recipeSchema, goal: recipeSchema, save: recipeSchema }).strict().optional(),
  stadium: stadiumSchema.optional(),
  music: musicSchema.optional(),
  loops: z.object({ ambient: loopSchema, bonus: loopSchema, spin: loopSchema, mystery: loopSchema }).strict(),
}).strict().refine((sound) => !sound.music || sound.music.maxVoices < sound.maxVoices, 'Music must leave voices for effects');
export type SoundConfig = z.infer<typeof soundSchema>;
export type SoundRecipe = z.infer<typeof recipeSchema>;
export type SoundLoop = z.infer<typeof loopSchema>;
export type MusicScore = z.infer<typeof musicTrackSchema>;
export type MusicTrack = 'base' | 'bonus';
export type AudioChannel = 'effects' | 'music-base' | 'music-bonus';
export type VolumeChannel = 'music' | 'effects';
export type StadiumSound = z.infer<typeof stadiumSchema>;
export type FlightEngineConfig = z.infer<typeof flightEngineSchema>;
