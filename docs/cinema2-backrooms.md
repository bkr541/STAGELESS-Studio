# BACKROOMS

Cinema scene `drmvyz.cinema2.backrooms` uses the supplied Backrooms VR environment by carlcapu9. The hero is the original maze, carpet, ceiling panels, furniture and exit signs, seen from inside the rooms. Dark negative space surrounds moving, localized fluorescent pools. No global fill or studio environment is permitted. Source textures include baked shading; their detail is retained, with unlit/emissive material behavior replaced by physical light response.

## Geometry and camera

Right-handed world coordinates, Y up, metres. Preserve the source root's Z-up conversion and every original triangle, UV and object transform. Source bounds are approximately X -75..7, Y -1.3..2.9, Z -5.1..15.5. Fixture positions come from the source fluorescent diffuser quads. The shared camera automatically walks a closed route from approximately (-52.75,1.5,11.75) through connected rooms and the eastern hallway. Its constant-speed spline uses forward anticipation, smooth turns and restrained walking head motion. FOV 68°, near .06, far 90. Landscape, square and portrait use the shared projection. The floor remains original carpet, without a replacement reflective stage.

Automatic wandering is the only navigation mode. Walking Speed changes pace and Head Movement controls vertical bob; neither requires user steering. Camera Motion off, Camera Amount zero, Walking Speed zero and transport pause hold the POV. Idle wandering works without a music source. Seeking or changing tracks retains route progress while resetting musical envelopes; scene re-entry starts a fresh tour. BPM Sync governs fixture programs; walking remains at a deliberate human pace independent of BPM.

Horizontal head turns are limited to 100°/second through the shared camera's optional `yawRateLimitDegreesPerSecond` capability, including at route turnarounds. The final clamped camera position is used when resolving the heading, so position safety correction cannot introduce a sudden look-direction reversal. Other scenes retain their existing behavior unless they opt into this limit.

`node scripts/cinema2-assets/build-backrooms-route.mjs` regenerates `BackroomsRoute.generated.json` from both shipped high-tier GLBs. It rasterizes source carpet and height-clipped wall/furniture triangles on a 0.25m grid, inflates obstacles by 0.38m, and builds a clearance-weighted closed tour through 54 interior waypoints. Dense spline knots limit corner overshoot. The source contains disconnected floor regions, notably the western furnished room behind a continuous partition. The tour stays in the spawn's connected component; it does not cross walls or teleport into sealed rooms. Covering those rooms continuously would require changes to the source architecture.

## Native pattern library

| Pattern | Spatial vocabulary |
|---|---|
| Last Light | Two fluorescent survivors breathe slowly in darkness. |
| Corridor Chase | A narrow packet travels along the room's fixture order. |
| Cross Current | Alternating fixture banks exchange light in opposing waves. |
| Fault Line | Deterministic irregular fixture failures, with high-frequency detail kept low. |
| Closing In | Pools retreat toward the camera during a build. |
| Emergency Run | Red emergency packets race through alternate fixtures. |
| Cold Search | A blue search pool scans side to side through the room. |
| Breach | Staggered bright fluorescent islands on a drop, never a whole-room flood. |

Idle uses slow authored motion. Playback adds energy-dependent pool reach, bass footprint, kick fluorescent pulses, snare red accents, high-band fixture detail, vocal density restraint, build contraction and drop expansion. Visual Director supplies build/impact significance only. All musical facts and events come from shared Audio Intelligence; no local analysis or musical detector exists.

## Authority and visible-output map

