import { z } from 'zod';

export const HOST_MESSAGE_LIMIT = 2048;
const envelope = { version: z.literal(1), channel: z.literal('vault-games.host'),
  connectionId: z.uuid(), sequence: z.number().int().positive().max(1_000_000) };
const empty = z.object({}).strict();
const localeCode = z.string().regex(/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/).max(35);
const playRouteSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('slot'), themeId: z.string().regex(/^[a-z0-9-]{1,64}$/).nullable() }).strict(),
  z.object({ kind: z.enum(['penalties', 'orbital', 'racing']) }).strict(),
]);
export const commandStatusSchema = z.enum(['applied', 'busy', 'unsupported', 'unavailable', 'failed']);
export type HostCommandStatus = z.infer<typeof commandStatusSchema>;
export const hostMessageSchema = z.discriminatedUnion('type', [
  z.object({ ...envelope, type: z.literal('host.connect'), payload: empty }).strict(),
  z.object({ ...envelope, type: z.literal('audio.mute'), payload: empty }).strict(),
  z.object({ ...envelope, type: z.literal('locale.set'), payload: z.object({ code: localeCode }).strict() }).strict(),
]);
export const gameMessageSchema = z.discriminatedUnion('type', [
  z.object({ ...envelope, type: z.literal('game.audio.changed'), payload: z.object({ enabled: z.boolean() }).strict() }).strict(),
  z.object({ ...envelope, type: z.literal('game.locale.changed'), payload: z.object({ code: localeCode }).strict() }).strict(),
  z.object({ ...envelope, type: z.literal('game.ready'), payload: z.object({ game: z.enum(['slot', 'penalties', 'orbital', 'racing']) }).strict() }).strict(),
  z.object({ ...envelope, type: z.literal('game.ack'), payload: z.object({ requestSequence: z.number().int().positive(), status: commandStatusSchema }).strict() }).strict(),
  z.object({ ...envelope, type: z.literal('game.exit'), payload: z.object({ destination: z.enum(['game', 'home']) }).strict() }).strict(),
  z.object({ ...envelope, type: z.literal('game.navigate'), payload: z.object({ route: playRouteSchema }).strict() }).strict(),
  z.object({ ...envelope, type: z.literal('game.failed'), payload: empty }).strict(),
]);
export type HostMessage = z.infer<typeof hostMessageSchema>;
export type GameMessage = z.infer<typeof gameMessageSchema>;
type MessageContent<T> = T extends { type: string; payload: unknown } ? Pick<T, 'type' | 'payload'> : never;
export type HostCommand = MessageContent<HostMessage>;
export type GameEvent = MessageContent<GameMessage>;

/** Bound the serialized input before parsing; no credentials or economic commands are accepted. */
export function decodeHostData<T>(data: unknown, validate: (value: unknown) => { success: true; data: T } | { success: false }): T | undefined {
  if (typeof data !== 'string' || data.length > HOST_MESSAGE_LIMIT) return;
  let value: unknown;
  try { value = JSON.parse(data); } catch { return; }
  const result = validate(value);
  return result.success ? result.data : undefined;
}
