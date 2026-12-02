# Royal Raceway

Virtual instant race, six entrants, one closed winner wager. This is a portfolio demo with fictional credits, not a certified RGS or betting on real events. No greyhound skin is included.

## Server model: race96-v1

| Horse | Win probability | Gross multiplier |
| --- | --- | --- |
| 1 | 32% | 3.00x |
| 2 | 24% | 4.00x |
| 3 | 16% | 6.00x |
| 4 | 12% | 8.00x |
| 5 | 10% | 9.60x |
| 6 | 6% | 16.00x |

Probabilities total 100%. For every choice, probability multiplied by gross multiplier is exactly 0.96. Supported stakes are 100/200/500/1000 minor units; all awards are exact integer minor units at these stakes. Gross return includes the stake; short sessions have no return guarantee. Run `npm run math:racing` to exhaust all 100 winner tickets for all 24 choice/stake combinations. Remaining finish places are cosmetic and have no payout market.

## Contract and recovery

- `GET /api/racing/session`: versioned snapshot, balance, wallet reference, active/latest race and up to 20 history entries.
- `POST /api/racing/bet`: `{ requestId, betMinor, horseId }`. Origin, cookie authentication and payload validation follow the shared REST boundary. Outcome fields supplied by clients are rejected.
- The server uses its cryptographic RNG to resolve the winner before animation. Debit, result, payout and idempotency response commit in the same session transaction. Reusing a key with changed stake/horse is rejected. A new race is blocked until the previous race's server deadline.
- The result is intentionally returned before animation: betting is already closed, and there is no cashout command. Hiding the result in browser memory would provide no authorization protection.
- A tab stores only a bounded replayable intent in sessionStorage, tied to a public wallet reference. Session credentials remain in the existing HttpOnly cookie. Lost responses replay the same command, followed by a fresh snapshot. Another wallet never receives that replay.
- The existing WSS channel signals session changes; REST remains the source of truth. No race-specific persistent server, background timer, per-frame request, new database or paid service is needed. Existing Firebase Spark/Netlify free-tier quotas still apply.
- Presentation states: loading -> ready -> requesting -> racing -> ready; failures -> error -> recovering -> ready/racing. Recovery restores deterministic progress from server time and per-horse finish times. The ticker never credits a wallet. Newly confirmed awards are visually held until the finish; an initial recovery shows the confirmed server balance directly.

## Rendering and resource contract

One PixiJS ticker, six reused actors, shared WebP atlas, static baked track, transform-only mirrored panel scrolling. Animation uses elapsed time; cosmetic progress is monotone and each horse crosses at its server finish time. The scene pauses when hidden and resynchronizes on return. Reduced motion disables the gallop cycle; the race remains readable through position, progress and outcome.

`/themes/raceway/theme.json` validates colors, sound recipes, runner identifiers and atlas dimensions/frame cadence. Compatible artwork and audio can be replaced in data without modifying the race engine. The theme contains no payout tables or probabilities. Current visual baseline is one theme; another compatible theme has not yet been visually verified.

Targets, not measured device guarantees: active racing artwork below 2 MB of encoded files, at most 45 MiB of base RGBA texture storage, DPR capped at 1.5, six actors, no full-screen filters and no runtime 3D dependency. The current six-appearance assets total 1,646,399 bytes and 41.45 MiB of base RGBA pixels; these figures exclude renderer buffers, decoded copies, mipmaps and application memory. Real low-end Android and iOS Safari profiling remains pending.

## Asset licenses and reproduction

- Horse and Horse_White: **Quaternius, Ultimate Animated Animal Pack**, CC0-1.0. Author/license: https://quaternius.com/packs/ultimateanimatedanimals.html . Free personal and commercial use; no paid subscription required.
- Downloaded GLB conversion mirror: https://github.com/trebeljahr/quaternius-showcase/tree/main/public/glb/animals_pack . Its LICENSES.md maps the animal pack to the author's CC0 declaration. Original Drive downloads were quota-limited. Source models remain in ignored `.runtime/racing-source/`.
- Turf texture: **Grass004 by ambientCG**, CC0: https://ambientcg.com/view?id=Grass004 . Reused from the existing project's downloaded resources and resized/color adjusted.
- Jockey, saddle, baked grandstand/track layout and synthesized race audio are original demo additions. Horse animation is the imported Gallop action. No Mixamo, Spine or paid horse assets are needed.
- `art/blender/render_racing.py`: import the GLB and render transparent gallop/idle poses using Cycles/OptiX on the installed RTX 5080. The current build uses `-- --variants`, followed by `python art/blender/pack_racing_variants.py`. The original single-horse packer is retained as an earlier source-art utility. Run from repository root. Blender is an offline art tool; players download only baked assets.
- In-game credits are available through Settings > Asset credits, including the Quaternius source link.

