import { snapshotSchema } from '../../shared/protocol';
import type { DemoMode, PickCommand, SpinCommand } from '../../shared/protocol';
import type { GamePort } from '../application/GamePort';
import { JsonHttpClient } from './JsonHttpClient';
import type { JsonTransport } from './JsonHttpClient';
import { readDemoSession } from './readDemoSession';
export { ApiError } from './JsonHttpClient';

export class HttpGameClient implements GamePort {
  constructor(private readonly http: JsonTransport = new JsonHttpClient()) {}
  session() { return readDemoSession(this.http, '/api/session', (value) => snapshotSchema.parse(value)); }
  spin(command: SpinCommand, demoMode: DemoMode) {
    const path = demoMode === true ? '/api/demo/bonus' : demoMode === 'big' ? '/api/demo/big' : demoMode === 'mega' ? '/api/demo/mega' : '/api/spin';
    return this.http.request(path, (value) => snapshotSchema.parse(value), command);
  }
  pick(command: PickCommand) { return this.http.request('/api/pick', (value) => snapshotSchema.parse(value), command); }
  newSession() { return this.http.request('/api/session/new', (value) => snapshotSchema.parse(value), {}, false); }
  destroy(): void { this.http.destroy(); }
}
