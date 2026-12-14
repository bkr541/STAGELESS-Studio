# CINEMA 2.0 / FINAL BOSS

FINAL BOSS is a native 2D arcade scene in the Cinema Engine: a small cyan robot on a platform faces a hexagonal red boss with six armor plates, in a retro city-and-scaffolding arena. It is built in six phases. Each phase is implemented, tested, then stopped for owner approval.

## Character names and HUD placement (December 2026)

The boss title, BOSS 01 tag, health bar and expanded detail row now sit above the enemy: the HUD plate is centered at logical x 699 on the 960 × 540 artboard. The combo occupies the free upper-left area so it cannot overlap the relocated plate. Narrow-output title scaling is bounded to keep the title and tag inside the frame.

Source → Input exposes one standard **Text** field, using the shared Source text component and its input/commit behavior. Its preset parameter is `final-boss-hero-name`, default **HERO**. Typed content stays out of Design and remains user-owned under Auto Performance. The name is drawn above the hero in cyan uppercase arcade lettering, with a dark plate, shadow and underline; it follows the hero's travel, jump and scale. Clearing the field hides the name independently of HUD Visibility. Names fit within the artboard and use the shared input's 256-character budget; the scene's bitmap alphabet supports letters, numbers, spaces, !, . and -, with accents folded to base letters. No font or image asset is added.

Revision 5 is retained so existing saved scene settings restore with the new name's authored default; saved custom names round-trip normally. Focused coverage checks Source-only placement, legacy restoration, text fitting, movement attachment and the revised HUD bounds. Browser evidence is ignored under `artifacts/cinema2-final-boss-name/`.

Validation: 75 focused tests and focused lint pass. Chromium/SwiftShader verifies the standard single-line Source field, typing, clearing, saved-state reentry, long text, and desktop/portrait output. The shared input and its empty state retain the application typography without CSS overrides. Runtime assets and binary fixtures add zero bytes. Previously reported unrelated build and asset-audit failures were not rerun.

## Musical battle accompaniment and imported UP sections (December 2026)

The Performance Architect now supplies an authored exchange cadence from the shared musical clock while music is live. This supersedes the earlier event-only attack policy: published kicks, snares and drops remain inputs, but missing drum detections no longer leave beat-grid playback without a battle. These scene-owned commands are logged as `battle-score`, not as invented Audio Intelligence events. The selected pattern supplies the hero program; every hero exchange reserves a boss response, including in Barrage, Critical and Knockout. Busy exchanges reject competing attacks rather than continuously queueing hero shots ahead of the enemy. Genuine drops and eligible finishers retain priority. The score cannot create a finish gate, and stops during pause, silence, source removal and zero Music Reactivity. Transport resets clear its history. The maximum K.O. hold without a boundary is now two seconds, replacing the earlier eight-second hold.

Rekordbox UP is already normalized to `build` by Audio Intelligence. The scene now reads authoritative build/preDrop **section progress**, rather than treating a confidence score as a ramp. Both weapons gather visible energy: expanding charge fields, converging motes, a brighter boss core and a filling platform rail. The charge accelerates the exchange cadence near the peak and crossing the published build end earns one critical release, even without a detected kick or drop. These reactions work with Auto Performance off and obey Music Reactivity and Motion Safety; they do not rewrite the saved Pattern, Pattern Change or Trigger.

Regression coverage includes drum-free imported-section playback for all six patterns at 70 and 156 BPM with confirmed impacts less than three seconds apart; enemy returns under dense kick traffic; identical accompaniment ordering at 30/60/120 FPS; UP progress, pause and a single boundary release; and silence/source/reactivity gates. Raw delivered event counts and one decision per event remain checked across frame rates. Acceptance of a particular raw event may vary when its host frame meets a reserved exchange; it is no longer asserted to match within two events. Historical tests expecting beat-only music to stay damage-free now require words to reference confirmed accompaniment impacts instead. No saved parameter, runtime asset or binary fixture was added.

Validation: 242 focused unit tests and seven production mounting/persistence tests pass across the relevant runs, along with focused lint and diff checks. The Chromium/SwiftShader run without drum detections confirms an UP charge rising from 0.176 to 0.718, exactly one critical release after its boundary, and enemy beams crossing the arena in 16 of 40 sampled frames (hero beams in six). Captures and the runtime trace are ignored under `artifacts/cinema2-final-boss-up/`. This is an imported-section/beat-grid fixture, not playback of the owner's audio file or hardware GPU validation. The previously reported Honey/Mosaic build errors and Open Decks asset-policy violation remain outside this change and were not rerun.

## Combat movement enhancement (December 2026)

The Visual Animator now gives the robot bounded travel along its platform, jumps on published beats/downbeats and firing, and a larger counter-hit hop. The boss hovers, rises with musical accents and recoils on confirmed hits. Pattern stances influence the robot's travel range. Motion scales these movements; Reduced Motion attenuates them and Lock Off holds both characters still. Pausing holds simulation time. The neutral arena stays still with no source.

Player and counter discharges now decay over 280 ms, with wider energy beams, travelling pulses and a cannon flare, so the original 100 ms damage window is easier to see. Weapon sockets, shields, boss hit points and impact locations follow the moving characters; airborne diamonds use their actual simulated positions rather than being dragged by the current nozzle. Shuffled pattern changes, attack event sources, damage, K.O. gates and repeating fight progression retain their existing rules. No runtime assets or saved parameters were added.

