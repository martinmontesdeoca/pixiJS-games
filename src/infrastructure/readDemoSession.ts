import { snapshotSchema } from '../../shared/protocol';
import { ApiError } from './JsonHttpClient';
import type { JsonTransport } from './JsonHttpClient';

/** Only server-confirmed expiry can replace a demo wallet; network uncertainty never does. */
export async function readDemoSession<T>(http: JsonTransport, path: string, decode: (data: unknown) => T): Promise<T> {
  try { return await http.request(path, decode); }
  catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401 || error.code !== 'SESSION_EXPIRED') throw error;
    await http.request('/api/session/new', data => snapshotSchema.parse(data), {}, false);
    return http.request(path, decode);
  }
}
