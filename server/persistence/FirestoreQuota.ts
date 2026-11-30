import { createHash } from 'node:crypto';
import type { Firestore } from '@google-cloud/firestore';
import { z } from 'zod';
import type { RequestQuota } from '../netlify/handler.js';
import { QUOTA_COLLECTION } from './firestoreDocuments.js';

const quotaSchema = z.object({ count: z.number().int().nonnegative().safe(), expiresAtMs: z.number().int().safe() }).strict();

/** Shared request limits also apply to parallel Functions and multiple tabs. */
export class FirestoreQuota implements RequestQuota {
  constructor(private readonly firestore: Firestore, private readonly now: () => number = Date.now) {}

  accept(key: string, limit: number): Promise<boolean> {
    const bucket = Math.floor(this.now() / 60_000);
    const hash = createHash('sha256').update(key).digest('hex');
    const ref = this.firestore.collection(QUOTA_COLLECTION).doc(`${bucket}_${hash}`);
    return this.firestore.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      const count = snapshot.exists ? quotaSchema.parse(snapshot.data()).count : 0;
      if (count >= limit) return false;
      transaction.set(ref, { count: count + 1, expiresAtMs: (bucket + 2) * 60_000 });
      return true;
    }, { maxAttempts: 5 });
  }
}
