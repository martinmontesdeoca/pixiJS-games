import { RoundService } from './game/RoundService.js';
import { JsonStore } from './storage.js';
import { createGameServer } from './app.js';

const production = process.argv.includes('--production');
const origin = new URL(process.env['APP_ORIGIN'] ?? (production ? 'http://127.0.0.1:3001' : 'http://127.0.0.1:5173')).origin;
const store = new JsonStore('.runtime/demo-state.json');
await store.initialize();
const server = createGameServer(new RoundService(store, !production), origin, production);
server.listen(3001, '127.0.0.1', () => console.log(`Game server: http://127.0.0.1:3001 (${production ? 'production build, demo credits' : 'development'})`));
process.on('SIGTERM', () => server.close());
process.on('SIGINT', () => server.close());
