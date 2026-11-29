import { z } from 'zod';
import { SYMBOLS } from '../../shared/protocol';
import { soundSchema } from './soundSchema';

const asset = z.string().regex(/^\/themes\/[a-z0-9-]+\/[a-z0-9-]+\.(svg|png|webp|json)$/);
const imageAsset = asset.refine((path) => /\.(svg|png|webp)$/.test(path), 'An image asset is required');
const color = z.string().regex(/^#[a-fA-F0-9]{6}$/);
const symbolAsset = z.object({
  src: asset, label: z.string().min(1).max(30), scale: z.number().min(0.4).max(1.4),
  motion: z.object({ kind: z.enum(['float', 'orbit', 'electric', 'prism', 'royal', 'portal']), speed: z.number().min(0.1).max(10), amplitude: z.number().min(0).max(15) }).strict(),
}).strict();
export const themeSchema = z.object({
  version: z.literal(2), id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1).max(40), title: z.string().min(1).max(30), subtitle: z.string().max(80), collectionLabel: z.string().max(40),
  bonusTitle: z.string().max(40), bonusDescription: z.string().max(120),
  background: asset, bonusCover: asset,
  backgroundLayers: z.object({ far: imageAsset, mid: imageAsset, near: imageAsset }).strict().optional(),
  bonusChest: z.object({ base: imageAsset, lid: imageAsset }).strict().optional(),
  colors: z.object({ background: color, panel: color, reel: color, accent: color, secondary: color, gold: color, text: color }).strict(),
  symbols: z.object({ gem: symbolAsset, orb: symbolAsset, bolt: symbolAsset, prism: symbolAsset, crown: symbolAsset, scatter: symbolAsset }).strict(),
  animation: z.object({ spinMs: z.number().min(500).max(3000), staggerMs: z.number().min(60).max(500), particles: z.number().int().min(0).max(180),
    anticipationMs: z.number().min(500).max(3000).default(1800), anticipationSpeed: z.number().min(1.2).max(4).default(2.4) }).strict(),
  sound: soundSchema,
  penalties: z.object({
    title: z.string().min(1).max(40), pitch: color, kit: color, keeperKit: color, net: color,
    flightMs: z.number().min(700).max(1800), celebrateMs: z.number().min(800).max(2500),
    ballPhysics: z.object({ curveMeters: z.number().min(0).max(.6), restitution: z.number().min(.1).max(.8),
      spinRadiansPerSecond: z.number().min(0).max(60) }).strict().optional(),
    particles: z.number().int().min(0).max(60),
  }).strict().optional(),
}).strict();
export type Theme = z.infer<typeof themeSchema>;
export const themeBackgroundPaths = (theme: Theme): string[] => [theme.background,
  ...(theme.backgroundLayers ? Object.values(theme.backgroundLayers) : [])];
export const themeIndexSchema = z.array(z.object({ id: z.string().regex(/^[a-z0-9-]+$/), label: z.string().max(40), manifest: asset }).strict()).min(2).max(20);
export const themeAssetPaths = (theme: Theme): string[] => [...SYMBOLS.map((id) => theme.symbols[id].src), theme.bonusCover,
  ...(theme.bonusChest ? [theme.bonusChest.base, theme.bonusChest.lid] : [])];
