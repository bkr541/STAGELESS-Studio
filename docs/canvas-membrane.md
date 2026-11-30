# MEMBRANE

MEMBRANE (`canvas-membrane`, renderer kind `membrane`, nested settings version 1) is the third implementation from the [source-derived CANVAS family](canvas-source-preset-family.md), following CONTOUR and INLAY. It is selectable under CANVAS → SYSTEM for visual review. Final catalog artwork/publication awaits the user's acceptance of actual rendered examples. INFLATE and ANAMORPH remain outside this change.

## Physical surface and source handling

The user's image, rasterized SVG or video is mapped onto a connected indexed rectangular mesh. A position-based dynamics (PBD) solver supplies actual vertex positions, inertia, distance constraints and damped recovery. Wind is a bounded traveling force field, not an animated UV displacement or reused Laser Image FX twist. Per-vertex normals are accumulated from the deformed triangles. Perspective-correct texture interpolation, depth testing, a bounded camera and directional diffuse/specular lighting reveal the resulting folds.

Cutout is the default. Original texture alpha masks the rectangular surface, retaining holes, islands and antialiasing as the artwork deforms. Hidden mesh vertices still participate in the simulation: letters are not independently simulated pieces of cloth. Opaque images retain their entire rectangular texture and aspect. Surface explicitly exposes a colored backing behind transparent pixels; source artwork is printed on that same deforming mesh. Mirrored Source uses the same UVs on the rear, naturally appearing mirrored when viewed from behind; Solid uses Surface Color while retaining the chosen coverage policy. Fabric, Satin, Foil and Matte control surface lighting response. Source Colors starts on; turning it off explicitly replaces printed colors with Surface Color.

This is a bounded cloth-like sheet solver, without self-collision, tearing, arbitrary topology extraction or an inferred physical material. Fold depth, strain, velocity, soft rest attraction and camera bounds reduce severe intersections; extreme folds can still overlap. Transparent overlapping triangles use a single depth-tested coverage pass, not order-independent transparency. Samples below .001 alpha are discarded to avoid transparent depth blockers. Low-resolution geometric silhouettes can alias; higher mesh/output tiers provide more detail.

Source decoding and media revision ownership use the normal library and shared direct adapter. Static images upload once; video changes only the source texture when a new decoded frame count is available, falling back to media time. Geometry is retained across video frames. Source replacement, resolution/aspect, seed or mesh-tier changes reconstruct a deterministic rest mesh. There is no image-analysis worker, OCR, SVG-path dependency, stale asynchronous source field or default background in the renderer.

## Solver, anchors and recovery

The solver advances at exactly 1/120 second, with at most eight substeps per update. Excess elapsed time is dropped instead of replayed in a catch-up storm. It uses structural horizontal/vertical links, diagonal shear links and two-hop bending links. Five bounded relaxation iterations apply stiffness, bending resistance and strain limits. Anchor weights and anchor target positions transition smoothly; this prevents an abrupt target movement from suppressing the entire fold field through strain correction.

After constraint iterations, a bounded convex contraction of deviations toward the rest plane enforces any remaining structural/shear stretch overshoot. Its quadratic edge intersection limits extension to Stretch Limit plus 0.000001 relative numerical allowance. The final position and per-axis velocity guards bound forcing. Zero Stretch Limit produces a much tauter, flatter sheet; Stiffness zero retains the minimum constraints needed for a connected stable surface. Bend Resistance regulates fold curvature through two-hop links, rather than claiming a full continuum cloth model.

| Anchor layout | Constraint behavior |
| --- | --- |
| Corners | The four corners move toward bounded tension/torsion goals; interior and edges remain coupled through the mesh |
| Opposite Edges | Left/right columns are anchored; the interior bows and folds between them |
| Suspended | The central portion of the top edge is held; the rest of the sheet responds below it |
| Soft Free | No hard pins; soft attraction to the rest plane bounds drift and restores the artwork |

Tension gradually changes anchor separation. Torsion gives opposing edges opposite rotations. Kick/drop/transient facts inject a localized velocity impulse at Center, Left, Right or alternating locations; each qualified event serial is consumed once by the solver. Subsequent movement is integrated inertia and constraint response, not a full-image scale pulse. Wind strength/direction and seeded traveling pressure maintain coherent ambient folds.

Pause freezes simulation steps, clocks and in-progress pattern blends. Source transforms, materials and other intentional manual settings remain editable. Speed zero holds ambient force phase; existing inertia can settle and qualified impacts can still excite the sheet. Seek, loop, track/source replacement, timing discontinuity and visibility recovery reset bounded physical state to rest; no arbitrary-seek reconstruction from track beginning is claimed. Mesh/output resizing does not replay historical impulses.

