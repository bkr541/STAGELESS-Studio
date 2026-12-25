# 5AM (Cinema 2.0)

Preset `drmvyz.cinema2.five-am`, native module `five-am-native`, catalogued as `role: 'reference'` (human visual acceptance pending). A long steel-framed
warehouse seen down its length from one end, nearly dark until its lighting elements are driven by the music.

Source files: `presets/Cinema2FiveAmPreset.ts`, `modules/Cinema2FiveAmNativeModule.ts`, `modules/fiveAm/` (`Domain` layout and colours, `Choreography` the pure per-cell field
and the music's runs, `Hall` the building and its unlit light, `Steel` the rolled sections, generated
surfaces and reflections, `Performance` audio state, `Scene` lighting elements, `MusicalAuthoring`). Tests: `__tests__/Cinema2FiveAmPreset.test.ts`.

## Redesign in phases (from the owner's 2026-12-24 references)

1. **Done:** the long tunnel hall and its unlit look.
2. **Done:** the club and festival lighting installations listed below.
3. **Done:** choreography that travels from one end of the tunnel to the other, described below.

## The hall

100 m long, 24 m wide, built in code from the numbers in `FIVE_AM_ROOM`: two rows of steel columns on concrete bases, a walkway with a railing along each side, roof
trusses and purlins, a jointed concrete slab with one painted line, corrugated walls, frosted side windows and a few dim openings on the far wall. No model or
image asset is loaded.

**Finish.** Beams and columns are rolled I-sections with filleted webs, the columns with bolted splice plates. Worn dark steel, galvanized fittings, pitted
concrete and the corrugated sheets use colour, roughness and relief maps generated at start-up (no seams, projected in world metres so grain is the same size on
every member). The metal reflects a small generated environment (two overhead light lines, upright strips, the side windows) that gets stronger and takes the
colour of the rig as it lights. Building the textures adds about 0.2 s when the scene starts (measured in the review browser). With the elements off it is lit by a low ambient fill, one moonlight with a shadow drawn once, and patches under the windows; all of
it scales with **Room Visibility**.

## Lighting elements

158 elements, 11 types, 2,270 emissive cells, mirrored left and right. Each type has its own Show toggle.

| Type | Count | Layout |
|---|---|---|
| Column Tubes | 24 | a vertical tube high on every column |
| Floor Leaners | 12 | a long diagonal on every other column |
| A-Frames | 12 | two tubes in an A round the columns between them |
| Portal Gates | 6 | wide frames up, across and down the aisle, every second bay, faced with square lamps |
| Overhead Bars | 24 | two broken lines the length of the hall (the main source) |
| Side Bar Clusters | 24 | four parallel bars high on each side |
| Hanging Rings & Frames | 12 | rings and squares in turn, in the bays the gates leave open |
| Walkway Strips | 24 | a line under each deck |
| Window Backlights | 12 | the high side windows |
| Floor Lines | 4 | dashed lines set into the slab |
| End Slits | 4 | vertical bars on the far wall |

Every installation has dark steelwork (rails, legs, gate posts, collars, hanger rods) so it still reads when off. Eight point lights (one per slice of the hall)
light the building from whatever is lit; the count is fixed so nothing recompiles.

## Choreography

Every one of the 2,270 cells knows how far down the tunnel it is, so light travels smoothly through all the installations. The overhead bars and side bar
clusters lead; the other installations answer. Runs swap direction every two bars: away from the camera, then toward it.

| Audio signal | What it does |
|---|---|
| Kick | a run along the overhead bars (1.5 beats end to end) |
| Snare | a run down the side installations from the opposite end, alternating left and right (1 beat) |
| Downbeat | a run through everything (2 beats) |
| Energy | how far the side installations join in; quiet passages leave the overhead lines leading |
| Bass, highs | hanging rings swell with the bass; highs lift the overhead bars and thicken the sparkle |
| Vocals | windows and walkway strips come up; runs soften |
| Build | the tunnel fills from the far end toward the camera in stripes that speed up |
| Phrase, drop | blinders bloom in the haze (softly at a phrase, fully on a drop); a drop lights every type and whitens the haze |

