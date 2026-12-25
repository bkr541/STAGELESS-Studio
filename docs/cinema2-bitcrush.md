# BITCRUSH (Cinema 2.0)

Preset `drmvyz.cinema2.bitcrush`, native module `bitcrush-native`, category Arcade, catalogued as `role: 'reference'` (human visual acceptance pending). A colossal arcade idol built from individually addressable blocks stands in an open data landscape. Its raster rows scan and slide, its jaw snaps on the kick and throws pressure windows, a drop can burst the shell into spinning cuboids, and the idol then respawns row by row. It is a native engine scene: no billboards, no PNG at runtime, no second analyzer, renderer or frame loop.

Source files: `presets/Cinema2BitcrushPreset.ts`, `modules/Cinema2BitcrushNativeModule.ts`, `modules/bitcrush/` (`Domain` layout, patterns and the pure field; `Performance` audio state and the attack state machine; `Scene` Three objects; `Environment` the arcade city around the idol; `MusicalAuthoring`). Tests: `__tests__/Cinema2BitcrushPreset.test.ts`. Browser review: `npm run dev` then `node scripts/run-cinema2-bitcrush-browser.mjs` (writes to git-ignored `artifacts/bitcrush/`; harness `src/test/browser/Cinema2BitcrushBrowserHarness.ts`). The design reference (specification, hero image and four action stills) is not in the repository; it lives in the owner's `Downloads/BITCRUSH/` folder.

## Coordinates

The specification is authored with X horizontal, Y depth (away from the camera) and Z up. `design()` in `BitcrushDomain.ts` converts a design point to Three.js as `(X, Y, Z) -> (X, Z, -Y)`, so the reference numbers can be checked directly. The idol faces +Z; the camera sits at +Z.

## The idol

About 1,100 instanced blocks from a 21 x 21 grid (pitch 0.53 m, cube 0.5 m): a front shell with a curved facade and forward cheeks, two back layers, dark recessed sockets filling the eye, mouth and nose voids, teeth, four glowing pupils, a 27-cube core behind the mouth and a lattice behind the face. Every block keeps an immutable descriptor (group, grid cell, layer, seed, tone, size, jaw flag) in typed arrays; no block is a React component. `bitcrushField` composes rest, pattern stance, performance pose, transients and world each frame without allocating.

## Patterns

| Pattern | What moves |
|---|---|
| Raster Ascent (default) | a lit band sweeps up the rows, alternate rows slide, fragments rise in orbital currents |
| Jaw Snap | the jaw opens over two beats then bites; each bite throws a pressure window and a floor wave |
| Total Corruption | the shell bursts from the middle in a ripple, as spinning cuboids, over an eight-beat cycle |
| Respawn | rows slide in from alternating sides and the blocks pop in along their rows every four beats |
| Counter Code | neighbouring rows slide opposite ways in steps on the eighth note |
| Clockwork Grid | a diagonal of cubes is pushed out in depth and ticks along the grid |
| Core Exposure | an iris opens from the middle of the face to show the lattice and core |
| Packet Cascade | packets run from the pylons to the idol and its rows take the hits |

Pattern Change walks the order Raster Ascent, Counter Code, Clockwork Grid, Jaw Snap, Core Exposure, Packet Cascade, Total Corruption, Respawn. A manual Pattern edit while Pattern Change is on takes effect at once, keeps Pattern Change on and holds until the next fresh Trigger. Trigger is the shared 11-option list, visible only while Pattern Change is on.

## State machine and attacks

Assembled, Charge, Attack, Break and Respawn. A kick with low-end energy opens the jaw (minor attacks are at least 120 to 220 ms apart, shorter at higher Attack Force); a snare answers smaller and differently (rows jolt, a cyan window opens, the jaw stays shut). A drop gives a bigger bite and three windows, and may burst the shell: at most one rupture per drop, and no sooner than eight bars after the last with a beat grid or ten seconds without. Nothing is queued; a blocked attack is dropped. A stop, seek or source loss clears every channel. Hard permissions: **Jaw Attacks**, **Pressure Waves** and **Total Corruption** each turn their whole family off, including inside Auto Performance.

## Controls

Four parent groups. Master Controls: Auto Performance, BPM Sync, Master Intensity, Motion Amount, Music Reactivity, Camera Motion, Camera Motion Intensity. Design: Pattern, Pattern Change, Trigger, Camera View, Row Displacement, Raster Speed, Charge Intensity, Jaw Attacks, Attack Force, Pressure Waves, Wave Extent, Total Corruption, Fracture Extent, Respawn Speed, Packet Density, World Signal Intensity, Core Glow, Ground Response. Effects: Bloom, Haze, Field of View. Palette: Shell, Eye / Charge, Teeth, Core Highlight, Corruption, Data Signal, Background.

