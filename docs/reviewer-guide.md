# Technical review guide

VAULT GAMES is a TypeScript/PixiJS 8 portfolio demo with five experiences on four game implementations: two slot themes, instant penalties, Orbital and Royal Raceway. It uses fictional credits only. The backend resolves every outcome; rendering, input and animation never authorize a payout.

[Play the live demo](https://pixijs-games-demo.netlify.app/). The deployed stack uses Netlify Functions for REST, Netlify Server for authenticated WebSocket notifications and transactional Firestore persistence.

## Run and verify

Use Node 24 and `npm ci`, then `npm run dev`. Open `http://127.0.0.1:5173` and choose a Home card. The repository includes its lockfile; `.runtime/` contains local tools, source assets and session data and is excluded from Git/build output.

```sh
npm run check
npm run math:verify
npm run math:orbital
npm run math:racing
npm run build
```

`check` runs the client/server TypeScript configurations and the architecture guard. CI also runs mathematical verification and the build. Test sources, test configurations, result reports and diagnostic renders are intentionally excluded from this publication. The optional CI test step only runs when those sources are included; it does not report absent tests as executed. Local development retains `npm run typecheck:tests` and `npm test` for the complete workspace, which is not distributed here.

## Suggested reading order

| Concern | Entry points | Evidence |
| --- | --- | --- |
| Composition and ownership | `src/main.ts`, `src/bootstrap/` | Home reads the shared wallet without loading a renderer, game assets or realtime connection; each game owns cleanup |
| Application state | `SlotController`, `penalties/PenaltyController`, `orbital/OrbitalController`, `racing/RaceController`, `AutoPlay` | Controller, automation and interrupted-round checks |
| Protocol boundaries | `shared/protocol.ts`, `shared/penalties.ts`, `shared/orbital.ts`, `shared/racing.ts` | Strict Zod schemas; integer minor units; no client outcome fields |
| HTTP and live events | `JsonHttpClient`, `RealtimeClient` | Same serialized intent on retry, bounded attempts, cancellation, revision filtering and REST recovery |
| Economic authority | `server/game/RoundService.ts`, `PenaltyService.ts`, `OrbitalService.ts`, `RaceService.ts` | Concurrent idempotency, conflicting payload, isolated sessions and unique selections |
| Persistence | `GameStore`, `FirestoreStore`, `FirestoreSessionFeed` | Atomic wallet/round/replay commits and revision subscriptions; JSON and PostgreSQL adapters remain available |
| Presentation | Game scenes under `src/presentation/`, `WinDirector` | Central clocks, skip semantics, bounded effects and pure timing/trajectory checks |
| Theme and art contracts | `src/themes/` | Two slot manifests and independent penalty, Orbital and race identities |

Domain/application modules have no Pixi, DOM or network dependencies. Rendering receives settled data through presentation ports. Dependencies are composed in the bootstrap modules; there is no global service locator. The architecture guard checks these declared boundaries and a 300-line class limit, not every SOLID principle automatically.

## Feature design and implementation

Read the [feature studies](features/README.md) for the [selection bonus](features/selection-bonus.md), [round recovery](features/round-recovery.md) and [startup/localization](features/startup-and-localization.md). Each connects acceptance criteria, decisions and alternatives, commands/states, source paths, failure behavior and validation. They are retrospective descriptions of implemented code.

The [development workflow](feature-development.md) and pull request template keep future changes reviewable. TSDoc/JSDoc documents contracts near code; it does not replace the feature's design and verification narrative. AI-assisted contributions and their validation are described separately from review the author still needs to perform personally.

## TypeScript/JavaScript conventions

Strict mode includes unchecked-index and exact-optional checks, type-only imports, unused-code checks and explicit control-flow return checks. External data enters as `unknown` and is validated at runtime. Source scans found no explicit `any`, non-null assertions, double casts or TypeScript suppression directives in the application/server/shared code reviewed. See [documentation conventions](code-documentation.md) for TSDoc/JSDoc policy.

Validation commands use the installed compiler and architecture guard independently from the Vite bundle. Public contracts and non-obvious decisions are documented with TSDoc/JSDoc; comments explain intent and ownership rather than restating the implementation.

## Security and scope

Sessions use HttpOnly cookies, exact-origin checks and bounded payloads. Economic commands bind their request IDs to session and payload; replay does not debit or pay twice. Public manifests contain visual/audio data, never private bonus prizes or outcome selection. Production CSP excludes unsafe eval/inline execution; the Pixi no-eval adapter is loaded by game bootstraps.

The public demo uses a dedicated Firebase Spark project with browser access denied by Firestore rules; only the backend accesses private session documents. `JsonStore` remains a single-process local adapter, and PostgreSQL is an optional deployment alternative. This is a portfolio demonstration, not a certified RGS or a production wagering service.

## Demonstrated and pending

The slot model verifies exact theoretical RTP through rational arithmetic; its seeded simulation is regression evidence, not independent certification. Tests exercise lost replies, retries, duplicate commands, bonus recovery and network boundaries. They do not constitute a complete security audit.

Spine was intentionally removed to satisfy the requirement to publish without purchasing licenses. The bonus/reel/chest effects are implemented in Pixi/TypeScript; this version must not be presented as a Spine integration sample. Football uses attributed PropShop/Mixamo and CC0 resources rendered offline in Blender; third-party source packages are not shipped in the browser.

The [same-origin iframe/postMessage integration](host-integration.md) is implemented, including validation of origin, sender, version and payload. Cross-site operator integration and automated visual regression baselines remain pending. The author's Motorola check has no results recorded in this guide. Download/texture budgets are checked where documented; the Pixi bundle-size warning remains documented.

Further details: [performance budgets](performance.md), [deployment](netlify.md), [mathematics](math.md), [asset pipeline](penalty-art-pipeline.md), [licenses](penalty-assets.md). Local validation reports remain outside this repository.
