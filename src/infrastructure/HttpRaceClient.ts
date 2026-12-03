import { raceSnapshotSchema } from '../../shared/racing';
import type { RaceBet } from '../../shared/racing';
import type { RaceClient } from '../application/racing/RacePort';
import { JsonHttpClient } from './JsonHttpClient';
import type { JsonTransport } from './JsonHttpClient';
import { readDemoSession } from './readDemoSession';
export class HttpRaceClient implements RaceClient {
  constructor(private readonly http: JsonTransport = new JsonHttpClient()) {}
  snapshot() { return readDemoSession(this.http, '/api/racing/session', (data) => raceSnapshotSchema.parse(data)); }
  bet(command: RaceBet) { return this.http.request('/api/racing/bet', (data) => raceSnapshotSchema.parse(data), command); }
  destroy(): void { this.http.destroy(); }
}