Not offered, because the engine has no support for them in this scene: Fragment Trails and Floor Reflection (the specification asks for them only "if supported").

## Mood Conductor drives (Auto Performance)

Multiplicative, baseline-relative, bounded by each control's own range and scaled by Music Reactivity. Zero stays zero.

| Control | Source | Toward |
|---|---|---|
| Raster Speed | mood.build / mood.drive | 1.45x / 1.18x |
| Row Displacement | mood.tension | 1.35x |
| Charge Intensity | mood.build | 1.6x |
| Packet Density | mood.activity | 1.35x |
| Attack Force | mood.peak | 1.3x |
| Fracture Extent | mood.tense / mood.peak | 1.1x / 1.25x |
| World Signal Intensity | mood.momentum | 1.4x |
| Core Glow | mood.energy | 1.35x |
| Bloom | mood.shock | 1.22x |
| Haze | mood.calm | 1.15x |

## The arcade city

The idol is surrounded on every side, so an orbit never looks into empty space. From near to far: an equalizer ring at 19.5 m that answers sub, bass, mid and high; two upright rings just behind the idol; 22 original pixel icons and 12 giant arcade cabinets with animated screens; a skyline of 320 towers with lit windows and searchlights; a voxel ridge, a banded sun and stars. All of it moves on the musical beat, so pause holds it. Camera orbits stay 22 to 36 m from the idol, and nothing taller than the equalizer (under 4 m) stands inside 38 m.

## Camera

Five views, each a closed loop around the idol: Hero Front (default, swings 40 degrees to each side), Raster Ascent Low (cranes up as it swings), Jaw Snap Right (pushes in as it swings), 360 Orbit (all the way round) and Respawn Left (comes down from above). Each starts exactly on its authored shot. 360 Orbit keeps the saved id `corruption` of the Total Corruption High view it replaced, so older saved settings still load. **Camera Motion Intensity** sets the orbit speed as well as the amount of sway; at the default 0.45 a loop takes about 27 to 49 seconds. Camera Motion off is a hard permission: the camera holds the view's opening shot exactly (tested against the camera runtime). The reference lens values are focal lengths on a 36 mm sensor, not angles; the vertical field of view for 16:9 is derived (40 mm is 28.4 degrees). Field of View is one absolute lens shared by all views, so each shot keeps its distance in proportion to its own reference lens. A build pushes the camera in and a drop gives a short dolly and lens punch, both gated by Camera Motion and scaled by its intensity. The arrangement may add a bounded dolly (at most 0.45 m, 3 degrees).

## Audio and arrangement

Only the shared Audio Intelligence bridge, Mood Conductor and Visual Director are used. Bands (sub, bass, mid, high), energy, vocal presence, build and the kick, snare, downbeat, bar, phrase, drop and section events arrive as choreography signals that are zero when the source is silent or missing. Sub drives floor pressure, bass the jaw and the waves. Loaded-file notes hold a pitch class on its rows and pylon for as long as the note sounds. With Auto Performance on and an arrangement artifact, the native score addresses the 19 rows, four rails, 18 pylons, eyes, jaw, core and floor; a hand-picked pattern outranks the score until the next chapter.

## Budgets (asserted by the test)

About 1,100 blocks, 190 rail dashes, 18 pylons with 90 ticks, 64 strips, 480 fragments and 6 pressure windows, plus the arcade city. 27 instanced meshes plus the floor and sky; under 30 draw calls and 150,000 triangles; no shadows. Low quality hides 40% of the fragments, windows and stars.

## Review status

Unit tests pass (`Cinema2BitcrushPreset.test.ts`). Browser review ran three times during tuning (headless Chromium, Metal; every pattern, the five views, a drop with its rupture and respawn, and idle): no module failures, no console errors and zero resource leases afterwards. The last two tweaks (eye emissive and the rupture level) were checked by unit tests only and have not been re-rendered. The orbits and the arcade city were added later and reviewed in still frames from the same harness. Not done: human visual acceptance against the reference, a run against real music, production build and release gates, and a mobile or low-tier check. The committed thumbnail is a crop of the idle hero from the first pass, predates the arcade city, and is provisional until the owner approves it.
