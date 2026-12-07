# FAULTLINE — Tectonic Divide

Cinema System scene `drmvyz.cinema2.faultline`, native module `faultline-native`, visual revision 3. The targeted structural refinement preserves the scene identity, editable typography, all ten patterns, reconstruction mechanics, near-frontal composition, extrusion depth, coarse fragment density, palette, parameter IDs and saved values. No remote publication or database update is performed.

## Investigation and intermediate grounding

The previous environment did contain complementary extruded wall/floor geometry; its six broad floor pieces were insufficiently articulated. Almost uniform elevation and minimal separation made the fault read as a decorative line. A ribbon slightly above the floor and a virtual reflection plane near the surface weakened depth. The independent raised, emissively trimmed foundation made the typography resemble a product display. Low-contrast grain, insufficient architectural layering, a nearby left key light and heavily attenuated seam output explained the remaining material and lighting deficiencies.

A fresh production-canvas baseline is retained as `artifacts/cinema2-faultline/refinement/before.png`, with resource diagnostics in `before-status.json`. The presentation foundation and horizontal trim were then removed completely, the floor raised to the existing grounding datum, and the glyph clearance reduced from 0.027 to 0.004 world units. This intermediate state was rendered and inspected before continuing: `phase2-grounded.png` and `phase2-status.json`. The existing native stage remains an ownership group, without a stage mesh or pedestal.

## Integrated floor topology and cavity

`Cinema2FaultlineFloor.ts` builds two structural masses around one deterministic XZ fault path. Five longitudinal sections and three distance bands per side establish thirty substantial plates. Four additional pieces result from actual diagonal half-plane cuts near stress points, giving **34 closed floor plates**. The major fault physically clips the adjoining panels; secondary panel joints terminate or change direction at it. No cap triangle bridges the principal fault, checked with barycentric samples across every top triangle.

Plate thickness is 0.24–0.275 world units. Top surfaces, outer walls and internal fracture walls have independent material groups. Surface elevation varies deterministically near the fault and diminishes outward. Support regions stay restrained; foreground plates can settle and tilt more visibly. Short secondary breaks are geometric and non-emissive. Adjacent pieces separate laterally, shear in depth, change elevation and tilt; farther plates have much smaller, delayed responses. Meshes are built on initialization/configuration changes, never regenerated during ordinary animation.

The principal opening exposes real dark plate walls and a deeper opaque cavity receiver. Narrow cyan edge geometry is recessed 0.065 units below the upper floor, attached to the corresponding displaced plate and limited to its actual fracture edge. It does not float above the surface or expand into a luminous sheet. Opening width and elevation differ between sections. The bottom remains substantially darker than the caps.

The rear wall retains its matching six-segment boundary and position. Its foot meets the same floor fault, continuing through the typography region toward the foreground. Floor and wall reconstruction use their original complementary boundaries and deterministic resting poses.

## Grounding, contact and reflection

Typography now rests directly on the structural floor. The environment transforms cached top triangles into the current pose; barycentric support queries sample the glyph footprint and return actual surface height, or no support inside a gap. Glyph groups, contact projections and existing fragment-floor constraints follow this support. This accommodates Unified, Depth, Offset, Sequential and Orbit without a separate footing or uncontrolled penetration.

The existing shared key-light shadow infrastructure remains active at supported qualities. Contact shadows are masked away from the main cavity using its current opening. Narrow clearance preserves grounded contact while allowing the floor's small local tilt and shear.

The shared reflective-floor effect and native render graph remain intact. Its virtual plane is at Y = -1.61, below the opaque cavity receiver; existing scene-depth rejection prevents the plane from filling or reflecting across the opening. Matte graphite surfaces retain the shared environment-reflection response controlled by Reflection Strength. No second reflection renderer, canvas, private camera controller or shared engine modification is introduced.

## Materials, architecture and lighting

A continuous glyph-rest attribute preserves mineral coordinates across reconstructed fragments. Four inexpensive deterministic noise scales add fine grain, medium mineral density, directional markings and broad tonal variation. Roughness modulation and derivative-based microscopic normal relief reveal surface character under grazing light. Caps remain the brightest structural surfaces; extrusion walls are darker and interior faces are deep rough graphite. There are no crystalline maps, screen-space swimming textures or mandatory external model dependencies.

The two rear plates and six reinforcement assemblies remain. Six shallow native relief sections add projecting faces and recessed channels; four restrained cool-white fixtures are integrated into selected recesses. Existing broad key/fill illumination reveals these layers, while recesses and interior walls stay dark. The key and opposing fill are farther forward and spread across the word, reducing the old left/right imbalance without flattening everything with ambient light. Only the existing two local cyan spill lights are used; no fragment/plate light proliferation is added.

Architectural fixture output follows Master Intensity, Light Spill, Accent and shared pressure. It is distinct from fracture emission, so a readable architectural environment remains when Crack Emission is zero. Existing fog, shadows, shared HDR bloom and finish remain authoritative.

