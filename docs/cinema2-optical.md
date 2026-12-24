# OPTICAL — authored specification and acceptance record

**Current implementation: revision 3.** Earlier geometry descriptions and visual acceptance records below are historical and superseded by the revision 3 section.

New original Cinema preset, revision 1. The user's approval to proceed with the proposed reference interpretation establishes this design and authority specification. It is not a legacy port. Source reference: the supplied 10.87-second screen recording (2026-12-01 04:10:16), reviewed locally; its media and branding are not runtime assets. Human artistic acceptance remains pending; catalog role stays `reference`.

## Visual and geometry contract (written before implementation)

A dark faceted optical chamber filled with rectangular, segmented LED fixtures of visibly different widths and thicknesses. Mandatory reference characteristics: cyan/teal emission, predominantly black negative space, fine angular frameworks, repeated near/far fixtures, rolling symmetry, pool-like light spill and crisp cores within soft bloom. Inspirational: exact object shape, sector count, rotation speed and placement. Original artwork excludes the reference's logo and rounded presentation border.

World-space, right-handed, Y up, origin at chamber center. Camera starts at (0.35, 0.2, 9.6), looks toward (0,0,-1.5), FOV 52 degrees. Three depth banks at z=1,-3,-7 contain 12 fixtures each (36 maximum; low-quality cap 24). Each fixture pivots at its own center; 12 independently lit segments run along local Y. Its housing, rear emitter, narrow face, sides and end caps make physical thickness readable. Three authored profiles: ribbon (.055 wide/.035 thick), bar (.14/.085), batten (.28/.16); dimension controls scale these profiles, preserving variety. Lengths range 1.1–2.7 units. The central fixture field remains readable; peripheral fixtures intentionally enter and leave the frame as in the reference. Rest radii vary 1.35–5.15, with user Spread and bounded musical expansion extending the field to approximately radius 9.6. Depth is z=-13..3.8 including depth scaling and folding. Camera never enters the fixtures: z>=9, target offset <=.4, FOV 48..58. Portrait uses shared minimum-aspect framing to preserve the hero. No simulated room floor.

Fine triangulated polygon frames and dark faceted panels establish the chamber. A shared optical post effect folds the complete world image into adjustable symmetry; it is explicit screen-space repetition, not recursive ray-traced reflection. Actual lighting on surfaces and soft bounded local light volumes provide depth. All effects at zero leave readable geometry. No external model, bitmap or font is required.

## Pattern library and timing

Eight native programs: Radial Bloom (outward spokes), Counter Rotation (alternating concentric banks), Helix (twisting depth spiral), Cross Sweep (orthogonal crossing banks), Sequential Chase (fixed angular array with traveling segmented light), Breathing Chamber (expanding polygon cage), Mirror Fold (hinged opposing fixture pairs), Suspended Stillness (slow isolated drifting fixtures). Patterns have different positions, axes and segment programs, not only different speeds. Manual changes preview immediately; automatic transitions blend for 400 ms, retaining interrupted weights.

Shared `Cinema2BeatClock` governs fixture choreography and LED chase. BPM Sync requires both preset and Audio Dock authorization; otherwise a deliberate 90-BPM-equivalent authored phase is used, while audio reactivity remains enabled. Shared camera runtime owns all view matrices and tempo-aware travel. Optical effect spin/twist speeds stay zero; no wall-clock post animation bypasses pause/lockoff. No source: gentle decorative motion; loaded pause: hold pose; seek/loop/track/re-entry: reset shared transient state and reconstruct. Motion Safety lockoff freezes motion while lighting may still react.

Pattern Change defaults off. Canonical shared eleven Trigger options are reused. Fresh-event latch, manual reselection and shared pattern controller preserve the authored selection until the next new qualifying event. Auto Performance uses the shared resolver and Mood Conductor. It may temporarily perform Mirror Fold on build and Radial Bloom on drop; underlying scheduling continues and resumes afterward. It never persists effective choices.

## Authority and parameter-to-output map

