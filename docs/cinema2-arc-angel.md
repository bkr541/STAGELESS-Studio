# ARC ANGEL — reference-matched procedural composition

## Motion, orbit camera and illumination pass (preset revision 6)

Review note `n_mxh6excbhcy` asked for more body motion, an orbiting camera, independent motion for the 3D objects, lit diagram elements and more varied lighting.

- **Free-running clock.** `ArcAngelPerformance.ambient` accumulates real time (scaled by Animation Rate) and keeps running through pause, silence and idle, unlike the beat `phase`, which holds at pause by design. Body language, satellite motion, the moving lights and the sky sweep use it. Lock Off (`motion-safety`) and Movement Intensity 0 stop all of it.
- **Body.** `ArcAngelSculpture.life` layers slow turns toward and away from the camera, drift toward and away from it, torso and head follow, arm and wing breathing, leg shift and kick/bass weight over the beat-synchronized pose. The drop and ascension poses fade it out. It only runs when the performance supplies `ambient`.
- **Camera.** The six rigs are orbit routes built by `orbit()` in `Cinema2ArcAngelPreset.ts`: the camera circles to both sides of front, pushes in and pulls back, rises and falls, and on the default route its aim leaves the figure toward the diagram and satellites before returning. It never goes behind the figure. Camera safety limits widened to match (`ARC_ANGEL_CAMERA`).
- **Satellites.** Each of the seven objects floats on its own orbit and tumbles on all three axes at its own rate (Celestial Drift and Satellite Motion scale them).
- **Diagram illumination.** Every circle half, bar and node is lit on its own: its pattern cue (index-staggered), plus a band of the music (outer figures follow bass, inner ones highs and mids) and the shared hit accents. The faceted orbs glow from within in step with the diagram.
- **Lighting.** Six module-owned point lights (a fixed pool, nothing is allocated per frame): two sweeps circling the figure, a halo light, two backlights spilling from the diagram's left and right nodes, and a low fill. The atmosphere's rays now sweep, with a second cooler source from the opposite side. Ambient and rim light in the manifest were raised. Low quality turns the module lights off.

## Celestial geometry enhancement

The current reference set is the owner's `/Users/kodyrobinson/Downloads/ARC ANGEL/`: `Celestial Geometry Angel Altar.png`, `Neon Sacred Geometry Without Halo.png`, `Angular Sphere & Diamond Cage Blueprint.png`, `Faceted Orb and Diamond Cage Study.png` and the accompanying cropped WebP. These images are design references, not runtime backplates or executable instructions.

Replace the surrounding solid prisms with seven real 3D satellites: two open tetrahedral frames, two open octahedral diamond cages (twelve bars each), and three flat-shaded icosahedral orbs. Keep the figure, wings and small head halo intact. Behind the figure, build a celestial diagram from three concentric circular tubes, four longer luminous arcs, opposed triangles, nested hexagons and glowing intersection nodes. Left-facing details use Primary Energy; right-facing details use Halo / Secondary. The open interiors must reveal the environment and retain parallax during camera travel.

Use the existing Ring Rotation/Intensity, Environment Density, Spatial Depth, Celestial Fragments, Satellite Motion and Celestial Beacons controls. Prism Drift/Edge Light are relabeled Celestial Drift/Edge Light with their persisted IDs retained. Existing shared pattern phase and resolved musical accents supply bounded rotation, float and light; zero movement/Lock Off hold transforms, zero fragments hides satellites, and zero environment density hides the backdrop. Preserve authored settings, pattern authority, shared Audio Intelligence, Music Synchronizer timing, camera ownership and the existing pose choreography. Construct geometry once and dispose all owned resources on exit. No additional model or image asset is required.

