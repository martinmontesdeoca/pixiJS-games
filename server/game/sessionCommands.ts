import type { Session } from '../storage.js';
import { GameError } from './GameError.js';

export function requireSession(session: Session | undefined): Session {
  if (!session || Date.now() - session.updatedAt > 86_400_000) throw new GameError('SESSION_EXPIRED', 'Session expired', 401);
  return session;
}
export function replayCommand(session: Session, requestId: string, fingerprint: string) {
  const cached = session.requests[requestId];
  if (!cached) return undefined;
  if (cached.fingerprint !== fingerprint) throw new GameError('IDEMPOTENCY_CONFLICT', 'Request payload differs');
  return structuredClone(cached.response);
}
export function rememberCommand(session: Session, requestId: string, fingerprint: string, response: Session['requests'][string]['response']): void {
  if (Object.keys(session.requests).length >= 1000) throw new GameError('SESSION_LIMIT', 'Demo command limit reached');
  session.updatedAt = Date.now();
  session.requests[requestId] = { fingerprint, response: structuredClone(response) };
}
