# CINEMA 2.0 / FINAL BOSS

FINAL BOSS is a native 2D arcade scene in the Cinema Engine: a small cyan robot on a platform faces a hexagonal red boss with six armor plates, in a retro city-and-scaffolding arena. It is built in six phases. Each phase is implemented, tested, then stopped for owner approval.

| Phase | Scope | Status |
|---|---|---|
| 1 | Visual foundation and owner approval: art, standard controls, placeholder combat loop | Implemented, approved |
| 2 | Deterministic combat animation and encounter model | Implemented, awaiting owner approval |
| 3 | Shared audio intelligence and transport wiring | Not started |
| 4 | Patterns, musical progression and Auto Performance | Not started |
| 5 | HUD, impact typography and full arcade effects | Not started |
| 6 | Production hardening, release QA, keeper promotion | Not started |

## Phase 2: the deterministic encounter

The picture is now drawn from an **encounter model**. Phase 1's pure pose sampler is gone; `FinalBossPreview.ts` is only a scripted list of synthetic commands behind the Preview Combat toggle. Nothing reads `frame.audio`, the transport, shared choreography or a trigger route, and nothing calls `Math.random()`.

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

Preview Combat on builds an encounter and a `FinalBossPreviewDriver` that hands out commands from the script as simulation time passes. Full Cycle (14 s): beam, volley, beam, counter, critical, volley, beam, critical, counter, critical, finisher, reset: three beams (24), three criticals (48) and two volleys (8–24) always leave 4–20 HP, so the finisher is authorized for any Projectile Amount. The isolated moves repeat one mechanic and send a reset afterwards so the boss never runs out. **Critical Impact** (value `impact`) replaces the old Impact pose, and a new **Defeat** option (value `defeat`) runs five criticals, the finisher, the hold and the reset. Changing the move or turning Preview Combat off and on builds a fresh encounter. Preview Combat off draws the neutral composition and simulates nothing.

Manifest revision is **2**: Preview Move gained Defeat, Projectile Amount is one to three diamonds, and the descriptions changed. Parameter ids are unchanged.

## Phase 1: what exists

- Preset `drmvyz.cinema2.final-boss` ("FINAL BOSS"), module type `final-boss-native`, module instance `final-boss-arena`. Registered in `Cinema2FirstPartyPresetCatalog.ts` with role `reference`, so it appears in the normal preset selector. It stays `reference` until the owner has accepted the production captures (Phase 6).
- One fullscreen provider on the shared native WebGL2 path, in a normalized-screen group with the layer's depth disabled. The scene is signed-distance shapes in a single fragment shader. There are no media slots, external assets, second canvas or context, own animation-frame loop or timers.
- A **960 × 540 logical artboard**, fitted to the output with a uniform scale and centered. The rest of the output is a flat dark extension, so a narrow or portrait output letterboxes and never stretches or crops the arena. The shader authors its shapes on the 1600 × 900 grid of the approved reference renderings and converts once (`FINAL_BOSS_ART_UNITS_PER_LOGICAL`), so a coordinate can be compared directly with the reference pictures.
- A scripted preview battle (Phase 2, below), clearly labelled preview-only in the control descriptions. It never reads audio, and it runs with no track, a paused track or a playing one.

### Files

| File | Responsibility |
|---|---|
| `modules/Cinema2FinalBossNativeModule.ts` | Module definition: validates its parameters, owns the encounter and the preview driver, advances them from the host frame timestamp, provides the fullscreen render provider, `inspect()` diagnostics, disposes. |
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

All four standard Design parent groups are used. Design controls sit in nested groups, as in every other first-party preset. Parameter ids are prefixed `final-boss-` and stay stable through the later phases.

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

The battle is scripted and synthetic. There is no pattern, Pattern Change or Trigger routing, no musical timing, no `frame.audio`, no HUD, health bar or impact typography, and nothing persists but the visual settings. Preview Combat, Preview Move, Beam Width and Projectile Amount are review controls. BPM Sync and Auto Performance are still reserved.

## Verification

```
npx vitest run src/components/vyzualz/cinema2/__tests__/Cinema2FinalBossPreset.test.ts \
  src/components/vyzualz/cinema2/__tests__/Cinema2FinalBossPreview.test.ts \
  src/components/vyzualz/cinema2/__tests__/Cinema2FinalBossCombat.test.ts \
  src/components/vyzualz/cinema2/__tests__/Cinema2FinalBossEncounter.test.ts \
  src/components/vyzualz/cinema2/__tests__/Cinema2MasterControlOrder.test.ts
npm run test:e2e:cinema2-final-boss   # writes captures to artifacts/cinema2-final-boss/
```

The browser run drives the real `Cinema2Runtime` with a virtual clock. Preview Combat is switched off and on to start a fresh encounter, so a capture at N seconds is the encounter at N simulated seconds. It captures the Full Cycle at the charge, beam, ring, diamonds, counter, critical, exposed-armor, critical-armor, finisher-collapse, defeat-hold and reset moments, the Defeat script, each isolated move, 1280 × 720, 4:3, ultrawide and portrait fits, and the Design tab at 1920 × 1080. It checks that the captures differ, the armor stages and the defeat visibly differ, the neutral composition is static, Motion 0 holds the body, every control changes the picture (the same simulated time, one control changed), the reserved permissions change nothing, switching away and back keeps the settings, and no GPU lease is left after dispose. It uses SwiftShader, not a hardware GPU. The encounter's exact reset and frame-rate equivalence are proven by the unit tests, not by pixels (the background fans keep turning across a reset).
