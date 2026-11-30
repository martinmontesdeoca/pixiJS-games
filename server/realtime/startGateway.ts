// Each deployment chooses one persistence adapter; existing PostgreSQL deployments remain supported.
export {};
if (process.env['GAME_STORAGE'] === 'firestore') await import('./firestoreGateway.js');
else if (!process.env['GAME_STORAGE'] || process.env['GAME_STORAGE'] === 'postgres') await import('./gateway.js');
else throw new Error('Unsupported GAME_STORAGE');