Validation: 237 Final Boss unit tests and seven production mounting/persistence tests pass, as does focused lint. Chromium/SwiftShader captures cover cannon fire, diamonds, counter jumps, critical blasts and a downbeat through the real choreography; character color masks remain stationary under Lock Off (background fans are outside that assertion). Evidence is ignored under `artifacts/cinema2-final-boss-motion/`. Actual-track playback and hardware GPU timing remain unverified. The production build stops on existing Honey/Mosaic type errors; the asset audit reports an existing Open Decks source-file policy violation. Development export dry-run passes. Runtime asset and binary fixture storage changes are both zero; only source, tests and documentation grow.

| Phase | Scope | Status |
|---|---|---|
| 1 | Visual foundation and owner approval: art, standard controls, placeholder combat loop | Implemented, approved |
| 2 | Deterministic combat animation and encounter model | Implemented, approved |
| 3 | Shared audio intelligence and transport wiring | Implemented, approved |
| 4 | Patterns, musical progression and Auto Performance | Implemented, approved |
| 5 | HUD, impact typography and full arcade effects | Implemented, approved |
| 6 | Production hardening, release QA, keeper promotion | Implemented, awaiting owner approval. Role stays `reference` (no promotion without owner sign-off) |

## Phase 6: production validation and release gate

Phase 6 changes no battle, music or visual behaviour. It audits the integration, adds the production-path and hardening tests, and lists what has and has not been proven. The preset stays `reference`; promotion to `keeper` is the owner's decision after this checklist.

### Integration audit (all verified in code or by test)

- One catalog entry: `drmvyz.cinema2.final-boss`, revision 5, role `reference`, in `Cinema2FirstPartyPresetCatalog.ts` (guarded by `Cinema2FinalBossProduction.test.tsx`). Parameter ids are stable; the existing Preset, Audio Intelligence and Music Synchronizer wiring is unchanged.
- It is selectable through the normal engine selector and mounts through the real `Cinema2Stage` (same path as every other preset). No preview toggle is visible in normal mode: `previewCombat`, `previewMove` are `exposure: 'hidden'` fixtures.
- Thumbnail: `public/preset-artwork/drmvyz.cinema2.final-boss.webp` exists (480 x 270 WebP, 13 KB, tracked since Phase 1) and satisfies the per-preset size rule in `Cinema2ThumbnailCoverage`. No authored blueprint motif set is registered for FINAL BOSS (`PRESET_BLUEPRINT_MOTIFS`), as for LIL BOY.
- No migration was invented. Saved state from another revision is rejected by the existing parameter-state check (tested); state for revision 5 round-trips.
- Battle state (HP, combo, stance, charge, queued commands, impacts) is runtime-only: serialized state holds only declared parameters, and `runtimeOnlyValues` is empty (tested).

### Added in Phase 6

- `__tests__/Cinema2FinalBossProduction.test.tsx` (jsdom, real `Cinema2Stage`): discovery, mount/teardown with zero leaked runtimes, WebGL contexts, animation frames or listeners, 20 neutral-engine switches, FINAL BOSS to other-preset switches, persistence round-trip, revision rejection, reset to defaults.
- `__tests__/Cinema2FinalBossHardening.test.ts` (node, real preset and module): four arrangements (dense, bars-only, build/drop, sparse verse) at 70, 120 and 156 BPM at 30, 60 and 120 FPS; irregular host deltas with a 1.5 s stall and a pause; a 30-minute simulated dense soak with bounded histories; update cost; event-to-impact latency.
- No production code changed in Phase 6.

### What the hardening tests prove, and what they do not

- Frame-rate equivalence: the same simulated time, and event/intent counts within a couple of events. Host-frame quantization means a boundary can fall one frame apart and two events in one frame publish as one, so HP and combo at an arbitrary instant are not expected to be identical across frame rates. Identical runs are bit-for-bit deterministic (tested).
- Soak: 30 simulated minutes at 156 BPM (54,000 frames) keeps the log, trace, words and impact lists inside their caps, every value finite, HP within 0-100, and the fight cycling through finish, K.O. and reset more than 30 times. This is a model soak, not a wall-clock heap measurement.
- Latency, reported separately: the intent is counted on the frame that published the event (frame latency 0 frames). The impact confirms after the designed shot flight; measured p50 about 100-170 ms and worst about 430 ms (60 s runs at 70/120/156 BPM), asserted under 600 ms. That is event-to-impact, not render frame time.
- CPU only: the per-frame update p95 is asserted under 4 ms in Node, which is a loose ceiling. **GPU cost is not measured** by any of these tests.

### Release checklist

| Gate | Status |
|---|---|
| Manifest, discovery, role `reference` | Tested |
| Musical wiring, patterns, authority, transport (Phases 3 and 4 suites) | Tested, re-run in Phase 6 |
| Battle, HUD, words, effects (Phases 2 and 5 suites) | Tested, re-run in Phase 6 |
| Production path, switching, persistence, resource safety | Tested (jsdom, mock WebGL) |
| Typecheck, lint, `npm run build` | Passing (typecheck 0 errors, lint 0 errors, build exit 0) |
| Full repository suite | **Not green, and not caused by FINAL BOSS.** Run through the repo's own node and DOM configs to completion: 67 node files and 44 DOM files fail (about 426 tests), all in other areas (Pix Grid, Laser DMX, Show Manager, Media Manager, user-model effects, preset blueprint artwork, Cinema2CameraMotion, a missing `particle-dust` thumbnail, the asset-pipeline `test:assets` suite). Every FINAL BOSS file passes. `npm test` hides this because it stops at the first failing batch |
| Real-browser captures (SwiftShader, virtual clock) | Last full pass was Phase 5 (exit 0); not re-run in Phase 6 |
| Real GPU frame time on Apple Silicon, integrated and discrete GPUs | **Not tested. Release pending.** |
| Live audio from a real DJ source, real-time clock | **Not tested. Release pending.** |
| Electron packaged app, projector/second-screen output, 4K | **Not tested. Release pending.** |
| Owner sign-off for promotion to `keeper` | **Pending** |

