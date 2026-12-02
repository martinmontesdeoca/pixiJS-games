import { orbitalSnapshotSchema } from '../../shared/orbital';
import type { OrbitalCashout, OrbitalLaunch } from '../../shared/orbital';
import type { OrbitalClient } from '../application/orbital/OrbitalPort';
import { snapshotSchema } from '../../shared/protocol';
import { ApiError, JsonHttpClient } from './JsonHttpClient';

export class HttpOrbitalClient implements OrbitalClient {
  private readonly http = new JsonHttpClient();
  async snapshot() {
    try { return await this.readSnapshot(); }
    catch (error) {
      if (!(error instanceof ApiError) || error.code !== 'SESSION_EXPIRED') throw error;
      // Expired demo wallets cannot contain a recoverable in-lifetime round.
      await this.http.request('/api/session/new', (data) => snapshotSchema.parse(data), {}, false);
      return this.readSnapshot();
    }
  }
  private readSnapshot() { return this.http.request('/api/orbital/session', (data) => orbitalSnapshotSchema.parse(data)); }
  launch(command: OrbitalLaunch) { return this.http.request('/api/orbital/launch', (data) => orbitalSnapshotSchema.parse(data), command); }
  cashout(command: OrbitalCashout) { return this.http.request('/api/orbital/cashout', (data) => orbitalSnapshotSchema.parse(data), command); }
  destroy(): void { this.http.destroy(); }
}