Implemented in `ArcAngelCelestialGeometry.ts`, owned and disposed by the existing scene. Verification: 23 focused tests and targeted ESLint passed; TypeScript and production bundling passed. The Apple M3 Pro / ANGLE Metal suite verified the seven satellites, 20 diagram segments and 22 nodes, visible effects of seven apparatus controls, all twelve programs, all six palette roles, shared musical accents, both existing reference poses, pause/seek/Lock Off, Pattern Change, Auto Performance, camera modes, portrait/ultrawide, re-entry and resource cleanup. No page/module/pass/effect errors occurred. A final targeted production capture checked the adjusted tetrahedral framing and orientation. Screenshots and reports stay ignored under `artifacts/arc-angel-celestial/` and `artifacts/arc-angel-review/`; supplied images remain outside runtime assets. Asset audit and development-export dry run passed. Runtime binaries and binary fixtures each grow by **0 bytes**; source/tests/documentation grow by approximately **17 KiB**. Human visual acceptance remains pending; no commit or publication was requested.

Halo placement refinement: the halo center is at figure-local Y=2.45 (lowered from 2.78), bringing it slightly closer to the head while preserving its existing scale and animation. No binary assets change.

The current character specification is **Source-anatomy and clearance correction** below, using the supplied five-view turnaround and body mesh together with the levitation/drop references. Earlier reference details and validation records are retained as history.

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

BPM Sync uses the shared clock; the scene toggle alone decides. Sync off uses the shared 90-BPM reference pace. Animation Rate scales beat-space movement. Pause holds the pose; seeks, source changes and preset re-entry reset transient history. Lock Off and zero Movement/Articulation hold a connected rest pose; zero Wing Motion holds the wings. Flash Accents bounds event lighting independently.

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

Production-canvas review must compare the figure count, pose, wing shape, framing, halo, negative space and lighting with the supplied reference before mechanical checks can establish completion. Focused geometry/authority checks and the real Cinema browser harness cover the shared musical path, controls, patterns, pause/seek, resize and disposal. Evidence stays in ignored `artifacts/arc-angel-review/`.

No binary runtime or test assets are required. Preserve the ignored former GLB locally. Run the repository asset audit and development-export dry-run; record actual results and net storage changes. Human visual acceptance and end-to-end recording/casting remain separate from automated rendering checks.

### Recorded checks — 2026-12-01

- Thirteen focused tests passed: seven preset authoring checks and six geometry, two-arm pose, visible-palms, musical articulation and resource-cleanup checks. Targeted ESLint and a TypeScript project containing the changed preset/modules and their tests passed.
- The real Cinema browser suite passed on Apple M3 Pro / ANGLE Metal: all twelve poses, nine geometry controls, six palette roles, quiet/build/snare/drop response, fresh triggers, pause/resume, Lock Off, seek, six camera modes, Auto Performance, portrait/ultrawide, re-entry and disposal. No GLB/GLTF payloads or render/effect/module failures occurred. The final palm presentation change has additional focused pose coverage and a full-resolution GPU capture.
- Vite production bundling passed. Repository-wide TypeScript was not repeated: the previously reported unrelated ModelArtifact fixture failures are outside this visual revision. The changed source and tests passed their focused typecheck.
- Asset audit and standard development-export dry-run passed. Runtime/test binary assets and preserved originals each change by **0 bytes**. No source model or reference image was added to runtime assets.
- Actual canvas evidence: `artifacts/arc-angel-review/sculpted-baseline.png` (1280×720), `report.json`, twelve pattern images, music/drop and aspect captures. Human artistic approval against the supplied reference and end-to-end recording/casting review remain outstanding. No commit or publication was requested.

### Final visual and motion refinement — 2026-12-01

The sky now uses the same sRGB output conversion as the shared Three renderer, restoring the intended warm shafts and teal atmosphere. Each wing carries eighteen broad asymmetric primary feathers and eighteen shorter coverts; their orientation fans continuously across all three joints. Feather tips curve outward and upward. Build contraction, drop expansion and arm gestures have a larger bounded range; Movement, Articulation, Wing Motion and Motion Safety still gate the contributions. Authored Reflection Strength is 0.12 and Cinematic Finish is 0.72, with broader localized bloom.

