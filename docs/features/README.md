# Feature implementation studies

These studies connect a product requirement to its design, implementation and verification. They describe the existing VAULT GAMES code, rather than presenting a list of technologies.

Recorded retrospectively on **3 December 2026**, against application revision **e4e511f**. They map the implemented design and recorded validation to public source entry points, so a reviewer can follow the reasoning and examine the code.

| Feature | What to examine |
| --- | --- |
| [Selection bonus](selection-bonus.md) | Server-owned hidden prizes, three unique picks, automatic selection and presentation without another payment. |
| [Round recovery and idempotency](round-recovery.md) | Lost replies, concurrent requests, REST snapshots, realtime notifications and the limits of recovery. |
| [Startup and localization](startup-and-localization.md) | Readiness gates, shared Home balance, immediate saved language and a small build-time locale subset. |

Each study includes observable acceptance criteria, decisions and alternatives, source entry points, failure behavior, validation and AI-assisted work. Protocol and asset specifications remain in their existing documents to avoid maintaining competing contracts.

## How to review

1. Read the acceptance criteria and follow the linked implementation.
2. Check a normal path and an interrupted path. A diagram describes behavior; it is not a test result.
3. Review the stated limits before interpreting a check as production or device evidence.
4. Use the [feature development workflow](../feature-development.md) for subsequent changes.

The repository publishes readable application code and documentation. Test sources, configurations and diagnostic reports are intentionally retained in the author's complete local workspace; they are excluded from Git. Test filenames below are identifiers, not links to files promised in the public checkout.

## Validation of this documentation update

This change updates documentation and the pull request template; it does not change game behavior. On 3 December 2026:

- A local documentation check verified 13 changed/new Markdown files, 108 relative path targets, closed code fences and text encoding. `git diff --check` passed.
- The feature-focused local Vitest run passed **77 checks across 15 test files**, using `--maxWorkers=2`: `rounds`, `controller`, `autoplay`, `penalty-transport`, `expired-demo-session`, `realtime-client`, `home-wallet`, `startup-screen`, `startup-locale`, `startup-transport`, `startup-preparation`, `game-navigation`, `penalty-controller`, `racing-controller` and `orbital-controller` (each with the `.test.ts` suffix under `tests/`).
- That subset did not run Firestore emulator integration, issue live economic commands or perform a new production build. Application code and bundle inputs did not change. Historical browser/build observations are labeled in the individual studies.

The checker, test sources and raw reports remain local; the readable acceptance criteria and code references above are available in the published repository.

The only mobile verification referenced in these studies is the author's Motorola check; no results have been recorded here. An independent security audit, certified RGS integration and cross-site operator integration are not claimed. See the [requirements assessment](../job-requirements.md) for the current scope.
