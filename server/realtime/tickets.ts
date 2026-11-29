import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
const claimsSchema = z.object({ sessionId: z.string().uuid(), expires: z.number().int() }).strict();
export function issueTicket(sessionId: string, secret: string, now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ sessionId, expires: now + 30_000 })).toString('base64url');
  return `${payload}.${createHmac('sha256', secret).update(payload).digest('base64url')}`;
}
export function verifyTicket(ticket: string, secret: string, now = Date.now()): string {
  const [payload, signature, extra] = ticket.split('.');
  if (!payload || !signature || extra) throw new Error('Invalid ticket');
  const expected = createHmac('sha256', secret).update(payload).digest();
  const actual = Buffer.from(signature, 'base64url');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new Error('Invalid ticket');
  const claims = claimsSchema.parse(JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')));
  if (claims.expires <= now || claims.expires > now + 30_000) throw new Error('Expired ticket');
  return claims.sessionId;
}