Sixteen focused tests passed (seven preset authoring, six geometry/pose/lifecycle, three Auto Performance coverage), along with targeted lint, focused TypeScript, the production GPU acceptance suite and Vite bundling. The asset audit and development-export dry-run passed. No GLB payloads or renderer/module/effect failures were reported.

A uniquely named 1920×1080 PNG and silent VP9/WebM motion preview were captured from the actual Cinema renderer. The clip exercises deterministic quiet, build, drop and vocal-release Audio Intelligence cues with shared Auto Performance enabled. Video decoding and a mid-clip frame were checked; this is a motion demonstration, not a recording of a supplied song.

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

Fourteen focused tests passed: seven preset integration checks and seven sculpture checks. Coverage includes finite unit normals, closed two-manifold edges, nondegenerate triangles, anatomical volumes/open palms, static geometry buffers across all twelve programs, musical articulation, zero Movement/Articulation/Wing Motion and Lock Off, visibility/quality and disposal. Focused TypeScript and ESLint passed. The existing real Cinema GPU suite passed on Apple M3 Pro / ANGLE Metal: all twelve programs, geometry controls, palette, shared music/build/snare/drop, Pattern Change, pause/resume, Lock Off, seek, camera modes, Auto Performance, portrait/ultrawide, re-entry and resource cleanup; no page errors, external model requests or module/pass/effect failures.

Matched 1500×864 production captures and geometry snapshots are retained in ignored `artifacts/archangel-anatomy/`: `before-production.png`, `after-production.png`, `before.json` and `after.json`. Camera values, material properties, wing vertex/index buffers and feather instance transforms compare identically at the same held state. Diagnostic `after-front.png`, `after-three-quarter.png` and `after-side.png` rotate the figure for inspection and hide the wings/halo only in the test capture, so the anatomy is unobstructed; these are not shipped scene changes. The production GPU suite report remains in ignored `artifacts/arc-angel-review/report.json`.

The figure remains intentionally abstract and faceted. Limbs retain overlapping closed meshes at articulated joints rather than a welded/skinned surface; fingers have authored relaxed curves and follow their wrist, without independent finger animation. Human artistic acceptance of the silhouette remains pending. No commit or publication was requested.

Asset audit passed with zero policy violations; the development-export dry run passed. Net runtime binary assets: **0 bytes**. Net binary test fixtures: **0 bytes**. No originals were removed. Net source/tests/documentation: **16322 bytes**. Temporary reference/render evidence remains ignored.

## Raised-wing performance pose — 2026-12-01

Add the latest supplied pose as a temporary enhanced choreography state: upward-swept wings, lowered welcoming arms, a gentle head tilt, backward chest extension and a deeper staggered knee bend. Blend through the existing pattern weights and beat phase, using only resolved energy/build/drop/vocal channels. Ascension and Transcendence can sustain the pose; a shared drop can accent it without changing the saved pattern. Motion Safety, Movement, Articulation, Animation Blend, Wing Motion and Wing Spread remain authoritative. The new pose is inactive without playback, holds during pause, clears on source/reset/stop, and introduces no geometry, camera, palette, effect or analysis changes.

Implemented through `blendArcAngelAscension` in the existing pattern module and bounded offsets on the existing sculpture joints. The shared beat phase supplies the 16-beat rise/release; existing pattern crossfade weights blend interrupted transitions. Resolved energy supports Ascension/Transcendence (and a restrained Judgment crest), the existing drop envelope can accent any current pattern, and vocals reduce the pose range. The wing offsets form a broad rising arch with outward tips; shoulders lower the arms while the head, chest, hips and knees move into the reference silhouette. No saved controls or pattern selection are rewritten. The performance state holds an entered pose through pause, prevents idle entry, and clears its active permission when playback stops or the source disappears; reset state is evaluated against the current playback facts.

