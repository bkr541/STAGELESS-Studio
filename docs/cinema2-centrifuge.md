# CENTRIFUGE — authored specification and acceptance

CENTRIFUGE (`drmvyz.cinema2.centrifuge`) is a public, self-contained Cinema review preset, pending human visual/release approval before keeper promotion. No private catalog row, entitlement, user media, branding or remote model is used. The user's attached mint/white industrial gyroscope image is the visual reference; CONDUIT is the technical/PBR-quality reference only.

## Composition, geometry and ownership

Floor y=0; stator center (0,5.6,0), rotor assembly center (0,5.6,1.25); room width 18, height 11.4; stator outer radius 5.35. Three nested annular rotor bodies have outer/inner radii 4.69/4.05, 3.85/3.25 and 2.98/2.46, with axial depths 1.08, .94 and .82. The broader beveled sections and front staging give the rings the substantial physical depth requested in the OVERDRIVE comparison. A 16-blade turbine surrounds a solid 1.2-radius hub. Neutral opposing bearing axes alternate Y/X/Y; spin and tilt pivots are separate nodes. Radial sphere bounds protect ring-to-ring clearance even at combined tilts; yokes occupy the reserved gaps, with fitted collar contacts. Outer moving geometry remains above the floor. The stator, ribbed pylons, raised circular floor plinth, segmented white/mint windows, recessed channels, fasteners and bevel highlights provide scale. Left and right wall shells curve through quarter-circle returns of radius 3.6, joining the back wall at x=±5.2, z=-3.1 and side walls at x=±8.8, z=.5 with continuous tangents. Horizontal structural rails follow the same bend. The floor and ceiling close the room without square rear corners. No flat image substitutes for depth.

Procedural high/low GLBs share stable pivots, all rotor/blade IDs and all emitter routes. Only tessellation and nonessential trim detail change. Source records feed the standard generated asset manifest. Shared Three scene module, GLTF cache, PBR bridge, studio environment, shared lights, reflective floor, haze, HDR bloom and finish own rendering and resources. A preset-local model controller articulates these nodes and installs per-instance emitter shading. It does not alter CONDUIT semantics, global segment patterns, musical analysis or render scheduling.

The local `_CENTRIFUGE` vec4 describes role (feed/core/field or neutral utility), route (0 hub, 1 inner, 2 middle, 3 outer, 4 stator, 5 supports, 6 floor), ring-local angular position and stable segment identity. `_GLOW_PHASE` remains available for normal asset tooling. There are no `_CONDUIT_*` claims. Ring-local chases travel across physically moving meshes.

## Programs

| Pattern | Mechanical behavior | Lighting behavior |
| --- | --- | --- |
| Counter Rotation | Opposing ring velocities and restrained opposing tilts | Opposing sector chases; kick outer/hub and snare inner/middle |
| Synchronize | Bounded velocity correction toward shared phase, phrase punctuation, then differential movement | Aligned sector windows with a readable hold |
| Torque | Rhythm/build acceleration with damped recovery | Hub flashes, opposed sector impacts, sustained build charge |
| Radial Sweep | Moderate independent motion | Hub → blades → inner → middle → outer → stator/support/floor fronts |
| Differential | Three distinct speed ratios and gradual phrase-aware reversals | Independent subdivisions and sparse/dense angular relationships |
| Maximum RPM | Strong but capped velocities and opening tilts | Capped coordinated discharge and long afterglow; no full-frame strobe |

Shared Audio Intelligence supplies facts; Music Synchronizer supplies canonical timing; shared pattern resolver/controller and Auto Performance select effective programs without persisting them; Creative Designer contributes bounded mood/routed cues; the local controller supplies machine-specific motion and lighting only. Canonical cue rules deliver kick/snare/transient/beat/downbeat/bar/phrase/section/drop actions. They are deduplicated in bounded queues; kicks never restart the signature drop. A drop concentrates at the hub, propagates outward over approximately 2.5 beats and releases over eight beats. Continuous build is read from the shared director, never guessed from elapsed time. Limited live input falls back to supported bands/energy and reference-tempo motion, never manufactured events or stems.

## Controls and authority