| Property / controls | Manual base and visible output | Audio / Creative Designer | Manual edit |
|---|---|---|---|
| Auto Performance | Off by default; grants mood drives, shared numeric-control coverage and temporary patterns | Shared Mood Conductor and pattern policy | Always editable |
| BPM Sync | On; fixture traversal uses shared timing when Audio Dock Sync is on; off uses authored 90 BPM, keeping audio response. Walking pace remains independent | Shared beat clock only | Always editable |
| Master Intensity | .72, all emitters and spill; zero is blackout, including under shared numeric-control coverage | Baseline-relative shared numeric-control coverage plus bounded rhythmic reactions; final master is clamped 0..1 | Locked during Auto Performance |
| Music Reactivity | .75; strength of audio and mood contributions, zero removes both | Strength control only | Locked during Auto Performance |
| Pattern / Pattern Change / Trigger | Last Light / Off / Every 4 Bars; eight programs and exact 11 shared triggers | Effective policy from shared resolver; base advances only on new events; build Closing In and drop Breach are temporary (8 beats) | Locked during Auto Performance; otherwise immediate manual base, change stays on, held event suppressed |
| Animation Rate | 1, .25..2; traversal speed | Mood momentum ×1..1.35 | Locked during Auto Performance |
| Coverage | .42, 0..1; limits illuminated fixture count | Vocals reduce density; mood activity ×1..1.45 | Locked during Auto Performance; zero stays off |
| Light Reach | .55, 0..1; finite pool distance | Bass expands footprint; mood tension ×1..1.2 | Locked during Auto Performance; zero disables spill |
| Camera Motion / Amount | On / .5, 0..1; shared automatic walking and restrained sway | Shared camera traversal and bounded numeric-control coverage; no scene-local camera | Locked during Auto Performance; off/zero hard permission |
| Walking Speed | 1, 0..1.6; automatic walking pace | Shared camera speed with bounded numeric-control coverage | Locked during Auto Performance; zero holds position |
| Head Movement | .2, 0..1; vertical walking bob | User-owned comfort setting, exempt from automatic modulation | Always editable |
| Light Spill | .65, 0..1; localized, shadowed fixture illumination | Mood shock ×1..1.3; zero stays off | Locked during Auto Performance |
| Bloom | .28, 0..1; fluorescent halos | Mood peak ×1..1.4 | Locked during Auto Performance; zero stays off |
| Cinematic Finish | .65, 0..1; dark vignette and restrained grain | Shared numeric-control coverage | Locked during Auto Performance |
| Background / Fluorescent / Emergency / Cold Search | Black / sickly warm white / red / cold blue; Background tints room surfaces as well as the clear color, and the other roles tint independent emitter programs | No automatic recoloring | Always editable |

Silence comes exclusively from the shared Mood Conductor and quiets the show and pattern progression. Beat accents carry `not-silent`; drops are ungated. Saved values are never rewritten. Auto Performance off is equivalent to no mood frame. Shared Inspector locking, live markers and policy readouts apply through manifest tags. Pattern transitions use 400ms shared-authority crossfades; manual selections are immediate. Pause holds motion and envelopes; seek, loop, track/analysis changes reset volatile state. Re-entry creates fresh state and releases leases.

## Implementation and assets

The native module authors content through `Cinema2ThreeSceneBridge`, the shared asset cache, shared camera, render graph, HDR bloom and cinematic finish. Six source-mounted spotlight slots with finite local bounce provide localized pools; only the three strongest nearby pools cast shadows, through the bridge's existing preparation hook. Fixture selection follows the final camera, favors its viewing direction and rejects lights occluded by source walls, doors or furniture. Diffusers are split from original triangles into independently addressed meshes, without changing their location or shape. Original windows and exit signs cannot retain uncontrolled baked emission.

The model is partitioned into two material sets to stay within existing per-asset GPU budgets. High retains original texture dimensions and lossless texels; medium 768px and low 512px are intentional device tiers. Geometry is never simplified. Source remains in the user-supplied Downloads file, with SHA-256 and restoration command recorded in preparation.json. Runtime requires no original source. Run `node scripts/cinema2-assets/prepare-backrooms.mjs /absolute/path/backrooms_vr.glb` to regenerate. The embedded CC BY 4.0 attribution is shipped in the asset manifest and attributions.json.

## Acceptance

Focused unit tests cover compilation, pattern uniqueness, source fidelity, mood bounds, authority and transport. The production browser harness exercises the actual runtime and Inspector with deterministic shared Audio Intelligence. Captures and results belong in ignored `artifacts/backrooms/`. Human review of the finished motion and musical feel remains a separate acceptance step; do not infer approval from automated metrics.

The Cinema installer asset allowance increases from 270 to 276 MiB to accommodate this new scene (274.14 MiB total Cinema assets); no existing assets or visual quality were reduced. Shared catalog numeric-control coverage also drives Master Intensity, Camera Amount and Cinematic Finish. Music Reactivity is explicitly exempt so the musical gain never modulates itself. Zero-valued permissions remain off.

Lossless Meshopt compression preserves all vertex attributes and every oriented triangle (the codec may cyclically rotate the three indices of a triangle). The repository allowance moves from 700 to 704 MiB for the resulting 25.75 MiB of new runtime content. No test media or original-source copies are added.

## Initial implementation handoff (superseded camera behavior)