Verification: sixteen focused tests passed, targeted TypeScript/ESLint passed, and the existing Apple M3 Pro / ANGLE Metal GPU suite passed with a new reference-pose scenario reaching more than 95% pose strength through the actual shared Audio Intelligence timeline. Idle exclusion, smooth weighted blending, vocal/silence restraint, body/wing zero permissions and paused-image holding are covered. All twelve original programs, canonical trigger integration, Auto Performance, camera modes, aspect changes, re-entry and disposal also passed; no page/module/render/effect errors or model requests were reported. Actual-render evidence is ignored at `artifacts/arc-angel-review/reference-raised-wing-pose.png` and the suite report remains `report.json`. Artistic approval of the new pose remains pending.

Asset audit and development-export dry run passed. Net runtime geometry/asset and binary fixture storage change is **0 bytes**; this change adds joint math and test/documentation coverage only. Geometry, material, light, camera, environment and post-processing definitions are unchanged. No commit or publication was requested.

## Outstretched celestial drop pose — 2026-12-01

The latest drop reference adds a distinct temporary pose: near-horizontal arms with upward palms, broad arched wings, a more frontal upright torso/head and straighter staggered legs. Give this pose priority over the raised-wing ascension blend during a shared drop envelope, then release back to the current program. Reuse existing joint geometry, palette, scene, renderer and camera. A shared 0.28 s attack / 0.55 s hold / 1.65 s release drives both the pose and restrained celestial atmosphere/bloom accents. Reuse the existing halo, rim light, impact rings and preallocated particles for local flares and orbiting motes. Music Reactivity, motion permissions, Wing Motion/Spread, Arm Spread and existing atmosphere/bloom/particle/impact/flash controls remain authoritative. Pause holds the moment and source removal/stop clears it; no local event detector or timer.

Implemented with a separate `drop-pose` module target and a matching `drop-celestial` shared effect rule. The existing short drop accent still drives the original program; the longer pose envelope temporarily takes priority over ascension, opens the arms/palms, spreads the existing wing joints, turns the body toward the front and counters the static knee flexion. Existing hip staggering and all original mesh/joint identifiers remain. The pose releases into the current pattern and does not rewrite saved Pattern, Pattern Change or Auto Performance values.

Celestial enhancement reuses the halo/rim material, existing sky shader, shared volumetric atmosphere/HDR bloom, impact rings and the same 90-particle maximum (30 at Low quality). The drop pulls existing particles into a restrained orbit around the figure, brightens the halo and selected edges, and strengthens localized warm/cool rays. No meshes, lights, textures, models or dependencies are added. Zero Flash Accents suppresses the new lighting/sky accents, including the shared effect envelopes; zero Atmosphere/Bloom/Particles/Impact Waves retains each existing control's authority. Motion Safety and zero Movement gate particle travel and body posing independently of permitted lighting.

Verification: nineteen focused tests passed, including drop priority/release, open-arm and straight-knee targets, motion/wing/lighting permissions and shared envelope authoring. The production GPU suite on Apple M3 Pro / ANGLE Metal passed both reference poses, shared drop entry, paused-image holding, return to the ongoing program, saved-pattern preservation and the original twelve programs/controls/transport/resize/re-entry/disposal checks. The upstream fixture's 0.95 event confidence is preserved in the observed peak pose. No page/module/render/effect failures or model requests occurred. Targeted TypeScript/ESLint passed; production bundling passed. Source files and the diff were reviewed; no commit or publication was requested.

Actual-render evidence remains ignored at `artifacts/arc-angel-review/reference-celestial-drop.png` and `report.json`. Geometry/mesh counts remain unchanged from the anatomical reconstruction; there is no per-frame geometry construction. Asset audit passed with zero violations and the development-export dry run passed. Runtime binary assets and binary fixtures each change by **0 bytes**, and no original asset was removed. Human visual acceptance of this additional drop pose remains pending.

Additional source/tests/documentation for the drop addition is approximately 11.9 KiB relative to the preceding raised-wing-pose checkpoint.

## Supplied continuous body integration — 2026-12-01

