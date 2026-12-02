# Orbital: authoritative individual crash rounds

Orbital is a separate PixiJS game at `/?game=orbital`. Its composition root reuses `GameShell`, locale packs, audio preferences, startup screen, attribution dialog, cookie transport and authenticated realtime client. It loads no slot textures or football renders. All artwork is original SVG/vector geometry, and the score uses the existing bounded Web Audio synthesizer.

## Hosting decision

The existing deployment uses Netlify Functions for REST, Netlify Server for WebSocket and Firebase Spark Firestore for durable state. Orbital needs no additional product, billing upgrade, database migration or always-running game scheduler. This is compatibility with the current free allowances, not unlimited hosting or a guarantee about future pricing. Netlify Server is currently Early Access; requests, deployments and bandwidth still consume account allowances. Spark quotas are shared by all games.

References checked December 2, 2026: [Netlify Server limits](https://docs.netlify.com/build/server/limits/), [Firestore quotas](https://firebase.google.com/docs/firestore/quotas), [Firebase plans](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans).

The server samples and persists a private collapse point at launch, with absolute deadlines. It resolves the earliest automatic withdrawal or collapse when observed. Closing every browser or restarting a server cannot erase that deadline. No database writes occur for multiplier ticks. Each economic transaction uses the existing session + revision documents; REST requests also incur existing quota checks. A live snapshot is a read; a due snapshot additionally settles transactionally. Concurrent recovery can cause transaction retries, so these are operation descriptions, not a fixed per-player quota estimate.

The gateway schedules one advisory timer per subscribed session from private revision metadata. Clients negotiate `supportsSessionRefresh` during authentication; older clients keep their original message contract. The gateway emits `session.refresh` at the deadline without exposing the deadline or outcome to the client. Settlement remains a durable wallet transaction, never a side effect of the timer. Reconnection observes the current revision and restores the timer. The client also has one safety wake-up at its configured automatic target or the public 20x cap, and synchronizes on visibility restoration. There is no per-second REST polling. JSON development storage uses `SocketHub.scheduleOrbital`; the PostgreSQL alternative transports the same optional deadline through its notification.

## Contract and lifecycle

- `GET /api/orbital/session`: creates an initial cookie session if necessary, settles any due event and returns a validated snapshot and at most 20 terminal flights.
- `POST /api/orbital/launch`: `{ requestId, betMinor, autoCashoutHundredths }`, where automatic withdrawal is null or an integer from 110 to 2000. Debit and private flight are committed together. A second active flight and slot bonuses block launch.
- `POST /api/orbital/cashout`: `{ requestId, roundId }`. The server captures command receipt time before its transaction. Withdrawal before launch is rejected; at or after the collapse boundary it loses. An automatic target at the collapse point also loses. Replays return the current authoritative snapshot without applying a second economic effect.

Client phases are `loading → ready → requesting → flying → ready`, with `recovering` and `error` branches. Recovery serializes with commands and coalesces realtime notifications. An uncertain mutation keeps its exact intent in session storage; recovery reuses its idempotency key. A public wallet correlation hash prevents replay against a newly created wallet. Credentials never enter web storage. A definitively rejected command can be cleared; timeouts cannot. Demo sessions expire under the existing 24-hour policy.

The client estimates multiplier progress from the last server timestamp and its monotonic presentation clock. It never sends a desired payout or its own timestamp. Network latency can make the visible estimate differ from the accepted multiplier. Automatic withdrawal remains server-side while disconnected. The 20x flight cap automatically withdraws a surviving manual flight. Cashouts, collapse, history and wallet updates are transactional and at most once. Other games reject new wagers while a flight remains active; return to Orbital to recover it.

## Mathematics

`orbital96-v1` samples one of 1,000,000 equiprobable cryptographic server tickets. The inverse survival distribution targets a gross return of 96% for a fixed withdrawal target, with an upper flight cap of 20x. The extra private bucket 2001 represents survival to that cap. Boundary ties lose, so discrete-ticket return lies just below 96%; rounding payout down to integer minor units reduces it further for some stakes/targets. It is not a certified RGS or a claim of exactly 96% for every possible strategy and denomination.

Countdown is 1,800 ms; growth is exponential at 0.14 per second. A full flight lasts at most about 23.2 seconds including countdown. These public presentation parameters do not reveal a sampled outcome. Monetary settlement uses integer minor units and hundredths of a multiplier; maximum configured bet and multiplier keep arithmetic within safe integer range.

## Rendering budget and validation

The scene has one ticker capped at 60 FPS, DPR capped at 1.5, 108 prebuilt stars in three depth layers, 48 prebuilt continuous-curve segments and a 48-particle pool. It creates no geometry or network request per frame, pauses when hidden, clamps visual delta to 50 ms and reduces motion without altering economic state. Theme colors, score, cues and ship/planet/flame asset paths are validated data in `/themes/orbital/theme.json`. Replace compatible SVG/PNG/WebP files or their manifest references without editing the renderer. Ship artwork uses a centered 140×90 logical frame (displayed at 130×80); planet artwork uses a centered square (displayed at 720×720); the flame points left with its engine attachment at the right-center edge (75×22). Assets are loaded before scene activation and released after scene destruction.

Targets: no new raster or audio downloads, an incremental Orbital JavaScript chunk under 10 KiB gzip, and frame time under 16.7 ms on target hardware. These are budgets, not measured guarantees on physical phones. Browser checks cover desktop and a 390×844 viewport, launch, manual/automatic withdrawal and reload recovery. Physical low-end Android, iOS Safari, listening checks and production quota profiling remain separate validation work.

Local tests cover finite-ticket return, duplicate and conflicting commands, competing withdrawals, countdown/late withdrawal, offline automatic settlement, cap settlement, shared-wallet exclusion, rejected client outcomes, Netlify origin/schema boundaries and lost-response recovery. Test sources/results remain excluded from publication under the repository owner's policy.

The local flight presentation emphasizes early travel with a monotonic bounded mapping, a continuous ascending trail, reached-multiplier chips and elapsed seconds. These are visual references, not a forecast or guaranteed progress toward a result. Background speed and engine length follow visual travel; settlement and authoritative timing remain unchanged. Responsive resize restores percentage CSS dimensions after Pixi autoDensity updates so the flight stays inside the host.

## Ship selection and mathematical audit

Orbital theme manifest version 3 declares three original cosmetic ships: Pioneer, Vector and Eclipse. The hangar reads this catalog, loads its assets before activation, saves only a validated ship ID under `orbital.ship`, and locks selection during an active flight. The selected ship never enters an economic command.

Run `npm run math:orbital` for the exhaustive verification of all 1,000,000 tickets and all 7,564 supported bet/automatic-target combinations. Current gross return ranges from 95.998000% to 95.999999%. All configured bets are multiples of 100 minor units, so payouts at integer hundredth multipliers incur no additional monetary rounding for these denominations. Boundary ties lose. These figures describe the model, not guaranteed return in a finite play session. Tests additionally cover manual withdrawal one millisecond before collapse, withdrawal at collapse, automatic ties, insufficient funds and repeated recovery without a duplicate credit.
