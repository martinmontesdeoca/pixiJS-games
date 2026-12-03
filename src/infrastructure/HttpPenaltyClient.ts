import { penaltySnapshotSchema } from '../../shared/penalties';
import type { PenaltyKick } from '../../shared/penalties';
import type { PenaltyPort } from '../application/penalties/PenaltyPort';
import { JsonHttpClient } from './JsonHttpClient';
import type { JsonTransport } from './JsonHttpClient';
import { readDemoSession } from './readDemoSession';

export class HttpPenaltyClient implements PenaltyPort {
  constructor(private readonly http: JsonTransport = new JsonHttpClient()) {}
  session() { return readDemoSession(this.http, '/api/penalties/session', (value) => penaltySnapshotSchema.parse(value)); }
  kick(command: PenaltyKick) { return this.http.request('/api/penalties/kick', (value) => penaltySnapshotSchema.parse(value), command); }
  destroy(): void { this.http.destroy(); }
}