Flatten attracts the physical state toward rest, fades deformation and shading to zero, aligns the camera, then holds the exact original through a dedicated clean-source sampling program. Transformation zero and Source Reconstruction 100% also use this clean path, including removal of Surface backing. The application switches to its existing clean-source presentation. Intermediate reconstruction reduces the actual vertex excursion and material/backing contribution; it never overlays a second misaligned original.

## Six performance patterns

| Pattern | Behavior |
| --- | --- |
| Suspended | Shallow anchored movement with traveling folds and soft recovery |
| Impact | Restrained ambient motion awaiting localized canonical-event impulses and damped rebound |
| Tension | Gradual opposing anchor separation/compression, resisted by structural/shear constraints |
| Torsion | Opposite edge rotations, coherent folds and a camera angle that reveals depth |
| Release | Greater organized pressure/rebound; a qualified drop releases an impulse into the actual sheet |
| Flatten | Return toward rest and camera alignment, followed by an exact-source hold |

The controller consumes Shared Performance context and the existing canonical event/transport helpers. It adds no analyzer, private beat clock or invented note/motif detector. Qualified bass/high/build data provide bounded energy and highlights. Snare/bar/phrase facts alter direction/anchor response. Auto maps builds to Tension, drops to Release, pre-drop/breakdown/outro to Flatten, and ordinary passages to Suspended. Manual finish and anchor choices remain authored settings.

Pattern Change supports the standard eleven triggers: beat, kick, snare, downbeat, beat2, beat4, bar, bar4, bar8, phrase and drop. It is mutually exclusive with Auto Performance. Manual pattern selection disables Auto but preserves Pattern Change, consuming an already-active event without replay. Audio Reactivity zero immediately clears energy/accents/queued impulse strength, including while paused, and returns Auto to the manual pattern. Missing or unreliable grids use elapsed motion time; ambient cloth motion does not require audio.

## Controls and integration

The four standard shared control groups are Form, Motion, Material & Mood, and Audio & Choreography. Material-irrelevant controls hide without discarding values; Trigger is conditional on Pattern Change. Reset restores the authored recipe. Percentages persist as normalized values, with degree/percent/multiplier display units where appropriate.

Defaults follow the supplied brief: Transformation .65, Reconstruction 0, Identity .7; Cutout, Opposite Edges, Auto mesh detail, stiffness .65, bending .45, stretch limit .08; tension .55, wind .3 at 0°, damping .55, fold depth .5, torsion .3, alternating impacts, camera sway 10°, speed 1; Satin, dark neutral `#202b3b`, Source Colors on, roughness .45, light .55, Mirrored Source; audio .8, impact .65, recovery .55, Suspended, Pattern Change/Auto/BPM Sync off, Phrase trigger, transition .65 seconds, Auto quality, seed 73129.

Source offers Active Media, named/active Media Pool and explicit Default Visual. Qualified shared four-bar blocks select available pool items. Manual media selection returns to Active Media. Missing selected media and empty pools remain empty; they never silently substitute the sample. Default Visual is original abstract sample geometry outside the renderer. Existing contain/cover/stretch, scale, XY position, rotation, media revision and output-opacity rules are retained.

The shared direct layer owns lifecycle, context recovery and publication. Preview and published performance output use the same render, including screenshots, recording and supported CAST paths. Shows and authored Layers retain output ownership; MEMBRANE is direct-only and is not advertised as an authored layer recipe. Registration, default restoration for older documents, normalization, serialization/provenance and modified/user-copy behavior use the existing catalog/store infrastructure, without a database migration or a new entitlement.

Implementation files are in `src/components/vyzualz/react/renderers/membrane/`: settings, controls, source policy, performance controller, simulation, shaders, renderer, layer and tests. Shared integration is limited to `ReactTypes.ts`, `ReactCanvasEngineShell.tsx`, `CanvasPresetProvenance.ts`, `stores/reactStore.ts` and existing direct-layer CSS selector groups. Earlier CONTOUR/INLAY work and concurrent Cinema changes are retained.

## Resource budget

Grids adapt to source aspect, using short-axis counts of 16/32/54 for Low/Balanced/High and at most 80 cells on the long axis. The maximum is 4,455 vertices and 8,640 triangles; extreme physics-domain aspect is capped at 32:1 while actual source fit/aspect remains unchanged. Auto mesh detail follows the selected output tier, otherwise Balanced. There are fixed bounds on constraints, substeps, iterations, event history and arrays.

