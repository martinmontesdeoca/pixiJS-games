# Selection bonus: from confirmed round to presentation

Status: implemented. This is a retrospective implementation study; see the [review context](README.md).

## Problem and acceptance criteria

Both slot themes need the same selection bonus while keeping its prizes private and recoverable. The player chooses three of nine options; art, sound and animation may vary by theme.

- A confirmed bonus prevents another slot wager until its selections finish.
- Exactly three different indices can be confirmed. A repeated request cannot credit a pick twice.
- The client receives revealed picks and confirmed totals, without the hidden prize array.
- Reloading restores the same bonus and previously confirmed picks.
- AUTO waits ten seconds before its first automatic selection, then chooses the first remaining option in index order, with one second between picks.
- Completing the summary only presents the total already credited by the server.

## Boundaries and contract

[RoundService](../../server/game/RoundService.ts) owns resolution and private prizes. [SlotController](../../src/application/SlotController.ts) coordinates commands through [GamePort](../../src/application/GamePort.ts). [AutoPlay](../../src/application/AutoPlay.ts) owns scheduling, and the presentation owns animation and audio.

The strict [protocol](../../shared/protocol.ts) defines a pick as `requestId`, `roundId` and integer `index` from 0 to 8. It does not accept a prize amount from the browser. Public round data contains confirmed `picks`, `bonusWinMinor`, status and identifiers. Amounts use integer minor units: 100 units display as 1.00 credit.

```mermaid
sequenceDiagram
    participant UI as Player or AUTO
    participant C as SlotController
    participant S as RoundService
    participant DB as Transactional store
    UI->>C: Select an unrevealed index
    C->>S: POST pick with requestId and roundId
    S->>DB: Replay check, reveal, credit and save response
    DB-->>S: Atomic commit
    S-->>C: Confirmed public snapshot
    C->>S: Read current session
    S-->>C: Latest public snapshot
    C-->>UI: Reveal result and animate confirmed balance
```

## Decisions and tradeoffs

| Decision | Reason and consequence |
| --- | --- |
| Keep the prize array on the server | Sending hidden prizes to the client would let browser inspection reveal them. Changing the art cannot expose the private array through the theme. |
| Commit each pick separately | A reload can resume after any confirmed choice. The final summary must not have another payment command. |
| Use the same controller for manual and AUTO picks | Automation changes timing and index selection, not economic authority. Cancelling AUTO cancels future scheduling, not an accepted request. |
| Re-read after a command | An idempotent replay can contain an older response, or another tab can advance the round. The current snapshot wins. |

## Implementation and lifecycle

`SlotController.pick` accepts input only in `bonus`, rejects an already revealed index locally for UX, then moves to `picking`. Server checks remain mandatory. The server verifies session, request fingerprint, round identity, status and index uniqueness inside the transaction. A third confirmed selection changes the public status to `settled`.

After synchronization, the controller returns to `bonus`, reaches `bonusComplete`, or restores a different current round. `completeBonus` waits for the exit transition, presents `bonus-total` and returns to `ready`. It never submits a settlement command.

[Bootstrap composition](../../src/bootstrap/slot.ts) connects the controller, scheduler, dialogs and effects. [BonusDialog](../../src/presentation/ui/BonusDialog.ts) and the Pixi effects consume presentation data. [Theme contracts](../themes.md) define compatible replacement assets; [mathematics](../math.md) defines the separate server model. No Spine runtime is distributed.

## Failure behavior

- An uncertain pick leaves the controller in an error state requiring recovery. The client does not refund, reveal another prize or assume the pick failed.
- The same request and payload replay the stored response. Another request selecting the same option is rejected by the server.
- Changing tabs or resuming an advanced round uses the latest snapshot. Disposed controllers ignore late work; AUTO cancels owned delays.
- A demo-only forced bonus is a local test aid. It is not an outcome-selection capability of the deployed service.

## Verification and limits

Local checks include `rounds.test.ts` (concurrent duplicates, conflicting payloads, three unique picks, hidden prize exclusion and restart recovery), `controller.test.ts` (error recovery, locks, bonus exit ordering and an advanced round), and `autoplay.test.ts` (ten-second wait, ordered picks, manual choice and cancellation). These sources are excluded from the public checkout as described in the [index](README.md).

The JSON-store restart test establishes the service behavior in that adapter. It does not prove Firestore IAM or deployed infrastructure; the separate Firestore emulator suite requires its emulator. Timing checks do not establish the visual quality of the animations.

## AI-assisted work and review

AI assisted implementation, tests and this retrospective explanation. Review follows the public command schema, the transaction and the absence of a second payment in `completeBonus`. The acceptance checks exercise duplicate selections, interruption and presentation ordering. The author should be able to explain those paths and exercise a recovery personally.
