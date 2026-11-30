import type { Firestore } from '@google-cloud/firestore';
import { QUOTA_COLLECTION, REVISION_COLLECTION, SESSION_COLLECTION } from './firestoreDocuments.js';

/** Bounds maintenance reads/deletes and rechecks expiry under the same write lock. */
export async function cleanupFirestore(firestore: Firestore, now: () => number = Date.now): Promise<void> {
  for (const collection of [SESSION_COLLECTION, REVISION_COLLECTION, QUOTA_COLLECTION]) {
    const expired = await firestore.collection(collection).where('expiresAtMs', '<', now()).limit(100).get();
    for (const document of expired.docs) await firestore.runTransaction(async (transaction) => {
      const current = await transaction.get(document.ref);
      const expiresAtMs: unknown = current.get('expiresAtMs');
      // A concurrent command may have extended a session's lifetime since the query.
      if (typeof expiresAtMs === 'number' && expiresAtMs < now()) transaction.delete(document.ref);
    });
  }
}
