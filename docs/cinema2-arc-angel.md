# ARC ANGEL — reference-matched procedural composition

The current character specification is **Anatomical geometry reconstruction** below, based on the second supplied levitating humanoid reference. Earlier reference details and validation records are retained as history.

## Earlier authored target — 2026-12-01 (superseded character shape)

The supplied simplified reference is the visual authority: one faceted grey humanoid with **two arms**, open upward-facing hands, joined descending legs, broad layered wings, and one bright tilted halo above the head. The left wing rises steeply beyond the upper frame; the right wing spreads outward. A low, close perspective makes the figure monumental. Thin interrupted orbital rings, a few floating cubes/prisms and tiny circular markers sit in an open dark teal/amber atmosphere. Warm upper-left light and cool right rim light define pale polygon edges. Fine panel lines describe the body and feathers. There is no cathedral, floor, dais, robe, hood, extra arm fan or bronze mechanical clockwork.

All scene content is original procedural geometry. No geometry, image, texture or animation from the former restricted Angel GLB, or from the supplied reference image, is loaded or redistributed. The reference informs composition and visual treatment; it is not used as a billboard or texture.

## Geometry and rendering

World space is Y-up. The figure is centered at the sternum, approximately y=-3.8 to 2.6; a horizontal tilted halo sits above the head. Shoulder, elbow, wrist, neck, hip and knee pivots stay connected. Each wing has three parent-relative joints with overlapping primary and covert feather layers. Individual feathers curve and taper to narrow tips instead of forming a straight comb. Shared instanced geometry keeps the layered wings inexpensive.

The rest pose is deliberately asymmetric like the reference. The left wing sweeps upward, the right extends sideways, both hands open below the shoulder line, and the feet taper toward a common descending silhouette. A low front three-quarter camera targets above the sternum; its six shared routes remain in front of the figure. The shared camera runtime supplies BPM timing, safety and aspect protection. Portrait views preserve the figure; landscape views allow the large wing silhouette to approach or cross the frame edges.

The native module supplies scene content through `Cinema2ThreeSceneBridge`; that bridge remains the only renderer/camera/HDR/depth owner. Standard PBR surfaces use faceted shading, original procedural panel lines and restrained rim emission. Shared atmospheric lighting, HDR bloom and cinematic finish complete the output. A world-space sky enclosure supplies the open teal/amber field. No separate renderer, screenshot overlay or local Audio Intelligence analyzer is introduced.

## Motion and musical authority

The existing twelve native programs and canonical eleven Pattern Change triggers remain. Awakening opens the wings slowly; Divine Orbit sweeps feathers; Communion draws the hands inward; Ascension lifts the arms and wing tips; Revelation ripples the feathers; Eclipse folds the silhouette; Judgment expands on impact; Transcendence opens fully; Procession staggers wing travel; Incantation alternates the hands; Cathedral holds a ceremonial pose; Dissolution relaxes and closes.

Shared Audio Intelligence reaches existing choreography targets. Bass/sub lift the wing roots and torso; kick adds a short arm gesture; snare accents elbows, wrists and feather sweep; high energy adds secondary feather movement; build contracts and charges the composition; drop releases the arms and wings; vocals reduce travel. Pattern weights crossfade joint targets. There is no preset-local beat detector, mood analyzer or alternate musical clock.

BPM Sync uses the shared clock and Audio Dock permission. Sync off uses the shared 90-BPM reference pace. Animation Rate scales beat-space movement. Pause holds the pose; seeks, source changes and preset re-entry reset transient history. Lock Off and zero Movement/Articulation hold a connected rest pose; zero Wing Motion holds the wings. Flash Accents bounds event lighting independently.

## Authority matrix

| Property | User authority | Temporary shared modulation | Automatic behavior |
| --- | --- | --- | --- |
| Pattern / Pattern Change / Trigger | Twelve patterns; eleven canonical events | Fresh trigger identities only | Shared Mood Conductor; temporary build/drop overrides; saved controls unchanged |
| Arms / wings / body | Movement, Articulation, Arm Spread, Wing Spread, Wing Motion, Blend, Secondary Motion, Levitation | Bounded band/event/build/drop/vocal offsets | Baseline-relative mood drives |
| Camera | Six modes, Motion permission, Amount, Speed | Shared build approach / drop release | Shared camera runtime only |
| Visibility / scale | Hard model permission; bounded framing | None | Cannot override visibility or user framing |
| Rings / prisms / markers | Existing stable control IDs, relabeled for orbital arcs, prism drift, beacons and accents | Pattern cues, high/air, impacts and structural events | Shared bounded mood drives |
| Trails / particles | User amounts; history reset on discontinuity | Actual wrist motion and music | Shared activity / shock drives |
| Bloom / atmosphere / finish / reflection | Existing Effects controls | Shared HDR/depth and mood drives | Baseline-relative, range-limited |
| Six palette roles | Background, Structure, Primary, Secondary, Accent, Body | None | Editable in all modes |

