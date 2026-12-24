# 5AM (Cinema 2.0)

Preset `drmvyz.cinema2.five-am`, native module `five-am-native`, catalogued as `role: 'reference'` (human visual acceptance pending). A long steel-framed
warehouse seen down its length from one end, nearly dark until its lighting elements are driven by the music.

Source files: `presets/Cinema2FiveAmPreset.ts`, `modules/Cinema2FiveAmNativeModule.ts`, `modules/fiveAm/` (`Domain` layout and the pure field, `Hall` the
building and its unlit light, `Performance` audio state, `Scene` lighting elements, `MusicalAuthoring`). Tests: `__tests__/Cinema2FiveAmPreset.test.ts`.

## Redesign in phases (from the owner's 2026-12-24 references)

1. **Done:** the long tunnel hall and its unlit look. The existing seven element types are mounted in it so the scene still reacts.
2. Not started: the new club and festival lighting installations (A-frames, rings, frames, suspended bars in formation).
3. Not started: choreography and audio intelligence that runs from one end of the tunnel to the other.

## The hall

100 m long, 24 m wide, built in code from the numbers in `FIVE_AM_ROOM`: two rows of steel columns on concrete bases, a walkway with a railing along each side, roof
trusses and purlins, a jointed concrete slab with one painted line, corrugated walls, frosted side windows and a few dim openings on the far wall. No model or
image asset is loaded. With the elements off it is lit by a low ambient fill, one moonlight with a shadow drawn once, and patches under the windows; all of
it scales with **Room Visibility**.

## Lighting elements

100 elements, 7 types, about 1,100 emissive cells.

| Type | Count | Layout |
|---|---|---|
| Column Tubes | 24 | one on the aisle face of every column |
| Floor Leaners | 24 | propped from every column to the floor |
| Pendant Pixel Clusters | 8 | hanging rings in the two side aisles |
| Truss LED Bars | 24 | two broken lines overhead, the length of the hall |
| Window Backlights | 12 | the high side windows |
| Aisle Floor Strips | 4 | dashed lines set into the slab |
| Door Slits | 4 | vertical bars on the far wall |

Eight point lights (one per slice of the hall) light the building from whatever is lit; the count is fixed so nothing recompiles.

## Patterns and controls

Patterns: Breath, Nave Chase (default), Converge, Split, Blackout Re-Hit, Starfield, Drop Flood. A drop lights every type whatever the pattern; with Auto Performance on, Drop Flood is held for 16 beats after a detected drop. With no music source every level is exactly zero, so the hall rests at its ambient.

Shared contract: Auto Performance, Master Intensity, BPM Sync, Music Reactivity, Camera View (Nave, Aisle, Truss, Cross, Rear, Drift), Camera Movement, Zoom on Kick, Pattern, Pattern Change + Trigger, Bloom, Haze, Cinematic Finish, colour scheme (Fluorescent, Nocturne, Red & Blue, Mono White, Custom with three colours) and Background. 5AM-specific: **Room Visibility** (default .10, 0–.35: the unlit hall) and **Light Spill** (default 1, 0–2: how far lit elements light the hall), plus a Show toggle per element type.

## Brightness

Measured from a 1280×720 browser render (resized to 400×225, display luma 0–1), default Room Visibility 0.10:

| | Mean | Median |
|---|---|---|
| Owner's two unlit references | .092 / .061 | .034 / .052 |
| Unlit, Tunnel view | .082 | .082 |
| Unlit, Cross Hall view | .094 | .097 |

The average matches; the mid-tones are brighter and flatter than the references. Lower Room Visibility darkens all of it.

## The earlier model

The brick-hall model `cinema2-5am-warehouse` (CC-BY-4.0, Aurélien Martel) is no longer loaded. Its three runtime files and credit are still in the repository
until the owner asks for them to be removed; the original is at `.asset-sources/5am/`.

## Not yet checked

A real music track, motion in real time, the running app, a drop moment on screen (the field test covers it), frame rate, Low and Medium quality, the Rear and
Low Aisle views after the last brightness change, and the preset thumbnail, which still shows the old hall.
