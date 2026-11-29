import { penaltySnapshotSchema } from '../../shared/penalties';
import type { PenaltyKick } from '../../shared/penalties';
import type { PenaltyPort } from '../application/penalties/PenaltyPort';
import { JsonHttpClient } from './JsonHttpClient';

export class HttpPenaltyClient implements PenaltyPort {
  constructor(private readonly http = new JsonHttpClient()) {}
  session() { return this.http.request('/api/penalties/session', (value) => penaltySnapshotSchema.parse(value)); }
  kick(command: PenaltyKick) { return this.http.request('/api/penalties/kick', (value) => penaltySnapshotSchema.parse(value), command); }
  destroy(): void { this.http.destroy(); }
}