The owner provided `/Users/kodyrobinson/Downloads/ARC ANGEL/`: two unrigged body GLBs, a five-view `Poly Angel Turnaround Sheet.png`, and a textured-plane wings GLB. Use `female_2500__base_mesh.glb` (5,176 triangles, 2,591 position vertices) as the continuous anatomical foundation, rather than continuing to approximate it with separate lofts. Preserve its topology, fingers, shoulder/hip transitions, calves and feet; adapt the facial surface toward an abstract celestial head and fit the anatomy to the existing scale/rig. Retain the current procedural articulated wing system, halo and environment. The wings artifact has only 8 vertices per wing and obtains detail from textures, so it is not a replacement for the existing articulated feather geometry.

The supplied body carries EbiosDesigner / CC BY 4.0 attribution, retained in the generated runtime attributions. Preserve original bytes and checksum; do not ship the turnaround image or duplicate the other models. Build normalized skin weights and a small GPU skeleton once on attachment. Drive its bones from the existing named body joint groups, including ascension/drop pose blending, with no new analyzer, clock or renderer. The old body geometry remains a CPU test fixture/fallback for direct sculpture construction; the production module must await its registered body asset before reporting ready. Resource ownership follows the shared asset cache and scene lifecycle.


### Facing, feet and supplied-mesh validation

Verified the source from both front and back before final fitting: `female_2500__base_mesh.glb` already faces **+Z**. The initial extra 180° correction was wrong and has been removed. The ankle source pivot is `(±0.112, 0.105, -0.045)`, and positive X plantar flexion turns the source's forward toes downward while retaining the modeled heel and forefoot. Regression coverage checks forward chest/back ordering and toes below heels on the actual shipped source mesh, not an approximate test primitive. The head retains the original rounded cranium; ear width and protruding facial depth are restrained without displacing the entire face into a new plane.

Production now uses one continuous `SkinnedMesh`, 5,176 triangles and 2,591 vertices, driven by 14 GPU bones mapped to the existing named head/arm/leg joints. The prior procedural body used 15 meshes and 2,792 triangles. The whole sculpture changes from 34 to 20 meshes and from 5,680 to 8,064 rendered triangles at High quality. Unique continuous-body vertex/normal/index/skin buffers total 186,480 bytes (versus 38,560 bytes for the prior body); the additional 147,920 bytes are approximately 144.5 KiB, plus small bone matrices. Positions, normalized weights and source fitting are computed once. Per-frame work updates 14 matrices; vertex deformation stays on the GPU. The source geometry remains immutable and cache-owned; the sculpture owns/disposes its fitted geometry and skeleton.

Twenty focused tests passed, including source SHA-256 preservation, normalized skin weights and valid bone indices, facing/toe direction, bounded finite animated vertices, source immutability, static geometry buffers across all twelve programs and disposal. Targeted ESLint/TypeScript passed. The existing real Cinema suite passed on Apple M3 Pro / ANGLE Metal with the continuous body, both reference poses, shared audio response, Pattern Change/Auto Performance, pause/seek/Lock Off, geometry/palette/camera controls, aspect changes, re-entry and zero active leases after disposal. The only model request is the registered local body asset; no page/module/pass/effect errors occurred. Production bundling passed with its existing chunk-size advisory.

Matched production/front/three-quarter/side captures are ignored under `artifacts/archangel-anatomy/`. Source-model front/back inspection captures and the input inspection JSON remain ignored under `artifacts/archangel-supplied/`. Supplied turnaround image and unused body/wings models were not copied into runtime. Attribution and registration are generated through the normal asset tooling, and asset-integrity, repository asset-policy and development-export checks passed.

Net new runtime binary: **126,048 bytes** (one canonical unchanged supplied GLB). Net binary test fixtures: **0 bytes**. No originals removed; the Downloads input is preserved. This integration adds approximately **20.1 KiB** of source/tests/metadata/documentation relative to the preceding drop-pose checkpoint. The new asset and its asset record are staged for development-export inclusion; other edits remain uncommitted. Human review of anatomy and artistic fidelity remains pending. Analytic skin weights retain the existing joint animation without a hand-authored anatomical rig, so extreme articulation can still show localized stretching; fingers follow the wrist rather than animating independently.