All controls are under Master Controls, Design, Effects or Palette. Auto Performance defaults off. All Design/Effects/Master controls except Auto Performance and BPM Sync are **locked while Auto Performance is on** by the generic inspector; Palette remains **editable**. Persistent settings never change through automation.

| Property / manual control | Visible output and audio modulation | Director / Auto Performance | Manual edit behavior |
|---|---|---|---|
| Pattern / Pattern Change / Trigger | Spatial and LED program; shared fresh event progression | Shared effective policy; temporary build/drop programs | Immediate base preview with Auto off; Change stays on; locked while Auto on |
| Master Intensity / Music Reactivity | Emission ceiling / all musical modulation strength | Baseline-relative only; zero suppresses contributions | Locked while Auto on |
| BPM Sync | Fixture/chase/camera phase locks to shared timing | Never overwritten | Editable |
| Motion Safety / Movement / Animation Rate | Hard lockoff; bounded motion extent and phase speed | Momentum multiplier <=1.3x on Movement | Locked while Auto on; zero remains zero |
| Strip Count / Width / Thickness / Length | Actual visible fixture count and three-dimensional profiles | Count stays structural; dimensions receive bounded shared coverage modulation | Locked while Auto on |
| Spread / Spatial Depth | Fixture distribution / bank separation | Build compression and drop expansion bounded by movement and safety | Locked while Auto on |
| LED Chase / Segment Contrast | Traveling LED activation / dark separators | Activity scales chase <=1.25x | Locked while Auto on |
| Framework / Panels | Independent geometry opacity permissions; zero is off | Never re-enabled | Locked while Auto on |
| Camera Motion / Camera Amount | Shared safe drift and parallax | Bounded shared build/drop contributions | Locked while Auto on; OFF is absolute |
| Light Spill / Beam Glow / Accent Amount | Surface lighting / local light volume / transient accents | Energy local-glow <=1.35x; shock accents <=1.3x; shared coverage drives real spill | Locked while Auto on; zero remains zero |
| Kaleidoscope / Sectors | Shared optical shader mix / fold count | Shared catalog coverage may ease the baseline mix, clamped | Locked while Auto on |
| Bloom / Atmosphere / Cinematic Finish | Shared HDR glow / depth haze / grade | Peak bloom <=1.4x, tension haze <=1.5x | Locked while Auto on; effect-off values stay zero |
| Background / Structure / Primary / Secondary / Accent / Atmosphere Tint | Independent background, cage/panel, alternating LED banks, accent segments and light-volume colors | No automatic color replacement | Editable |

## Audio and choreography map

Continuous routes use `replace` only on internal zero-based musical channels, smoothed 100–220 ms and scaled by Music Reactivity. They never replace authored controls. Sub/bass affect fixture breathing; mids affect light travel; highs/air affect fine segments; energy affects spread and light; vocal presence reduces motion and segment density; Director build compresses the chamber and impact expands it. All are bounded by authored Movement, gain and Motion Safety.

Shared once-per-event envelopes: kick 30/25/240 ms -> alternating LED segment accents; snare 20/20/180 ms -> opposing banks; downbeat 55/50/380 ms -> broader opening; phrase 150/100/800 ms -> spatial variation; drop 170/100/1230 ms -> expansion and accent release; bar 80/60/400 ms and section 200/200/1100 ms -> bank accents. Non-drop routes carry `not-silent`; all return to zero. No extra analyzer, detector, renderer, clock or mood policy.

Authored mood drives span Design (movement, chase) and Effects (local glow, bloom, atmosphere, accents); the catalog additionally applies its standard baseline-relative coverage to remaining continuous numeric controls, including dimensions, spacing, framework/panels, segment contrast, camera amount, real light spill, reflection, grading and kaleidoscope. Reactivity is user-owned; Strip Count is structural and Sectors is explicitly excluded from continuous automation. Zero-minimum controls multiply, so zero stays off. all multiply the user's baseline, respect its bounds and reactivity, and expose the shared live readout. Shared silence quiets emission and progression. No-mood and Auto-off remove the enhancement.

## Ownership and implementation

