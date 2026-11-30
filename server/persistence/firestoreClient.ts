import { Firestore } from '@google-cloud/firestore';
import { z } from 'zod';

const accountSchema = z.object({
  type: z.literal('service_account'), project_id: z.string().regex(/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/),
  client_email: z.email(), private_key: z.string().startsWith('-----BEGIN PRIVATE KEY-----'),
});

/** Credentials are injected into the server only; never loaded by browser modules. */
export function createFirestore(env: NodeJS.ProcessEnv): Firestore {
  const projectId = env['FIREBASE_PROJECT_ID'];
  if (!projectId) throw new Error('FIREBASE_PROJECT_ID is required');
  const serialized = env['FIREBASE_SERVICE_ACCOUNT'];
  if (serialized) {
    const account = accountSchema.parse(JSON.parse(serialized));
    if (account.project_id !== projectId) throw new Error('Firebase credential project mismatch');
    return new Firestore({ projectId, credentials: { client_email: account.client_email, private_key: account.private_key } });
  }
  // Application Default Credentials support local tools and trusted Google runtimes.
  return new Firestore({ projectId });
}