## Source-anatomy and clearance correction — 2026-12-01

The user's close-up identified six defects in the initial supplied-body adaptation: malformed facial planes, excessive neck length, arm spikes, flattened/incorrect chest projection, wing/arm penetration and an abdominal crevice. The prior tests proved runtime integration but did not establish anatomical fidelity. The removed per-part fitting matrices and face/chest clamps introduced distortions that were absent in the supplied model.

The corrected body preserves every source position under one uniform 3.6× scale and Y placement of −3.95. Face, neck, breasts and stomach no longer receive independent geometric fitting, clamping or flattening. A proper hierarchical GPU skeleton uses source-space anatomical pivots: shoulder → elbow → wrist and hip → knee → ankle. Choreography joint deltas retarget onto that hierarchy; the bind pose is never baked by blending incompatible per-part transforms. Arm membership excludes chest/hips and diffuses the transition across connected source triangles. The face retains the supplied stylized facial anatomy; this correction does not assert a fully featureless head.

Existing wing roots move behind the body. Each animated wing is conservatively checked against the actual skin-bone upper-arm/forearm capsules in sternum space, with an expanded projected feather footprint and 0.12 scene-unit surface depth clearance. A wing attachment retreats only as far as needed; feather geometry, joint choreography, material, camera and lighting definitions remain unchanged. The separation calculation uses existing geometry and reusable vectors/matrices; no collision library or geometry regeneration is introduced.

Regression checks now compare all 2,591 fitted positions to the uniformly transformed source, preserving the facial/chest/abdominal volumes; check real skinned edge stretching rather than finite coordinates alone; and sample actual feather surfaces against arm volumes across all twelve programs, including the full drop/ascension poses. In the default production pose, the measured 99th-percentile edge-length ratio is 1.166 and the maximum is 1.854 relative to the uniformly scaled rest surface. Geometry/triangle/mesh counts and runtime binary assets are unchanged by this correction. Skin weights and adjacency diffusion are constructed once; per-frame work remains GPU skinning plus the small existing-wing clearance pass.

Close-up evidence: ignored `artifacts/archangel-anatomy/corrected-closeup.png`, full-scene `after-production.png`, diagnostic front/three-quarter/side views and `anatomy-measurements.json`. Visual review examined face shape, natural neck length, intact arm silhouette, chest projection, abdominal contour and visible wing/arm separation. Human artistic acceptance remains pending; automated checks are not presented as that acceptance.

Final correction checks passed: 20 focused tests (including uniform source-shape preservation, real edge-stretch limits and animated feather/arm clearance), targeted TypeScript/ESLint, the real Metal GPU suite and production bundling. Inspected production/close-up plus front, side and back anatomy views. The existing twelve programs, both reference poses, audio response, pause, Pattern Change/Auto Performance, resize/re-entry and disposal remain functional. The working-tree diff was reviewed. No additional runtime or fixture binaries were introduced by this correction; the existing uncommitted integration still includes the single 126,048-byte canonical supplied body and its attribution. Cumulative uncommitted source/tests/metadata/documentation is approximately 49 KiB relative to HEAD. Asset integrity, zero-violation repository audit and development-export dry run passed. No commit or publication was requested.

## Arm correction

The arms left a flap of shoulder on the chest when raised: the old skin boundary ran outside the shoulder joint, so the deltoid stayed with the torso. `ArcAngelBodyRig` now follows the arm along the mesh from the fingertips to an armpit–acromion boundary, turns a half-angle deltoid bone at each shoulder, and spreads a forearm twist across four joints so the palms face upward. Joint pivots are measured from the supplied mesh. Choreography deltas are retargeted and bounded so elbows fold forward and never hyper-extend, and the wrist no longer kinks upward. The body uses 18 bones (previously 14); geometry, material and asset are unchanged.

## Floating object field