Audio Intelligence supplies facts, Music Synchronizer supplies timing, Performance Architect/shared controllers supply event progression, Creative Designer/shared director and conductor supply broad intent, OPTICAL authors visual identity, Visual Animator/shared runtime renders it. `Cinema2ThreeSceneBridge` exclusively owns Three renderer, camera, manifest lighting and render lifecycle. OPTICAL owns procedural geometry/materials/instances and bounded scene animation. Shared optical, volumetric atmosphere, HDR bloom and cinematic finish effects run through the native render graph.

## Acceptance

Required acceptance scope: manifest compilation, required controls and bindings, eight meaningful patterns, varied width/thickness geometry, pause/seek/reset and disposal; real GPU baseline and control min/default/max; independent palette roles; effects off/normal/max; canonical fresh triggers and manual authority; deterministic Audio Intelligence quiet/groove/snare/build/drop/vocal cases; BPM Sync comparison; Auto on/off, zero strength, silence and saved-state preservation; inspector lock/live display and no layout shift; aspect/resize and re-entry. Production build, asset audit and development export required. Human reference/musical review and real recording/casting acceptance are reported separately; no thumbnail is published before the shared visual approval gate.

## Recorded technical validation — 2026-12-01

- Seven focused authoring, geometry, pattern, musical differential, zero-strength, compiler-policy and lifecycle tests passed. Three additional catalog Auto Coverage cases passed for OPTICAL (unrelated catalog cases were skipped).
- Production rendering on Apple M3 Pro / ANGLE Metal passed: LED hero visibility; minimum/default/maximum controls (event-only accents tested with snare); eight distinct programs; six palette roles; quiet/build/snare/drop/vocal fixtures; real BPM Sync/Audio Dock composition; fresh-event suppression and manual pattern selection; pause/resume, lockoff, seek/loop/track change; shared camera permission and bounds; Auto saved-state preservation; real Inspector lock, live values and choices with no row/group layout shift; temporary override restoration, silent stop and drop recovery; portrait, ultrawide, preset re-entry and zero active resource leases at teardown. No external model requests or module/render/effect failures occurred.
- The current shared Inspector displays effective Pattern Change/Trigger choices directly, with saved values and the reason in its tooltip (`data-live-choice`); OPTICAL uses that production component. It does not add a competing panel-local live display.
- Targeted ESLint, focused TypeScript and Vite production bundling passed. The build retains the existing large-chunk advisory. Repository-wide unrelated checks were not repeated.
- Asset audit passed with zero policy violations (working tree 515.84 MiB / 650 MiB); standard development-export dry-run passed (335.15 MiB, including concurrent unrelated work).

The clean 1920×1080 actual-renderer still and silent VP9 motion demonstration are `artifacts/optical-review/optical-a97e48c0-4dfa-4c4f-bb95-cbd70c9ac490.png` and `.webm`. The video exercises deterministic quiet, build, drop and vocal Audio Intelligence cues; it is not a recording of a supplied song. The video was decoded and a mid-clip frame inspected. Technical measurements are in ignored `artifacts/optical-review/report.json`; source tests and the reproducible browser acceptance script are retained. An early capture containing an Inspector color popover is superseded by the clean canvas-only evidence.

Runtime binary assets: **0 bytes added**. Binary test fixtures: **0 bytes added**. Source, tests, harness, tooling and documentation: **91095 bytes added** for OPTICAL, excluding concurrent preset/navigation/workspace changes. All temporary captures stay ignored. No unique original was removed and no asset fidelity was reduced. A concurrent workspace commit (`431eec6e`, “LIL BOY and Robotic Birth”) included OPTICAL’s implementation and tests. This task created no commit; the final validation notes remain uncommitted. No publication was requested.

Human artistic and musical acceptance against the supplied video, and end-to-end application recording/casting on output hardware, remain outstanding. OPTICAL is selectable as a `reference` preset for that review; no finished/keeper promotion or catalog thumbnail publication has been performed.

## Revision 2 — reference fidelity correction (2026-12-02)

