import type { Firestore } from '@google-cloud/firestore';
import { z } from 'zod';
import type { Database, GameStore } from '../storage.js';
import { decodeSession, encodeSession, SESSION_COLLECTION, REVISION_COLLECTION } from './firestoreDocuments.js';

/** Session state, replay records and revision are committed together across instances. */
export class FirestoreStore implements GameStore {
  constructor(private readonly firestore: Firestore) {}

  async read<T>(reader: (snapshot: Database) => T, sessionId: string): Promise<T> {
    const ref = this.firestore.collection(SESSION_COLLECTION).doc(z.uuid().parse(sessionId));
    const snapshot = await ref.get();
    return reader(decodeSession(sessionId, snapshot.data()).database);
  }

  transaction<T>(operation: (draft: Database) => T, sessionId: string): Promise<T> {
    z.uuid().parse(sessionId);
    const ref = this.firestore.collection(SESSION_COLLECTION).doc(sessionId);
    const revisionRef = this.firestore.collection(REVISION_COLLECTION).doc(sessionId);
    return this.firestore.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      const { database, revision } = decodeSession(sessionId, snapshot.data());
      // Firestore can retry this callback. It must never send notifications or touch external state.
      const result = operation(database);
      const session = database.sessions[sessionId];
      if (!session) throw new Error('Transaction did not produce a session');
      const next = encodeSession(session, z.number().int().positive().safe().parse(revision + 1));
      transaction.set(ref, next);
      transaction.set(revisionRef, { revision: next.revision, expiresAtMs: next.expiresAtMs,
        ...(session.orbital?.public.status === 'flying' ? { orbitalEventAtMs: session.orbital.nextEventAtMs } : {}) });
      return result;
    }, { maxAttempts: 5 });
  }
}