The Inspector's shared Auto Performance lock applies to Design, Effects and Master Controls except Auto Performance and BPM Sync; Palette stays editable. Manual Pattern edits otherwise establish the base immediately without turning Pattern Change off. Stable preset/module/control IDs remain. Revision 5 uses the existing Stage fallback to the new authored defaults when restoring an older incompatible parameter revision; current-revision saved state restores normally. Former stage control IDs now govern the documented orbital/prism vocabulary rather than hidden architecture.

## Validation and storage

Production-canvas review must compare the figure count, pose, wing shape, framing, halo, negative space and lighting with the supplied reference before mechanical checks can establish completion. Focused geometry/authority checks and the real Cinema 2.0 browser harness cover the shared musical path, controls, patterns, pause/seek, resize and disposal. Evidence stays in ignored `artifacts/arc-angel-review/`.

No binary runtime or test assets are required. Preserve the ignored former GLB locally. Run the repository asset audit and development-export dry-run; record actual results and net storage changes. Human visual acceptance and end-to-end recording/casting remain separate from automated rendering checks.

### Recorded checks — 2026-12-01

- Thirteen focused tests passed: seven preset authoring checks and six geometry, two-arm pose, visible-palms, musical articulation and resource-cleanup checks. Targeted ESLint and a TypeScript project containing the changed preset/modules and their tests passed.
- The real Cinema 2.0 browser suite passed on Apple M3 Pro / ANGLE Metal: all twelve poses, nine geometry controls, six palette roles, quiet/build/snare/drop response, fresh triggers, pause/resume, Lock Off, seek, six camera modes, Auto Performance, portrait/ultrawide, re-entry and disposal. No GLB/GLTF payloads or render/effect/module failures occurred. The final palm presentation change has additional focused pose coverage and a full-resolution GPU capture.
- Vite production bundling passed. Repository-wide TypeScript was not repeated: the previously reported unrelated ModelArtifact fixture failures are outside this visual revision. The changed source and tests passed their focused typecheck.
- Asset audit and standard development-export dry-run passed. Runtime/test binary assets and preserved originals each change by **0 bytes**. No source model or reference image was added to runtime assets.
- Actual canvas evidence: `artifacts/arc-angel-review/sculpted-baseline.png` (1280×720), `report.json`, twelve pattern images, music/drop and aspect captures. Human artistic approval against the supplied reference and end-to-end recording/casting review remain outstanding. No commit or publication was requested.

### Final visual and motion refinement — 2026-12-01

The sky now uses the same sRGB output conversion as the shared Three renderer, restoring the intended warm shafts and teal atmosphere. Each wing carries eighteen broad asymmetric primary feathers and eighteen shorter coverts; their orientation fans continuously across all three joints. Feather tips curve outward and upward. Build contraction, drop expansion and arm gestures have a larger bounded range; Movement, Articulation, Wing Motion and Motion Safety still gate the contributions. Authored Reflection Strength is 0.12 and Cinematic Finish is 0.72, with broader localized bloom.

Sixteen focused tests passed (seven preset authoring, six geometry/pose/lifecycle, three Auto Performance coverage), along with targeted lint, focused TypeScript, the production GPU acceptance suite and Vite bundling. The asset audit and development-export dry-run passed. No GLB payloads or renderer/module/effect failures were reported.

A uniquely named 1920×1080 PNG and silent VP9/WebM motion preview were captured from the actual Cinema 2.0 renderer. The clip exercises deterministic quiet, build, drop and vocal-release Audio Intelligence cues with shared Auto Performance enabled. Video decoding and a mid-clip frame were checked; this is a motion demonstration, not a recording of a supplied song.

- Still: `arc-angel-finished-20823e42-d911-43b6-967d-3d8dfe3d725e.png`
- Motion: `arc-angel-finished-20823e42-d911-43b6-967d-3d8dfe3d725e.webm`
- Location: ignored `artifacts/arc-angel-review/`

