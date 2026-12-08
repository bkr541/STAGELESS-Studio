# CANOPY — mechanical IRIS

CANOPY retains `drmvyz.cinema2.canopy`, its system/keeper classification and native module identity. The supplied IRIS image is the visual benchmark. The previous 144-rod grid, 112 perimeter rods and Crown Observatory are superseded.

## Visual and mechanical specification

World space is right-handed, Y up. The chamber floor is Y=0; the aperture is centered at (0, 0, -3). Sixteen rigid tapered panels extend inward from a continuous segmented steel mount at radius 9.05 and Y=8.8. Each panel has a 7.5-unit rigid body, 0.13-unit thickness, dark framing, four transverse diffuser channels at 19/40/61/82 percent of its length, and one amber radial channel. Every fourth panel has amber transverse channels; all other transverse channels are ice white. No random geometry or color assignment is used.

A radial hinge carriage and connected support arm couple inward translation to inclination. Increasing inclination lowers AND converges the inner tips; decreasing it raises and opens them. The solid body and all attached framing/channels share the same rigid transform. Radial travel is bounded, the fixed mount never moves, and a central opening survives at every supported setting. Live motion is limited to .48 radians/second and 2.4 radians/second² using the host visual delta; no clock or detector is added. No-audio manual selections apply their resting pose immediately. The chamber has recessed wall panels, angular supports, dark ceiling and a tiled reflective floor. Selected media occupies recessed architectural wall surfaces only.

The supplied camera was the framing baseline. Production comparison moved the authored camera to (0, .7, 4.8), target (0, 5.3, -3), with 96-degree vertical FOV, near=.1 and far=100, so the grounded floor and rear architecture remain in frame. The shared Camera Runtime owns drift, tilt, dolly and musical build/drop offsets. Camera Motion scales all of them. The shared depth-bearing HDR scene pass feeds shared bloom and cinematic finish, with rgba8 fallback. No secondary canvas, loop or render host is introduced.

## Pattern and compatibility specification

Serialized pattern IDs remain stable and deterministically acquire IRIS-native meanings: `waterfall` = Aperture, `crosswave` = Radial Wave, `crown` = Opposing Force, `splitWings` = Quadrant, `checkerLift` = Compression, `downpour` = Shockwave. These are six mechanical formations with distinct rest poses and timed trajectories. Legacy structure parameters remain hidden and inert; saved palette and motion IDs remain valid. New aperture/inclination controls are independently authored. The preset revision stays compatible with existing saves.

Idle is deliberately static with readable lighting; every formation can be selected and inspected without audio. BPM Sync uses the shared beat clock, or its authored 120-BPM free-running fallback when disabled. No local detector or competing clock exists. Pause holds the performance. Seek, track/context changes and re-entry clear volatile state through the existing orchestration.

## Authority matrix

All Design, Effects and Master controls are locked while Auto Performance is on, except BPM Sync and Auto Performance. Palette stays editable. Saved values are never overwritten. Turning Auto Performance off restores manual values immediately.

| Property | Manual control / baseline | Audio modulation | Visual Director | Auto Performance / bounds | Manual edit behavior |
|---|---|---|---|---|---|
| Master light | Master Intensity .78 | Energy and event emission, capped HDR | Impact scales accents .9–1.1 | Mood activity/calm/shock multiply, 0 remains off | Locked while Auto Performance is on |
| Timing | BPM Sync on | Shared beat grid / tempo fallback | None | No override | Editable |
| Automation | Auto Performance off | Shared Mood Conductor only | Shared interpretation | Enables transient drives and pattern policy | Editable |
| Pattern | Aperture | Selected pattern phase | No substitution | Effective Pattern Change / Trigger from shared resolver; no temporary pattern override | Locked while Auto Performance is on; otherwise manual choice establishes base immediately |
| Pattern Change / Trigger | Off / Every 4 Bars | New qualified events only, deduplicated | None | Shared music choice; saved values remain intact | Locked while Auto Performance is on |
| Structure | Aperture Size 2; Panel Inclination .43 radians | None; base pose remains authored | None | No structure override | Locked while Auto Performance is on |
| Motion | Amount .55; Speed 1; Range .6; Symmetry on | Sub tension, bass amplitude, low-mid transition, build contraction, drop release | Bounded impact significance | Mood activity/calm multiply amount/speed; peak/shock multiply range | Locked while Auto Performance is on; Amount or Range 0 disables displacement |
| Transition | Smoothness .5 | Shared pattern crossfade | None | No override | Locked while Auto Performance is on |
| Idle light | Idle Glow .28 | Mids/energy light modulation | None | Activity/calm multiply glow | Locked while Auto Performance is on |
| Impact light | Accent Strength .55 | Kick amber; snare ice; downbeat collective; highs/air fine accents; vocals restrain secondary activity | Impact scales within bound | Peak/shock multiply strength; 0 remains off | Locked while Auto Performance is on |
| Bloom | Amount .2 | None manually | None | Peak/shock multiply; drop envelope max x1.6; 0 remains off | Locked while Auto Performance is on |
| Spill | Environmental Light Spill .65 | Follows aggregate emitted light, never emits with master off | None | Mood peak x1.15, shock x1.3, calm x.88 | Locked while Auto Performance is on |
| Camera | Camera Motion 0 | Build forward / drop backward, gentle orbit/dolly/tilt | Shared camera runtime | Shared camera choreography; mood activity x1.2 / calm x.7; hard zero | Locked while Auto Performance is on |
| Quality | Shared Quality Mode | None | None | Shared quality policy | Locked while Auto Performance is on |
| Media | Source, Pool, Media Fit, Pool Trigger | Existing shared pool events | None | No local media policy | Source contract; Design controls locked while Auto Performance is on |
| Palette | Ice #8CDBFF, amber #FF610E, warm #EBF5FF, graphite #161B21, charcoal #090B0E | No color replacement | None | No override | Editable |

