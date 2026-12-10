# CINEMA 2.0 / FINAL BOSS

FINAL BOSS is a native 2D arcade scene in the Cinema Engine: a small cyan robot on a platform faces a hexagonal red boss with six armor plates, in a retro city-and-scaffolding arena. It is built in six phases. Each phase is implemented, tested, then stopped for owner approval.

| Phase | Scope | Status |
|---|---|---|
| 1 | Visual foundation and owner approval: art, standard controls, placeholder combat loop | Implemented, approved |
| 2 | Deterministic combat animation and encounter model | Implemented, approved |
| 3 | Shared audio intelligence and transport wiring | Implemented, awaiting owner approval |
| 4 | Patterns, musical progression and Auto Performance | Not started |
| 5 | HUD, impact typography and full arcade effects | Not started |
| 6 | Production hardening, release QA, keeper promotion | Not started |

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
- **BPM Sync**: no longer reserved. It gates the grid events (beat, downbeat, bar, phrase) and decides whether the fans follow the shared `Cinema2BeatClock`; it never invents a grid. **Auto Performance stays reserved** and is not connected.
- **Pattern** (Design, Combat): Lock-On is the only option.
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
- **Caps.** 12 live projectiles, 48 particles, 4 rings, 8 queued commands, one beam; pools are preallocated and reuse the cosmetic closest to the end of its life. 4 impact labels are reserved for a later phase. The renderer draws six diamond lanes, the newest ring on each target and all 48 shards (packed into twelve `mat4` uniforms).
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
- `Auto Performance` is a reserved permission, so every numeric control is listed in the Auto Performance coverage exemptions. Remove those entries when the music drives are authored (Phase 4).

### What remains placeholder

The battle is scripted and synthetic. There is no pattern, Pattern Change or Trigger routing, no musical timing, no `frame.audio`, no HUD, health bar or impact typography, and nothing persists but the visual settings. Auto Performance is still reserved (Phase 4).

## Verification

```
npx vitest run src/components/vyzualz/cinema2/__tests__/Cinema2FinalBossPreset.test.ts \
  src/components/vyzualz/cinema2/__tests__/Cinema2FinalBossAudio.test.ts \
  src/components/vyzualz/cinema2/__tests__/Cinema2FinalBossTransport.test.ts \
  src/components/vyzualz/cinema2/__tests__/Cinema2FinalBossPreview.test.ts \
  src/components/vyzualz/cinema2/__tests__/Cinema2FinalBossCombat.test.ts \
  src/components/vyzualz/cinema2/__tests__/Cinema2FinalBossEncounter.test.ts \
  src/components/vyzualz/cinema2/__tests__/Cinema2MasterControlOrder.test.ts
npm run test:e2e:cinema2-final-boss   # writes captures to artifacts/cinema2-final-boss/
```

The browser run drives the real `Cinema2Runtime` with a virtual clock. Phase 3 adds a music section (6b): explicit synthetic upstream frames publish a kick, snare, drop, beat, downbeat, transient, bar and phrase, then pause, silence, Music Reactivity 0, a seek, a track change and source removal, asserting through `inspect()` that each intent was accepted, made cosmetic or ignored, and writing `music-intents.json` (ids, outcomes, simulation times) next to the captures. The development preview is switched off and on to start a fresh encounter, so a capture at N seconds is the encounter at N simulated seconds. It captures the Full Cycle at the charge, beam, ring, diamonds, counter, critical, exposed-armor, critical-armor, finisher-collapse, defeat-hold and reset moments, the Defeat script, each isolated move, 1280 × 720, 4:3, ultrawide and portrait fits, and the Design tab at 1920 × 1080. It checks that the captures differ, the armor stages and the defeat visibly differ, the neutral composition is static, Motion 0 holds the body, every control changes the picture (the same simulated time, one control changed), the reserved permissions change nothing, switching away and back keeps the settings, and no GPU lease is left after dispose. It uses SwiftShader, not a hardware GPU. The encounter's exact reset and frame-rate equivalence are proven by the unit tests, not by pixels (the background fans keep turning across a reset).