The user rejected revision 1's visual interpretation. The acceptance record above establishes technical behavior only and does not establish visual fidelity. Revision 2 supersedes the original radial-fixture/folded-image geometry contract. The supplied 10.87-second recording was decoded into a local contact sheet and compared across its full duration. Its key structure is dark faceted optical surfaces, repeated near/far fixtures, physically projected luminous tubes, openings revealing farther planes, and localized cyan lighting within substantial black negative space. Branding and presentation borders remain excluded.

### Physical tunnel and mechanics

The scene now contains **six depth-separated aperture stages**, at z=2,-6,-14,-22,-30,-38 before Spatial Depth scaling. Each has **six rigid bevelled leaves** with front/back surfaces, 0.2-unit sidewalls, overlapping depth offsets and a bearing rim. The new **Aperture Opening** control moves the leaves radially and rotates them through a bounded linkage-like path; it exposes a real bore and reveals farther stages. This is a mechanical visual construction, not a certified manufacturable optical iris. The six-sided liner encloses a 40-unit tunnel. Thin outlines and a diagonal seam are attached to the actual moving plates rather than triangulating empty space across the bore.

LED tubes now protrude out of the aperture surfaces, with rounded cross sections, dark sleeves and end caps. Profile width/thickness variation and twelve addressable segments are retained. Tube axes point mainly along the tunnel, so near fixtures foreshorten and occlude distant geometry. They no longer default to floating radial spokes. Up to 36 fixtures are distributed among the stages; the low tier caps fixtures at 24 while keeping all aperture stages. Eight existing program IDs, shared beat phase, transitions, pause/seek logic, musical routes, Auto Performance, and camera ownership remain intact. Program poses now drive stage roll, fixture inclination and chase within the tunnel architecture. Apertures open/close with bounded shared phase and musical contributions. Movement=0 and lockoff stop mechanical modulation; lighting retains its existing musical authority.

The camera looks down the bore toward z=-14. Shared near/far safety and framing remain in use; the far plane is 90. Kaleidoscope defaults to **0**, with rotation 0; the depth and repetition are real scene geometry. The optional Kaleidoscope control is retained for deliberate artistic use. Previously saved settings that explicitly stored Kaleidoscope=1 retain that choice: set it to 0 to view the revised physical tunnel without image folding. Revision 2 does not silently rewrite saved user parameters.

### Lighting and shadows

Opaque rough metal replaces the transparent faceted panels. A range-bounded shared point-light field lights near/far banks; the existing shadow-enabled shared spot now illuminates from an oblique foreground position. Blades, sleeves, caps and bearing rims cast/receive shadows, and the liner receives them. Sidewalls, bevels and overlapping leaves are readable with bloom and local glow off. The Light Spill range remains 0–1, with a darker .23 default, point-light range reduced to 6 units, spot range to 18, and default reflection reduced to .16. The structural material/environment balance is reduced to avoid a uniformly bright cyan surface. Local soft spill cards and shared bloom supplement actual surface lighting; they do not replace occlusion or shadows. Low quality follows the shared policy of no shadow maps; medium/high retain the shared shadow budget.

### Validation and boundaries

Focused tests cover manifest compilation, six physical stages and 36 opaque shadow-casting leaves, increasing bore radius under Aperture Opening, world-depth separation, eight distinct programs, fixture profile/count controls, musical differentials, zero-motion/lockoff, resource disposal and shared mood/parameter authority. The bounded GPU workflow is `node scripts/verify-optical-tunnel.mjs` (set `OPTICAL_SOFTWARE=1` only when a hardware adapter is unavailable). It uses the actual Cinema runtime and records open/closed poses, default and moving views, eight programs, surface-light permission, effects-off geometry, pause/lockoff, portrait resize and resource teardown. The dynamic atmosphere and light response may change pixels during motion lockoff; mechanical aperture radii are checked independently. No alternate rendering engine or audio analysis path was introduced.

Evidence belongs under ignored `artifacts/optical-rework/`: source contact sheet, baseline, closed/open iris, moving tunnel, no-post-glow scene, per-program captures and reproducible motion frames/report. These are development evidence and remain outside runtime assets and documentation binaries. The rework is not asserted to be pixel-identical to the reference, and human artistic/musical approval, long-duration playback and casting/recording hardware acceptance remain outstanding. The previous radial composition is not an acceptance oracle for this revision.