Runtime binary assets, binary test fixtures and preserved original models each change by **0 bytes**. The source/documentation net change is approximately **-19.9 KiB** relative to the Git checkpoint, excluding unrelated Brand Kit work. Temporary preview media stays ignored for human review. Existing saved parameters can retain earlier values; Reset Parameters restores this authored look. Human artistic approval and the application's end-to-end recording/casting workflow remain outside these automated checks. Changes are uncommitted.

## Updated character specification — 2026-12-01

The latest supplied front-view reference (`codex-clipboard-d826564f-f160-4282-8e4d-4809f985f32a.png`) supersedes the earlier character anatomy: upright, broad angular shoulders and chest, a narrow waist, a compact pelvis, long close-set legs, a small featureless faceted head, two lowered bent arms ending in compact polygonal hands, and symmetric arched wings with broad overlapping triangular feather plates. Body and wings use the same pale material family. Cylindrical muscles, tubular fingers, dense quad-grid seams, the waist belt and asymmetric swept feather silhouette are removed. The image is a shape reference only, not a runtime texture or model.

Geometry stays Y-up with connected shoulder/elbow/wrist and hip/knee pivots. Authored polygon rings, capped ends and triangulated surfaces produce the large facets; wing roots rise from behind the shoulders into three articulated spans per side. Twelve broad primaries plus twelve smaller coverts per wing retain inexpensive instancing; low quality uses nine of each. Existing twelve patterns, Audio Intelligence channels, shared timing, camera authority, palette controls and hard-zero permissions remain. The scene/halo/orbits retain their existing identity. No preset ID, revision or parameter migration is needed for this geometry-only change.

Validation will check actual anatomy, symmetric rest wings and close-set legs in addition to the existing audio, controls and resource tests. Production-canvas review and unique fresh captures are required; human approval of the updated character remains separate.

### Updated-character validation and evidence

Thirteen focused tests passed (seven preset authoring; six anatomy, symmetry, articulation, hard-zero and resource-lifecycle tests). The production GPU suite passed on Apple M3 Pro / ANGLE Metal: twelve patterns, manual body/wing controls, six palette roles, quiet/build/snare/drop response, canonical event progression, pause/resume/seek/lockoff, shared camera modes, Auto Performance saved authority, portrait/ultrawide resize, re-entry and resource release. No external model payloads or module/render/effect errors occurred. Focused TypeScript and ESLint passed; Vite production bundling passed with its existing large-chunk advisory. Asset audit reported zero policy violations and the standard development-export dry-run passed.

Fresh actual-renderer evidence: `artifacts/arc-angel-review/arc-angel-finished-89ef605a-402f-458c-bd57-ea01c9891284.png` and `.webm`. The silent 1080p motion demonstration uses deterministic quiet/build/drop/vocal cues. The video was decoded and its moving wing/arm pose checked. Evidence stays ignored; the supplied image is not copied into runtime assets. The earlier palm-facing test is intentionally replaced by broad shoulder-to-waist, lowered angular hand, close-hip and mirrored resting-wing assertions for the latest reference.

Storage for this change: runtime binaries **0 bytes**, binary test fixtures **0 bytes**, source/tests/documentation **2665 bytes net** relative to the starting checkpoint. No originals were removed. Changes are uncommitted. Human acceptance of this new character shape remains pending; existing recording/casting limitations are unchanged.

## Anatomical geometry reconstruction — 2026-12-01

The current anatomy target is the second reference supplied with the ARCHANGEL reconstruction request: a slender, sculpted, faceted celestial humanoid with a raised abstract cranium, integrated neck/clavicles, rib cage and abdominal planes flowing into the pelvis, relaxed open palms, staggered bent legs and anatomical descending feet. This supersedes the upright block-profile body described above. Preserve the current wings, feathers, halo, environment, palette, shaders, light setup, camera and all existing musical/transport/permission logic.

Implementation scope: construct bounded closed BufferGeometry from nonuniform anatomical cross-sections, with authored centerline curvature and localized front/back volume. Keep the named dynamic joints and their existing musical offsets; use static anatomical bind groups to establish the levitating pose without rotating the wing rig. Geometry and normals are built once per sculpture construction and disposed through its existing ownership set. Compare identical production-camera/time/settings captures before and after, plus diagnostic front/three-quarter/side rotations; measure body and whole-sculpture triangles, vertices, unique geometry bytes and mesh counts. Verify finite, nondegenerate geometry, connected joint envelopes, all twelve programs, zero motion/Lock Off, wing invariance and disposal.