## Phase 5: HUD, impact words and arcade effects

The battle now shows its own state. Everything on the HUD is read from the encounter (never invented), the words come from confirmed impacts, and the effects are bounded and budgeted. Shared timing, the core damage policy, the patterns and the pacing are unchanged; the one encounter addition is a read-only list of confirmed impacts.

### What is drawn (one native pass, no second canvas)

| Element | Source | Notes |
|---|---|---|
| Title `FINAL BOSS` and tag `BOSS 01` | fixed original text | upper left, x 42 / y 45 on the 960 x 540 artboard |
| Health | `bossHp / 100`, 24 segments (x 42-510, y 90) | empty only at an actual 0; never empty while any HP remains, so the budget floors (66, 26, 1) show as full segments; notches at the 66 and 25 HP armor thresholds |
| Delayed damage | HP trail | holds 120 ms, then shrinks within 250 ms in total, on simulation time |
| Combo `x N` | the encounter's own combo | shown from 2, pops on a confirmed impact, fades out at the encounter's 2 s timeout; never fabricated |
| Stage pips and charge | armor stage and cannon charge | only with HUD Detail: Expanded |
| Impact words | confirmed impacts | `HIT!`, `CLANG!` (shield), `COMBO!` (every 5th hit), `CRITICAL!` (a critical), `K.O.` (an actual defeat only) |

No score, no BPM readout, no frequency telemetry. The lettering is an original 5 x 7 condensed italic bitmap font in `FinalBossTypography.ts` (two integers per glyph, read by the shader) with a shadow offset; there is no font or image asset.

### Words (`FinalBossTypography.ts`)

- One word per impact (impact sequence numbers), at most two minor words (HIT!/CLANG!) and one hero word (COMBO!/CRITICAL!/K.O.) alive at once. Priority K.O. > CRITICAL > COMBO > HIT/CLANG: a lower word never replaces a standing higher one, and while the K.O. stands nothing is lettered over it. A hit within 100 ms of the previous minor word is merged into it. A hi-hat, a transient or a beat never makes text.
- Life: HIT! 220 ms, CLANG! 300 ms, COMBO! 350 ms, CRITICAL! 400 ms. K.O.: 750 ms hold, 600 ms fade, falling shards and a dimming glow, removed at once when the controller resets (the new epoch and full HP).
- Placement: beside the impact point with a deterministic up-left/up-right pop; the whole path is kept inside the safe bounds (x 48-912, y 124-500); a word is never shrunk to fit. In a small or narrow output the cell size is boosted (up to 2x) so a font cell stays about 2 device pixels (`finalBossUiScale`).
- Pause holds every word (simulation clocks), Lock Off shows a word in place, Impact Text Visibility off hides words only.

### Effects (`FinalBossEffects.ts`)