- Registered as a first-party Cinema scene with catalog artwork. The authored corridor view performs a 14-fixture chamber bank; the rest of the supplied environment remains present and unlit. Camera movement is restrained within that corridor, not a free-flight tour.
- 54 focused unit checks passed: six BACKROOMS tests, three catalog coverage tests and 45 shared pattern/controller/policy tests. Focused ESLint passed. The final production-canvas run passed 12 checks with no browser, module, effect or render failures. High and low quality compressed-asset loads were separately checked. Medium assets passed integrity/budget checks but were not separately GPU-reviewed.
- `npx vite build` produced the production bundle. The full `npm run build` gate remains blocked by pre-existing TypeScript errors in AcceleratorPerformance, Cinema2HoneyOrchestration, MosaicScene and Cinema2PresetBlueprintScenes. No BACKROOMS TypeScript diagnostics were reported. The broader numeric-coverage snapshot also has an existing MARQUEE mismatch (Camera Motion / Head Bob); it was reported without changing that scene.
- `npm run audit:assets -- --check` meets the updated 704 MiB repository budget (702.32 MiB measured) but fails on the pre-existing `scripts/cinema2-assets/sources/opendecks/Open_Decks_Master.svg` policy entry. No unrelated source was removed or allowlisted. Asset registration/integrity checks pass. Standard development export dry-run passes.
- Net runtime storage: **+27,006,442 bytes (25.75 MiB)** including all three model tiers and scene artwork. New test fixtures: **0 bytes**. New preserved original assets: **0 bytes**; the original remains at the supplied Downloads path. Lossless compression saved 3,718,464 bytes from the initial runtime preparation.
- Reproduce the canvas acceptance with a local Vite server at port 5189 and `node scripts/run-cinema2-backrooms-browser.mjs`. Evidence and logs are in ignored `artifacts/backrooms/`; model provenance and hashes are in `assets/cinema2/cinema2-backrooms-0/preparation.json`.
- No commit was requested or created. New runtime binaries are staged for audit/export inclusion; implementation and documentation remain uncommitted. Human review of timing, atmosphere and musical feel is still pending. Deterministic Audio Intelligence fixtures were used; a user-selected music track was not auditioned.

## Automatic wandering enhancement — December 15, 2026

- Replaced the stationary corridor rig with a roughly 228m closed tour through the spawn's connected environment. The generated route has 409 knots and 54 interior goals. Source geometry, materials and runtime model binaries are unchanged by this enhancement. Disconnected western rooms remain excluded; opening that part of the architecture is separate work.
- Added Walking Speed and Head Movement. Nearby unobstructed fixtures ahead of the camera replace the fixed corridor fixture bank. Original eight lighting patterns, selective darkness, palette roles, audio response and effects remain available.
- Focused Backrooms, shared camera runtime, camera tempo, PURITY traversal and Backrooms catalog coverage checks pass (40 checks across the focused runs). Full-route geometry validation checks actual final camera positions with at least 0.22m obstacle clearance at maximum manual pace/head movement, coverage of over 95% of accessible grid cells within 4m of the tour, seamless loop travel, bounded head turns, idle movement, motion permissions, pause/resume and track-position continuity. Affected-file TypeScript diagnostics and focused ESLint pass.
- The existing production browser harness passes all 12 checks. The dedicated walking harness verifies a complete idle loop, lighting across 13 fixture locations, readable rendered samples, playback pause/resume, seek continuity and resource teardown. Run `node scripts/run-cinema2-backrooms-walk-browser.mjs` with Vite on port 5189. Frames, contact sheet and report are in ignored `artifacts/backrooms/walk/`. Automated rendered checks do not imply user approval of motion or atmosphere.
- The broader camera motion suite has one unrelated Atmosphere Reference loop-distance failure (3.3379m versus a less-than-0.5m assertion). The exact same failure was reproduced against the unchanged HEAD camera runtime; it is not a Backrooms regression. The other 21 camera motion checks passed. No repository-wide build was repeated because the unrelated build blockers recorded above remain outside this work.
- Asset audit remains within the 704MiB budget (702.32MiB measured), with the same pre-existing `Open_Decks_Master.svg` policy violation. Net runtime binary storage change for this enhancement: **0 bytes**; the generated route adds **8,181 bytes** of source JSON. No original or runtime model was removed or re-encoded.
- Working changes remain uncommitted; no commit was requested. Existing unrelated Accelerator and melodic-audio work was preserved.
