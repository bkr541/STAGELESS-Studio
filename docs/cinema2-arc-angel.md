# ARC ANGEL — original procedural Cinema 2.0 preset

## Visual and geometry specification

Rebuild specification (2026-11-30): replace the external Angel model with an original, code-authored celestial automaton. No model, texture, skeleton, animation track, or surface from the former Sketchfab source is used. The optional ignored original is preserved locally and is never required at build or runtime.

The hero is a dark articulated spine inside layered ivory armor, a faceted masked head, ten independently jointed arms (five mirrored pairs), two three-joint mechanical wings with overlapping tapered feather blades, a segmented floating halo, and suspended armored legs. Warm metallic inlays and emissive joints contrast with the ivory silhouette. Original armillary rings and the authored celestial sanctum supply depth around the new figure. The visual is an original geometric sculpture, not a recreation of the licensed model's geometry or animation.

World space is Y-up, centered on the sternum at the origin. The torso runs from y=-1.5 to 1.6, the head reaches y=2.8, and feet stop above the dais at y=-3.7. Shoulder pivots originate on the torso; elbows, wrists, wing spars, outer feathers, knees, and the neck rotate around their own parent-relative origins. Segment endpoints remain attached to their parent joints. Wings spread to approximately x=±5.2 and recede behind the arms; foreground arms and the face stay forward of the wing blades. Materials use real depth and PBR lighting, with no external textures or copied artwork.

The default camera is a close, shallow front orbit targeting the sternum, with a 43-degree lens around z=10.8. All six shared camera modes keep the figure as the subject instead of touring the room. Portrait aspect protection uses the shared camera runtime; near/far bounds exclude geometry intersections. The figure and its base pose are visible without music. Geometry is built once, shared between segments, and disposed on preset exit. Quality tiers reduce feather detail, particles, trails and physical lights without loading any external asset.

## Motion, patterns and Audio Intelligence

The twelve existing beat-space programs remain: Awakening opens the armor and wings slowly; Divine Orbit rolls the arm fan; Communion pairs hands inward; Ascension raises arms and wings; Revelation ripples the feathers outward; Eclipse folds the wings; Judgment thrusts the arms and opens the wing fan on impact; Transcendence holds an expanded silhouette; Procession staggers gestures; Incantation alternates left/right limbs; Cathedral holds a restrained ceremonial pose; Dissolution closes and relaxes the structure. Pattern weights crossfade all joint targets together, without snapping or a second motion clock.

All musical facts come from shared Audio Intelligence through existing choreography targets. Bass/sub add bounded wing lift and torso compression; kick adds a short arm thrust; snare adds alternating elbow/wrist accents and feather sweep; mids/highs articulate secondary wing blades; build contracts the limbs and charges the core; drop expands the arms and wings; vocals restrain travel and soften the silhouette. Each contribution is multiplied by the user's motion controls and Music Reactivity. Event lighting is separately bounded by Flash Accents. Silence releases musical accents while idle choreography continues. Pause holds the pose; source changes and seeks reset transient history.

BPM Sync defaults on and uses the shared beat clock, gated by Audio Dock sync. Sync off uses the shared clock's authored 90-BPM pace. Animation Rate scales the resulting beat-space motion. Lock Off holds the expanded rest pose and disables camera and joint movement; Reduced Motion bounds every articulated contribution. Zero Movement or Articulation leaves a stable, connected figure. The renderer never writes saved controls.

## Authority matrix

| Property | Manual control | Audio / director modulation | Auto Performance | Manual behavior |
| --- | --- | --- | --- | --- |
| Pattern / Pattern Change / Trigger | Twelve patterns; canonical eleven trigger events | Shared trigger identities; temporary build/drop pattern overrides | Shared Mood Conductor policy; saved values unchanged | Locked while Auto Performance is on; manual Pattern edit otherwise immediately establishes base and leaves Pattern Change unchanged |
| Arms / wings / body | Movement, Articulation, Arm Spread, Wing Spread, Wing Motion, Animation Blending, Secondary Motion, Levitation | Bounded bass, kick, snare, high, build, drop and vocal offsets around authored poses | Existing baseline-relative movement / spread drives | Locked while Auto Performance is on; zero values remain effective permissions |
| Camera | Six modes, Camera Motion / Amount / Speed | Shared build approach and drop release; shared camera safety and BPM | Shared camera runtime only | Locked while Auto Performance is on; Motion off / Lock Off disable travel |
| Model visibility / scale | Hard visibility permission and bounded uniform scale | None | None | Locked while Auto Performance is on |
| Ring / stage lights | Rotation, Density, Depth, reactor, fixtures, pillars, floor, conduits | Existing authored spatial programs and shared musical channels | Existing bounded mood drives | Locked while Auto Performance is on; zero/off remains effective |
| Trails / particles / impacts | Energy Trails, Particles, Impact Waves | Wrist positions, high/air energy, impacts | Existing bounded activity/shock drives | Locked while Auto Performance is on; invalidated on discontinuities |
| Bloom / fog / finish / reflection | Existing Effects controls | Shared HDR / depth effects; mood peak / tension drives | Baseline-relative and range-limited | Locked while Auto Performance is on |
| Palette | Background, Bronze Structure, Primary Energy, Secondary, Accent, Body Tint | None; every material reads its own role | Never replaces authored colors | Editable in all modes |

