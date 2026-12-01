# OPTICAL — authored specification and acceptance record

New original Cinema 2.0 preset, revision 1. The user's approval to proceed with the proposed reference interpretation establishes this design and authority specification. It is not a legacy port. Source reference: the supplied 10.87-second screen recording (2026-12-01 04:10:16), reviewed locally; its media and branding are not runtime assets. Human artistic acceptance remains pending; catalog role stays `reference`.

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
