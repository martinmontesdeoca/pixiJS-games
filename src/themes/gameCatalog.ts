import { z } from 'zod';
import { isMessageKey } from '../localization/schema';
import type { MessageKey } from '../localization/schema';

const identifier = z.string().regex(/^[a-z0-9-]{1,64}$/);
const image = z.string().regex(/^\/themes\/[a-z0-9-]+\/[a-z0-9-]+\.(svg|png|webp)$/);
const message = z.custom<MessageKey>((value) => typeof value === 'string' && isMessageKey(value));
const fields = { id: identifier, title: message, description: message, category: message,
  detail: message, accent: z.string().regex(/^#[a-fA-F0-9]{6}$/), artwork: image };
const game = z.discriminatedUnion('kind', [
  z.object({ ...fields, kind: z.literal('slot'), themeId: identifier, symbols: z.array(image).length(3) }).strict(),
  z.object({ ...fields, kind: z.literal('penalties') }).strict(),
  z.object({ ...fields, kind: z.literal('orbital'), artLayers: z.array(z.object({ src: image,
    x: z.number().min(-50).max(150), y: z.number().min(-50).max(150), width: z.number().min(10).max(200),
    rotation: z.number().min(-180).max(180) }).strict()).max(4).optional() }).strict(),
  z.object({ ...fields, kind: z.literal('racing') }).strict(),
]);
export const gameCatalogSchema = z.object({ version: z.literal(1), games: z.array(game).min(1).max(20) }).strict()
  .refine((catalog) => new Set(catalog.games.map((entry) => entry.id)).size === catalog.games.length, 'Duplicate games');
export type GameCard = z.infer<typeof game>;