### Implementation and measured geometry

The audit confirmed that the prior figure was not an imported or skeletal model: it used closed, custom indexed ring profiles, independent meshes and named transform groups. The old shared six/eight-sided profiles used uniform circumferential samples, computed vertex normals and the existing flat-shaded PBR/rim material. The current reconstruction replaces the body profiles in `ArcAngelAnatomy.ts`; `ArcAngelSculpture.ts` still owns materials, dynamic joints, feather instances and resource disposal.

- Head/neck: shaped rounded cranial sections, forehead/occipital volume, jaw/chin taper and an abstract raised facial plane; tapered neck sections overlap the trapezius and jaw.
- Torso/pelvis: one continuous closed mesh from clavicle/rib cage through paired pectoral planes, sternum, obliques, abdomen and lumbar curvature into the rounded pelvis. Width, depth, anterior/posterior fullness and section centerlines vary independently.
- Arms/hands: rounded faceted deltoid and upper-arm contours, curved forearm sections, narrow wrists, and a palm, thumb and four gently curved fingers consolidated into one hand geometry. Baked wrist extension and supination expose the palms.
- Legs/feet: shaped thigh/calf/knee profiles, narrow ankles, recognizable heel/instep/forefoot volumes and blunt toe regions. Static hip/knee bind groups provide counter-rotation, slight inward convergence, depth staggering and knee flexion. Extended thigh roots overlap inside the pelvis.
- Pose: a static body-only frame supplies the three-quarter turn and backward extension. The existing `sternum-pivot`, neck, shoulder, elbow, wrist, hip and knee identifiers remain; all formulas in `apply()` and all Performance/Pattern/Audio Intelligence/transport code remain unchanged. Wings remain attached directly to the original sternum group and the halo remains on the original figure root.

| Sculpture measurement, High quality | Before | After |
| --- | ---: | ---: |
| Rendered body triangles | 740 | 2,792 |
| Unique body position vertices | 301 | 884 |
| Unique body geometry buffers, including normals/UV/index | 12,560 B | 38,560 B |
| Body meshes | 15 | 15 |
| Whole figure triangles, including instanced feathers and halo | 3,628 | 5,680 |
| Whole figure meshes | 34 | 34 |

The increase is 2,052 rendered triangles and 26,000 buffer bytes (25.4 KiB). Geometry is constructed once, shared between paired limbs, and never rewritten by animation. Hand construction disposes its temporary CPU-only component geometries after merging. There are no new materials, shader programs, runtime dependencies, textures or external models. Actual FPS/long-duration performance certification is not inferred from triangle counts.

### Reconstruction verification

Fourteen focused tests passed: seven preset integration checks and seven sculpture checks. Coverage includes finite unit normals, closed two-manifold edges, nondegenerate triangles, anatomical volumes/open palms, static geometry buffers across all twelve programs, musical articulation, zero Movement/Articulation/Wing Motion and Lock Off, visibility/quality and disposal. Focused TypeScript and ESLint passed. The existing real Cinema 2.0 GPU suite passed on Apple M3 Pro / ANGLE Metal: all twelve programs, geometry controls, palette, shared music/build/snare/drop, Pattern Change, pause/resume, Lock Off, seek, camera modes, Auto Performance, portrait/ultrawide, re-entry and resource cleanup; no page errors, external model requests or module/pass/effect failures.

Matched 1500×864 production captures and geometry snapshots are retained in ignored `artifacts/archangel-anatomy/`: `before-production.png`, `after-production.png`, `before.json` and `after.json`. Camera values, material properties, wing vertex/index buffers and feather instance transforms compare identically at the same held state. Diagnostic `after-front.png`, `after-three-quarter.png` and `after-side.png` rotate the figure for inspection and hide the wings/halo only in the test capture, so the anatomy is unobstructed; these are not shipped scene changes. The production GPU suite report remains in ignored `artifacts/arc-angel-review/report.json`.

The figure remains intentionally abstract and faceted. Limbs retain overlapping closed meshes at articulated joints rather than a welded/skinned surface; fingers have authored relaxed curves and follow their wrist, without independent finger animation. Human artistic acceptance of the silhouette remains pending. No commit or publication was requested.

Asset audit passed with zero policy violations; the development-export dry run passed. Net runtime binary assets: **0 bytes**. Net binary test fixtures: **0 bytes**. No originals were removed. Net source/tests/documentation: **16322 bytes**. Temporary reference/render evidence remains ignored.