## Fracture energy

Each glyph boundary now has its own narrow recessed edge strip. The strip follows its fragment at large separation, leaving dark open space between the pieces. It never stretches into a connecting polygon. Width is bounded in world space and collapses for fully closed seams. Existing `energyTime` and shared phase animate directional stress highlights.

Energy output is stronger at actual boundaries, with restrained spatial variation and localized highlights along wall/floor routes. It remains visible with Bloom disabled. Crack Emission zero suppresses glyph/wall/floor seam output, crack spill and chip emission. Front caps and full interior faces remain non-emissive. The independent architectural fixtures remain readable.

## Environmental choreography and authority

The unchanged shared performance state supplies pressure, blended pattern weights, phase, energy time, musical event envelopes, transport and safety. There is no new analyzer, clock, beat detector, pressure accumulator or pattern controller. The existing critically damped spring integrates all structural transforms, including interrupted transitions from their current positions.

| Pattern | Structural response |
| --- | --- |
| RUPTURE | Opposing wall and near-fault floor opening. |
| SEISMIC | Delayed lateral/depth waves across distance bands. |
| COLLAPSE | Downward settling and restrained ground compression. |
| FRAGMENT | Broader structural separation around dark cavities. |
| RECONSTRUCTION | Ordered closure and deterministic alignment. |
| AFTERSHOCK | Small alternating residual displacement. |
| SHEAR | Opposing shear and adjacent plate sliding. |
| SUSPENSION | Held separation and structural tension. |
| FAULT WAVE | A directional route propagating along and away from the fault. |
| LOCKSTEP | Shared downbeat closure and alignment. |

Shockwave Strength reaches wall, floor and reinforcement structures. Floor response falls exponentially with distance from the fault, with additional route delay along its length. The existing chip/dust pools also sample actual floor fracture edges; budgets remain 160/128, Low 28/16. Pause freezes transforms, support, particles and seam energy. Resume, stop, repeated seeks, source resets, interrupted transitions and Motion Safety retain shared authority.

All existing Design defaults and controls are retained. There are still four parent groups, two bundled font options, a 64-codepoint bound and desktop-only multiword Layout editing. Revision 3 changes geometry, shading, authored lighting and reflection placement; it adds no controls or migration that rewrites saved values.

## Runtime capture index

All images below are actual native CinemaRuntime WebGL output under `artifacts/cinema2-faultline/refinement/`. `before-after.png` and `capture-overview.png` arrange those real captures for review; the individual PNGs are retained. No generated concept images or background assets are used.

| Required view | File |
| --- | --- |
| Default hero | `01-hero.png` |
| Reconstructed structural state | `02-reconstructed.png` |
| Active RUPTURE | `03-active-rupture.png` |
| Maximum authorized floor displacement | `04-maximum-floor-displacement.png` |
| Oblique cavity inspection | `05-oblique-cavity.png` |
| Floor plates beside the fault | `06-floor-close.png` |
| Direct typography grounding | `07-direct-grounding.png` |
| Background material and lighting | `08-architecture-close.png` |
| Fracture energy without bloom | `09-bloom-disabled.png` |
| Structural scene without fracture emission | `10-emission-disabled.png` |
| Active FAULT WAVE | `11-active-fault-wave.png` |
| RECONSTRUCTION | `12-reconstruction.png` |
| Medium quality | `13-medium.png` |
| Low quality | `14-low.png` |

Per-capture JSON records actual camera, pattern weights, pressure, draw submissions and GPU resource estimates. Inspection views use ephemeral test-only authored cameras through the shared CameraRuntime, with the production module, materials, lights and effects. These inspection manifests are never added to the production catalog or persisted remotely. Default and performance-state captures use the actual FAULTLINE scene and fitted camera.

Run `node scripts/verify-cinema2-faultline.mjs --refinement` for the complete pass. `--resume-inspection` reuses already rendered pattern/state checks after an interrupted run; `--states-only` refreshes settled state captures with asserted selection/pressure. Catalog artwork is generated from the real default hero canvas.

## Executed validation and available comparisons

