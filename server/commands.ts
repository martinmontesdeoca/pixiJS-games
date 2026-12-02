import { pickCommandSchema, spinCommandSchema } from '../shared/protocol.js';
import { GameError } from './game/RoundService.js';
import type { RoundService } from './game/RoundService.js';
import { penaltyKickSchema } from '../shared/penalties.js';

import { orbitalLaunchSchema, orbitalCashoutSchema } from '../shared/orbital.js';

import { raceBetSchema } from '../shared/racing.js';

export function dispatchCommand(service: RoundService, sessionId: string, path: string, body: unknown, production: boolean) {
  if (path === '/api/racing/bet') return service.betRace(sessionId, raceBetSchema.parse(body));
  if (path === '/api/orbital/launch') return service.launchOrbital(sessionId, orbitalLaunchSchema.parse(body));
  if (path === '/api/orbital/cashout') return service.cashoutOrbital(sessionId, orbitalCashoutSchema.parse(body));
  if (path === '/api/penalties/kick') return service.kickPenalty(sessionId, penaltyKickSchema.parse(body));
  const mode = path === '/api/demo/bonus' ? true : path === '/api/demo/big' ? 'big' : path === '/api/demo/mega' ? 'mega' : false;
  if (path === '/api/spin' || (mode && !production)) return service.spin(sessionId, spinCommandSchema.parse(body), mode);
  if (path === '/api/pick') return service.pick(sessionId, pickCommandSchema.parse(body));
  throw new GameError('NOT_FOUND', 'Ruta no disponible.', 404);
}
