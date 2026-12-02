import { gzipSync, gunzipSync } from 'node:zlib';
import { z } from 'zod';
import { sessionSchema } from '../storage.js';
import type { Database, Session } from '../storage.js';
import { GameError } from '../game/GameError.js';

export const SESSION_COLLECTION = 'pixi_sessions';
export const REVISION_COLLECTION = 'pixi_revisions';
export const QUOTA_COLLECTION = 'pixi_quotas';
const MAX_SESSION_BYTES = 16 * 1024 * 1024;
const MAX_COMPRESSED_BYTES = 700 * 1024;
const storedSessionSchema = z.object({
  version: z.literal(1), revision: z.number().int().positive().safe(),
  payload: z.instanceof(Buffer), expiresAtMs: z.number().int().safe(),
}).strict();
export const revisionSchema = z.object({
  revision: z.number().int().positive().safe(), expiresAtMs: z.number().int().safe(),
  orbitalEventAtMs: z.number().int().safe().optional(),
}).strict();

/** Compress repeated replay snapshots without discarding idempotency records. */
export function encodeSession(session: Session, revision: number) {
  const json = JSON.stringify(session);
  if (Buffer.byteLength(json) > MAX_SESSION_BYTES) throw new GameError('SESSION_LIMIT', 'Demo session capacity reached');
  const payload = gzipSync(json);
  if (payload.byteLength > MAX_COMPRESSED_BYTES) throw new GameError('SESSION_LIMIT', 'Demo session capacity reached');
  return { version: 1, revision, payload, expiresAtMs: session.updatedAt + 86_400_000 };
}

export function decodeSession(id: string, data: unknown): { database: Database; revision: number } {
  if (data === undefined) return { database: { version: 1, sessions: {} }, revision: 0 };
  const stored = storedSessionSchema.parse(data);
  const json = gunzipSync(stored.payload, { maxOutputLength: MAX_SESSION_BYTES }).toString('utf8');
  return { database: { version: 1, sessions: { [id]: sessionSchema.parse(JSON.parse(json)) } }, revision: stored.revision };
}
