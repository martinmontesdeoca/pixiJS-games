import { orbitalSnapshotSchema } from '../../shared/orbital';
import type { OrbitalCashout, OrbitalLaunch } from '../../shared/orbital';
import type { OrbitalClient } from '../application/orbital/OrbitalPort';
import { JsonHttpClient } from './JsonHttpClient';
import type { JsonTransport } from './JsonHttpClient';
import { readDemoSession } from './readDemoSession';

export class HttpOrbitalClient implements OrbitalClient {
  constructor(private readonly http: JsonTransport = new JsonHttpClient()) {}
  snapshot() { return readDemoSession(this.http, '/api/orbital/session', (data) => orbitalSnapshotSchema.parse(data)); }
  launch(command: OrbitalLaunch) { return this.http.request('/api/orbital/launch', (data) => orbitalSnapshotSchema.parse(data), command); }
  cashout(command: OrbitalCashout) { return this.http.request('/api/orbital/cashout', (data) => orbitalSnapshotSchema.parse(data), command); }
  destroy(): void { this.http.destroy(); }
}
