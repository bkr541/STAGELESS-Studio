# CINEMA 2.0 / FINAL BOSS

FINAL BOSS is a native 2D arcade scene in the Cinema Engine: a small cyan robot on a platform faces a hexagonal red boss with six armor plates, in a retro city-and-scaffolding arena. It is built in six phases. Each phase is implemented, tested, then stopped for owner approval.

| Phase | Scope | Status |
|---|---|---|
| 1 | Visual foundation and owner approval: art, standard controls, placeholder combat loop | Implemented, awaiting owner approval |
| 2 | Deterministic combat animation and encounter model | Not started |
| 3 | Shared audio intelligence and transport wiring | Not started |
| 4 | Patterns, musical progression and Auto Performance | Not started |
| 5 | HUD, impact typography and full arcade effects | Not started |
| 6 | Production hardening, release QA, keeper promotion | Not started |

## Phase 1: what exists

- Preset `drmvyz.cinema2.final-boss` ("FINAL BOSS"), module type `final-boss-native`, module instance `final-boss-arena`. Registered in `Cinema2FirstPartyPresetCatalog.ts` with role `reference`, so it appears in the normal preset selector. It stays `reference` until the owner has accepted the production captures (Phase 6).
- One fullscreen provider on the shared native WebGL2 path, in a normalized-screen group with the layer's depth disabled. The scene is signed-distance shapes in a single fragment shader. There are no media slots, external assets, second canvas or context, own animation-frame loop or timers.
- A **960 × 540 logical artboard**, fitted to the output with a uniform scale and centered. The rest of the output is a flat dark extension, so a narrow or portrait output letterboxes and never stretches or crops the arena. The shader authors its shapes on the 1600 × 900 grid of the approved reference renderings and converts once (`FINAL_BOSS_ART_UNITS_PER_LOGICAL`), so a coordinate can be compared directly with the reference pictures.
- A **four-second placeholder combat loop** (see below), clearly labelled preview-only in the control descriptions. It is a pure function of host time and the controls. It never reads audio, never keeps state between frames, and renders with no track, a paused track or a playing one.

### Files

| File | Responsibility |
|---|---|
| `modules/Cinema2FinalBossNativeModule.ts` | Module definition: validates its parameters, advances the demo clock from the host frame timestamp, provides the fullscreen render provider, disposes. |
| `modules/finalBoss/FinalBossDomain.ts` | Palette, control ranges and defaults, clamps, artboard fit. No encounter state. |
| `modules/finalBoss/FinalBossPreview.ts` | The pure demo sampler (`sampleFinalBossPreview`). No damage, queue, score or health. |
| `modules/finalBoss/FinalBossRenderer.ts` | The fragment shader and the uniform upload. |
| `presets/Cinema2FinalBossPreset.ts` | The manifest: stable `final-boss-*` parameter ids, bindings, scene, layer. |
| `presets/Cinema2AutoCoverageExemptions.ts` | Keeps the shared Auto Performance coverage off the FINAL BOSS controls until the musical phases. |
| `__tests__/Cinema2FinalBossPreset.test.ts`, `Cinema2FinalBossPreview.test.ts` | Manifest, bindings, groups, defaults; loop timeline, purity, bounds, artboard fit. |
| `src/test/browser/cinema2-final-boss.html`, `Cinema2FinalBossBrowserHarness.ts`, `scripts/run-cinema2-final-boss-browser.mjs` | Native browser run: exact-time captures, controls, aspect fit, lifecycle (`npm run test:e2e:cinema2-final-boss`). |
| `public/preset-artwork/drmvyz.cinema2.final-boss.webp` | Catalog thumbnail, captured from the native render. |

### Controls

All four standard Design parent groups are used. Design controls sit in nested groups, as in every other first-party preset. Parameter ids are prefixed `final-boss-` and stay stable through the later phases.

| Parent group | Nested group | Control (default) | Visible effect |
|---|---|---|---|
| Master Controls | Playback | Master Intensity (0.75) | Scales accent, beam, pillar-light and glow brightness. The characters stay readable at zero. |
| | | Motion (0.65) | Scales bob, hop, recoil, armor rotation, impact kick, the fans and the screen shake. Zero holds the baseline pose. |
| | | Preview Combat (on) | Plays the loop. Off is the neutral, static composition. |
| | | BPM Sync (on), Auto Performance (off) | Standard permissions, stored but **reserved**: no effect yet. Always last, in this order. |
| Design | Characters | Player Scale (1.0, 0.75–1.25), Boss Scale (1.0, 0.75–1.2) | Independent sizes. Sockets and beam follow. |
| | Arena | Platform Detail (0.65), Background Detail (0.35) | Platform seams, braces and indicators; tower windows, lines and heat above the lava line. |
| | Preview | Preview Move (Full Cycle), Beam Width (0.45), Projectile Amount (0.4) | Which move repeats; beam thickness; one to six diamonds. Temporary: may be hidden or migrated in Phase 3. |
| Effects | Impact | Glow (0.25), Impact Strength (0.35), Screen Shake (0.1) | Local glows; impact ring and shards; bounded decaying arena offset. |
| | Finish | Scanlines (0.08) | Faint scanlines. No strobe or flash anywhere. |
| Palette | Colors | Background, Panel, Player, Boss, Platform, Impact | Each recolors its shape family; shades are derived. |

Preview Move has one more option than the plan lists: **Full Cycle** (the default), which plays the whole four-second loop. Idle, Beam, Projectile, Counter and Impact each repeat that move alone.

### The placeholder loop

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

Everything about combat. There is no damage, health, combo, score, pattern, Pattern Change or Trigger, no musical timing, no `frame.audio`, no HUD or impact typography, and nothing persists but the visual settings. Preview Combat, Preview Move, Beam Width and Projectile Amount are review controls.

## Verification (Phase 1)

```
npx vitest run src/components/vyzualz/cinema2/__tests__/Cinema2FinalBossPreset.test.ts \
  src/components/vyzualz/cinema2/__tests__/Cinema2FinalBossPreview.test.ts \
  src/components/vyzualz/cinema2/__tests__/Cinema2MasterControlOrder.test.ts
npm run test:e2e:cinema2-final-boss   # writes captures to artifacts/cinema2-final-boss/
```

The browser run drives the real `Cinema2Runtime` with a virtual clock, captures the isolated Idle, Beam, Projectile, Counter and Impact poses at 1920 × 1080, the four cycle moments, 1280 × 720, 4:3, ultrawide and portrait fits, and the Design tab. It checks that each pose differs, the neutral composition is static, Motion 0 holds the baseline, every control changes the picture (two renders of the same demo time, one control changed), the reserved permissions change nothing, switching away and back keeps the settings, and no GPU lease is left after dispose. It uses SwiftShader, not a hardware GPU.
