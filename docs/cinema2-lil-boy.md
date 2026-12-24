# LIL BOY (Cinema)

LIL BOY is a chunky, faceted skull mech that grins from under a cap. It has a six-barrel spinner on one side and a twin cannon on the other, and three thrusters hold it in a hover over a lit pad.

The geometry is original and procedural: no model or texture assets are shipped. The original reference set the character and a clay-white first-pass look; the latest reference below supersedes that material treatment.

**Status (2026-12-10): LIL BOY orbit/spatial and facial enhancements implemented for review note `n_mxhgtbdhm5k`; visual review pending.** Eight native combat programs, shared Audio Intelligence choreography, Mood Conductor policy, five pooled laser lanes, camera permissions/safety and standard controls are implemented. The production completion specification and recorded checks below supersede the historical first-pass notes.

## War bay and eye contact · 2026-12-23

**War bay** (`LilBoyWarBay.ts`). The gray backdrop sphere and the floor that stopped at 6.4 m are replaced by a closed
octagon (wall apothem 17 m, ceiling 11 m; the camera is bounded to ±14 m): armor courses, ledges and corner columns, blast
doors on four faces and vent stacks on the other four, a gantry ceiling with work lights and a hatch, and floor plating,
stripes and three octagonal guide rings out to the walls. Parts are instanced round the eight faces. Red channels follow
the shared response (columns sweep the bay once a bar and hit on kick, ledges on snare, doors on downbeat, vents on highs,
rings pulse outward) and are owned by Panel Lights and Master Intensity. Wall and armor tint come from Background.

**Watching the viewer.** The character, both sentinels, their pads and every ray form one formation
(`lil-boy-formation`) that yaws to face the camera while the bay stays fixed. It trails a moving camera (about 20° at the
default orbit speed), never by more than 35°, holds during pause, snaps on a fresh performance and stays square under
Lock Off. The head turns up to 17° further and the lenses follow (both owned by Face Motion, so zero still holds a neutral
face). A face light inside the formation comes up only as it turns away from the fixed key light, so the front view is
unchanged. Lasers and flight clearance are computed in the formation's own space; `inspect()` reports positions there,
plus `facing`.

Checked: the LIL BOY unit tests (including enclosure from inside the camera bounds, the facing lag limit and the face
light), `tsc`, ESLint on the touched files, and GPU renders of front, side, rear and wide manual views. Not checked: the
real app, real audio, frame rate on lower-end GPUs, the `run-cinema2-lil-boy-*` acceptance scripts. From behind the key
light the face is still somewhat dimmer than from the front.

## Taunting close-ups · 2026-12-23

Four patterns fly LIL BOY into the lens (`LilBoyTaunt.ts`, pure functions of the shared beat phase):

| Pattern | Taunt | Held coverage of a 16:9 frame |
|---|---|---|
| Lock On | Stare-down: slow creep, cocked head, one wink, scowl | 79% |
| Redline | Rush and chomp: charges at once, bites on each beat | 79% |
| Patrol | Peekaboo: sinks below the frame, pops up into the lens, winks | 78% |
| Overload | Headbutt: draws back and knocks twice, shaking the view | 91% at the knock |

A taunt lasts 8 beats and returns every 32. Lock On, Patrol and Overload start 8 beats (rounded to a bar) after the pattern
takes over; Redline starts immediately and a drop re-arms it when no charge is under way. Coverage is measured by rays from
the default orbit camera in the unit test. While a taunt runs every ray holds fire, weapon tracking and laser evasion ease
off, and a face light follows the character, since the fixed key is behind it that close. Reduced Motion shortens the flight
and drops the shake; Lock Off removes the taunts. There is no separate on/off control. The face gained iris rings, pupils,
panel seams and rivets, and the brows drop into a scowl.

