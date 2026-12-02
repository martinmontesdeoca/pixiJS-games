import { raceSnapshotSchema } from '../../shared/racing';
import type { RaceBet } from '../../shared/racing';
import { snapshotSchema } from '../../shared/protocol';
import type { RaceClient } from '../application/racing/RacePort';
import { ApiError, JsonHttpClient } from './JsonHttpClient';
export class HttpRaceClient implements RaceClient {
  private readonly http = new JsonHttpClient();
  async snapshot() {
    try { return await this.readSnapshot(); }
    catch (error) {
      if (!(error instanceof ApiError) || error.code !== 'SESSION_EXPIRED') throw error;
      await this.http.request('/api/session/new', (data) => snapshotSchema.parse(data), {}, false);
      return this.readSnapshot();
    }
  }
  private readSnapshot() { return this.http.request('/api/racing/session', (data) => raceSnapshotSchema.parse(data)); }
  bet(command: RaceBet) { return this.http.request('/api/racing/bet', (data) => raceSnapshotSchema.parse(data), command); }
  destroy(): void { this.http.destroy(); }
}