Validation records belong in ignored test/result directories, not distributable production bundles. No test outcome override is exposed by the racing protocol.

## Ground contact and visual pass

The horse and course are baked with matching elevated camera angles. The atlas manifest carries the camera-projected ground pivot and logical display dimensions; transparent image padding is never used as a guessed ground anchor. The Blender bake measures evaluated mesh vertices in world coordinates and corrects imported armature root drift in world coordinates (the GLB parent transform makes local Z insufficient). A Cycles shadow catcher exports contact shadows in the same frames. Gallop retains up to 0.09 world units of suspension. Idle bones are reset before evaluating the idle action.

`render_racecourse.py` creates the original terraced stand, seats/spectators, canopy, vegetation, PBR sand and licensed Grass004 turf. `pack_racing.py` exports background/track/cover plus the atlas and pivot. The track tile scrolls with the camera, the foreground rail scrolls separately, and 48 preallocated textured dust puffs follow the actors. There is no runtime 3D rendering or per-frame geometry construction. Gallop is disabled and dust hidden with reduced motion. A smooth acceleration curve preserves each server finishing deadline; at crossing, actors continue beyond the line and exit the fixed finish camera. The economic contract and RTP are unchanged.


## Art direction and layout update

The active theme now uses the original generated environment described in [racecourse-art.md](racecourse-art.md), with a detailed grandstand, landscaping and golden track. Horse assets remain the licensed Quaternius derivative. The old Blender scenery is retained as an alternate; it is no longer the active background. The art origin is identified in the in-game credits.

`raceCamera.ts` keeps scored progress bounded at the line, while the presentation adds runout motion after the official crossing time. The camera is bounded at the finish and runners exit the screen. Regression tests cover both 640- and 1000-unit viewports and multiple runner sizes. `RaceDust` owns eight pooled textured puffs per horse at front/rear hoof positions; it stops emitting at the finish and with reduced motion. No filters, runtime noise or extra animation loops are introduced. Controls are compact and the desktop stage can use a 1480px-wide shell. Small-screen controls retain 44px selection targets.


## Tracking the entire world

