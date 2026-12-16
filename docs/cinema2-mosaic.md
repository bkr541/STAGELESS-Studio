# CINEMA 2.0 / MOSAIC — HELICOID

MOSAIC is the native `drmvyz.cinema2.mosaic` kinetic radial media installation, not a separate preset or renderer. The authored benchmark is `02_HELICOID.png` and `render_hybrids.py` from the approved programmatic study. This document describes the implementation and the verification that was possible; production visual acceptance is outstanding.

## Construction and coordinates

The existing `mosaic-native` module, `mosaic-machine` instance and Three scene bridge remain in use. Y is up. Six gantry bays recede in Z (4, 1, -2, -5, -8, -11), with angled shoulders, recessed wall bays, overhead longitudinal tracks, rear boundary at -13 and modular floor around -5.8. The default reference pose spans Z +4.1 to -6.9, radius 4.6, with an intentional central opening. The default camera at (6, 1.1, 15.9) looks toward (0, .4, -1.9), FOV 43 degrees. It uses the shared perspective, safety, framing and camera-motion runtime; no local camera is created.

`MosaicDomain` supplies deterministic sector angles, physical wedge polygons and formation poses. Default 16 groups × 3 bands = 48 cartridges. All topology combinations from 8–24 groups × 1–4 bands stay within 96 cartridges. Four vertices of each wedge form a radial trapezoid; the inner face is inset, the housing extruded with bevels, and the outer edge uses a narrow emissive geometry. The renderer batches housing, face and edge per band with instancing. Stable group/sector indices are retained between formations; topology edits are the only reason to rebuild band geometry. Thickness changes instance depth without rebuilding. Radial arms join the group attachment to the rear of each actual tilted housing. Each paired suspension cable is a box aligned with its actual attachment endpoints; the carriage follows depth along a fixed rail. Rail X is selected from the reference sector and radius, avoiding rail changes during ordinary pattern motion. Cables may incline as sectors swing; they are analytic, not simulated physics.

The original study's normalized inner/outer band dimensions are approximated using a configurable central opening and equal radial widths. Default cartridge tilt reaches 19/26/33 degrees. Placement uses a conservative floor/ceiling envelope, clamped group depth, bounded radii and motion. This is not a full collision solver; potential cable crossings, close neighboring housings, rail sharing and extreme camera framing require visual QA.

## Native patterns

| Pattern | Mechanism | Musical use |
|---|---|---|
| APERTURE | shallow coherent ring, restrained local pulse | intro, vocal, release |
| UNCOIL | ordered depth offsets, staggered response | build / approved deployed idle |
| CORKSCREW | traveling group depth and radial impulse | rhythmic drop |
| VORTEX | bounded angular wave with expansion | driving passages |
| TORSION | opposing front/rear angular articulation | tension and snare accents |
| PENDULUM | alternating lateral/elevation swing | melodic / halftime |
| PARALLAX | partition into three staggered partial radial layers | spatial variation |
| COLLAPSE | depth and tilt progressively return toward aperture | release |

`MosaicPerformance` retains the shared beat clock, Pattern Control Resolver, Mainframe pattern cycle, Auto Performance override controller and independent Everywhere media pool. The authored pattern is initially UNCOIL for the reference idle composition. On manual selection the shared controller sees the saved value and edit revision, including re-selection. Shared trigger identities and event latches suppress replay. The scene smooths resolved pose targets from the last displayed pose, using shortest-angle interpolation, with staggered UNCOIL response. Interrupted transitions continue from the current displayed pose; topology and discontinuity resets establish a deterministic pose. Collapse progresses using its pattern-relative elapsed time. No-audio operation is an authored static pose; phase and collapse progress advance with active playback. Pause freezes interpolation, and the shared clock supports the documented free-running 120 BPM reference when sync is disabled. Camera idle drift is separate and owned by the shared camera runtime.

## Parameter authority and mapping

The existing four parent groups (Master Controls, Design, Effects, Palette), shared Quality control, Source/Output tabs and Inspector are unchanged. The manifest is the definitive range/default and reset definition. All parameters persist at their authored values; temporary choreography/Auto Performance contributions do not save back. User-owned physical layout parameters are exempted from Auto Coverage because continuously changing them would rebuild topology or move framing. Lighting family toggles are hard permissions; scene effects are still controlled by shared effects.

| Parameter | Default / range | Responsibility |
|---|---|---|
| Radial Groups | 16 / 8–24 | Sector count; user-only topology |
| Radial Bands | 3 / 1–4 | Cartridges per sector; user-only topology |
| Aperture Radius | 4.6 / 3.2–5.1 | User-only radius, bounded to chamber |
| Central Opening | .28 / .2–.42 | User-only fraction of radius |
| Tile Gap | .10 / .005–.16 | User-only physical radial/angular clearance |
| Tile Thickness | .44 / .03–.75 | User-only housing thickness, band scaling |
| Frame Width | .055 / .01–.10 | User-only face inset, capped by valid wedge dimensions |
| Extrusion | .45 / 0–1 | Cartridge travel along radial/depth axis; mood and musical accents |
| Tile Rotation | 33 / 0–60° | Authored articulation plus restrained mid/snare modulation |
| Mechanical Spread | 1 / 0–1 | Group radial displacement |
| Helix Length | 11 / 0–12 | Longitudinal deployment |
| Suspension Height | 0 / -.35–.35 | User-owned vertical offset |
| Vertical Travel | .65 / 0–1 | Elevation response |
| Torsion Amount | .7 / 0–1 | Opposing twist |
| Structural Rotation | .75 / 0–1 | Vortex/layer angular motion |
| Pendulum Amount | .7 / 0–1 | Alternating lateral motion |
| Depth Separation | 3.1 / 1–4 | PARALLAX layer spacing |
| Formation Transition | 1.3 / .2–4 s | User-owned smoothing time |
| Wave Rate | 1 / .25–2 | Shared beat-clock wave rate |
| Motion Range | .85 / 0–1 | Dynamic displacement limit |
| Frame Emission | .35 / 0–1 | Fixture energy |
| Edge, radial, gantry, suspension, architectural, floor lighting | on / off | Independent fixture permissions |
| Camera Motion, Camera Amount | on, .25 / 0–1 | Shared camera authorization and amount |
| Music Reactivity, Master Intensity, Motion Safety | .75, .75, full (Motion Safety is hidden) | Shared rule gain, motion/fixture emphasis and dynamic limits |

