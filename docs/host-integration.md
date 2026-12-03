# Host integration

The Settings menu exposes **Integration mode**. It navigates to `/integration/?game=…`, whose container loads the same game at `/embedded/?game=…`. **Open standalone game** returns to the canonical direct URL. Home links inside the game request a parent-owned exit. Routes are reconstructed from validated game/theme identifiers; messages never supply a navigation URL.

Both modes use the same origin, HttpOnly cookie and tab-scoped pending intentions. Changing mode reloads presentation, then the existing controller recovers the authoritative round and bonus. No wallet is copied into a message, and no new session is requested merely to change mode.

## Contract

Messages are bounded JSON strings, at most 2,048 characters, validated by `shared/hostProtocol.ts`. Every envelope contains `version: 1`, `channel: "vault-games.host"`, a connection UUID and a positive sequence. The UUID correlates a frame lifecycle; it is **not** authentication.

| Direction | Message | Meaning |
| --- | --- | --- |
| Host → game | `host.connect` | Establish this iframe's connection identifier. |
| Game → host | `game.ready` | Assets, authoritative recovery and authenticated realtime startup have completed. |
| Host → game | `audio.mute` | Disable audio through the existing preferences/controller path, when allowed by game state. Enabling audio remains a gesture in the game. |
| Host → game | `locale.set` | Request a supported locale, when allowed by game state. |
| Game → host | `game.ack` | Correlate the command sequence with applied/busy/unsupported/unavailable/failed. |
| Game → host | `game.audio.changed` | Report the enabled state after an audio preference is applied, including changes made inside the game. |
| Game → host | `game.locale.changed` | Report an applied locale change. The parent updates its own language without sending an echo command. |
| Game → host | `game.exit` | Ask the parent to open the direct game or Home. |
| Game → host | `game.navigate` | Ask the parent to switch to another validated game route, such as a pending slot bonus, retaining integration mode. No arbitrary URL is accepted. |
| Game → host | `game.failed` | Startup failed; the parent offers the direct link. A later successful recovery can announce readiness again. |

`MessageInbox` checks exact origin **and** the expected parent/contentWindow, direction-specific schema, connection and increasing sequence. Unknown fields, non-string/oversized messages, wrong versions, duplicates and older sequences are discarded. Gaps are acceptable for these cosmetic messages; economic state never travels over this channel. A per-window budget bounds processing at 20 messages per second. The parent permits one command at a time; the game independently rejects concurrent work as busy. Timeouts are 35 seconds for startup and 10 seconds for an acknowledgement. The visible diagnostic log holds only 20 entries and contains no credentials or server payloads.

The bridge is injected into the shared shell through `GameHostPort`. Scene code does not depend on parent DOM or call a host global. Listeners, command timers and shell bindings have explicit owners and cleanup.

The host toolbar generates `audio.mute` / `locale.set` followed by a correlated `game.ack`. Controls inside the game generate `game.audio.changed` / `game.locale.changed` notifications; they do not fabricate a host command or acknowledgement. The diagnostic log displays payload details for these cosmetic events and automatically follows the latest entry. The parent serializes locale loads and does not send a command back in response to a notification.

## Origin, CSP and sandbox

This is a **trusted same-origin integration demonstration**, compatible with the existing hosting and session model. It does not demonstrate isolation from untrusted same-origin code or a cross-site operator launch. The frame enables scripts and same-origin access because WebGL, assets, storage and cookie-backed REST need them. It grants no top-navigation, forms, popups or downloads. The application uses postMessage exclusively, but a same-origin document is not a security boundary: `allow-scripts` plus `allow-same-origin` does not isolate hostile code from its parent.

The shared CSP generator permits `frame-ancestors 'self'` only on `/embedded/` and `/embedded/index.html`. The host allows `frame-src 'self'` and cannot itself be framed. Direct pages continue to deny framing. Scripts/styles remain self-only without unsafe-eval or unsafe-inline. Netlify uses exact document policies rather than conflicting wildcard CSP rules; its `_headers` file is generated with the build. The local production server uses the same policy function.

A future cross-origin integration needs an explicit origin allowlist, separate game origin, an agreed launch/authentication contract and a solution to browser restrictions on third-party cookies. Do not expose credentials through messages, URLs or Web Storage to bypass those restrictions.

## Verification

Protocol tests cover wrong origin/window, malformed and excessive payloads, unsupported commands, duplicate/out-of-order sequences, stale connections, rate limits, direction confusion, readiness ordering, failure recovery, concurrent commands and teardown. They are contract checks, not a complete security audit.

Browser checks: each game loads in both modes; mute and language receive matching acknowledgements; Home/direct exits navigate the parent; pending rounds/bonus picks survive mode changes without a second debit; CSP rejects embedding a direct page or embedding from another origin. Also inspect console and frame dimensions on narrow viewports. Physical Android and iOS validation must be recorded separately.

References: [postMessage](https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage), [iframe sandbox limitations](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe#sandbox), [CSP frame-ancestors](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors), [Netlify custom headers](https://docs.netlify.com/manage/routing/headers/).