Reference review (2 December 2026): Inspired Entertainment's official V-Play Horses Sprints 2 demo, https://player.vimeo.com/video/376786788 , linked by https://inseinc.com/virtuals/scheduled-virtuals/v-play-horses/ . The demo was inspected at the start, around the distance marker, and toward the finish. The moving rails, distance poles, starting stalls and landscape provide visible spatial progress as the camera follows the field. Winning Post's official screenshots (https://www.gamecity.ne.jp/manual/WP102025/jp/9100.html) were also consulted for race framing. These are references only; no third-party footage, models or textures were copied into the demo.

The existing side-on 2D presentation adapts that principle rather than claiming the same 3D broadcast camera. Previously the complete grandstand/background remained fixed while only the dirt and front rail moved. `RaceScenery` now moves the complete environment using the same recovered camera position: distant landscape and stands at the manifest's `standParallax` factor (0.55), the far rail, near turf, track and foreground rail at world speed. Architectural panels remain intact; no individual building is split into different depth speeds. Adjacent mirrored panels share their boundary pixels to avoid blank gaps and sudden resets at a texture wrap. These are reused views of the same loaded texture, not extra texture downloads.

The starting gates, distance marks and finish remain world anchors. On approach the camera reaches its bounded finish framing and the field runs into that view; after each server finishing deadline the corresponding actor continues past the line until it leaves the screen. Recovering at a later time derives the identical world position. No new ticker, timers, filters or changes to wager resolution are involved. Tests cover both layer movement and uninterrupted coverage across texture boundaries. The remaining limitation is the side-on 2D track: this change does not add curves or freely rotating 3D views.


## Starting stalls and race presentation sequence

Default and completed-round views are at the left-hand starting stalls, with horses inside and doors closed. The original stall model is baked in Blender/Cycles on the RTX 5080 into far/near layers plus eight hinged-door poses. Real reference photographs were reviewed at https://www.sterilineracing.com/our-products/starting-gates/silver-gates/ and https://transportnsw.info/travel-info/using-public-transport/getting-to-major-event-venues/getting-to-royal-randwick . Manufacturer photographs are references only: no protected photograph or third-party gate geometry is distributed. The model uses a steel frame, padded partition and mechanical leaves rather than outline rectangles. Assets: gate-back.webp and gate-front.webp (384x320), gate-doors.webp (1536x640; eight 384x320 tiles). The loader verifies those dimensions. Build with art/blender/render_starting_stalls.py followed by pack_starting_stalls.py.

`raceSequence.ts` owns a pure absolute-time presentation sequence: countdown -> racing -> runout (1800ms) -> optional photo (2600ms) -> paid-horse celebration (3000ms) or losing winner card (3200ms) -> fade/reset (600ms) -> gates. The controller remains locked through that presentation. A reload within the sequence recovers its current stage from server time; an older finished race opens at the gates. UI, music cues, result panels and credit counting share the scene ticker. A fresh paid award counts during the hero celebration; recovery displays the confirmed wallet without crediting again.

Photo-finish is shown for a first/second crossing margin of at most 60ms. The photo is a frozen presentation reconstruction at the winner's official crossing instant, using the server's finish order/times and deterministic sprite motion. It is not an independent adjudicator. The second horse's visible gap is reconstructed from the same position function; the text reports the server time difference. Results remain available in history after the automatic reset.

To keep the race plausible and readable, cosmetic finish gaps are now 35..104ms per placing (maximum 520ms from first to sixth), and cosmetic pace modulation is 0.004 rather than 0.04. These values change presentation timing only: winner probabilities, payout multipliers, allowed stakes and exact 96% RTP are unchanged. `raceFieldCameraX` frames both leader and rear before the first crossing. Tests cover all six actors at the widest permitted finish gap, extreme presentation seeds and both viewport widths, smooth forward motion, finish runout, photo/celebration/loss/reset phases and recovery. After crossing, exiting the screen is intentional.


## Unified rendering style

The active scene now uses environment version 3 and matching re-lit horse/stall bakes. See [unified-racing-art.md](unified-racing-art.md) for the current assets, shared Blender lighting/material configuration and exact image-edit prompt. Previous art-direction entries describe earlier iterations. The new art does not change race results, timings or presentation recovery.

## Runner identities

Each manifest runner owns a selection/uniform `color`, natural `coat`, `coatColor`, `maneColor`, atlas `frameOffset` and high-resolution `portrait`. The Blender bake reads these exact values: chestnut/coral, bay/blue, gray/purple, black/green, palomino/gold and pinto/pink. Pinto markings are baked in mesh coordinates, preserving their placement during the gallop. Original eye/hoof materials remain independent of coat recoloring.

`runners.webp` is one 2880x2600 atlas: six disjoint blocks of 25 frames, each 240x200, with 24 gallop poses and local idle frame 24. Each `runner-N.webp` portrait is 480x400. All poses retain the original camera, proportional logical size and ground pivot, including the gate alignment. Runtime animation switches texture views on a shared source; there is no per-horse filter, shader pass or runtime 3D work.

`RaceRunnerArt` is shared by the live actors and result presentation. Photo-finish resolves each official finisher's own animation frame, and victory resolves the paid selection's portrait. Recovery uses the same runner IDs from the server snapshot. Schema validation rejects overlapping/out-of-range frame blocks, missing portrait paths, unsafe paths and oversized atlases; loading checks actual image dimensions. Tests exercise all six identities in photo-finish and victory, plus shared texture ownership. Economic rules are unchanged.

Selection cards use that same runner's `portrait` path, preserving the coat and silks without additional artwork. The portrait is decorative to screen readers; the button retains its number, full localized name, multiplier, probability and pressed state. Cards use separate text rows with wrapping, six columns on wide screens, three below 1000px and two below 380px. The probability remains visible on small screens.

## Start, results and racing sound score

The server schedules a new race 3200ms ahead (`RACE_COUNTDOWN_MS`), leaving a small response margin for 3–2–1. `raceStartSignal` derives the countdown, ring progress and a 550ms GO signal from the existing server deadline. Recovery jumps to the current signal and never starts a new countdown or modifies finish times. Equal initial positions keep gate order; official finish times break ties only after horses have crossed. The original stored rounds remain recoverable.

`RacePresentationUi` owns accessible start/result overlays. A loss displays the official winner's own portrait, silks color, number, localized name, public multiplier/probability and a short losing-selection message for 3200ms. The photo caption occupies the upper region of the same centered 1000x620 coordinate system used by result art; the photo begins at logical y210, leaving separate space for text on desktop and narrow canvases.

The race theme's validated `sound.racing` score defines selection, wager, 3/2/1, gate release, finish, camera shutter, losing result, victory, reset and credit-count/completion recipes. `RaceAudio` triggers each event on the scene ticker, deduplicates transitions and throttles credit ticks, including completion when rounding reaches the target early. Synthesized gallop and background music use the existing bounded audio engine. Effects obey effects volume, mute, gesture unlock and page visibility; music keeps its separate volume.

Manifest version 3 adds a required `sound.stadium.start` sample: an original bell, gate release and horn generated by `art/prepare_racing_audio.py` (1.25 seconds, mono MP3, 10,701 bytes). Raceway now has separate spectator recordings from Gregor Quendel's CC BY 4.0 pack: track 07 (soft cheering/chatter) for ambience and track 03 (strong cheering I) for the finish, unlike football's tracks 10 and 04. The processed mono MP3s total 74,970 bytes. Attribution is available in Settings → Asset credits and `public/themes/racing-audio/LICENSE.txt`. Ambience loops through idle and racing; cheers accompany GO and the finish. The sample player retains a four-voice limit (crowd, herd, cheering and one impact) and releases sources on mute, visibility changes and destruction. If decoding fails, the configured synthesized start cue remains available. No new audio dependency is required.

During countdown, racing and runout, `RacePlayerMarker` follows the selected horse with one downward red arrow above its jockey, independently of its rank. No ground ring or selection halo is drawn. Other runners dim slightly during racing and runout. The graphic is built once and uses the existing ticker; reduced motion removes the arrow bob. The marker disappears during result/reset presentation and never affects race resolution. The telemetry container and progress bar hide from runout through photo/win/loss presentation and reappear at reset, keeping result overlays separate from live telemetry, including recovery directly into a result phase. Ranking chips stay hidden and cleared (including selection highlights) through reset, gates and countdown, with distance/progress at zero; they populate only during actual racing.

The running surface no longer repeats a non-seamless texture with `TilingSprite`. It uses three recycled mirrored sprites on the same loaded ground source, like the adjoining world layers. Neighboring panels meet on identical source-edge pixels, preserving camera/recovery positioning without extra textures, filters or rendering loops. Regression coverage checks actual ground sprite edges before/after fractional wrap positions and texture ownership.
## Winning selection card

The official winner's selection card gains a gold border, a localized WINNER badge, a brief lift and a three-pass sheen during the `celebration` or `result` phase. Its horse gallops using that runner's existing atlas frame range, so coat and jockey colors match the track and photo finish. `RaceWinnerCards` receives the existing scene ticker and performs at most 24 background-position updates per second on one card, without another canvas, timer or animation loop. Snapshots of the same round do not restart it. Before the result (including photo finish) no winning badge is shown. The badge and highlight clear when the general `reset` begins, with a `gates` fallback; idle recovery does not replay the celebration. Reduced motion uses the original portrait and static highlight.

## Track surface selection

Manifest version 2 declares a validated `surfaces` catalog and `defaultSurface`: dirt, turf and synthetic. Each entry defines a localized label, 1000×370 ground texture and bounded dust tint/opacity/scale. `RaceSurfaceControl` offers the catalog beside the title and locks it outside the ready state, including payment. Composition saves only an allowlisted ID as `racing.surface`; loading an unknown preference falls back to the explicit default. The setting never enters the bet protocol and cannot change probabilities, finish order, payout or server deadlines.

Changing a surface swaps the same three mirrored panel views, the photo-finish surface and the six existing dust emitters. It preserves camera position and actor resources, and destroys only replaced texture views, never shared source textures. Turf has smaller, subtler green debris; synthetic has restrained pale dust. The two additional WebP textures total 236342 bytes (~2.82 MiB decoded RGBA); they are loaded and checked before activation. See `art/racing-surfaces.md` for generation prompts, source attribution and export steps.


The original `horse-gallop.mp3` mixes six phase/pitch variations offline into one faster 0.55-second cadence (a 1.1-second loop). It adds one bounded native voice, fades in over 450ms and follows the number of server-timed runners still before the line. Volume decreases as they cross; the last crossing starts a 650ms tail, without cutting crowd ambience. Mute, zero effects volume, hidden-page suspension and scene destruction stop sources immediately. Countdown 3/2/1 emits distinct, brighter beeps exactly once per number. `playerMarkerColor` in the race manifest sets the current red selection arrow.
