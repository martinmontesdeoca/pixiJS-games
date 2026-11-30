import { createFirestore } from '../../server/persistence/firestoreClient.js';
import { cleanupFirestore } from '../../server/persistence/cleanupFirestore.js';

/** Bounded daily maintenance avoids Firestore's paid TTL feature. */
export default async function cleanup(): Promise<Response> {
  if (process.env['GAME_STORAGE'] !== 'firestore') return new Response(null, { status: 204 });
  const firestore = createFirestore(process.env);
  try {
    await cleanupFirestore(firestore);
    return new Response(null, { status: 204 });
  } catch {
    console.error('Firestore maintenance failed');
    return new Response(null, { status: 503 });
  } finally { await firestore.terminate(); }
}
export const config = { schedule: '@daily' };
