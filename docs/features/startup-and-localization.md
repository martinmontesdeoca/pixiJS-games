# Startup readiness and language from the first visible text

Status: implemented. This is a retrospective feature study against the [documented revision](README.md).

## Problem and acceptance criteria

The player must not see an invented balance, interact before session recovery, or briefly read Spanish before a saved English preference takes effect. Home is a selection page; it should not construct a game or require a WebSocket to show the wallet.

- Home shows **Loading Home / Cargando inicio** until its catalogs, language and confirmed balance are ready.
- Playable games show **Loading game / Cargando juego** until resources, session, authenticated realtime and final synchronization are ready.
- The page remains inert behind the initial loader; errors offer Retry and Home without presenting a failed load as ready.
- A first visit uses English. An available saved language wins before the loader is revealed, including its error controls.
- All five games and the iframe container use the same startup-language mechanism.
- Adding a compatible language requires dictionary/catalog data and a build, without a new engine branch.

## Decisions and alternatives

| Decision | Alternative and tradeoff |
| --- | --- |
| Gate on authoritative readiness | Enabling cards with cached or placeholder credits would make an unknown wallet look current. A failed read instead remains actionable behind the loader. |
| Give Home a REST-only gate | Constructing a renderer and realtime connection for Home would add dependencies unrelated to choosing a game. |
| Overlap independent startup work | Sequential locale, art, code and network steps add latency. Their ownership and cleanup still need an explicit failure path. |
| Bundle only startup text | Waiting for the complete language download caused a visible language switch. Bundling every complete dictionary would add unnecessary JavaScript. |
| Extract messages from existing JSON | Handwriting another translation table would create two sources of truth. The subset remains build-generated and validated. |

## Composition and readiness

[main.ts](../../src/main.ts) reads the route, selects the startup language and applies text **before** constructing [StartupScreen](../../src/presentation/ui/StartupScreen.ts). The screen owns its timeout, Retry listener, initial inert state and cleanup. It can show an error after 30 seconds; a later successful preparation can still complete. Later reconnects use the game UI instead of reopening the initial loader.

The [Home bootstrap](../../src/bootstrap/home.ts) loads catalogs and the complete language, then [HomeWallet](../../src/application/HomeWallet.ts) requests the shared authoritative balance. The Home readiness configuration does not require realtime. A failed refresh never presents the previous value as a newly confirmed balance.

For games, [StartupTransport](../../src/infrastructure/StartupTransport.ts) starts a session read while the shell and assets prepare. It owns cancellation and can supply one short-lived bootstrap ticket from response headers. [prepareGame](../../src/bootstrap/prepareGame.ts) and [loadShellResources](../../src/bootstrap/loadShellResources.ts) coordinate independent dependencies and release resources on failure. Authenticated WSS still triggers the final REST synchronization before readiness.

```mermaid
flowchart TD
    A[Route and validated preference] --> B[Apply startup messages before reveal]
    B --> C{View}
    C -->|Home| D[Catalogs and language then confirmed REST wallet]
    C -->|Game| E[Code and assets plus session and authenticated WSS]
    E --> F[Final REST synchronization]
    D --> G[Enable prepared view]
    F --> G
    D -->|Failure| H[Localized error and Retry]
    E -->|Failure| H
    F -->|Failure| H
```

## Locale implementation and compatibility

[The Vite plugin](../../scripts/startup-locales.ts) reads the same validated catalog and dictionaries as the ordinary locale loader. It extracts the 14 keys declared by [startupLocale](../../src/localization/startupLocale.ts) into a small virtual module. The full dictionaries continue to load normally as JSON.

[readStartupLocale](../../src/infrastructure/readStartupLocale.ts) consumes validated cosmetic preferences and the build-generated catalog. [localizeStartup](../../src/presentation/ui/localizeStartup.ts) applies text with `textContent` and permitted attributes, and sets document language/direction. It never interpolates external HTML. The [iframe host](../../src/integration/host.ts) hides its initial bindings until this synchronous step finishes.

The catalog default is English; an absent or no-longer-listed preference falls back to that default. Missing or incompatible dictionaries fail validation instead of silently activating incomplete data. Preference storage is cosmetic; it does not contain cookies, session tokens or balances. See [localization](../localization.md) for the contract and adding a language.

## Verification and limits

Local tests cover Home blocking and recovery (`startup-screen.test.ts`, `home-wallet.test.ts`), first/saved languages and a third dictionary discovered from data (`startup-locale.test.ts`), parallel resource cleanup (`startup-preparation.test.ts`) and ticket reuse/expiry (`startup-transport.test.ts`). Test sources are excluded from the public checkout as explained in the [index](README.md).

The preceding implementation session checked a production build in a browser while locale downloads were held: Home, five games and the container showed English immediately on a new origin and Spanish immediately after saving it. This is a historical browser check, not a new observation performed while writing this document.

That build measured **346,803 bytes gzip of total client JavaScript** against the existing **350,000-byte** build budget. It is not a measure of initial route transfer, FPS or memory. [Startup performance notes](../startup-performance.md) describe the bounded workstation network sample separately. The author's Motorola verification has no results recorded in this study.

## AI-assisted work and review

AI assisted diagnosis, the subset implementation, tests and documentation. Validation caught an implicit-return type error in the plugin and a test compiler configuration that did not permit the plugin's TypeScript import extensions; both were corrected before the successful checks. A football test fixture also needed to load the catalog's English default instead of assuming Spanish.

These failures show why generated code needs independent typechecking, relevant tests, a budget check and observation of the obfuscated build. The author should review the loader ordering and reproduce the behavior personally.
