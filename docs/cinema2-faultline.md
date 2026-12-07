# FAULTLINE — Tectonic Divide

Existing Cinema System scene `drmvyz.cinema2.faultline`, native module `faultline-native`, manifest revision 2. Identity, classification, parameter IDs, saved values, ten patterns and shared integration remain intact. This is an overhaul of the existing scene.

## Composition and construction

Monumental editable graphite typography is the hero, backed by two complementary architectural plates and six layered reinforcement assemblies. One deterministic six-segment boundary defines both solid extruded rear plates. The matching angular floor boundary continues behind the type, through a shallow split foundation and across six broad ground plates. Each pair reconstructs along its original boundary; secondary floor joints remain dark. No backdrop image, external environment model, new renderer or rigid-body simulation is used.

`Cinema2FaultlineEnvironment` owns this architecture under the existing native stage. Shared box geometry serves the columns and recessed foundation seam; low-complexity extrusions form wall, foundation and floor. The foundation top remains at `FAULTLINE_FLOOR = -0.91`; the ground is 0.11 units lower. Glyph grounding, fragment collision constraints and contact projections retain the same reference. Foundation dimensions follow real text thickness and the union of all word groups. The rear wall and columns clear the full Orbit envelope; Sequential does not resize the architecture on each reveal.

Typography keeps Anton/STAGELESS contours, kerning, counters, punctuation, case, whitespace, unsupported-glyph diagnostics, the 64-codepoint bound, cached closed Voronoi fragments, narrow geometric chamfers, debounced rebuilding and atomic glyph replacement. Existing occupied-cell behavior and the 3–14 control remain available, with Low/Medium/High ceilings of 6/10/14. The new default is seven coarse cells per glyph (six in Low).

## Surfaces, light and energy

The default is a texture-free `MeshStandardMaterial` graphite family: non-emissive caps, darker outer extrusion surfaces, dark fracture interiors, subdued rear plates and matte floor. Deterministic interpolated mineral noise modulates albedo and roughness in object/rest space. A `faultRest` attribute preserves reconstructed texture coordinates across fragment centroids. There is no default crystal albedo, normal, ORM or emissive texture acquisition.

Neutral shared key/fill illumination reveals mass and thickness. Two existing local spill lights retain Crack Emission and Light Spill authority. Fracture energy uses narrow geometry with directional stress highlights; connecting ribbons shrink with actual neighbor separation and collapse beyond a 0.075-world-unit gap, leaving dark open space. Front caps and entire exposed interior walls do not emit. Crack Emission zero suppresses seam geometry, mineral-chip emission and local spill. Bloom zero retains readable structural geometry and pattern motion.

The principal wall and floor fissures have dark physical cavities and thin recessed cyan edges. The shallow foundation has a recessed seam. Secondary floor joints and reinforcement columns have no decorative emitters. Existing instanced chip/dust pools retain budgets of 160/128, with Low caps of 28/16. Dust remains subdued mineral material. Native `FogExp2` adds modest depth.

The shared HDR bloom, finish, geometric key-light shadows, contact projections and reflective-floor graph remain authoritative. The shared floor plane is coordinated with the lowered physical ground, and its mix is restrained so it does not obscure the segmented floor. No independent reflection renderer is introduced.

## Performance and patterns

The unchanged `Cinema2FaultlinePerformance` pressure model, Mainframe pattern controller, Pattern Control Resolver, shared Audio Intelligence, beat clock and Auto Performance authoring drive the scene. Architecture consumes the same pressure, phase, weights, event envelopes, `energyTime`, transport and safety state as typography. It has no independent clock, beat detector or pressure accumulator. Interrupted changes blend from current pattern weights and current spring positions. Architecture uses the existing critically damped `faultlineSpring`.

| Pattern | Architectural extension |
| --- | --- |
| RUPTURE | Opposing wall/foundation separation and a coherent opening floor fault. |
| SEISMIC | Distance-delayed lateral/depth travel across structural components. |
| COLLAPSE | Bounded downward settling and foundation compression. |
| FRAGMENT | Broader separation around a dark cavity. |
| RECONSTRUCTION | Closing matching boundaries and ordered settling. |
| AFTERSHOCK | Small delayed residual pulses. |
| SHEAR | Opposing horizontal/vertical movement and ground sliding. |
| SUSPENSION | A held open cavity under structural tension. |
| FAULT WAVE | Coordinated traveling directional displacement. |
| LOCKSTEP | Shared downbeat-based closure and alignment. |

Shockwave Strength adds bounded ground propagation from existing mid/drop envelopes. Columns move substantially less than rear plates. Foundations only settle downward by a small amount, retaining glyph clearance. Pause freezes structural springs, particles, energy animation and the shared camera; resets/seeks retain deterministic phase/topology. Ordinary music response remains available with Auto Performance off; authored zeros remain authoritative.

## Framing, controls and persistence