The seven hero satellites sat in one band beside the figure and left most of the frame empty. `ArcAngelCelestialField` adds smaller cages and faceted orbs in depth layers (near, middle, far, both flanks, above, below and the front corners), keeping the space around the figure and wings clear. It draws them as six instanced meshes, takes its motion from the free-running clock, follows the same visibility, drift, spin and lighting controls as the hero satellites, and draws every other object at Low quality. A unit test projects the objects through the front, both orbit extremes and high/low camera positions and requires every screen cell around the figure to be occupied.

## Fluid motion

- **Wing clearance.** The retreat that keeps wings behind the arms switched on at a hard edge and moved a wing up to 0.087 scene units in one frame. It now fades in over a margin.
- **Music to body.** `ArcAngelPerformance.flow` runs the movement channels through critically damped followers (`ArcAngelFlow`), so hits swell through the body. Lights and flashes still read the unsmoothed `response`. The drop pose keeps its authored envelope, eased at both ends. Pause freezes the followers.
- **Emblem.** Rotation was `beat phase x current pattern speed`, which jumped or swung whenever the speed changed. It now turns steadily on the free-running clock, adds the accumulated `spin` travel for the music, and sways gently.
- **Pattern changes.** Automatic changes crossfade over 1.3 s instead of 0.4 s. Manual selection is still immediate.

## Supplied feathered wings

The built low-poly blades are replaced by the owner-supplied "Angel wings" model (`cinema2-arc-angel-wings`, one 5,700-triangle mesh with painted feathers, 497,828 bytes added). `ArcAngelWingRig` splits it per side, scales it 4.32x (60% larger than the first fit), and skins each side to three bones that take their movement from the existing wing joints, so Wing Spread, Wing Motion, patterns, drop and ascension still apply; feather ripple grows toward the tips. Feathers are alpha-cut, tinted by the Body colour and lit with the shared rim. The pair retreats continuously to stay behind the arms. The procedural blades remain only as the fallback when no wing source is given.

**Licence:** Sketchfab Standard (added to the asset allowlist as `Sketchfab-Standard`). It is single-seat and bars distribution that lets third parties extract the model as a stand-alone file; the GLB currently ships as a plain file. Resolve this (protected packaging, permission, or another model) before a commercial release.

## Supplied orbs and object flight

- **Orb of Chi.** Every floating artifact holds the owner-supplied `orb_of_chi` model (`ArcAngelChiOrbs`). Its meshes are merged by material into instanced meshes: the three glass shells hold still and the two sets of crystal shards turn against each other. It was authored for a viewer without bloom, so the shell glow and opacity are lowered and the shards are lit in their own pale colour. The faceted solids are see-through crystals with a facet rim (`ArcAngelCrystal`).
- **Time Orb.** Twelve copies of the owner-supplied `time_orb` model fly as elements of their own (`ArcAngelTimeOrbs`; six at Low quality), with its own textures, homed low and near, on the flanks, and deep above and below. They use the same flight and spin as the artifacts.
- **Controls.** Both follow Celestial Fragments for visibility. Their glow follows the satellite lighting control, kicks, drops and highs; the Orb of Chi also turns off at zero satellite lighting.
- **Licences.** Both models are CC BY 4.0: Orb of Chi by themighty808, Time Orb by murilojones. Source links and file hashes are in `assets/cinema2/cinema2-arc-angel-orb-of-chi/asset.json` and `assets/cinema2/cinema2-arc-angel-time-orb/asset.json`; attribution ships in `public/cinema2/attributions.json`. Together they add 1.97 MB.
- **Flight and spin.** `ArcAngelFlight` gives each object its own layered loop around a home point and a spin about its own tilted axis, driven by the free-running clock and scaled by Celestial Drift, Satellite Motion, Movement Intensity and Motion Safety. Objects homed behind the figure stay at depth; the rest slide around the outline of the wings and body.
- **Field.** Twelve front-flank objects were added (95 field objects plus the seven hero satellites). Moving objects can leave a screen corner bare for a moment; the test allows at most two of ten cells in a view and under 5% overall.