Media Fit/Scale/Offset/Rotation/Opacity/Brightness/Transition and grouping retain their existing ranges and user authority. Reflection, Spill, Shadow, Atmosphere, Bloom and Cinematic Finish retain existing IDs and shared bindings. Media Readability and vocal presence restrain dynamic individual articulation instead of suppressing the entire structure. Static radius, opening, thickness, gap and frame dimensions do not depend on audio or intensity. Lockoff removes dynamic group contributions and resolves the authored formation; the shared camera runtime enforces its own lockoff.

## Audio, director, mood and camera

Existing choreography manifests drive sub/bass, mid, high/air, energy, vocals, director build/impact/momentum and bounded fresh-event envelopes for kick, snare, beat, downbeat, bar, phrase, section and drop. No FFT, local beat detector or invented director fields. Bass/kick affect radial displacement and extrusion; mid/snare affect local articulation and elevation; build/impact/momentum affect longitudinal displacement; high/beat/downbeat/bar/phrase/section/drop contribute to selective fixture intensity. The shared camera build rule adds a bounded dolly-back and lateral reveal; drop adds a short push. Both require Camera Motion and nonzero Music Reactivity. The camera runtime owns the final safety/position. Mood options use actual shared calm/driving/tense/peak vocabulary; build temporarily selects UNCOIL, drop selects CORKSCREW for eight beats, then returns to shared authority. The original Auto Performance drive framework and pattern control policies are retained. There is no pre-drop prediction or genre classifier.

## Media and illumination

The original `mosaic-wall-media` slot, source modes, image/video textures and Everywhere pool remain unchanged. Each face uses reference-space position rotated by its original sector angle, independent of its animated transform. Continuous mode selects one active feed and preserves portions of that source. Grouped mode routes angular sectors, radial bands or opposite banks to up to three managed feeds using stable IDs and existing pool step. Grouped feeds are cropped in the global radial reference, not independently remapped to full-frame group rectangles. Existing fit, offsets, brightness, opacity and fade-in logic are retained. The original shader-based fallback is replaced by radial contour and traveling turquoise/violet waves. Media Visible off suppresses content and pool selection while retaining dark physical housings. Shared texture handles are borrowed, never deleted by the scene.

Cartridge rims, support lines, carriage indicators, overhead gantries, column and floor lighting are separate fixture families. Two bounded scene point lights approximate local spill, in addition to the shared lighting rig and HDR bloom/atmosphere/finish. Materials distinguish dark structure, floor, frame and screen. Quality-dependent shared rendering remains in place; the scene does not add a separate per-device quality policy or per-cartridge lights. Geometry and material disposal is explicit. Architecture boxes and static fixture materials are allocated once; band geometry is disposed on topology rebuild. Per-frame changes update instance transforms, colors and media uniforms. Architecture is not instanced in this implementation; GPU profiling remains required.

## Persistence and artwork

Preset revision remains 1 to avoid rejecting existing workspace parameter states. The existing `presetDefaultsVersion` migration hook now recognizes MOSAIC. Rows/Columns are retired rather than reinterpreted. Saved `mosaic`, `extrusion`, `fragmentation`, `wave`, `reconstruction`, `pixel-relay` map to `aperture`, `uncoil`, `corkscrew`, `vortex`, `collapse`, `pendulum`. Old stock numeric and palette values are migrated to new defaults; custom values keep their IDs (a custom value exactly equal to the old default cannot be distinguished from stock). New topology fields use authored defaults. Media IDs and workspace pool IDs are unchanged. The preset's 480×270 WebP artwork is derived from the supplied original programmatic render, not a production capture. Existing parameter lock persistence remains shared; legacy removed-control locks are not explicitly rewritten.

## Verification and limitations

- Offline production-domain checks: `node --experimental-strip-types --test scripts/cinema2-mosaic-domain.test.mjs`. Five tests passed, including 68 topology combinations, wedge area and radial UV bounds, reference dimensions, 8 pose signatures, bounded finite transforms, collapse, interpolation, channel indices and aliases.
- The repository Vitest tests are updated for native compilation, authoring validation, coverage, pose/UV behavior and migration. They could not execute in the isolated environment: the dependency archive was not supplied, `npm ci` failed with registry DNS `EAI_AGAIN`, and offline Vitest was unavailable.
- `npm run typecheck` and `npm run build` were attempted and stopped on missing `vite/client` types (TS2688). TypeScript transpilation/syntax checks are not a full type check.
- No actual production GPU render, device performance benchmark, Cast verification, per-control visual sweep, portrait/ultrawide capture, or human visual acceptance was completed. The supplied original study is the benchmark only. Mechanical contact/collision, exact visual parity, shared runtime integration, pause/pool/auto override behavior and resource lifecycle must still be validated in the running application before release. The existing renderer is not replaced by a standalone test render.