- **Flash budget:** the encounter asks the budget for the light of each strike. At most three prominent flashes in any rolling second; a strike within 120 ms of the last one is merged into a 35 % glint, a strike over the budget gets 25 %. The light only drives the glow of the core, plates and pillars and one localized, low-opacity highlight at the impact (capped at 32 % opacity, radius about 95 art units). There is no full-frame flash and no additive white. Impact Flash scales the budget and zero turns the light off while the beam, the plate kick, the shake and the damage are untouched. This is a conservative limit, not an accessibility certification.
- **Camera illusion:** a bounded 2D translation (about 4 logical px at full strength) and scale punch (1.02x), one deterministic decaying offset per impact (direction from the impact's sequence number, no random draw). It moves the arena only; the HUD and the words are drawn in screen coordinates.
- **Motion Safety** (Master Controls): Full; Reduced keeps about a third of the movement and half the flash; Lock Off holds the arena still, drops the pop, stops the background drift and turns the localized flash off. The battle is never changed.
- **Background:** faint tower outlines drift slowly (still at Motion 0 and slower at a rest); a decorative waveform-like trace above the towers is scaled by the resolved energy (it is ornament and labels nothing); after an accepted drop the platform edges and pillar bars pulse once in order, left to right; at a rest the ornament drops to a fifth.
- **Trails:** Trail Amount scales the tapered trail behind each diamond (0.6 keeps the Phase 2 length).

### Controls added (manifest revision 5, existing ids unchanged)

Master Controls: **Motion Safety** (Full / Reduced / Lock Off). Design > **HUD**: **HUD Visibility** (on), **HUD Detail** (Simple / Expanded; shown only while the HUD is on), **Impact Text Visibility** (on). Effects > Impact: **Impact Flash** (1; exempt from Auto Performance as a safety control), **Trail Amount** (0.6). Hiding the HUD or the words never touches the battle or the effects. Colors derive from the six palette roles (health from Boss, charge and CLANG! from Player, HIT! and the combo from Impact) and are lifted until they reach at least 3.2 to 7 contrast against a dark plate derived from the Background role, whatever the palette.

### Files added or changed

New: `FinalBossHud.ts`, `FinalBossTypography.ts`, `FinalBossEffects.ts`, `FinalBossPresentation.ts` (composes one frame for the renderer); tests `Cinema2FinalBossHud`, `Cinema2FinalBossTypography`, `Cinema2FinalBossEffects`. Changed: `FinalBossRenderer.ts` (lettering, HUD, highlight, trails, drift, trace, sweep, punch), `FinalBossEncounter.ts` and `FinalBossCombat.ts` (confirmed-impact list, flash gate and strike light), `FinalBossDomain.ts` (controls, `pose.light`), `Cinema2FinalBossNativeModule.ts`, `Cinema2FinalBossPreset.ts`, `Cinema2AutoCoverageExemptions.ts`, the browser harness runner and the preset, coverage and Phase 4 tests.

### Limits

- Evidence is synthetic fixtures (explicit frames on a 120 BPM grid) and SwiftShader captures, not a real track or a real GPU.
- The HUD and word sizes, the flash budget numbers and the punch bounds are starting values; legibility was checked in captures at 1080p, 720p and a narrow 540 x 960 output, not on a real display.
- The speed of the 5-frame groove used for the track capture is a fixture; how soon a real song reaches the K.O. is unobserved.

## Phase 4: patterns, pacing and Auto Performance

Six combat programs, a musical damage budget and the standard Auto Performance, all scene-local and on top of the Phase 3 event routes. Nothing in the shared runtime, the mood conductor or the pattern helpers was changed.

### Patterns (`FinalBossPatterns.ts`, data-driven)

Each program is a table entry: what a run of kicks does, what a snare does, the attack, counter and critical gaps, transient spark boost, the downbeat reaction and a **stance** (how the characters stand). The interpreter is `FinalBossMusicCoordinator`. No pattern can fabricate an attack: every attack needs a published event.

| Pattern (id) | Kick | Snare | Stance |
|---|---|---|---|
| Lock On (`lock-on`) | One precision beam, 0.3 s gap | Boss counter | Outer armor ring counter-rotates slowly |
| Crossfire (`crossfire`) | Beam; full-strength return fire within 2 s of a counter | Boss counter, shorter gap (0.35 s) | Armor stands open as a shield |
| Counterattack (`counterattack`) | Strong beam only if it answers a counter (4 s window), else a thin beam; 0.5 s gap | Counter, arms the answer | Guard half open, boss core warm |
| Barrage (`barrage`) | Volley, beam, volley, beam; 0.22 s gap | Accent only; transients throw 1.6x sparks | Fast ring spin, cannon held ready |
| Critical (`critical`) | Three kicks charge, the fourth releases the long critical (1.4 s gap) | Accent only | Core exposed, armor displaced |
| Knockout (`knockout`) | Beam, beam, critical (a strong preview that cannot take the last HP) | Accent only | Finishing stance: core open, still ring |

The stance moves the existing pose fields (armor ring angle and spread, core glow, resting cannon charge, platform and pillar light) with a 0.35 s simulation-time blend; there is no shader change. A drop is a critical in every pattern. In a **rest** (energy low for 1 s) every attack gap is tripled.

### Pattern authority (`FinalBossPerformance.ts`)

Follows LIL BOY: the saved Pattern / Pattern Change / Trigger, the **base** pattern (`Cinema2MainframePatternController`, a deterministic cycle over the six ids advanced by the Trigger while Pattern Change is on), and the **effective** pattern (the base, or the temporary override from `Cinema2PatternAutoPerformance`: a **build** puts Critical on stage, a **drop** puts Barrage on stage for 8 beats, otherwise the passage's feel chooses on a musical boundary from calm `lock-on`/`counterattack`, driving `crossfire`/`barrage`/`lock-on`, tense `counterattack`/`critical`/`knockout`, peak `barrage`/`critical`/`crossfire`). `Cinema2PatternControlResolver` lets the mood choose the effective Pattern Change and Trigger while Auto Performance is on and a mood exists. A manual edit, including re-choosing the same value (the parameter's edit revision), reselects at once and cancels an override; the selection is held through pause and silence; the event on screen at a resume, reselection or reset is suppressed, and a bounded replay window stops A/B/A replays. Saved values are never written. With no mood, grid or source the saved controls stand. The effective pattern is shown in `inspect().pattern` and the trace.

### Pacing (`FinalBossProgression.ts`)

- **Budget:** HP cannot fall below 66 (early), 26 (middle) or 1 (final) until the finish gate opens. The excess is visual only: the strike plays, combo and impact happen, HP stops at the floor (`FinalBossEncounter.setDamageFloor`). A floor above zero also makes the encounter refuse a finisher, so there is no K.O. without the gate.
- **Progress** counts beats with a trustworthy grid (BPM Sync on and a tempo), else active seconds; cycle 32 beats / 16 s, or the measured phrase length once two phrase boundaries were published. Stages: middle at 35 %, final at 75 %. Never backward.
- **Minimum age:** 8 beats (grid) or 3 active seconds before any K.O.
- **Finish gate:** a phrase boundary in the final stage; a bar boundary when no phrase boundary was ever seen and the cycle is complete; with no grid, a fresh kick, snare or drop after the cycle. Open for 6 active seconds; the finisher also needs HP 25 or less. Never invented from time alone.
- **Timeout:** 30 active seconds without finish evidence resets the fight quietly at the next boundary (hard limit 45 s). After a K.O. the reset waits at least 1.2 s for a beat, bar or phrase (8 s at most); nothing attacks while it resets.
- Pause and silence accrue nothing. Everything is per instance and cleared by any discontinuity.

### Controls

Design > Combat: **Pattern** (six ids), **Pattern Change** (off), **Trigger** (`bar4`, shown only while Pattern Change is on; the eleven canonical triggers), Beam Width, Projectile Amount. **Auto Performance** (off; `withCinema2MoodDrives` with the shared tags) now drives intensity, motion, glow, beam width and impact strength from the mood and quiets them in silence, scaled by Music Reactivity; the catalog's coverage step drives the remaining numeric controls. Exempt: Music Reactivity (user-owned), Player Scale and Boss Scale (the sockets and the beam are placed from them) and Projectile Amount (a diamond count). With Auto Performance off the scene stays reactive. Manifest revision **4**; ids unchanged; `audio.transport` added as an optional capability.

### Files added or changed

`modules/finalBoss/FinalBossPatterns.ts`, `FinalBossPerformance.ts`, `FinalBossProgression.ts` (new); `FinalBossAudio.ts` (pattern-aware coordinator, boundary-aware reset), `FinalBossEncounter.ts` (stance, damage floor), `FinalBossDomain.ts` (six patterns); `Cinema2FinalBossNativeModule.ts` (authority, progression, trace); `Cinema2FinalBossPreset.ts`, `Cinema2AutoCoverageExemptions.ts`; tests `Cinema2FinalBossPatterns`, `Cinema2FinalBossProgression`, `Cinema2FinalBossAutoPerformance`; the test harness gained a mood conductor, edit revisions, any tempo and `finalBossScore`.

### Limits and starting values

- **Synthetic evidence only.** All music evidence is explicit fixture frames through the real choreography; no real track has been played. How often real detectors publish phrase and bar events, and so how soon the finish gate opens on a real song, is not observed.
- The numbers (gaps, stage edges, 32-beat cycle, 6 s window, 30 s timeout, rest threshold) are starting values tuned on fixtures at 70, 120, 140, 150 and 156 BPM. With a phrase every 16 beats the first K.O. falls after about 32 beats.
- The shared mood's pattern choice and the build/drop overrides are the existing helpers' own timing.
- There was no HUD, health bar or typography in this phase (they arrived in Phase 5).

## Phase 3: music and transport wiring

Real musical events now drive the Phase 2 encounter, and continuous music values restyle the scene. **Nothing in FINAL BOSS analyzes audio.** The shared Audio Intelligence frame is resolved by the engine's own choreography (`Cinema2FinalBossChoreography.ts`); the module reads no `frame.audio` field except to guard the transport (identity, level) and never writes a shared runtime object.

### How an event reaches the fight

1. **Choreography routes (one rule per event, `once-per-event`).** Kick, snare, transient, beat, downbeat, bar, phrase, section change and drop each `spawn` an action on the one hidden trigger parameter `final-boss-combat-intent` (`persistence: runtime-only`, `exposure: hidden`). The payload is `{ kind }`. Kick, snare, transient and the grid events carry a `not-silent` condition. All music capabilities are **optional**, so the scene compiles and renders neutral with no source.
2. **Action binding.** The trigger is bound to the module action `queueCombatIntent`. The runtime delivers the action to the module synchronously, before that frame's `update`, and only while the module is active. `handleAction` validates the payload (`parseFinalBossIntent`), stamps it with the module's transport epoch and queues it (16 entries, 128 ids remembered, a repeated event id is accepted once).
3. **Drain in `update`.** The module drains the queue with the current epoch (an intent from before a reset is dropped), skips intents suppressed by the transport guard, applies Music Reactivity, BPM Sync and silence, asks `FinalBossMusicCoordinator` what the intent does and passes the resulting typed commands to `FinalBossEncounter.advance` with the host's capped frame delta. Every decision is logged (id, kind, outcome, reason, simulation time, commands).
4. **Continuous values** are written by `replace` rules into nine hidden module parameters (`bass`, `mid`, `high`, `energy`, `flux`, `build`, `directorIntensity`, `directorBuild`, `directorImpact`), read and clamped by `readFinalBossSignals`, scaled by Music Reactivity, and combined with the authored controls by `applyFinalBossLook` (bass widens the beam, high and mid light the background, energy and flux brighten the glow, director intensity lifts brightness, director impact adds a little shake, build or director build charge the boss). They cannot change HP, phase or any command.

### What each intent does (Pattern: Lock-On, the only pattern)

| Event | Result |
|---|---|
| Kick | Player beam, then the volley (diamond count follows Projectile Amount), alternating. Once the armor is critical (HP 25 or less) a kick is the finisher. At least 0.3 s between attacks. |
| Snare | Boss counter when idle (0.5 s gap); only a cosmetic accent when an attack is already running. |
| Transient | Sparks only. |
| Beat | Idle bob nudge (grid event). |
| Downbeat | Platform pulse, charge preparation when idle (grid event). |
| Bar, phrase | Accent and a counter in the diagnostics (grid events). |
| Section change | Charge build and accent. |
| Drop | Critical (the finisher when the armor is critical). At least 1 s between drops. |

Rhythm accents never deal damage. After the defeat hold (1.2 s) the encounter resets itself so the fight lasts as long as the music. **These numbers and the auto reset are Phase 3 starting values**; Phase 4 owns the real attack policy, progression and Pattern Change.

### Transport guard

`FinalBossTransportGuard` follows the LIL BOY identity rules. A change in context generation, track, audio source, publisher, discontinuity generation, analysis revision or timeline revision, a source appearing or disappearing, a step back of more than 35 ms or a forward jump of more than max(1 s, 6 frames) is a **reset**: fresh encounter, new epoch, empty queue and coordinator. Pause holds the pose, HP and effect clocks (rendering stays live) and discards events that arrive; on resume the events already on screen are suppressed so no ghost attack follows. Silence (no level, or the mood silence gate) settles the arena and accepts no attack; the encounter keeps animating. With no source, or when the host is not animating, the arena is neutral.

**MVP seek behavior (deliberate):** after any seek or track change the battle restarts at the new musical position with a fresh boss. History is never replayed.

### Controls added or changed

- **Music Reactivity** (Master Controls, 0.75): scales every continuous value and decides whether events attack at all (zero ignores them, logged).
- **BPM Sync**: no longer reserved. It gates the grid events (beat, downbeat, bar, phrase) and decides whether the fans follow the shared `Cinema2BeatClock`; it never invents a grid. **Auto Performance** was still reserved here and is connected in Phase 4.
- **Pattern** (Design, Combat): Lock-On was the only option in Phase 3; Phase 4 adds the other five.
- **Beam Width, Projectile Amount** moved to Design / Combat. The Phase 1 **Preview Move** and **Preview Combat** are no longer shown: they are hidden parameters (`previewMove`, `previewCombat`, default off) kept as a development fixture. With no source and the switch off the arena is neutral and static; a live source always wins over the preview.
- Manifest revision is **3**. Existing parameter ids are unchanged.

### Files added in Phase 3

| File | Responsibility |
|---|---|
| `presets/Cinema2FinalBossChoreography.ts` | Event and continuous routes, optional music capabilities, channel defaults. |
| `modules/finalBoss/FinalBossAudio.ts` | Intent parsing, signal sanitizing and look, the intent queue, the attack coordinator. |
| `modules/finalBoss/FinalBossTransport.ts` | The transport guard and identity. |
| `src/test/support/Cinema2FinalBossHarness.ts` | Real preset + choreography + module driven by explicit synthetic upstream frames (test fixture only). |
| `__tests__/Cinema2FinalBossAudio.test.ts`, `Cinema2FinalBossTransport.test.ts` | Payloads, signals, queue, coordinator, choreography routing, Music Reactivity, BPM Sync, frame-rate equivalence; guard modes and module lifecycle (pause, resume, seek, track change, context restore, silence, source removal, dispose). |

### Deviations and limits

- No real track has been played through this scene. All music evidence uses explicit synthetic upstream frames and the real choreography; behavior on a real song, including how often the shared detectors publish each event, is **not yet observed**.
- Phase 3's plan mentions the motion-safety guard: it does not apply here (no flashing or strobing element exists; glow and shake are bounded and decaying).
- A kick published on the same frame as a reset, seek or track change is dropped, not queued.
- The browser run is SwiftShader with a virtual 100 ms clock, not a hardware GPU at 60 FPS.

## Phase 2: the deterministic encounter

The picture is drawn from an **encounter model**. Phase 1's pure pose sampler is gone; `FinalBossPreview.ts` is only a scripted list of synthetic commands behind the (now hidden) Preview Combat switch. The encounter itself reads no audio, transport or choreography (Phase 3 feeds it commands from outside), and nothing calls `Math.random()`.

### Model

`FinalBossEncounter` owns all combat state, takes typed commands plus elapsed seconds and returns a snapshot. The render provider only reads the snapshot's pose and sockets and never mutates anything.

- **Time.** Fixed 1/120 s substeps, counted as whole integers, so the same commands give the same state at 30, 60 or 120 FPS and with irregular deltas. Durations are quantized to a substep (the beam's 120 ms charge is 125 ms). A single delta above 0.25 s is a *stall*: transient combat (attacks, shards, rings, queue) is cleared, HP and combo are kept, and the clock holds, so a hidden tab cannot unleash missed attacks.
- **Commands.** `{ id, kind, atSec, strength?, target?, socket?, generation? }`; kinds `charge`, `player-beam`, `player-projectile`, `boss-counter`, `critical`, `finisher`, `reset`. A repeated id is ignored (the last 64 ids are remembered). A command whose `generation` is older than the epoch (bumped by every reset) is rejected as stale. `atSec` in the past means now.
- **Priority.** reset > finisher > critical > beam > projectile > counter > cosmetic accent (`charge`). One major attack runs at a time; while it runs, at most one other major intent is kept (the best by priority, then time, then arrival), and any intent still blocked 250 ms after it was due is dropped. The queue holds 8; when full the lowest priority entry makes room for a higher one. A finisher is refused unless the armor is critical (HP 25 or less).
- **State.** `epoch`, `simTime`, `encounterId`, `phase` (ready, charging, attacking, impact, recovery, defeated, resetting), `bossHp` 0–100, `armorStage` (full above 66, exposed 26–66, critical at 25 or less), `combo`, `charge`, `activeAttack`, pooled projectiles, particles and rings, the queue, `lastImpactId`. Transient: never written to a preset.
- **Damage.** Applied by the strike, once per attack or diamond identity: beam 8, volley diamond 4 (one to three diamonds, at most 12 per volley), critical 16, finisher the remaining HP, counter 0. Combo goes up with every landed strike and breaks after 2 simulated seconds without one, or on reset. A counter hits the player's shield, never the boss, and changes neither HP nor combo.
- **Timing (seconds).** Beam 0.12 / 0.10 / 0.25 (charge / strike / recovery); volley 0.06 charge, diamonds 60 ms apart travelling 0.16–0.30 (seeded), 0.08 / 0.20; counter 0.16 / 0.10 / 0.20; critical 0.10 / 0.14 / 0.35; finisher 0.15 / 0.20 then defeated. A reset puts everything back (including the seeded random stream) and blocks attacks for a 0.15 s `resetting` settle.
- **Collision.** Diamonds follow the renderer's smooth-stepped route with a lane bow. Each substep tests the whole segment it travelled against a circle of 60 art units around the boss core (scaled by Boss Scale), so a long step cannot tunnel.
- **Sockets.** `finalBossSockets` gives the nozzle, shield, boss core, beam end and counter origin from Player Scale, Boss Scale, hop, bob and recoil. The shader's anchors are generated from the same constants, and the nozzle and shield are uploaded as uniforms, so a beam starts where the cannon is drawn.
- **Caps.** 12 live projectiles, 48 particles, 4 rings, 8 queued commands, one beam; pools are preallocated and reuse the cosmetic closest to the end of its life. The impact queue holds 16 confirmed impacts until the presentation reads them (Phase 5). The renderer draws six diamond lanes, the newest ring on each target and all 48 shards (packed into twelve `mat4` uniforms).
- **Armor stages in the picture.** Exposed breaks two plates away and cracks the hull; critical breaks four away, adds cracks and burns hotter; defeat darkens the hull, fades the core, drifts all plates a bounded distance and bursts shards.

### Scripts (Preview Move)

With the hidden Preview Combat switch on (and no music source), the module builds an encounter and a `FinalBossPreviewDriver` that hands out commands from the script as simulation time passes. Full Cycle (14 s): beam, volley, beam, counter, critical, volley, beam, critical, counter, critical, finisher, reset: three beams (24), three criticals (48) and two volleys (8–24) always leave 4–20 HP, so the finisher is authorized for any Projectile Amount. The isolated moves repeat one mechanic and send a reset afterwards so the boss never runs out. **Critical Impact** (value `impact`) replaces the old Impact pose, and a new **Defeat** option (value `defeat`) runs five criticals, the finisher, the hold and the reset. Changing the move or turning Preview Combat off and on builds a fresh encounter. With the switch off the arena is the neutral composition and nothing is simulated.

Manifest revision is **2**: Preview Move gained Defeat, Projectile Amount is one to three diamonds, and the descriptions changed. Parameter ids are unchanged.

## Phase 1: what exists

- Preset `drmvyz.cinema2.final-boss` ("FINAL BOSS"), module type `final-boss-native`, module instance `final-boss-arena`. Registered in `Cinema2FirstPartyPresetCatalog.ts` with role `reference`, so it appears in the normal preset selector. It stays `reference` until the owner has accepted the production captures (Phase 6).
- One fullscreen provider on the shared native WebGL2 path, in a normalized-screen group with the layer's depth disabled. The scene is signed-distance shapes in a single fragment shader. There are no media slots, external assets, second canvas or context, own animation-frame loop or timers.
- A **960 × 540 logical artboard**, fitted to the output with a uniform scale and centered. The rest of the output is a flat dark extension, so a narrow or portrait output letterboxes and never stretches or crops the arena. The shader authors its shapes on the 1600 × 900 grid of the approved reference renderings and converts once (`FINAL_BOSS_ART_UNITS_PER_LOGICAL`), so a coordinate can be compared directly with the reference pictures.
- A scripted preview battle (Phase 2, below), clearly labelled preview-only in the control descriptions. It never reads audio, and it runs with no track, a paused track or a playing one.

### Files

| File | Responsibility |
|---|---|
| `modules/Cinema2FinalBossNativeModule.ts` | Module definition: validates its parameters, owns the encounter, the intent queue, the transport guard and the development preview driver, provides the fullscreen render provider, `inspect()` diagnostics, disposes. |
| `modules/finalBoss/FinalBossDomain.ts` | Palette, control ranges and defaults, clamps, artboard fit, the shared render pose. |
| `modules/finalBoss/FinalBossCombat.ts` | Attack descriptors, sockets, trajectories, swept collision, armor stages, seeded random, capped pools. |
| `modules/finalBoss/FinalBossEncounter.ts` | The encounter state machine: commands, priority, damage, recovery, reset, snapshot. |
| `modules/finalBoss/FinalBossPreview.ts` | The scripted preview commands (`FinalBossPreviewDriver`). It simulates nothing. |
| `modules/finalBoss/FinalBossRenderer.ts` | The fragment shader and the uniform upload. |
| `presets/Cinema2FinalBossPreset.ts` | The manifest: stable `final-boss-*` parameter ids, bindings, scene, layer. |
| `presets/Cinema2AutoCoverageExemptions.ts` | Keeps the shared Auto Performance coverage off the FINAL BOSS controls until the musical phases. |
| `__tests__/Cinema2FinalBossPreset.test.ts` | Manifest, bindings, groups, defaults. |
| `__tests__/Cinema2FinalBossCombat.test.ts`, `Cinema2FinalBossEncounter.test.ts`, `Cinema2FinalBossPreview.test.ts` | Rules, sockets, collision, pools; the encounter (timing, damage once, priority, stale intents, frame-rate equivalence, stalls, reset); scripts and controls. |
| `src/test/browser/cinema2-final-boss.html`, `Cinema2FinalBossBrowserHarness.ts`, `scripts/run-cinema2-final-boss-browser.mjs` | Native browser run: exact-time captures, controls, aspect fit, lifecycle (`npm run test:e2e:cinema2-final-boss`). |
| `public/preset-artwork/drmvyz.cinema2.final-boss.webp` | Catalog thumbnail, captured from the native render. |

### Controls

*This table is the Phase 1 state. Phase 3 (above) added Music Reactivity, moved Beam Width and Projectile Amount to Design / Combat, hid Preview Combat and Preview Move, and un-reserved BPM Sync.* All four standard Design parent groups are used. Design controls sit in nested groups, as in every other first-party preset. Parameter ids are prefixed `final-boss-` and stay stable through the later phases.

| Parent group | Nested group | Control (default) | Visible effect |
|---|---|---|---|
| Master Controls | Playback | Master Intensity (0.75) | Scales accent, beam, pillar-light and glow brightness. The characters stay readable at zero. |
| | | Motion (0.65) | Scales bob, hop, recoil, armor rotation, impact kick, the fans and the screen shake. Zero holds the baseline pose. |
| | | Preview Combat (on) | Plays the scripted battle. Off is the neutral, static composition. |
| | | BPM Sync (on), Auto Performance (off) | Standard permissions, stored but **reserved**: no effect yet. Always last, in this order. |
| Design | Characters | Player Scale (1.0, 0.75–1.25), Boss Scale (1.0, 0.75–1.2) | Independent sizes. Sockets and beam follow. |
| | Arena | Platform Detail (0.65), Background Detail (0.35) | Platform seams, braces and indicators; tower windows, lines and heat above the lava line. |
| | Preview | Preview Move (Full Cycle), Beam Width (0.45), Projectile Amount (0.4) | Which script plays; beam thickness; one to three diamonds per volley. Temporary: may be hidden or migrated in Phase 3. |
| Effects | Impact | Glow (0.25), Impact Strength (0.35), Screen Shake (0.1) | Local glows; impact ring and shards; bounded decaying arena offset. |
| | Finish | Scanlines (0.08) | Faint scanlines. No strobe or flash anywhere. |
| Palette | Colors | Background, Panel, Player, Boss, Platform, Impact | Each recolors its shape family; shades are derived. |

Preview Move has more options than the plan lists: **Full Cycle** (the default), Idle, Beam, Projectile, Counter, Critical Impact and Defeat.

### The Phase 1 placeholder loop (replaced in Phase 2)

| Time (s) | What shows |
|---|---|
| 0 – 0.8 | Idle: robot bob, slow alternating armor-plate rotation. |
| 0.8 – 1.2 | Charge: muzzle ring and nozzle brighten. |
| 1.2 – 1.45 | Beam from the nozzle to the boss core. |
| 1.45 – 1.9 | Recoil, boss armor kick, expanding impact ring and shards, pillar lights flare. |
| 1.9 – 2.6 | Settle. |
| 2.6 – 3.2 | Diamonds (1–6, three by default) fly to the core. |
| 2.95 – 3.8 | Counter: the core opens, a red beam hits the robot's shield, the robot recoils and hops. |
| 3.8 – 4 | Return to baseline. |

The idle motion periods all divide the four seconds, so the loop repeats without a seam.

### Deviations from the plan text

- The **art follows the owner's nine reference renderings**, not the plan's written description: a pointy-top hexagon with six nested bands and six orbiting armor plates (not a pentagon with a triangular face), a city skyline with scaffolding, three fans, three lit pillars, a lava line and two platforms. Characters and sockets use the renderings' positions and proportions (robot about 5% of the width, boss about 19%), which are smaller than the plan's coordinates.
- Faint two-tone side faces on the towers, poles and pillars come from the reference renderings. They are flat blocks, not shading.
- The demo clock advances on the host frame **timestamp**, not on `frame.elapsedTimeSec`, because the runtime holds `elapsedTimeSec` still while no track is playing, and the preview must move with no track.
- `Auto Performance` is a reserved permission, so every numeric control is listed in the Auto Performance coverage exemptions. Phase 4 authored the music drives and removed those entries; only four exemptions remain (see Phase 4).

### What remains placeholder

(Phase 1 state, superseded by Phases 2 to 4.) The battle was scripted and synthetic. Still absent: HUD, health bar and impact typography (Phase 5). Auto Performance is connected in Phase 4.

## Verification

```
npx vitest run src/components/vyzualz/cinema2/__tests__/Cinema2FinalBossPreset.test.ts \
  src/components/vyzualz/cinema2/__tests__/Cinema2FinalBossPatterns.test.ts \
  src/components/vyzualz/cinema2/__tests__/Cinema2FinalBossProgression.test.ts \
  src/components/vyzualz/cinema2/__tests__/Cinema2FinalBossAutoPerformance.test.ts \
  src/components/vyzualz/cinema2/__tests__/Cinema2FinalBossAudio.test.ts \
  src/components/vyzualz/cinema2/__tests__/Cinema2FinalBossTransport.test.ts \
  src/components/vyzualz/cinema2/__tests__/Cinema2FinalBossPreview.test.ts \
  src/components/vyzualz/cinema2/__tests__/Cinema2FinalBossCombat.test.ts \
  src/components/vyzualz/cinema2/__tests__/Cinema2FinalBossEncounter.test.ts \
  src/components/vyzualz/cinema2/__tests__/Cinema2MasterControlOrder.test.ts
npm run test:e2e:cinema2-final-boss   # writes captures to artifacts/cinema2-final-boss/
```

The browser run drives the real `Cinema2Runtime` with a virtual clock. Phase 5 adds section 1b (idle, beam, projectile, counter, critical and K.O. at 1920 x 1080, 1280 x 720 and 540 x 960: `p5-<size>-<state>.png`, the HUD title and the K.O. lettering checked against the same state without them, and the HUD held still under a full punch), a control pair for each new control, and section 6d (a synthetic 120 BPM groove through the real choreography to an actual K.O. and reset: `p5-track-progression.png`, `p5-track-ko.png`, `p5-track-reset.png`, `p5-track-trace.json`). Phase 4 adds section 6c (intro, build, drop, the six manual patterns, Pattern Change; `pattern-trace.json`). Phase 3 added a music section (6b): explicit synthetic upstream frames publish a kick, snare, drop, beat, downbeat, transient, bar and phrase, then pause, silence, Music Reactivity 0, a seek, a track change and source removal, asserting through `inspect()` that each intent was accepted, made cosmetic or ignored, and writing `music-intents.json` (ids, outcomes, simulation times) next to the captures. The development preview is switched off and on to start a fresh encounter, so a capture at N seconds is the encounter at N simulated seconds. It captures the Full Cycle at the charge, beam, ring, diamonds, counter, critical, exposed-armor, critical-armor, finisher-collapse, defeat-hold and reset moments, the Defeat script, each isolated move, 1280 × 720, 4:3, ultrawide and portrait fits, and the Design tab at 1920 × 1080. It checks that the captures differ, the armor stages and the defeat visibly differ, the neutral composition is static, Motion 0 holds the body, every control changes the picture (the same simulated time, one control changed), the reserved permissions change nothing, switching away and back keeps the settings, and no GPU lease is left after dispose. It uses SwiftShader, not a hardware GPU. The encounter's exact reset and frame-rate equivalence are proven by the unit tests, not by pixels (the background fans keep turning across a reset).
