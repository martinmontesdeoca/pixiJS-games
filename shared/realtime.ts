import { z } from 'zod';
export const ticketResponseSchema = z.object({
  url: z.string().url().refine((value) => /^wss?:\/\//.test(value)), ticket: z.string().max(1024),
}).strict();
export type RealtimeTicket = z.infer<typeof ticketResponseSchema>;
export const SESSION_BOOTSTRAP_HEADER = 'X-Game-Bootstrap';
export const REALTIME_URL_HEADER = 'X-Game-Realtime-Url';
export const REALTIME_TICKET_HEADER = 'X-Game-Realtime-Ticket';
export const SESSION_PATHS = { slot: '/api/session', penalties: '/api/penalties/session',
  orbital: '/api/orbital/session', racing: '/api/racing/session' } as const;
export const isSessionPath = (path: string): boolean => Object.values(SESSION_PATHS).some((entry) => entry === path);
export const authMessageSchema = z.object({ version: z.literal(1), type: z.literal('authenticate'), ticket: z.string().max(1024), supportsSessionRefresh: z.boolean().optional() }).strict();
export const realtimeMessageSchema = z.discriminatedUnion('type', [
  z.object({ version: z.literal(1), type: z.literal('ready') }).strict(),
  z.object({ version: z.literal(1), type: z.literal('session.refresh') }).strict(),
  z.object({ version: z.literal(1), type: z.literal('heartbeat') }).strict(),
  z.object({ version: z.literal(1), type: z.literal('session.changed'), revision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER) }).strict(),
]);
