import { REALTIME_TICKET_HEADER, REALTIME_URL_HEADER } from '../../shared/realtime.js';
import { issueTicket } from './tickets.js';

/** Called only after the session snapshot has passed authentication and recovery. */
export function sessionBootstrapHeaders(sessionId: string, endpoint: { url: string; secret: string } | undefined, requested: boolean): Readonly<Record<string, string>> {
  if (!requested || !endpoint) return {};
  return { [REALTIME_URL_HEADER]: endpoint.url, [REALTIME_TICKET_HEADER]: issueTicket(sessionId, endpoint.secret) };
}