Net runtime binary assets: **0 bytes**. New binary test fixtures: **0 bytes**. New binary source assets: **0 bytes**. No original was removed or visual quality reduced for storage. No commit was requested.

Revision 2 checks passed on Apple M3 Pro / ANGLE Metal: eight focused tests, the bounded actual-runtime tunnel workflow with zero page/shader errors, TypeScript, focused lint, production build (existing chunk-size advisory), asset audit (zero policy violations), and development-export dry run. Resource teardown retained zero leases. The 7.2-second silent motion artifact is `artifacts/optical-rework/optical-tunnel-motion.mp4`; a decoded mid-clip frame was inspected. Aperture near-closed/open comparison is `artifacts/optical-rework/aperture-comparison.png`. These checks do not substitute for the user’s visual approval. Unrelated concurrent work was preserved; no commit was created.


## Revision 3 — approach-triggered, varied shutter platforms (2026-12-02)

The user rejected revision 2's identical, permanently open radial gates and sparse platform lighting. The original recording was decoded again at four frames per second through its first three seconds and reviewed alongside the supplied contact sheet. The decisive behavior is a closed platform filling the image, opening during approach, then revealing another closed platform. Opening style changes between structures. This revision implements those four requested corrections; earlier successful technical checks do not establish artistic acceptance.

### Mechanisms, coverage and approach

Six stages now use different closed tessellations and linkages: four hinged triangular petals; two horizontally biparting slabs; four diagonally translating quadrants; a six-leaf rotating/retracting iris; eight alternating retracting/tilting louvers; and two diagonal guillotine plates. These total 26 rigid opaque leaves with 0.22-unit sidewalls. Square platforms span 24 units; the hexagonal platform has a 16-unit circumradius. Closed polygons meet at the center and cover the camera frame, instead of leaving a permanent bore. Triangular canonical geometry matches each mechanism's angles so instance transforms preserve surface normals without shear.

The module receives the actual resolved shared-camera position from `Cinema2ThreeSceneBridge`. Each stage remains completely shut beyond an axial distance of **8.5 × Spread**; a smooth approach curve reaches maximum travel at **1.8 × Spread**. Only the nearest approaching stage opens. **Aperture Opening** sets maximum travel (default .85); zero closes the leaves. Musical events do not open remote doors. Stage separation defaults to 14 units, scaled by Spatial Depth. Shared beat phase advances the environment toward the shared camera, simulating forward tunnel travel without a second camera controller or wall clock. A passed stage recycles from behind the camera into the far tunnel. Movement=0 holds accumulated travel; Motion Safety lockoff and transport pause stop phase progression. Seek/reset reconstructs the initial passage. Camera Motion still controls the shared camera's drift separately.

### Platform lighting

All **92 polygon perimeter edges** have thin continuous cyan emitters attached to the same moving leaves. Fine internal triangular seams follow each panel. Projecting, segmented tubes have multiple mounting radii across the platform faces, rather than one fixture per blade or a floating radial spoke array. The default is **60 fixtures**, with a 72-fixture maximum and 36-fixture low-quality cap; each has 12 addressable segments, physical mounting sleeve and caps. Three width/thickness profiles remain. Blue local light pools supplement the existing shared surface lights, shadows and bloom; pool cards are an artistic approximation, not ray-traced illumination. Low quality retains all mechanisms and perimeter lights and follows the shared no-shadow-map policy. Kaleidoscope remains off by default.

Existing program IDs, shared timing, Audio Intelligence, Music Synchronizer, Auto Performance and choreography rules are retained. No alternate renderer, audio analysis or material import changes are part of this revision. Saved parameter overrides remain authoritative, including older Strip Count and Kaleidoscope settings.

### Validation and handoff