- **50 focused tests pass:** registration, parent groups, persistence, supported/empty/custom typography, counters and closed glyph fragments, trigger identities, shared audio authority, pause/seeks, preserved source integrity, unique-resource disposal, five-layout clearance, fault-cut topology, plate thickness, actual support/no support in the cavity, distance attenuation, reconstruction, interrupted transitions and motion lockoff.
- **Focused ESLint passes.** TypeScript in `npm run build` reports the unrelated existing `src/features/admin/presets/PresetCatalogInspector.tsx:20` missing `storeTitle` mapping. No FAULTLINE error was reported. The build therefore cannot complete its combined gate; separate Vite production bundling passes with the existing chunk-size advisory.
- **31 rendered checks pass with no browser errors:** ten physically distinct routes with emission off, visible energy without bloom, independent palette roles, both fonts, short/long/empty input, all five layouts, Camera Amount zero, deterministic repeated seek transforms, exact pause pixels, resume/stop, portrait rendering, context restoration and repeated native activation/disposal. The later state-only capture pass additionally asserts fully selected patterns, a closed reconstruction phase and pressure exactly 1 for the maximum-displacement view.
- All fourteen required views and the five layout captures are visually inspected. The native resource lease remains one per active scene; disposal returns owned runtime/context/RAF diagnostics to zero.
- Asset audit reports the existing unrelated policy violation for `scripts/cinema2-assets/sources/opendecks/Open_Decks_Master.svg`. The standard development export dry run passes. No original or test-fixture binary is removed or altered.

| Available measurement | Before / intermediate | Refined |
| --- | ---: | ---: |
| Structural floor pieces | 6 | 34 |
| Presentation foundation | Raised split deck | Absent |
| Default High module GPU estimate | 6,209,916 bytes | 6,346,380 bytes |
| Architectural geometry allocation | 24,168 bytes | 66,120 bytes |
| Unique architectural triangles | Not previously instrumented | 608 |
| High frame WebGL submissions | 416 after grounding-only stage removal | 625 |
| High submitted triangles, including shadow/effect draws | 24,046 after grounding-only stage removal | 25,476 |
| Medium WebGL submissions / triangles | Not previously instrumented | 623 / 25,474 |
| Low WebGL submissions / triangles | Not previously instrumented | 331 / 14,852 |
| Medium / Low module GPU estimate | Not recaptured as an old baseline | 6,346,380 / 6,076,284 bytes |

The original baseline predates draw-call instrumentation; the submission comparison explicitly uses the stage-removal intermediate, not an invented original value. Counts include shadow and post-effect submissions, including zero-count material groups. Resource estimates are module accounting, not total process VRAM. SwiftShader timings are not a hardware frame-rate claim. `refinement-results.json`, state diagnostics, the baseline and intermediate records retain the raw evidence.

## Modified files

- `src/components/vyzualz/cinema2/modules/faultline/Cinema2FaultlineFloor.ts` — new clipped, thick floor topology.
- `src/components/vyzualz/cinema2/modules/faultline/Cinema2FaultlineEnvironment.ts` — integrated floor, support queries, cavity, relief, architectural lighting and propagation.
- `src/components/vyzualz/cinema2/modules/faultline/Cinema2FaultlineMaterials.ts` — mineral shading and stress illumination.
- `src/components/vyzualz/cinema2/modules/faultline/Cinema2FaultlineScene.ts` — direct grounding, independent seam edges, contact and debris integration.
- `src/components/vyzualz/cinema2/modules/faultline/Cinema2FaultlineTypography.ts` — direct-ground contact clearance.
- `src/components/vyzualz/cinema2/presets/Cinema2FaultlinePreset.ts` — balanced authored lighting, depth-safe reflection placement and visual revision.
- `src/components/vyzualz/cinema2/__tests__/Cinema2Faultline.test.ts` — structural and authority checks.
- `src/test/browser/Cinema2SubmergeProductionHarness.ts` — native draw instrumentation, lifecycle diagnostics and test-only inspection views.
- `scripts/verify-cinema2-faultline.mjs` — required capture and compatibility validation.
- `public/preset-artwork/drmvyz.cinema2.faultline.webp` — actual revised hero canvas.
- `docs/cinema2-faultline.md` — implementation, capture index and validation report.

Unrelated model-material, Admin and CRYSTAL DUST working-tree changes are preserved. No commit was requested or created.

## Remaining limits and preserved provenance

The user attachment supplied detailed text but no original approved/current reference images. Comparison uses the freshly captured production baseline and specification; direct image matching and human artistic approval remain pending. Real GPU/live-track performance, actual recording/casting/fullscreen workflows and physical external outputs were not exercised. Shared Output code and canvas ownership are unchanged.

Setting the shared terminal Cinematic Finish mix to zero produced blank frames during validation. The accepted captures use the authored 0.32 setting; that shared output issue is recorded rather than changing the shared render graph for this scene refinement. Bloom zero and Crack Emission zero are independently rendered and verified.

The preserved legacy source `public/cinema2/models/faultline-crystal-stone.glb` remains byte-identical, SHA-256 `15dfa99a0b2f9dfb253ab0ade618206bd9aeff271de5579753fa8320671e2f2d`. Its GenEugene attribution, [source](https://sketchfab.com/3d-models/crystal-stone-rock-1ad829e2f464446fa4945562ab611255), CC BY-NC 4.0 metadata and legacy helpers remain intact. The refined native path does not acquire its textures or model. No new external asset dependency, generated background, rigid-body simulation, volumetric renderer or private audio/camera system is introduced.
