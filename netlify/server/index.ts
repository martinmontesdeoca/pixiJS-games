// Functions handle /api/*; the long-lived server owns /realtime WebSockets.
// Reuse the standalone gateway so authentication and session notifications stay identical.
import '../../server/realtime/startGateway.js';