Unified text now fits up to 6.8 world units in width and 2.1 in glyph height while preserving natural proportions. The shared camera receives real extrusion depth, a bounded fragment travel envelope and full Orbit clearance rather than the previous oversized fixed margin. Fragment translation uses that same world-space envelope. A near-frontal authored position `[0.42, 0.85, 6.6]`, 34-degree base lens, slightly raised target and restrained shared drift establish the hero composition. Depth/Offset use an elevated shared camera at Y = 5.8 to expose rear words behind the thicker foreground typography. Portrait still uses adaptive bounds. Camera Motion off, Camera Amount zero, Motion Safety and shared Visual Director authority are preserved.

The four Design parent groups and existing Source text/font inputs are unchanged. Layout remains multiword/desktop only. Proposed authored defaults are implemented: Letter Scale 1.15, Letter Spacing 0.025, Extrusion Depth 0.65, Fragment Count 7, Seam Width 0.04, Spread 0.60, Rotation 0.22, Reconstruction Rate 0.48, Debris 0.15, Bloom 0.20, Atmosphere 0.24, Reflection 0.12, Shadow 0.68, Light Spill 0.42, Finish 0.32, Crack Emission 0.38, Shockwave 0.55, Dust 0.20, Interior Contrast 0.75 and Camera Amount 0.32. Word Spacing, Fault Direction and Animation Rate retain 0.84/0.50/0.50. Letter Spacing uses a 0.005 step so its new default survives serialization; prior 0.01-step saved values remain representable. No migration rewrites saved user values.

## Ownership and preserved source

The native module loads only the shared Three library. Async completion checks disposal before attaching content. The existing resource lease owns the bridge; its controller disposes all scene-owned materials, unique geometry, dynamic seam buffers and instance pools. GPU estimates include architectural geometry, glyph attributes, energy buffers and instance matrices. Context restoration rebuilds procedural content through the existing native lifecycle. Inspection reports `materialMode: procedural-graphite`, `requiredAssetIds: []`, structural counts and allocated geometry bytes. Rock acquisition/release and rock-loading diagnostics are removed from the default path.

`public/cinema2/models/faultline-crystal-stone.glb` is retained byte-for-byte, SHA-256 `15dfa99a0b2f9dfb253ab0ade618206bd9aeff271de5579753fa8320671e2f2d`. Embedded metadata identifies **Crystal stone (rock)** by **GenEugene**, [source](https://sketchfab.com/3d-models/crystal-stone-rock-1ad829e2f464446fa4945562ab611255), **CC BY-NC 4.0**. Its native asset record, generated attribution and legacy material helpers remain preserved. They describe a historical source, with no required asset dependency or newly exposed Source picker. No original, font or texture was removed or recompressed.

## Validation and acceptance

46 focused tests pass, covering registration, four parent groups, Source/layout exposure, serialization, supported typography, cap area/counters, occupied-cell counts, all trigger identities, music authority, pause/seeks, preserved GLB integrity, procedural materials, exact unique-resource disposal, complementary wall boundaries, ten environmental routes and five-layout clearance and Shockwave Strength propagation into the wall, floor and columns. Focused ESLint passes.

Native 1600×900 captures confirm the intended hero scale, gray structural surfaces, physical architecture and restrained seams. All ten patterns render distinctly with Bloom and Crack Emission disabled. 17 rendered compatibility/authority checks pass, covering palette roles, held structural motion, camera disable and exact pause pixels. Both fonts, custom/empty strings, all layouts, portrait resize and context restoration render without reported module/effect errors. All quality tiers render: High/Medium use 63 default fragments, Low uses 54; one native resource lease is held in each. Reported module GPU allocations are 6,209,916 bytes for High/Medium and 5,948,940 for Low, not total process VRAM or a hardware timing claim. Final targeted captures cover the raised Depth camera and structural shockwave. A separate isolated flow comparison measures 0.02827 average-channel change versus a held, zero-emission baseline of 0.00458, exceeding three times that baseline with camera, structural motion, music response, reflection and finishing held off. Evidence remains ignored under `artifacts/cinema2-faultline/`.

Vite production bundling passes with the existing chunk-size advisory. `npm run build` stops in unrelated concurrent Admin work: `src/features/admin/presets/PresetCatalogInspector.tsx:20` lacks `storeTitle` in its `Record<keyof EditProblems, SceneTab>`. No error was reported in the FAULTLINE files in that TypeScript run. The final camera/propagation refinement was checked with focused tests, lint and native captures; the blocked whole-project build was not repeated.

Asset metadata regeneration succeeds and retains the source GLB hash. The standard development export dry run passes. `npm run audit:assets -- --check` reports one unrelated existing policy violation for `scripts/cinema2-assets/sources/opendecks/Open_Decks_Master.svg`; no unrelated asset was changed or removed. The catalog WebP shrinks from 7,218 to 6,182 bytes with the new actual-canvas image; source GLB and test-fixture binary storage are unchanged. Working-tree/diff review is scoped to FAULTLINE; concurrent Admin edits remain untouched. The verifier updates catalog artwork only with an explicit `--update-artwork`; the current artwork is derived from the actual hero canvas.

The provided attachment contained a detailed specification but no reference image, and ended mid-sentence. Direct comparison to the approved rendering therefore remains pending. Chromium SwiftShader is deterministic rendering evidence, not hardware GPU performance or live-track acceptance. Real hardware, live multi-track review, casting/recording and human artistic acceptance remain outstanding. No commit was requested.