## Ownership and runtime

ARC ANGEL remains the same individual first-party system/reference preset and retains its stable preset/module IDs and saved control IDs. The native module builds original scene content through the shared `Cinema2ThreeSceneBridge`; the bridge owns rendering, camera, HDR, depth and environment lighting. Shared atmosphere, bloom and finish passes complete the image. The catalog no longer needs a development-only asset gate, and Vite no longer serves the former private GLB route. No new binary runtime assets, database migrations, analyzer, music clock, renderer or license exception are introduced.

The diagnostics report procedural provenance, joint/wing/feather counts and render readiness. The old source fingerprint test is replaced by geometry, articulation, ownership and production-render coverage. Original source files are not deleted or redistributed.

## Acceptance

Automated acceptance uses the real Cinema 2.0 runtime and deterministic Audio Intelligence fixtures. It checks visible hero geometry, distinct programs, camera framing, independent arm and wing movement, manual zero/visibility/safety controls, pause/seek/re-entry, shared timing and audio authority, portrait/wide output, resource disposal and absence of external model requests. Evidence stays under ignored `artifacts/`. Human review of composition, musicality and target-device recording/casting remains the final visual acceptance gate; automated pixel differences do not establish artistic approval.

### Recorded validation — 2026-11-30

- 15 focused checks passed: seven preset authoring, five original geometry / articulation / cleanup, and three Arc Angel Auto Performance coverage checks.
- Production-path browser acceptance passed on `ANGLE Metal Renderer: Apple M3 Pro`: visible hero, all twelve poses, nine geometry controls, six palette roles, shared musical events and triggers, pause/resume, Lock Off, seek, six close camera modes, Auto Performance, aspect ratios, re-entry and disposal. No GLB/GLTF model payload was requested; Vite's JavaScript URL-import wrappers for unrelated registered presets are excluded from the payload check.
- Vite production bundling passed. Full TypeScript checking remains blocked by two existing `effectiveGeometry` fixture errors in `src/features/models/state/modelEditorStore.test.ts` (lines 57 and 146); no Arc Angel TypeScript diagnostics were reported.
- Asset governance check passed at 515.72 MiB against the 650 MiB repository budget; standard development-export dry-run passed at 334.90 MiB. Binary runtime, binary test fixtures and preserved original assets each change by **0 bytes**. Source/documentation changes total approximately **+31.2 KiB** (including the runtime implementation, tests and this specification). The ignored former model is retained.
- Evidence: `artifacts/arc-angel-review/report.json`, twelve pattern captures, music/drop and aspect captures. Re-run with a local Vite server and `PLAYWRIGHT_BASE_URL=http://127.0.0.1:5173 node scripts/run-cinema2-arc-angel-browser.mjs`; on macOS set `ARC_ANGEL_HARDWARE=1` for the Metal GPU.
- Human artistic approval and end-to-end recording/casting review remain outstanding. No commit or publication was requested.

## Visual revision — sculptural anatomy and restrained lighting

The first procedural result was rejected for primitive-looking anatomy, identical comb-like feathers, and flat overlit gold. The revision replaces stacked torso plates with a continuous sculpted torso, shaped face beneath an open hood, tapered anatomical limbs and curved five-finger hands. A deeply folded hanging mantle supplies a coherent lower silhouette. Two swept wings carry overlapping primary and covert feather layers with curved shafts, unequal lengths and dark material separation. Small recessed seams and engraved metal details replace oversized glowing joints. Low-key bronze/stone materials, a warm key, cool rim, subdued architecture and localized emission establish depth. The existing arm/wing pivots, shared Audio Intelligence, pattern authority and close camera remain the runtime foundation. Visual acceptance requires inspecting the revised rendered sculpture before treating mechanical checks as completion.