Intro/breakdown stay relaxed with subdued light; verse adds restrained radial movement. Shared build progress contracts the mechanism and strengthens amber; pre-drop holds tension; drop releases the mechanism and accents channels before controlled recovery. Section/phrase envelopes settle or organize motion. Events arrive through the existing engine choreography dispatcher; envelope shaping, source arbitration, drop deduplication and transport reconstruction remain shared.

## Implementation and validation

Reusable: native render provider/resource ownership, shared beat clock/reactivity/drop coordinator, Pattern Control Resolver, Mood Conductor drives, media/pool source, Output render graph, bloom/finish and Camera Runtime. Reconstructed: procedural geometry, chamber, material shader, formations, pose solver, palette and inspector. Obsolete: cylindrical diffuser mesh, mounting grid, random lengths, Observatory/perimeter lighting and rod formations.

Validation on 2026-12-08:

- 108 focused CANOPY and shared Mood Conductor tests passed; three targeted CANOPY automatic-coverage tests passed.
- `npm run build` passed (existing bundle-size advisory); focused ESLint and diff whitespace checks passed.
- Production Chrome acceptance passed 42 checks: actual module/effect health, fixed panel topology, structures, hard zeros, silence/no audio, pattern changes, Auto Performance, pause/resume/seek/track changes, four Quality Mode choices, portrait resize and WebGL context recovery.
- An additional 24 production control checks passed, including pixel comparisons for structure, motion, symmetry, light, bloom, spill and palette, plus live impact, camera and transition consumers.
- The actual Source panel/media-library and Pool browser workflow passed: image rendering, shared pool selection, cadence, pause, native restoration and context recovery.
- Final 1920×1080 production captures were inspected for resting, contracted, expanded, Radial Wave, active build and drop release. Evidence: `artifacts/cinema2-canopy-iris/final/`; functional report: `artifacts/cinema2-canopy-iris/acceptance/report.json`; control comparisons: `artifacts/cinema2-canopy-iris/controls/report.json`. The camera, light gain and finish were corrected using production captures; the sideways wall/media normals were corrected after the Source pixel comparison exposed them.
- The renderer owns approximately 25.1 KiB of procedural GPU data, uses three instanced draws and reuses one indexed solid mesh. Quality/Performance reduces the surface-light sample count; the shared engine still owns output resolution and effects quality.
- Development export dry run passed. Asset audit found one pre-existing, unchanged policy violation: `scripts/cinema2-assets/sources/opendecks/Open_Decks_Master.svg`. That unique original was preserved. No runtime binary assets, binary test fixtures or original source assets were added, changed or removed (0 B impact in each category). Source, tests and documentation together shrink by approximately 58 KB versus the pre-reconstruction checkpoint; ignored visual evidence is excluded from distribution.

Human comparison against the supplied reference and real-track musical sign-off remain pending. Floor reflections, bevel response and contact shading are efficient shader approximations, not ray-traced transport. Real desktop Chrome was exercised; physical mobile hardware, a forced rgba8-only device, live recording/casting and a real analyzed music track were not exercised in this task. Existing native output ownership and fallback descriptors remain intact. Screenshots and reports belong in ignored `artifacts/`, never runtime or documentation asset folders. Human visual approval remains a separate acceptance gate.


## Resolved automatic drive bounds

All factors are weighted by the named shared Mood Conductor source and Master Intensity, gated by Auto Performance, composed multiplicatively, and clamped to the exposed control range. A zero control remains zero. None writes Parameter State.

| Bound target | Factors at full source | Final control range |
|---|---|---|
| Master Intensity | activity 1.1; calm .9; shock 1.12; silence .08 | 0–1 |
| Motion Amount | activity 1.25; calm .85; silence .15 | 0–1 |
| Motion Speed | activity 1.2; calm .85 | .3–2 |
| Articulation Range | peak 1.1; shock 1.1 | 0–.8; physical inclination .24–.57 radians |
| Idle Glow | activity 1.15; calm .9; silence .12 | 0–.6 |
| Accent Strength | peak 1.25; shock 1.3 | 0–1 |
| Bloom Amount | peak 1.1; shock 1.15; silence .1; separate drop envelope max 1.6 | 0–.6 |
| Environmental Light Spill | peak 1.15; shock 1.3; calm .88 | 0–1 |
| Camera Motion | activity 1.2; calm .7 | 0–1; drift position .5, target .15, roll .3 degrees, FOV .8 degrees; safety offset (.8,.35,1.2), target (.3,.2,.3), FOV 90–102 degrees |

The camera build route adds at most (0,.08,-.55), smoothed 600 ms and gated by Camera Motion and shared `not-silent`; the drop envelope adds at most (0,-.08,.7) with .3 s attack, .2 s hold and 1.8 s release. The bloom drop envelope uses .05 s attack, .1 s hold and .9 s release. Musical cue routes spawn engine-owned envelopes without modifying authored controls; all non-drop cue routes carry the shared `not-silent` condition. Shared envelope reset/decay and event identities remain in the reused musical adapter.