| Controls | Visible effect | Authority |
| --- | --- | --- |
| Auto Performance (on) | Shared mood policy plus bounded build/drop/quiet pattern choices | System Settings default; never writes effective choices into saved parameters |
| Master Intensity (1) | Musical response gain; zero holds mechanics and steady readable LEDs | Authored baseline, not a brightness-only placebo |
| BPM Sync (on) | Shared beat clock; off uses established 120 BPM reference for motion/chases | Always editable; canonical event selection remains upstream |
| Camera Movement (.5), Zoom on Kick (on) | Shared restrained parallax/breath/punch | Independent kick permission, subordinate to Camera Enabled and motion safety |
| Camera Enabled / Motion Safety | Hard camera permission; full/reduced/lockoff | Shared camera authority; no local orbit bypass |
| Pattern / Pattern Change / Trigger | Six real programs; saved change off, trigger bar4 with exactly eleven standard events | Manual Pattern changes base without disabling Pattern Change; only a fresh qualifying event advances. Auto locks authored Design/Effects controls and chooses effective values through shared policy |
| Rotation Speed (.45) | Angular velocity, bounded acceleration and reversal | Zero immediately holds spin; no stale torque on re-enable |
| Axis Movement (.55) | Bounded Y/X/Y gimbal tilts | Zero eases to neutral tilt; spin/lighting remain independent |
| Route Density (.55) / Pulse Width (.45) | Participating sectors and spatial front length | Authored base plus bounded shared mood drives |
| Drop Intensity (1) / Flicker (.12) | Signature discharge strength / local segment flutter | Zero disables the respective effect; no broad strobe |
| Energy Color (mint #70EBC3) | All energy emitters, coherent spill and haze tint | Always editable. The explicit brief's single energy palette replaces the generic four-color minimum; neutral utility LEDs/key/fill stay white |

No-track rests deterministically. Pause holds motion, phase and cue envelopes. Seek/loop/source/context changes reset pending cues and interpolation to a safe deterministic pose. Pattern lighting crossfades over .35 s; mechanical angles remain continuous. Spin and tilt integrate from shared frame/beat deltas with finite bounded state. At both motion controls zero, LEDs continue their musical programs. Camera framing is near-frontal, includes floor contact and full stator at narrow/16:9 aspects, with no large empty foreground.

## Validation and release

Results, sizes, timing measurements and limitations will be appended after implementation. Evidence belongs in ignored `artifacts/centrifuge/`. Human approval is not implied by numerical tests or browser captures. Catalog artwork is generated from the implemented scene after visual acceptance; the attached mockup is never shipped.

## Physical-environment revision

The visual correction replaces the rectangular side/rear junctions with modeled continuous curved returns and follow-through structural ribs. Orbital bands are wider (.64/.60/.52), roughly three times their earlier axial depth (1.08/.94/.82), and the machine projects 1.25 units forward of the stator. Bearing forks, collars, LED channels and polished lips follow the deeper bands. The shared camera is reframed at (0,4.55,15), targeting (0,5.35,0), with a 48° lens to accommodate the full moving silhouette. The rotation, cue topology, palettes and six programs retain their existing behavior.

Untextured primitive UVs are normalized; higher-effort lossless Meshopt attribute encoding and duplicate-accessor removal keep the larger geometry inside the unchanged installer budget. Float32 emitter semantics are retained exactly. Geometry validation covers both tangent wall joints, actual axial band depth, invariant ring-to-ring radial clearance, floor clearance, quality-tier identity, reproducible generation and encoded position error.

Revision verification passed: 4 geometry/encoding tests, 9 CENTRIFUGE contract/choreography tests, focused TypeScript and touched-file lint, asset-manifest checks, asset audit (zero policy violations), and Vite production bundling. The native browser rendered the revised static/active/build/drop poses with all three ring IDs and emitter topology intact, then checked low/medium/high assets and square/portrait output without runtime or WebGL errors. Full-size static/active evidence is retained in `artifacts/centrifuge/revision-rest.png` and `revision-active.png`; remaining quality/aspect checks used smaller software-rendered viewports.

Revised GLBs: high **926,324 bytes / 100,424 triangles**, low **644,208 bytes / 58,568 triangles**. Medium uses high geometry. Relative to the preceding CENTRIFUGE revision, runtime model storage increased **61,760 bytes**; test-fixture/source-asset binaries changed **0 bytes**. Total Cinema shipped assets remain **163.97 MiB**, within the unchanged 164 MiB budget. Encoded geometry error stayed below .000213 world units and custom topology stayed exact. Development-export selection includes both staged runtime GLBs. No commit was requested. Human visual acceptance and physical-GPU/CAST verification remain pending.

## Reference-alignment revision (source patch; visual acceptance pending)

This revision supersedes the physical appearance and camera values in the earlier revision, not its Cinema architecture or its verification history. The low frontal camera intentionally crops the architectural stator at some aspects. The outer rotor is the dominant foreground band, with a stronger neutral tilt; the hub remains independently forward-facing. The stationary stator and concentric rear structure are wider, the supports have stepped load-bearing assemblies, the turbine uses pitched swept blades, and the floor is a solid multi-level foundation. Long visible windows each contain two independently routed logical sectors; all 207 logical emitter segments and all seven routes are retained. The material controller adds subtle derivative-filtered directional grain, without external textures. The new rest lighting, white utility treatment, core intensity, local spill, floor, haze and bloom are preset-local. No change to shared audio analysis, cue scheduling, Auto Performance or renderer ownership is intended.

### Apply and regenerate

The source-only patch intentionally does not include prebuilt GLBs or generated manifest hashes: the authoring environment could not install the required npm dependencies. From the repository root, after applying the patch and installing the project's locked dependencies (if needed):

```sh
node scripts/cinema2-assets/generate-centrifuge.mjs
node --test scripts/cinema2-assets/centrifuge-geometry.test.mjs
npm run assets:build
npm run assets:check
npx vitest run src/components/vyzualz/cinema2/__tests__/Cinema2Centrifuge.test.ts
```

Commit both regenerated `public/cinema2/models/centrifuge*.glb` files and the updated generated asset manifest/attributions. Do not ship the source-only patch with stale GLBs. Check installer budgets, GPU shader compilation, actual geometry clearances, native renderer screenshots at rest/build/drop and all quality tiers/aspects; the new numeric settings are initial calibration, not proof of visual equivalence. The historical verification results above apply to the previous revision only.

## Test-pit environment — 2026-12-25

Replaces every earlier description of the room, walls, pylons, ceiling and plinth above. The machine (stator, three rotors, hub, blades) is unchanged, and so are the camera, controls and six programs. No human visual acceptance is claimed.

- **Built in code:** `modules/centrifuge/CentrifugeEnvironment.ts`. The controller hides the `centrifuge-room` node of the shipped model and adds the pit, so no model was regenerated and no runtime bytes are added. The hidden room is still inside the GLBs.
- **What is in it:** a concrete bulkhead with pour joints and tie holes, a deep ribbed bore with a far grille behind the rings, riveted I-beam columns with cross-bracing, box-beam trunnions and hydraulic struts holding the outer ring, catwalks, a caged ladder, flanged pipes with valve wheels, an accumulator tank, switchgear, a vent duct, sagging cables, an overhead crane, a plated machine bed with saddle clamps and a grated ring, caged warm work lamps and dust.
- **Surfaces:** the shipped CC0 concrete photograph (color, normal, roughness), laid from three world axes, with streaks and rust. Metals reuse its grain at low relief because the shipped steel photograph is corrugated sheet.
- **Music:** light strips on the bed (route 6) and columns (route 5) carry the `_centrifuge` attribute and run the same programs as the machine. Work lamps are steady.
- **Floor and haze:** the reflective floor is now wet, cracked concrete (the shipped wet-concrete map), and haze and mist are much lower.
- **Low quality:** rivets, grating, bolts and dust are hidden.
- **Validated:** CENTRIFUGE unit tests, type-check, lint; still captures from the real renderer at rest, active and drop. Not checked: motion in the running app, a real track, Low and Medium quality, square or portrait framing, frame rate on the target machine.
- **Known, older than this change:** `centrifuge-geometry.test.mjs` fails because the shipped GLBs are older than the generator (see the source-patch note above). Regenerating them would also change the machine.