### Gate squares

Each Portal Gate is a 0.72 m frame faced front and back with 29 square lamps: eight up each side and thirteen across the top. Every square is driven on its
own:

| Pattern | Gate squares |
|---|---|
| Breath | a slow ripple climbs both sides to the top, deeper with the bass |
| Tunnel Run | a head of light laps the frame; bass fills the sides like a level meter; the run lights alternate squares as it passes |
| Converge | both sides fill from the floor and meet in the middle of the top at the end of the bar |
| Split | left and right halves take turns on the beat, in a checkerboard |
| Blackout Re-Hit | the hit breaks up square by square as it dies |
| Starfield | random squares, more of them with energy and highs |
| Drop Flood | a checkerboard that swaps twice a beat |

In every pattern but Breath and Blackout Re-Hit the kick also flashes the top and the snare every other side square. A build fills the gates from the floor,
and a drop strobes them in a checkerboard.

Signals reach the module scaled by **Music Reactivity**; at zero no runs are fired. With Auto Performance on, the arrangement score picks patterns by song
section, and Drop Flood is held for 16 beats after a detected drop. With no music source every value is exactly zero, so the hall rests at its ambient.

## Patterns and controls

| Pattern | Movement |
|---|---|
| Breath | a slow swell down the overhead lines |
| Tunnel Run (default) | an overhead front every two beats, the sides a quarter beat behind |
| Converge | fronts from both ends meeting on the last beat of the bar |
| Split | left and right alternate each beat, each with its own run |
| Blackout Re-Hit | one hit a bar that sweeps the hall, then darkness and embers; the music's runs are off |
| Starfield | sparkle with a travelling swell |
| Drop Flood | the whole rig, pulsing on the beat with fast runs |

Shared contract: Auto Performance, Master Intensity, BPM Sync, Music Reactivity, Camera View (Tunnel, Low Aisle, Truss Look-Up, Cross Hall, Far End Reverse, Slow Push), Camera Movement, Zoom on Kick, Pattern, Pattern Change + Trigger, Bloom, Haze, Cinematic Finish, Color Scheme and Background. Color schemes: **Tunnel** (default: blue, violet and cyan in turn every four bars, pale on a drop hit), Fluorescent, Nocturne, Red & Blue, Mono White, Custom with three colours. 5AM-specific: **Room Visibility** (default .10, 0–.35: the unlit hall) and **Light Spill** (default 1, 0–2: how far lit elements light the hall), plus a Show toggle per element type.

## Brightness

Measured from 1280×720 browser renders (resized to 400×225, display luma 0–1), default Room Visibility 0.10:

| | Mean | Median |
|---|---|---|
| Owner's two unlit references | .092 / .061 | .034 / .052 |
| Unlit, Tunnel view | .072 | .063 |
| Owner's two lit references | .148 / .162 | .065 / .114 |
| Lit, Tunnel Run, one frame (Tunnel view) | .117 | .100 |
| Drop hit (Tunnel view, before the unlit light was last lowered) | .266 | .214 |

## The earlier model

The brick-hall model `cinema2-5am-warehouse` (CC-BY-4.0, Aurélien Martel) is no longer loaded. Its three runtime files and credit are still in the repository
until the owner asks for them to be removed; the original is at `.asset-sources/5am/`.

## Not yet checked

A real music track, motion in real time, the running app, frame rate (the field is now worked out for all 2,270 cells every frame), Low and Medium quality, the
Split, Converge, Starfield, Breath and Blackout Re-Hit patterns on screen (the field tests cover them), the build charge on screen, the Low Aisle, Truss Look-Up and
Far End Reverse views, Drop Flood since the metal finish, and the preset thumbnail, which still shows the old hall.