Nine focused tests passed, including ray intersections at center/off-center frame samples for every closed platform, six distinct mechanism styles, close-only opening, a complete six-stage passage, fixture profiles/count limits, eight program signatures, musical response, zero movement, shared mood authority and exactly-once disposal. The hardware workflow `node scripts/verify-optical-tunnel.mjs` passed on Apple M3 Pro / ANGLE Metal: all six styles encountered, all distant stages closed, travel-limit and surface-light differences, exact paused pixels, frozen lockoff travel, portrait resize, zero page/shader errors, and zero retained resource leases. Focused lint, TypeScript and the production build passed (the existing large-chunk advisory remains). Asset audit passed with zero policy violations; the development-export dry run passed. The working tree and diff were reviewed for unintended changes.

Ignored evidence: `artifacts/optical-rework-v3/` contains closed/opening captures for each style, the original-resolution motion frames, `six-opening-styles.png`, `optical-shutter-passage.mp4` (8.4 seconds), and `report.json`. The closed baseline and opening captures were visually inspected against the decoded reference. Human artistic acceptance remains pending; exact geometry and lighting equivalence to the reference is not claimed. Catalog classification remains `reference`.

Net additional runtime/source/test **binary assets: 0 bytes**. Combined uncommitted OPTICAL revisions versus HEAD add 8,253 bytes of runtime source, 2,582 bytes of test source and 5,324 bytes of tooling, plus written documentation. The implementation is procedural source code; no supplied original was changed or removed. Evidence is ignored and excluded from runtime assets. Changes remain uncommitted; no commit was requested.

## Revision 4 — audio-reactive platform LEDs (2026-12-23)

The platform fixtures received the music channels but did not visibly respond: every segment was already near full brightness in quiet passages, so the added audio terms clipped. While music plays, `modules/optical/OpticalLeds.ts` now drives the surface banks, perimeter emitters, projecting tubes and their light pools. Unlit segments stay dark.

| Pattern | LED program |
|---|---|
| Radial Bloom | bass fills from the centre; mid rings travel to the rim |
| Counter Rotation | opposing arcs; energy lengthens them |
| Helix | spiral arms; mids thicken them |
| Cross Sweep | crossing blade; highs widen it |
| Sequential Chase | perimeter comets; a build adds a second |
| Breathing Chamber | twelve-sector spectrum meters stepping round each beat |
| Mirror Fold | mirrored quadrant meters on turning axes: bass inner, highs outer |
| Suspended Stillness | high-frequency glints over a slow bass core |

Over every program: kick sends a ring outward, snare answers on alternate strips in the accent colour, downbeat flashes the rim, phrase/section/bar send a wide ring, build fills the perimeter and drop fires everything (no strobing). Tubes are per-band level meters. LED Chase mixes even glow with the travelling program, Segment Contrast sets the unlit level, Accent Amount bounds the hits and zero Reactivity returns the standby chase, as does having no source. Pause holds the lighting. A fixture is addressed only by its position on its platform, so new platform designs use the same programs. Tunnel-wall lights are unchanged.

## Revision 5 — four additional levels (2026-12-24)

The stream is now ten platforms: a new design follows each of the first four. `modules/optical/OpticalLevels.ts` authors them in platform coordinates and `OpticalLevelRig.ts` draws them.

| Level | Structure and opening | LED fixtures | Raised design |
|---|---|---|---|
| Blade Iris | nine blades swivel on the rim | curved ribbons and a straight run per blade | leading-edge fins, cross ribs, rim studs |
| Hex Cascade | 37 cells tumble outward in a ripple from the centre | hexagon halos with a round puck | hexagonal bosses |
| Vault Rings | three rings of twelve counter-spin apart | concentric circles of round bulbs | rim bars and bolt studs |
| Interlock Jaws | 24 interlocking teeth part in a wave across the columns | ladder rungs and chevron bars | chevron ridges and side rails |

The new levels start opening at 12.5 × Spread instead of 8.5 (and finish at 3.5), so their motion happens while the platform is still in frame; the original six are unchanged. They are solid when closed and follow Aperture Opening, Panels, pause and lockoff like the others. Kick, snare, build, drop and downbeat move their release; Helix and Sequential Chase release them round the clock. Their fixtures use the revision 4 LED programs. Strip Count and the projecting tubes still apply to the original six only.
