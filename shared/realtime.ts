import { z } from 'zod';
export const ticketResponseSchema = z.object({
  url: z.string().url().refine((value) => /^wss?:\/\//.test(value)), ticket: z.string().max(1024),
}).strict();
export const authMessageSchema = z.object({ version: z.literal(1), type: z.literal('authenticate'), ticket: z.string().max(1024), supportsSessionRefresh: z.boolean().optional() }).strict();
export const realtimeMessageSchema = z.discriminatedUnion('type', [
  z.object({ version: z.literal(1), type: z.literal('ready') }).strict(),
  z.object({ version: z.literal(1), type: z.literal('session.refresh') }).strict(),
  z.object({ version: z.literal(1), type: z.literal('heartbeat') }).strict(),
  z.object({ version: z.literal(1), type: z.literal('session.changed'), revision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER) }).strict(),
]);