Checked: unit tests for the schedule, coverage at each peak, dropping out of frame, wink, held rays, Reduced Motion and Lock
Off; `tsc`, ESLint; GPU renders of the four peaks (two repeated after brightening the close-up light). Not checked: the taunts
in motion, the real app, real music (including whether bites land on the track's beat), and aspect ratios other than 16:9.

## Review-note enhancement · 2026-12-10

The scene now defaults to a full **Orbit** camera through the existing shared camera rig. **Front** retains a stationary front view; **Manual** exposes distance, heading and elevation. Camera Amount controls travel rate, with hard zero and Camera Motion OFF preserving the camera hold. Orbit travel remains under the existing audio-permission choreography, BPM Sync, pause and Motion Safety controls.

**Face Motion** drives a separate head/gimbal, eye tracking and brows. **Blinking** controls paired physical upper/lower shutters, with a short asymmetric double-blink on the shared performance phase. Lens emission, source lights and halos dim with the eyelids. The existing Grin Motion control now articulates the jaw more clearly. Face Motion zero, Blinking OFF, Grin Motion zero and safety permissions retain their independent roles.

The main character gains X/Y/Z hover and pitch/roll; each companion gains an independent depth/lateral path within its existing side lane. Docking pads stay anchored. The original main and side laser pools, physical aiming and final moving-hero bounds continue to own clearance. A circular floor, guide inlays, rear armor and perimeter beacons provide tangible depth cues throughout orbit views. Existing charcoal/red/silver materials and the five palette roles remain authoritative.

Existing revision-1 saved settings remain readable. New camera/expression fields receive authored defaults when absent; existing user values remain unchanged. No additional analyzer, detector, musical clock, camera controller, renderer or model asset was introduced. All added procedural geometry and derived materials are disposed by the existing scene lifecycle.

## Files

| Part | File |
|---|---|
| Domain: palette, camera, the pure pose function | `src/components/vyzualz/cinema2/modules/lilBoy/LilBoyDomain.ts` |
| Performance: shared beat clock, control reads | `src/components/vyzualz/cinema2/modules/lilBoy/LilBoyPerformance.ts` |
| Scene: mech, pad, formation and facing | `src/components/vyzualz/cinema2/modules/lilBoy/LilBoyScene.ts` |
| War bay | `src/components/vyzualz/cinema2/modules/lilBoy/LilBoyWarBay.ts` |
| Taunting close-ups | `src/components/vyzualz/cinema2/modules/lilBoy/LilBoyTaunt.ts` |
| Native module (shared Three bridge) | `src/components/vyzualz/cinema2/modules/Cinema2LilBoyNativeModule.ts` |
| Preset manifest | `src/components/vyzualz/cinema2/presets/Cinema2LilBoyPreset.ts` |
| Tests | `src/components/vyzualz/cinema2/__tests__/Cinema2LilBoyPreset.test.ts` |

The preset is registered in `Cinema2FirstPartyPresetCatalog.ts` (role `reference`), and its module in `Cinema2ModuleRegistry.ts`.

## The 3D element

Every surface is flat-shaded, so every chamfer shows.

- **Skull:** a chamfered slab with octagonal eye sockets, a notched nose and a forehead seam. The sockets are dark inside, with eyes that glow from deep within.
- **Grin:** a dark mouth band that follows the smile, with seven chunky teeth that drop open on the chomp.
- **Cap:** a chamfered crown with a band, a top ridge and a small grinning emblem.
- **Weapons:** a six-barrel spinner (screen left) and a twin octagonal cannon (screen right). Each cannon barrel sits on its own slide so it can recoil.
- **Collar and thrusters:** a collar with stepped light slots and a centre block, then three thrusters, each a ring, a nozzle and a two-layer flame.
- **Stage:** a world-space docking floor, concentric inset guides and perimeter beacons around the original hover pads, inside the closed octagon war bay (above). Rear armor and vent inlays stay modelled for the moments the character shows its back.

## Performance

Character and companion motion use the existing shared beat phase. The shared camera runtime owns orbit timing, BPM Sync, permissions and safety. No source, pause and armed zero-level input retain their existing holds; musical activity authorizes the performance.

- **Hover:** a stronger 8-beat bob, lateral drift, depth travel and pitch/roll. The head looks around independently of the full mech, and companions fly bounded elliptical paths through depth above fixed docking pads.
- **Grin:** it snaps open every other beat.
- **Spinner:** it turns continuously, up to a sixth of a turn per beat.
- **Cannon:** the upper barrel recoils on each bar and the lower barrel two beats later.
- **Thrusters:** physical silver nozzle extension follows the shared musical pose; no independent animation timer is introduced.
- **Lights:** the eyes and the pad ring pulse on every beat.

`lilBoyPose()` is pure and receives resolved musical inputs (energy, kick, snare, drop) through the shared choreography runtime:

- A kick fires both cannon barrels.
- A snare makes the grin chomp.
- Energy lengthens the flames and lifts the mech.
- A drop lights the flames and eyes hard.

## Controls

| Group | Controls |
|---|---|
| Master Controls | Auto Performance, BPM Sync, Master Intensity, Music Reactivity, Motion Safety |
| Design → Pattern | Pattern, Pattern Change, Trigger (only when saved Pattern Change is on) |
| Design → Mech | Hover, Look Around, Animation Rate, Grin Motion |
| Design → Weapons | Spinner Speed, Cannon Recoil, Weapon Tracking, Main Lasers |
| Design → Camera | Camera Motion, Camera Amount |
| Design → Thrusters | Thruster Extension |
| Design → Sentinels | Sentinels Visible, Sentinel Size, Sentinel Spacing, Sentinel Motion, Sentinel Lasers |
| Effects → Lighting | Eye Glow, Panel Lights, Pad Light, Reflection, Sentinel Lights |
| Effects → Lasers | Laser Power, Laser Width |
| Effects → Finish | Bloom, Cinematic Finish |
| Palette | Background, Body, Trim, Lights, Silver Metal |

Auto Performance has four authored mood drives:

- Spinner Speed follows momentum.
- Flame Length follows energy.
- Eye Glow follows peaks.
- Intensity drops in silence.

The catalog's coverage step drives the remaining numeric controls.

## Production behavior

The shared Performance Architect and Creative Designer now select and transition eight authored combat programs. Continuous energy/bands, rhythmic envelopes, vocal restraint and structural build/drop/phrase/section inputs reach real character, gun, thruster, light and laser geometry. Main guns fire on musical accents; sentinels retain a low idle performance without music. Pattern Change uses the canonical shared event controller and Trigger resolver. Camera drift/build/drop accents are shared-camera contributions, bounded by Camera Motion, Camera Amount and Motion Safety. All geometry, model transforms and materials remain original procedural content in the existing rendering bridge.

Historical implementation/finish notes below describe earlier checkpoints; the production specification and acceptance record at the end define the current behavior.

## Verification

- **Unit tests:** `Cinema2LilBoyPreset.test.ts` covers:
  - The preset compiles and passes the first-party authoring gate.
  - The beat-locked timing of the barrels, grin and spinner.
  - The musical hooks.
  - The scene builds, animates and disposes cleanly.
- **Catalog-wide tests:** Auto Performance coverage and its inventory leave nothing uncovered for this preset.
- **Render:** a review through the real runtime on the Mac GPU. The harness is in `.development/lil-boy/` (git-ignored); run `node .development/lil-boy/run.mjs` against the dev server. Frames are saved to `artifacts/lil-boy/`.

## Charcoal / red industrial finish — 2026-12-01

The latest supplied reference (`codex-clipboard-ee98744d-9080-4ace-958d-13a07d015b23.png`) defines charcoal graphite armor, black weapon housings/cavities, brushed silver teeth/emblem/thruster cones, a silver hover-pad ring, red recessed eyes and red cap/collar/muzzle/nozzle inlays. Neutral upper-left key light and a restrained cool rim define metal edges against a dark neutral studio backdrop. Bloom stays local to the red sources; the silver surfaces reflect light instead of appearing as white flames.

Scope is character appearance and the supporting lighting/grade. Existing procedural silhouette and the current first-pass motion/authority remain; this task does not implement the pending pattern/audio phases. Fine object-space grain and brushing are generated within the shared PBR material shader, with no bitmap/model asset. Stable preset/revision/control IDs remain. The existing `flame` palette ID now presents Silver Metal, and `flame-length` presents Thruster Extension; the same values drive the real metal cone geometry. Body, Trim, Lights, Silver Metal and Background remain independent palette roles. Saved custom colors are preserved; Reset Parameters applies the new authored palette.

Required validation: material/role assertions and existing motion tests; production-canvas look, each palette role, red light controls at minimum/default/maximum, bloom/reflection states, held-pose stability, resize/re-entry/resource teardown; focused lint/typecheck/build and asset/export checks. Updated visual approval remains pending.

### Finish implementation and recorded checks

Armor uses metallic charcoal with fine deterministic object-space grain; hardware uses darker metal, and the teeth/nozzles use restrained directional brushing. The badge has a darker satin variant of the Silver Metal role. Red emitter materials suppress white specular contamination; actual point sources add local socket/cap/collar spill. Eye halos are source-local, depth-tested geometry gated by both Eye Glow and Bloom. Added red geometry follows the cap, forehead, collar, weapon bores/barrels and thruster cuffs. The pad ring remains silver. Reflection defaults to 0.12 and Bloom to 0.26. Cone extension is bounded to keep the physical silver tips clear of the pad; legacy IDs remain compatible.

Eight focused tests passed: five LIL BOY authoring/motion/material/lifecycle cases and three catalog Auto Coverage cases (other presets skipped). The real production canvas on Apple M3 Pro / ANGLE Metal passed five independent palette roles; red sources and dark neutral composition; Eye Glow, Panel Lights, Pad Light, Reflection, Bloom and Finish at zero/default/maximum; real metal-nozzle extension; held-surface stability and retained mechanical movement; portrait/ultrawide, re-entry and zero active resource leases at teardown. No browser/shader/module/pass/effect errors occurred. Targeted ESLint and focused TypeScript passed. Vite production bundling passed with the existing large-chunk advisory. Asset audit passed with zero policy violations (529.66 MiB / 650 MiB); standard development-export dry-run passed at 348.90 MiB including concurrent work.

Fresh actual-renderer evidence: `artifacts/lil-boy-finish/lil-boy-charcoal-red-eb25ce85-d887-4573-949d-fe91e7353f29.png`; measurements are in ignored `artifacts/lil-boy-finish/report.json`. The retained production harness is `src/test/browser/cinema2-lil-boy.html`, with checks in `scripts/run-cinema2-lil-boy-finish.mjs`. The earlier matte-white and intermediate finish captures are superseded.

Storage change for this update: runtime binary assets **0 bytes**, binary test fixtures **0 bytes**, source/tests/harness/tooling/documentation **20207 bytes net**. No originals or unique assets were removed. Changes are uncommitted; this task created no commit. Human visual approval of this finish remains pending. The preset's pre-existing first-pass Pattern/Audio Intelligence limitations above are unchanged; this task changes appearance, not those later phases.

## Paired sentinel elements — authored before implementation

The latest supplied reference (`codex-clipboard-bce30794-ab44-48cf-be3b-ed55c072cfab.png`) defines a compact faceted octagonal sentinel with a recessed red core, four diagonal armor plates, a top three-slot indicator, vertical side lights, a lower vent, a pointed luminous thruster and a red landing ring. Exactly two original procedural sentinels are added, one on each side of the main creature. They share the existing charcoal/black/silver/red palette and PBR surface treatment; the image is not a billboard or texture.

Y-up world space. Sentinel roots rest at x=±3.75, y=-.05, z=-.65, beyond the weapon tips. Uniform scale defaults .60 (.45–.70); spread is 3.45–3.95. Front-facing core, octagonal frame, armor and top panel stay readable; the core is inset behind its lip. Body and landing-ring are separate children: the ring stays level while the body bobs and gimbals. The pad is at local y=-2.05, with a deliberate gap beneath the thruster tip. Geometry is shared across both instances; two independently pulsing emitter sets own only their derived materials and local source lights.

Design > Sentinels exposes Sentinels Visible (hard permission), Sentinel Size, Sentinel Spacing and Sentinel Motion. Effects > Lighting exposes Sentinel Lights, independent of the main eye/collar amounts. New numeric controls use the existing shared Auto Performance coverage and Inspector lock; zero motion/light and visibility OFF remain absolute. All authored IDs, main creature controls and current motion remain unchanged. Timing comes only from the existing shared beat-clock phase: slow opposing hover, small inward-facing gimbal movement and alternating core/perimeter pulses. No new audio detector or free-running clock is introduced; this does not fill the previously documented pending full pattern/audio phases.

Validate both actual side silhouettes on the production canvas; every new control at min/default/max; zero/off permissions; scale/spread clearance and aspect safety; shared-palette response; deterministic held pose, movement and re-entry; geometry sharing and exactly-once resource disposal. Evidence remains ignored. No runtime binary asset is added. Human visual acceptance of these new elements remains pending.

### Sentinel implementation and validation — 2026-12-01

Both companions now use original beveled extrusions, octagonal recessed cores, layered armor, indicator strips and physical thruster/pad geometry. Their housings share one geometry allocation per part; coated metal and satin armor reuse the main creature's material roles. Each companion owns its red emissive set and short-range point source. Hiding the pair extinguishes those sources without altering the main creature's pose; zero Sentinel Lights extinguishes every companion emitter. Zero Sentinel Motion holds body transforms while the shared beat phase continues. Disposal is idempotent and shared materials remain owned by the main scene.

Nine focused LIL BOY/catalog tests passed, covering authoring, original mechanics/materials, exactly two companions, shared geometry, size/spacing, zero light/motion, hard visibility OFF and exactly-once disposal. The production runtime on Apple M3 Pro / ANGLE Metal passed actual left/right silhouette differences, size/spacing/light controls at min/default/max, motion zero/full, five palette roles, pause/resume, portrait/ultrawide, re-entry and zero active resource leases at disposal. No browser, shader, module, pass or effect errors occurred. Focused TypeScript and ESLint passed.

Fresh actual-renderer evidence: `artifacts/lil-boy-finish/lil-boy-paired-sentinels-b8dd0bc3-be28-40c3-9578-2a9225be5c01.png`; the ignored `report.json` records the measurements. This is the production 3D scene, not the supplied reference or a generated mockup. Human visual approval remains pending; no preset keeper/promotion status was changed. No runtime or test binary asset was added, and no original was removed. Changes remain uncommitted.

Final checks: production Vite bundling passed with the existing large-chunk advisory; asset audit passed at 529.67 MiB / 650 MiB with zero policy violations; development-export dry-run passed at 348.92 MiB. Incremental source/tests/tooling/documentation storage is approximately 18 KiB; runtime binary assets and binary test fixtures remain 0 bytes. No commit was requested or created. The working diff was reviewed for unintended changes; unrelated BRAIN DRAIN work was left intact.

## Sentinel attack performance — authored before implementation

The two sentinels actively aim their bodies, hover higher and recoil as their red central cores fire. Each uses the existing shared beat phase: a two-beat charge/burst/recovery cycle, offset by one beat between sides. Two short pulses per cycle alternate between near-camera shots and authored targets above, below and across the stage. Camera shots use the final resolved world camera supplied by the shared Three bridge, ending just short of the lens. No private camera, audio analyzer, animation loop or clock is added. Idle uses the existing slow beat phase; pause holds every pose, beam and impact.

Geometry stays in Y-up world space. Rays start at each transformed core, travel through the depth-tested scene and terminate at bounded world targets; they use a thin hot red center, wider translucent red sheath, expanding muzzle ring and brief endpoint ring/sparks. Environment destinations stay within roughly x=±6, y=-2.6..3, z=-3..3; camera endpoints are about one unit in front of the final lens. A fixed pool of two beams, rings and small spark sets is allocated once, reused and disposed with the scene. No runtime bitmap or model asset.

| Control | Authority / actual effect |
|---|---|
| Sentinel Lasers | User permission; OFF hides every beam, muzzle and impact immediately. Sentinels Visible OFF also disables all attacks. |
| Laser Power | User base × shared modulation; zero extinguishes every laser element and firing spill. Also gated by Master Intensity and Sentinel Lights, so zero remains OFF. |
| Laser Width | User base × shared modulation, bounded .35–2; changes world-space beam radius. |
| Sentinel Motion | Existing user base × shared modulation; bounds aiming, hover, roll and recoil. Zero holds body transforms, independently of firing permission. |

The existing shared Animation Rate and BPM Sync govern the entire sequence. Palette Lights supplies red by default and continues to recolor the emitters. Validate camera tracking and world targets, actual animated pixels and visible beam depth, zero/OFF authority (including Auto Performance), pause/resume, size/aspect safety, re-entry and disposal. This scoped attack sequence does not claim completion of the preset's previously deferred full Pattern/Audio Intelligence work. Human visual approval remains pending.

### Attack implementation and recorded checks — 2026-12-01

The two companions now track targets with their whole bodies, using a larger opposing hover and firing recoil. A quaternion alignment check verifies that the actual core normal aims at the target. Two beat-offset salvos each contain two traveling red rays, with a charging core, muzzle ring, bloom-ready hot center and red sheath, endpoint ring and eight short sparks. Camera impact geometry is reduced to 16% of the environment-impact scale to preserve composition near the lens. Beams, rings and sparks share three geometry allocations; all resources are pooled and released exactly once. Renderer and camera ownership stay in the shared bridge; the native controller forwards its final camera into the scene.

Eleven focused tests passed (eight preset cases plus three catalog Auto Coverage cases). Production-canvas checks on Apple M3 Pro / ANGLE Metal passed both camera and environment salvos, real laser visibility and power/width at min/default/max, Auto Performance respecting OFF/zero, held paused beams/impacts, retained mechanics and palette controls, portrait/ultrawide, re-entry and zero resource leases after teardown. No browser, shader, module, render-pass or effect errors occurred. Focused TypeScript and targeted ESLint passed. Production Vite bundling passed with the existing chunk-size advisory. Asset audit passed at 529.68 MiB / 650 MiB with zero policy violations; standard development-export dry-run passed at 348.93 MiB, including concurrent unrelated work.

Current production-renderer evidence: `artifacts/lil-boy-finish/lil-boy-laser-salvos-92e5c561-b24f-4275-a529-2a0df3b2bc59.png`. Motion evidence: `artifacts/lil-boy-finish/lil-boy-laser-salvos-227f5134-c92d-49cf-857a-3d3e679caa7f.webm` (MP4 preview alongside it). Measurements: ignored `artifacts/lil-boy-finish/report.json`. Human visual approval remains pending. No keeper/promotion status changed. Source, tests, tooling and documentation add approximately 20 KiB; runtime binary assets and binary test fixtures add 0 bytes. Evidence stays ignored and excluded from exports. No original was removed. The diff was reviewed for unintended changes, unrelated BRAIN DRAIN work was left intact, and this update remains uncommitted; no commit was requested.

## Production completion specification — 2026-12-01

This supersedes the earlier first-pass scope. Preserve the charcoal skull mech, two faceted red-core sentinels and their landing rings. Add all missing standard functionality using shared engine services, stable preset/control IDs and revision 1. Retain the reference classification until human visual acceptance; production implementation does not manufacture keeper approval.

### Native combat programs

| Pattern | Character / laser identity |
|---|---|
| Patrol | Existing opposing hover, alternating camera and environmental shots; approved baseline. |
| Crossfire | Sentinels bank inward and cross their rays above/below the mech; alternating weapon recoil. |
| Lock On | Stable threatening formation, both cores track the final camera and deliver deliberate lens salvos. |
| Rotor Barrage | Fast spinner, rapid alternating rays, wide scanning banks and sharp barrel kick. |
| Lift Off | Main creature rises, sentinels lift to escort height, thrusters extend and rays climb overhead. |
| Siege | Lower anchored formation, slow floor-level sweeps and heavy cannon recoil. |
| Overload | Build program: compressed formation, charging cores, converging target lanes and restrained emission. |
| Redline | Drop program: expanded formation, broad rays, stronger recoil, ring/LED chase and release from compression. |

Programs crossfade over 400 ms for automatic changes, including interrupted transitions; manual edits preview immediately. Pattern / Pattern Change / Trigger use the canonical 11 shared trigger options and controller/resolver/Auto Performance. Saved Pattern Change defaults OFF. A manual edit while ON establishes the base until a fresh event; repeated/held events cannot double-switch. Auto temporarily stages Overload on a build and Redline for eight beats on a fresh drop; the underlying base continues and resumes afterward. Shared Mood Conductor chooses effective pattern cadence while Auto is on; saved settings never change. Pause/silence hold the current program; seek, loop, track/revision changes and re-entry reset transient state.

### Audio and authority matrix

All channels below are shared choreography targets, scaled by Music Reactivity (0–1), never local detectors. Continuous channels use bounded replace into private zero-based musical inputs (not user settings); event envelopes use replace composition and once-per-event, with not-silent on every event except drop. Body/camera outputs remain multiplied by their own user amounts.

| Shared source → target input | Smoothing / envelope seconds | Visual consumer |
|---|---|---|
| Sub / bass → sub / bass | .16 / .12 | Thruster extension, vertical body/escort response |
| Mids / highs / air → mid / high / air | .15 / .10 / .12 | Weapon aiming, core/rim shimmer and impact detail |
| Overall energy → energy | .18 | Hover range, mechanical momentum and firing weight |
| Vocal presence → vocal | .22 | Reduces volley density/power to leave space |
| Director build / impact → build / impact | .20 / .15 | Formation compression, charge and bounded recoil |
| Kick → kick | .015 attack, .025 hold, .24 release | Cannon recoil and muzzle/beam accents |
| Snare → snare | .02 attack, .02 hold, .20 release | Grin chomp, alternating sentinel salvos |
| Downbeat / bar → downbeat / bar | .04/.06 attack, .05 hold, .38/.45 release | Formation and landing-ring accents |
| Phrase / section → phrase / section | .12/.2 attack, .1/.2 hold, .8/1.1 release | Target-route variation and formation transition |
| Drop → drop | .08 attack, .12 hold, 1.25 release | Redline release, laser impact and thruster lift |

Auto mood drives span Design (gun spin, sentinel motion, hover) and Effects (laser power, core emission, bloom); zero strength removes them. User palette remains independent (five roles). Visibility, Sentinel Lasers, Main Lasers and Camera Motion are hard permissions. Zero motion, intensity, light/power and camera amount remain zero. Motion Safety offers Full, Reduced and Lock Off through the shared camera safety path and bounded character motion. Camera Motion/Amount authorize shared rig drift plus bounded build approach/drop recovery, both scaled by musical strength; no native camera, analyser, competing clock or render path.

Main gun muzzles join the same pooled depth-tested laser implementation, with physical mounts aiming toward their targets and firing in response to resolved musical accents. No synthetic main-gun shots without music. Laser bounds, compact near-camera impacts, original geometry and pooled ownership remain. Every new numeric control must demonstrate min/default/max on the real canvas; pattern, trigger, transport, shared mood/Inspector authority, audio differentials, re-entry/aspects, resource cleanup, asset audit and development export are production gates. Human visual acceptance remains a final review gate after implementation and evidence.

### Production acceptance record — 2026-12-01

Implemented all previously deferred functionality: eight native combat programs, canonical Pattern/Pattern Change/Trigger controls, real musical channel routes, bounded temporary build/drop programs, shared Mood Conductor policy and live Inspector projection, three additional main-gun laser lanes with physical weapon tracking, camera permission/amount/safety, and discontinuity-safe transport behavior. No preset-local analyzer, musical detector, clock, mood ladder, camera or renderer was introduced. Existing authored control IDs and preset revision 1 remain compatible. Spinner Speed zero now actually stops the spinner; eye/hover/grin/recoil zero limits remain authoritative under musical accents. Additional shared silence drives quiet authored motion/emission and bloom instead of leaving the first-pass idle show loud through a silent stop.

Fifteen focused tests passed: 12 preset tests and three catalog Auto Coverage cases. Coverage includes strict production/keeper authoring conventions (without granting keeper approval), canonical trigger options/conditional visibility, eight finite distinct native scene states, interrupted pattern crossfades, original materials and mechanics, source geometry sharing/disposal, hard permissions/zero controls, baseline-relative shared mood across motion/effects, zero reactivity and actual silent-stop attenuation, and compiler rejection of an incomplete trigger ladder.

The real runtime on Apple M3 Pro / ANGLE Metal passed baseline hero visibility; all character/weapon/sentinel/laser/light/finish numeric controls at min/default/max (time-based controls separately); eight distinct rendered programs; five independent palette roles; quiet/energy/build/snare/drop/vocal pixel differences; actual audio-driven main-gun rays; hard OFF and zero power; BPM Sync + Audio Dock authority (0.5 s advances: 1.50 synced beats at 180 BPM, 0.833 free-running, 0.833 with host Sync off); fresh-trigger advancement and manual re-selection while Pattern Change stays on; held pause/resume, lockoff, seek/loop/track change; camera amount and bounds; saved-state preservation, effective automatic controls, real Inspector lock/refused edit/live markers/policy/no layout shift; temporary drop program returning to base; silence holding progression and fresh drop releasing it; portrait/ultrawide; re-entry; zero failed modules/effects/passes and zero active resource leases after teardown. No browser/shader errors or external model requests occurred. Detailed measurements are in ignored `artifacts/lil-boy-production/report.json`; checks are retained in `scripts/run-cinema2-lil-boy-production.mjs`.

Fresh actual renderer image: `artifacts/lil-boy-production/lil-boy-d66cd846-9b61-4dcd-bdda-963192fa78e6.png`. Real-time audio fixture performance (kick/snare/drop): `artifacts/lil-boy-production/lil-boy-production-2d7f8a38-17d4-4b26-b988-2934c15ce95c.mp4` (WebM original alongside). This is executable production geometry responding to shared Audio Intelligence, not a generated mockup. Human visual acceptance remains pending; the reference classification is retained and no keeper approval is claimed. No commit was requested or created. Unrelated BRAIN DRAIN work remains intact.

Final handoff: focused TypeScript and ESLint passed; production Vite bundling passed (existing large-chunk advisory only). Asset audit passed with zero policy violations, and standard development-export dry-run passed at 348.99 MiB. An additional actual browser navigation/retirement test switched LIL BOY → OPTICAL → LIL BOY, verified the restored combat program and musical response, and recorded zero failed passes/modules/effects and zero leases after every disposal (`artifacts/lil-boy-production/cross-preset.json`). Net source/tests/tooling/documentation growth for this production completion is approximately 53 KiB; runtime binary assets and binary test fixtures add 0 bytes. No originals were removed. Working-tree changes were reviewed; all work remains uncommitted. The sole release-acceptance gate still pending is human visual approval under section 20 of the Cinema contract.

## Side-laser clearance — 2026-12-01

Before the renderer draws, the two sentinels publish their charged/firing world-space paths. An inward path crossing the central flight corridor makes the mech retreat 3.8 units; a low crossing instead makes it climb 1.0 unit while retreating 3.2 units. Reduced Motion lowers climb/lean and slows the response; Lock Off disables evasion and rays. Motion uses the existing performance time only, anticipates charge where possible, holds during pause, resets on the existing epoch, and returns smoothly after the volley. The main guns remain attached to the moving creature; its landing pad stays on the stage.

After weapon tracking and flight are resolved, the final hero bounds (including weapons and a beam-width margin) clip each side ray before its first possible body intersection. This protects transitions and sudden musical accents even before the mech has cleared the lane. Clipped shots terminate with their impact at the obstruction; no segment or spark reappears beyond the body. Visibility/light/laser OFF removes the flight request. Validate inward/low/outward paths, beam-width clearance, shared pause/reset and safety authority, then inspect a real-runtime crossing volley. No new detector, clock, renderer or binary asset.

Clearance validation: all 14 focused LIL BOY tests pass, including a forced blocked shot before takeoff, beam-width safety margin, clearance after retreat, inward/low/outward planning, held shared-time flight, epoch reset and Lock Off. The production renderer checked 150 frames across Crossfire, Siege and Patrol: no active side segment entered the final hero bounds; 149 frames showed retreat and 38 showed climb. In this run anticipation cleared paths before contact, so the fallback clipping transition is covered by the forced unit case rather than credited to the GPU run. Pause hold, smooth return after laser OFF, safety lockoff, portrait/ultrawide and zero resource leases passed; no browser/shader/module/pass/effect errors occurred. Focused TypeScript and lint passed. Evidence: `artifacts/lil-boy-clearance/report.json` and `artifacts/lil-boy-clearance/evasive-flight-b4d19edb-bfdd-4ec3-ae14-b0821f0f2df5.mp4`. Asset audit passed with zero violations; development-export dry-run passed at 349.00 MiB. Source/tests/tooling/documentation add approximately 14 KiB, runtime binary assets and binary test fixtures add 0 bytes. No originals were removed. Changes remain uncommitted; human visual approval remains pending.

## Launch palette and no-input correction — 2026-12-01

The application restores serialized user values, so earlier stock white defaults can supersede the current charcoal/red authored palette. Restore now migrates only the complete known revision-1 clay-white stock palette, leaves custom/partial palettes intact, and stamps a defaults-version marker so later intentional white palettes remain user-owned. Existing saved controls, preset identity/revision and all unrelated presets remain unchanged.

No source, missing audio evidence, pause and the shared Mood Conductor's silent stop do not authorize combat. The performance clock no longer advances from wall time without input; both main and side laser permissions additionally require current audio authorization. Valid live or loaded audio evidence plus playing transport enables the existing shared performance clock; no duplicate analyzer or silence threshold is introduced. The authored camera no longer runs in idle mode without a source. Verify legacy/cold restore versus intentional custom colors, no-input stability/no rays, active audio motion/firing, zero-level live input, pause/resume, and return to no source.

Validation: 31 tests passed across LIL BOY, parameter-state schema and workspace persistence. The actual runtime restored an original white-stock saved state to charcoal/red (15,316 red source pixels), preserved an intentional versioned white palette, and rendered identical no-source frames over time. Positive audio started motion and snare-driven laser output; pause/input removal stopped the clock and all five laser lanes; an armed zero-level input held both scene and camera. No module/pass/effect/browser/shader failures; zero resource leases remained after disposal. Evidence: `artifacts/lil-boy-input/report.json` and `artifacts/lil-boy-input/correct-launch-5ebda284-37b1-482e-88c6-69df116133a8.png`; focused check: `scripts/run-cinema2-lil-boy-input.mjs`. The production control check now holds simulated time with audible input authorized, since pause correctly suppresses rays.

Focused TypeScript, ESLint, production Vite bundling and asset audit passed (existing chunk-size advisory only); asset policy violations: 0. Development-export dry-run: 349.01 MiB. Source/tests/tooling/documentation grow approximately 11 KiB; runtime binary assets and binary test fixtures add 0 bytes. No originals were removed. The scoped diff was reviewed; changes are uncommitted. Reload the updated app/runtime to apply the saved-state migration. These no-input rules supersede earlier idle-combat and paused-ray descriptions.


### Orbit and expression validation · 2026-12-10

- 21 focused tests passed (18 LIL BOY cases and three shared Auto Coverage cases). New regressions cover full physical blink closure, eye/head neutral controls, hero/companion depth travel above fixed pads, geometry disposal and restoration of older revision-1 saved settings.
- Six affected TypeScript files report zero diagnostics; focused ESLint passes. Production Vite bundling passed with the existing large-chunk advisory. The full-project TypeScript check was not repeated because the previously reported unrelated Mosaic errors are unchanged; the affected LIL BOY files were checked directly.
- Actual Chromium/Metal production rendering passed the default orbit (12.67 degrees across the sampled four-second interval), Front/Manual side and rear views, Camera Motion OFF, Camera Amount zero, asymmetric eyelid closure (peak 0.9993), Face Motion/Blinking OFF, pause, Reduced Motion, Lock Off, silent-input holds, portrait/low quality, re-entry and zero remaining resource leases. There were no browser/shader/module/pass/effect errors. Across 84 sampled Crossfire/Siege/Patrol frames, active side-laser segments stopped before the complete moving hero bounds.
- An eight-second production-canvas motion recording is retained at ignored `artifacts/lil-boy-orbit/performance.webm`, with stills and measurements in the same directory. Run `node scripts/run-cinema2-lil-boy-orbit.mjs` for the focused visual check; its dev server disables hot reload to avoid unrelated workspace edits interrupting the capture.
- The refreshed standard drop-marker thumbnail is 480 × 270, quality-86 WebP: 10,920 bytes replacing 8,782 bytes (**runtime asset impact +2,138 bytes**). No binary fixtures or preserved originals were added or removed. All working captures remain ignored.
- Standard development-export dry run passed at 495.10 MiB. Asset audit reports 675.94 MiB of the 700 MiB budget, with the existing `scripts/cinema2-assets/sources/opendecks/Open_Decks_Master.svg` violation and no new LIL BOY violation. No unrelated assets were removed.
- Review note `n_mxhgtbdhm5k` is implemented and ready for owner visual review. The reference catalog role is retained; no keeper approval is claimed. No commit was requested or created.

Storage accounting for this enhancement: runtime assets +2,138 bytes; binary test fixtures 0 bytes; preserved originals 0 bytes; source/tests/tooling/documentation +26097 bytes net.