The renderer owns two programs (mesh and exact clean source), one source texture, two VAOs and one vertex/index buffer pair. It has no feedback textures, offscreen render targets, external assets or preparation worker. Vertex data uploads only when the physical pose changes or resources reset; indices remain static. A 4096² RGBA8 source is at most 64 MiB; maximum vertex/index storage is below 0.19 MiB. Solver typed arrays are approximately 1 MiB at the maximum grid, plus a bounded edge table and JavaScript object overhead. Color/depth drawing buffers and driver storage are separate and viewport dependent.

Output follows the existing Low 960, Balanced 1920, High 2560 and viewport-based Auto long-edge policy. Auto is bounded, not a measured GPU feedback controller. Disposal releases textures, programs, VAOs, buffers and solver references. Sustained native-GPU performance remains an acceptance item, rather than an assumption from loop bounds.

## Validation and review

Repeatable browser command: `node scripts/verify-canvas-membrane.mjs`. Actual renderer captures, a labeled six-pattern contact sheet, four anchor layouts, Surface/Cutout examples, three-source verse/build/pre-drop/drop/recovery frames, application publication, standard controls, `review.json` and a published-canvas WebM are under ignored `artifacts/canvas-membrane/`. The recording changes finish/pattern while rendering. No generated concept image is substituted for actual output.

- **20 new unit cases passed:** connected topology/aspect/maximum budgets; identical 30/60/120 FPS fixed-step poses; all four anchor layouts under extreme forcing; hard strain/per-axis velocity/depth bounds; pause, one-time localized impulse, dropped-frame limits and rest reset; public registration, old-save normalization, serialization/provenance, finite/clamped controls and endpoints; all eleven canonical trigger identities; manual/resume precedence, audio zero, automatic sections, Flatten recovery and transport resets. The focused render-routing suite also passed its seven cases. Existing CONTOUR, INLAY and preset-provenance suites passed 30 additional regression cases.
- **141 distinct browser checks passed**, with no page/WebGL errors. Five source families cover angular SVG with holes/islands, thin PNG geometry, multicolor/near-transparent PNG, portrait-aspect opaque artwork and the existing wide STAGELESS wordmark, across all six patterns. Verified source-visible geometry, distinct programs, cutout negative space, explicit backing/removal, visible physical/material controls, damping during impulse recovery, all anchor layouts and strain limits, static upload caching, exact clean equivalence against the existing renderer for all fits and transformed sources, A→B→A, empty alpha, video texture changes retaining the mesh/paused physical state, all trigger types, actual rebound/Flatten hold, real application/store source routing, Show/Layer ownership, context recovery, controls, serialization and recording from the published canvas.
- **Measured software-renderer samples:** Chromium reported ANGLE/Vulkan SwiftShader. Low mesh uses 493 vertices/896 triangles on the standard fixture. Four-frame samples including `gl.finish()` averaged 2.88 ms at 480×270, 7.53 ms at 960×540, and 6.82 ms for logical 1920×1080 capped to 960×540 by Low quality. Last-step simulation work was approximately 0.9–1.0 ms for these samples. Source texture storage was 0.49 MiB and mesh GPU buffers approximately 20.7 KiB. The published transition recording was 106,258 bytes. These short samples do not certify sustained 60 FPS at native 1080p or native target hardware.
- **Repository checks:** focused TypeScript passed for all 14 touched/new TS/TSX files; touched-file ESLint passed without warnings; `npx vite build` passed, retaining the existing chunk-size advisory. Asset audit passed with zero policy violations. Diff whitespace review passed. Full repository TypeScript/build retains the previously identified `ModelArtifact.effectiveGeometry` fixture errors at `src/features/models/state/modelEditorStore.test.ts:57,146`; the known unrelated broad Canvas control/store failures were not rerun.
- **Storage:** runtime/test/source asset binaries **+0 bytes**. Changes add code, focused test tooling and Markdown. Evidence stays ignored; no unique original media was removed or visually downgraded. No commit was requested.

Human visual acceptance precedes final catalog artwork/publication. Native target-GPU sustained performance, long-duration endurance, real portrait photography, authenticated cloud save/reload and physical Electron CAST receivers remain unverified. The local harness validates the shared published frame and output capability, not external hardware or authenticated accounts. Review the real recording, then load branding/photo/video in Canvas Source and compare preview, screenshot, recording and CAST at equal fit/aspect before final publication.
