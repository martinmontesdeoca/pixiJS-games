# Startup latency

For playable games, the first loading screen waits for assets, an authoritative session, authenticated WebSocket and the final REST synchronization. Home has a REST-only wallet gate after catalogs and language load; it constructs no renderer or realtime connection. Both paths apply the saved language before revealing the loader, with English as the first-visit default. Later reconnections keep the existing game state machines. No speculative balance or outcome makes controls available early. See the [startup implementation study](features/startup-and-localization.md) for acceptance criteria, decisions and code entry points.

## Baseline and scope

A bounded production probe from this workstation measured three session/ticket/WebSocket/snapshot sequences. The first session response was 1,122ms including body download; subsequent session reads were 353–423ms. Ticket requests were 348–466ms and WebSocket authentication was 705–903ms. The complete measured network chain was approximately 1.8–2.9 seconds, before adding the earlier sequential asset loading. These are a small workstation sample, not guaranteed latency or a controlled cold-start benchmark. Private cookies and tickets were kept only in memory; results are excluded from Git.

The database remains Firestore Spark in `us-central1`. Function cold starts, user distance, provider placement and network conditions still matter. No paid service, keep-alive traffic, relaxed request limit or region migration is introduced.

## Changes

- `StartupTransport` starts the selected game's read while the shell, code and assets load. It buffers one unknown response in memory; the game-specific client still validates it before use. It owns cancellation and forwards all later commands through the unchanged JSON transport.
- A negotiated `X-Game-Bootstrap: 1` on the first session GET requests the existing short-lived, read-only realtime ticket in response headers. The server issues it only after the normal quota and session checks, using the same session whose snapshot was returned. Snapshot JSON and the legacy `/api/realtime-ticket` endpoint are unchanged.
- The client consumes that ticket once, with a 20-second local reuse window against the server's 30-second lifetime. Slow asset loads and older servers fall back to the original ticket request. A rejected reused ticket permits one ordinary credential refresh; rejection of a freshly requested ticket remains terminal. Cookies, tickets and replay intentions retain their existing separation.
- The normal opening path removes one serial HTTP request, one quota transaction and one session read. The final synchronization after WebSocket authentication remains mandatory, including changes from other tabs. No balance cache replaces the server.
- `loadShellResources` overlaps independent locale and theme dependency chains and releases loaded art if locale preparation fails. `prepareGame` loads the bootstrap module alongside the shell and owns shell cleanup on failure. Neither creates extra frame loops.
- `readDemoSession` centralizes the existing demo expiry policy for every game. Only a server-confirmed `SESSION_EXPIRED` creates a fresh demo wallet. A failed reset is not retried; authentication failures, timeouts and uncertain economic responses never trigger a reset.

This changes startup orchestration rather than the economic transaction model. Spin, bonus selection, race outcome, cashout, atomic wallet updates and idempotency remain on their previous paths. The smaller request chain does not itself make each Firestore transaction faster.

Every game session read, including Home's wallet projection, now checks the same Orbital settlement deadline. If a player leaves a flight and its automatic withdrawal becomes due while disconnected, the next session read settles it atomically before displaying the balance. Ordinary reads still use one read without a write; only an expired flight requires a transaction. Concurrent reads cannot credit the same flight twice. No additional polling or resident timer is introduced for Home.

## Validation

Check negotiated and legacy session clients, all four session paths, missing/malformed/expired tickets, failed quota/session checks, cancellation, late assets, expired demo sessions and WebSocket reconnects. Test ready controls only after final synchronization. Validate the actual obfuscated production build across all five games, both slot themes and recovery. The author's Motorola check has no results recorded in this document.

References: [Firestore database placement and latency](https://firebase.google.com/docs/firestore/best-practices), [Netlify function configuration](https://docs.netlify.com/build/functions/configuration/).
