import type { Firestore } from '@google-cloud/firestore';
import { z } from 'zod';
import { REVISION_COLLECTION, revisionSchema } from '../persistence/firestoreDocuments.js';
import type { SessionFeed } from './SessionFeed.js';

import { OrbitalDeadline } from './OrbitalDeadline.js';

interface Subscriber { changed: (revision: number) => void; failed: () => void; refresh?: (() => void) | undefined }
interface Subscription { subscribers: Set<Subscriber>; unsubscribe: () => void; revision: number; deadline: OrbitalDeadline }

/** One lightweight document listener per connected session, shared by its tabs. */
export class FirestoreSessionFeed implements SessionFeed {
  private readonly subscriptions = new Map<string, Subscription>();
  constructor(private readonly firestore: Firestore) {}

  subscribe(sessionId: string, changed: (revision: number) => void, failed: () => void, refresh?: () => void): () => void {
    z.uuid().parse(sessionId);
    let subscription = this.subscriptions.get(sessionId);
    const subscriber = { changed, failed, refresh };
    if (!subscription) {
      const entry: Subscription = { subscribers: new Set([subscriber]), unsubscribe: () => {}, revision: 0, deadline: new OrbitalDeadline() };
      this.subscriptions.set(sessionId, entry);
      entry.unsubscribe = this.firestore.collection(REVISION_COLLECTION).doc(sessionId).onSnapshot((snapshot) => {
        try {
          if (!snapshot.exists) return;
          const next = revisionSchema.parse(snapshot.data());
          if (next.revision <= entry.revision) return;
          entry.revision = next.revision;
          entry.deadline.schedule(next.orbitalEventAtMs, () => {
            for (const listener of entry.subscribers) listener.refresh?.();
          });
          for (const listener of entry.subscribers) listener.changed(next.revision);
        } catch { this.fail(sessionId, entry); }
      }, () => this.fail(sessionId, entry));
      subscription = entry;
    } else {
      subscription.subscribers.add(subscriber);
      if (subscription.revision > 0) changed(subscription.revision);
    }
    const entry = subscription;
    return () => {
      entry.subscribers.delete(subscriber);
      if (entry.subscribers.size === 0 && this.subscriptions.get(sessionId) === entry) {
        entry.deadline.clear(); entry.unsubscribe();
        this.subscriptions.delete(sessionId);
      }
    };
  }

  close(): void {
    for (const entry of this.subscriptions.values()) { entry.deadline.clear(); entry.unsubscribe(); }
    this.subscriptions.clear();
  }

  private fail(sessionId: string, entry: Subscription): void {
    if (this.subscriptions.get(sessionId) !== entry) return;
    this.subscriptions.delete(sessionId);
    entry.deadline.clear(); entry.unsubscribe();
    for (const subscriber of [...entry.subscribers]) subscriber.failed();
    entry.subscribers.clear();
  }
}
