# Round recovery and idempotent commands

Status: implemented. This study describes the existing server and client boundaries; see the [review context](README.md).

## Problem and acceptance criteria

A network connection can disappear after an accepted wager but before its response arrives. Refreshing, retrying or opening another tab must not create an extra debit or credit.

- One request ID and payload describe one economic intention within a session.
- Concurrent duplicates return the original response; a different payload with the same key is rejected.
- Debit, resolved round, payout and replay record commit together.
- A timeout does not cause a refund, a new random result or automatic replacement of the wallet.
- The latest server snapshot supplies balance, current round, bonus selections and history after recovery.
- Realtime messages request synchronization; they never add money to a client-maintained wallet.

## Design and alternatives

| Decision | Why it is used |
| --- | --- |
| Server-authoritative snapshots | A browser cache cannot prove whether an interrupted request committed. Presentation may interpolate a balance, but its target comes from the server. |
| Atomic mutation and replay record | Saving the replay separately from the debit creates a window where a retry could repeat the operation. |
| Serialize the payload once per HTTP intent | A bounded retry reuses the same ID and payload rather than creating a second wager. |
| REST commands plus read-only WSS notifications | Notifications reduce the need for polling; a current REST read remains the authority after changes or reconnects. |
| Separate persistence adapters | Local JSON is useful for a single process; deployed Firestore supports the shared transactional state. They have different operational guarantees. |

## Server implementation

[sessionCommands](../../server/game/sessionCommands.ts) looks up the request in the session and compares its fingerprint. [RoundService](../../server/game/RoundService.ts) includes action and economic payload in that fingerprint. The same key cannot be repurposed for another wager or bonus index.

[FirestoreStore](../../server/persistence/FirestoreStore.ts) implements the transactional [GameStore boundary](../../server/storage.ts). Session state and revision are committed with the replay response. Firestore can rerun a transaction callback; no external network or presentation side effect belongs inside it. [Firebase deployment details](../firebase.md) describe storage limits and access rules.

Replay records are bounded at 1,000 commands per demo session. Reaching that limit rejects the new command; it does not evict an old key and allow it to execute again. Recovery requires the same valid session; the demo session policy expires after 24 hours.

## Client flow

```mermaid
sequenceDiagram
    participant C as Client
    participant API as REST service
    participant DB as Transactional store
    C->>API: Economic command with requestId A
    API->>DB: Commit operation and replay record
    DB-->>API: Confirmed
    Note over API,C: Response is lost
    C->>API: Retry identical A and payload
    API->>DB: Find matching replay
    DB-->>API: Original response
    API-->>C: Same accepted operation
    C->>API: Read current session
    API-->>C: Latest authoritative snapshot
```

[JsonHttpClient](../../src/infrastructure/JsonHttpClient.ts) uses a seven-second timeout per attempt and at most two attempts, with a 250-450 ms delay before the one transient retry. It does not retry schema errors, ordinary validation failures or authentication errors as network failures. Destruction cancels requests and retry waits.

The slot [controller](../../src/application/SlotController.ts) blocks another wager while requesting, presenting or recovering. It synchronizes after animation so a previously accepted response cannot overwrite newer tab activity. On uncertainty it enters `error`; `recover` reads the server before allowing a new intention.

Penalties, racing and Orbital also retain a tab-scoped pending intention through their own adapters. For example, [PenaltyController](../../src/application/penalties/PenaltyController.ts) compares the wallet reference, replays the pending command with its original key and reads the latest snapshot. The slot does **not** persist the same pending-intention object across reloads; it restores its server round. [Recovery scope](../interview-guide.md) must preserve that distinction.

[RealtimeClient](../../src/infrastructure/RealtimeClient.ts) validates messages, ignores obsolete revisions and triggers REST synchronization after updates, revision gaps or reconnects. A revision is an invalidation signal, not a balance delta. [HomeWallet](../../src/application/HomeWallet.ts) reads the same wallet without creating a separate ledger or a socket.

## Errors and recovery limits

- [readDemoSession](../../src/infrastructure/readDemoSession.ts) creates a fresh demo wallet only after the server explicitly returns `SESSION_EXPIRED`. A timeout alone cannot trigger that reset.
- [Session reads](../../server/game/readSessionSnapshot.ts) settle a due Orbital operation before returning any game's balance. Concurrent readers cannot settle it twice.
- UI locks are an interaction aid; server transactions enforce concurrency across tabs and instances.
- Losing the cookie or moving to another browser does not recover the same anonymous session. A cross-site operator launch and a real account system are outside this demo.

## Verification and AI-assisted review

The local suite checks concurrent duplicate requests and restart recovery (`rounds.test.ts`), uncertain requests and subsequent recovery (`controller.test.ts`), original-key replay (`penalty-controller.test.ts`, `racing-controller.test.ts`, `orbital-controller.test.ts`), transport retry behavior (`penalty-transport.test.ts`), expiry handling (`expired-demo-session.test.ts`) and stale/reconnected sockets (`realtime-client.test.ts`). Test sources remain private as documented in the [index](README.md).

AI assisted the implementation and tests. The key review questions are whether every replay shares the transaction, whether an uncertain result can create a new intention, and whether a notification can directly change money. Passing mocked transport or JSON-store checks is not a production security audit. Firestore emulator checks, real network loss and deployed infrastructure verification are separate evidence and must be identified explicitly.
