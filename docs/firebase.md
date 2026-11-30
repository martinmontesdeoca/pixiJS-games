# Firebase Spark: portfolio persistence

## Provisioned resources

Project: `pixijs-games-portfolio` (PixiJS Games Portfolio), Spark, without linked billing.
Firestore: Standard, `(default)`, `us-central1`. Gemini, Analytics and paid scheduled backups were not enabled. AstraPlayers is a separate project and is not used by this demo.

The deployed initial rules and `firestore.rules` deny all browser reads and writes. Only the backend uses IAM credentials. No Firebase browser SDK is required, and the browser still uses the existing versioned REST and authenticated WebSocket contracts. Spark provides the database; it does not host this Node backend.

## Server configuration

Both Netlify Functions and Netlify Server require:

- `GAME_STORAGE=firestore`
- `FIREBASE_PROJECT_ID=pixijs-games-portfolio`
- `FIREBASE_SERVICE_ACCOUNT`: private JSON service-account credential, server environment only, never `VITE_*`, a command-line argument, logs or a committed file.
- `APP_ORIGIN=https://pixijs-games-demo.netlify.app`
- `REALTIME_SECRET`: shared random secret, at least 32 characters.
- `REALTIME_URL=wss://pixijs-games-demo.netlify.app/realtime` (also needed during the build for CSP).

The deployed service account has `roles/datastore.user` only on this portfolio project. Do not grant Owner or Editor, link billing, or reuse an AstraPlayers credential. Local tools can use Application Default Credentials instead. The server rejects a credential belonging to a different project.

The private credential and realtime secret are stored as production secrets in Netlify. The account's environment configuration exposes them to private builds, Functions and Server runtime, as authorized by the project owner. They must never be copied into generated client assets or printed by build scripts. Restrict access to the Netlify project and review changes to build scripts before deployment.

The public deployment is [Vault Studio](https://pixijs-games-demo.netlify.app/), with Firestore-backed REST and authenticated WSS on the same domain. Netlify Server is currently free during Early Access. Functions, web requests, bandwidth and deployments still use the account's included quotas. Automatic top-ups remain disabled; review provider pricing changes.

## Transactions and recovery

`FirestoreStore` implements the same `GameStore` boundary as PostgreSQL. Each transaction reads one session and commits its wallet, rounds, private bonus prizes, replay records and revision atomically. Firestore may retry the callback; it has no network or presentation effects. A matching idempotency key recovers the confirmed response; a different payload is rejected.

Sessions are stored as versioned gzip bytes because symbol matrices contain nested arrays and replay responses repeat history. Uncompressed payloads are bounded at 16 MiB, compressed payloads at 700 KiB, below Firestore's 1 MiB document limit. Exceeding capacity rejects the transaction without clearing replay records or modifying the wallet. Corrupt data fails explicitly rather than resetting credits.

Collections:

| Collection | Purpose |
| --- | --- |
| `pixi_sessions` | Private authoritative state and replay records |
| `pixi_revisions` | Small revision documents for realtime subscriptions |
| `pixi_quotas` | Hashed IP/session creation request quotas per minute |

No SQL migration is needed. Firestore creates documents on first confirmed use. The realtime gateway shares one revision listener between connected tabs of the same session and detaches it after the last connection closes. It never watches the whole session collection. A failed listener closes sockets so clients reconnect and recover through REST.

## Free-quota maintenance

The daily scheduled `cleanup` Function examines at most 100 expired documents per collection. It rechecks expiry transactionally before deleting, so an active session extended during cleanup is preserved. This uses ordinary reads/deletes rather than the paid Firestore TTL feature. Cleanup itself consumes quota. Monitor whether the bounded batch keeps up with expired documents.

Every request consumes quota checks, economic commands write both session and revision documents, and listeners consume reads. Firestore's published daily quotas are shared by all three games; they do not represent an equal number of spins. The exact per-session workload must be measured after deployment.

The database, rules and emulator transactions have been checked separately from remote deployment. Emulator coverage does not verify production IAM, TLS, Netlify environment injection or physical mobile performance.

References: [Firestore quotas](https://firebase.google.com/docs/firestore/quotas), [transactions](https://firebase.google.com/docs/firestore/manage-data/transactions), [listeners](https://firebase.google.com/docs/firestore/query-data/listen), [Netlify Server](https://docs.netlify.com/build/server/).
