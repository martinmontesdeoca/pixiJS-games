import { z } from 'zod';

const path = z.string().regex(/^\/themes\/[a-z0-9-]+\/[a-z0-9-]+\.(json|png|webp)$/);
const image = path.refine((value) => /\.(png|webp)$/.test(value));
const identifier = z.string().regex(/^[a-z][a-z0-9-]{0,63}$/);
const coordinate = z.number().finite().min(0).max(2048);
const point = z.object({ x: coordinate, y: coordinate }).strict();
const skeletonPoint = z.object({ x: z.number().finite().min(-2048).max(4096), y: z.number().finite().min(-2048).max(4096) }).strict();
const rectangle = z.object({ x: coordinate, y: coordinate, width: coordinate.positive(), height: coordinate.positive() }).strict();
const crowd = z.object({ image, bounds: rectangle, idle: rectangle, cheer: rectangle,
  sectors: z.number().int().min(4).max(20), idleAmplitudePx: z.number().min(0).max(2),
  cheerAmplitudePx: z.number().min(2).max(12), celebrateMs: z.number().int().min(1500).max(4000) }).strict();
const clip = z.object({ frames: z.array(identifier).min(1).max(96), fps: z.number().min(1).max(60),
  loop: z.boolean(), contactFrame: z.number().int().min(0).max(95).optional(),
  handPositions: z.array(skeletonPoint).min(1).max(96).optional(),
  groundPositions: z.array(skeletonPoint).min(1).max(96).optional(), saveStyle: z.enum(['hold', 'parry']).optional() }).strict();
export const penaltyArtSchema = z.object({
  version: z.literal(1), id: identifier, width: z.number().int().min(800).max(1920), height: z.number().int().min(360).max(1080),
  background: image, net: image, pages: z.array(image).min(1).max(12), ballFrame: identifier,
  crowd: crowd.optional(), foreground: image.optional(),
  goal: z.object({ x: coordinate, y: coordinate, width: coordinate.positive(), height: coordinate.positive() }).strict(),
  ballOrigin: point, ballRadius: z.number().min(8).max(60),
  targets: z.array(point).length(6).optional(),
  frames: z.record(identifier, z.object({ page: z.number().int().min(0).max(11), x: coordinate, y: coordinate,
    width: coordinate.positive(), height: coordinate.positive(), offset: point }).strict()),
  clips: z.object({ 'keeper-idle': clip, 'keeper-left-high': clip, 'keeper-left-low': clip,
    'keeper-center-high': clip, 'keeper-center-low': clip, 'striker-kick': clip,
    'striker-idle': clip.optional(), 'ball-roll': clip.optional() }).strict(),
}).strict().superRefine((art, ctx) => {
  const fail = (message: string): void => ctx.addIssue({ code: 'custom', message });
  if (!art.frames[art.ballFrame]) fail('Missing ball frame');
  if (Object.keys(art.frames).length > 512) fail('Too many atlas frames');
  for (const frame of Object.values(art.frames)) {
    if (!art.pages[frame.page] || frame.x + frame.width > 2048 || frame.y + frame.height > 2048) fail('Invalid atlas rectangle');
  }
  for (const sequence of Object.values(art.clips)) {
    if (!sequence) continue;
    if (sequence.frames.some((name) => !art.frames[name])) fail('Missing animation frame');
    if (sequence.contactFrame !== undefined && sequence.contactFrame >= sequence.frames.length) fail('Invalid contact frame');
    if (sequence.handPositions && (sequence.handPositions.length !== sequence.frames.length || sequence.contactFrame === undefined)) fail('Invalid palm track');
    if (sequence.groundPositions && sequence.groundPositions.length !== sequence.frames.length) fail('Invalid ground track');
    if (sequence.saveStyle && !sequence.handPositions) fail('Save style requires palm track');
  }
  if (art.clips['striker-kick'].contactFrame === undefined) fail('Kick contact frame required');
  if (art.goal.x + art.goal.width > art.width || art.goal.y + art.goal.height > art.height ||
    art.ballOrigin.x > art.width || art.ballOrigin.y > art.height) fail('Layout outside logical viewport');
  if (art.targets?.some((target) => target.x < art.goal.x || target.x > art.goal.x + art.goal.width ||
    target.y < art.goal.y || target.y > art.goal.y + art.goal.height)) fail('Target outside goal');
  if (art.crowd) {
    const { bounds, idle, cheer } = art.crowd;
    if (!art.foreground) fail('Animated audience requires fixed stadium foreground');
    if (bounds.x + bounds.width > art.width || bounds.y + bounds.height > art.height) fail('Audience outside viewport');
    if (idle.width !== cheer.width || idle.height !== cheer.height) fail('Audience poses must share dimensions');
    for (const frame of [idle, cheer]) if (frame.x + frame.width > 2048 || frame.y + frame.height > 2048) fail('Audience frame outside atlas');
  }
});
export type CrowdArt = z.infer<typeof crowd>;
export type PenaltyArt = z.infer<typeof penaltyArtSchema>;
export type ArtClip = z.infer<typeof clip>;
export const penaltyStyleCatalogSchema = z.array(z.object({ id: identifier, label: z.string().min(1).max(40), manifest: path }).strict()).min(1).max(12)
  .refine((entries) => new Set(entries.map((entry) => entry.id)).size === entries.length, 'Duplicate styles');
export type PenaltyStyle = z.infer<typeof penaltyStyleCatalogSchema>[number];
export const kitSchema = z.object({ shirt: z.string().regex(/^#[a-fA-F0-9]{6}$/), shorts: z.string().regex(/^#[a-fA-F0-9]{6}$/), socks: z.string().regex(/^#[a-fA-F0-9]{6}$/) }).strict();
export const appearanceSchema = z.object({ version: z.literal(1), style: identifier, striker: kitSchema, keeper: kitSchema }).strict();
export type KitColors = z.infer<typeof kitSchema>;
export type PenaltyAppearance = z.infer<typeof appearanceSchema>;
