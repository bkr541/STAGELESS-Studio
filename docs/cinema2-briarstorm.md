# BRIARSTORM (Cinema 2.0)

Preset `drmvyz.cinema2.briarstorm`, native module `briarstorm-native`, category Environment, catalogued as `role: 'reference'` (human visual acceptance pending). A packed, nearly black wood where immense thorned vines cross in front of the watcher, with no central object: they cross on the kick, throw splinters on the snare and close over on a drop. Briers wrap the edges of every view.

Source files: `presets/Cinema2BriarstormPreset.ts`, `modules/Cinema2BriarstormNativeModule.ts`, `modules/briarstorm/` (`Domain` views, patterns, phases, palette and floor; `Performance` audio response, director and pose; `Vines` the twelve vines, hooks, sap, roots, floor thorns, splinters and spores; `Thicket` floor briers, dead trunks and hanging strands; `Wrap` the briers round the lens; `Mesher` their geometry; `Scene` lights and fog; `MusicalAuthoring`). The forest and air are BLACKBLOOM's (`BlackbloomForest`, `BlackbloomEffects`) with BRIARSTORM's own layout and floor; the forest layout gained a `litter` option so this scene can leave fallen leaves out, and a `density` option so it can plant closer and drop the open wood's brambles. The bending tubes are ROOTMAW's (`RootmawSweep`, `RootmawTextures`); geometry builders are shared with HOLLOWKING. Test: `__tests__/Cinema2BriarstormPreset.test.ts`.

The design came from an owner-supplied reference package (one render and a written specification, no model or textures), so the vines and clearing are built procedurally in code.

## Assets

No new shipped textures or models. Bark and forest floor reuse the CC0 Poly Haven textures registered for HOLLOWKING (`cinema2-hollowking-*`); cracks and the spore glint are generated at runtime. The only new shipped file is the thumbnail.

## The vines

Twelve vines in six groups of two: G0 left front, G1 right front, G2 left middle, G3 right middle, G4 left rear, G5 right rear. Each is anchored below the floor at its own side, carries 14 hooked thorns and a broken violet sap line, and grows from a knotted foot with surface roots. Forty-five thorns stand in five staggered lanes in the floor, with twelve large spines in the foreground.

## The wood and the wrap (2026-12-29)

The owner asked for less empty space, a dark horror-like forest and briers that wrap the view. This departs from the first reference package's open clearing.

- **Thicket:** 190 thorn clumps crowd the floor, 120 low mats cover the ground under the vines, 440 thin dead trunks fill the gaps between the great trees and 96 brier clusters hang from the canopy. They are instanced from a few shapes; Low and Medium thin them.
- **Darkness:** the sky, key and fill lights are lower, the background and fog are nearly black, and the fog is denser.
- **Wrap:** one mesh of thorned canes, tendrils and twigs, placed in camera space each draw so it frames any view and aspect ratio. A 16:9 frame's middle stays open for the vines. It writhes slowly, shivers on strikes and draws inward as the forest closes; a little of the camera's drift shows as parallax against it. It has no control of its own.

## Camera views

| View | What it shows |
|---|---|
| Establishing (default) | the whole tangle across the frame, forest behind |
| Low Rake | from near the ground, the vines arching overhead |
| Oblique Attack | from the right, the groups at different depths |
| Overhead Reveal | from above, how the vines cross |
| Thorn Line | from the left, close along the thorned lengths |

The first four follow the specification; Thorn Line was added as the fifth. Each view drifts on a slow 34-second path. Camera Motion adds approach on a build, a jolt on kicks (Camera Impact) and a lens opening on a drop; off holds the view. No vine reaches nearer than 2.5 m to any camera in the poses tested.

## Patterns

| Pattern | What happens |
|---|---|
| Dormant Forest | vines drawn back to their own sides, sap dim, no attacks |
| Cross Slash (default) | left front vines, then right front |
| Thorn Volley | snares slash the middle vines, throw splinters and raise a thorn lane; kicks flex the rear |
| Triple Lash | left front, right middle and left rear in turn on eighths (sixteenths at full energy) |
| Ground Uprising | thorn lanes rise from the floor while the front vines pull upward |
| Forest Closure | over 4 bars: rear, middle then front reach in; they leave in the reverse order |
| Aftershock Drift | everything eases back, mist rises, spores hang |

Pattern Change / Trigger follow the shared contract; a manual pick takes effect at once.

## Musical response

A kick or snare must reach **Onset Threshold** to move the vines. Its strength sets the level, and **Trigger Ladder** caps it.

| Level | Response |
|---|---|
| L1 | a sap front |
| L2 | a single vine group sweeps; hooks rake on a snare |
| L3 | a slash; splinters on a snare |
| L4 | strongest hits: an extra group, splinters and spores |
| L5 | Forest Closure (or every thorn lane in Ground Uprising): only on a drop, or on a high-energy phrase, never loudness alone |

A slash is a wind-up, a strike (80 ms at the default Strike Speed), a short hold and a recoil (170 to 260 ms, longer toward the rear). Dormant Forest and Aftershock Drift stay at L1. When a kick and a snare arrive together the stronger moves the vines. A group cannot be struck again within 85 ms and a beat allows three attacks. Sustained energy sets how far the vines reach and how many groups answer (two to six). Mid bass bows and twists them. Treble sends sap fronts. **Beat Quantization** (off, beat, eighth, sixteenth, auto) makes a strike wait for the grid only when the next line is at most 45 ms away. **Group Alternation** (sequence, left/right, opposing) chooses who answers single strikes. Pause holds the pose. Music Reactivity at zero stops the music moving it.

Motif intelligence has one target per vine group and per thorn lane, so a recurring motif returns to the same place.

## Auto Performance

Off by default, as in the other scenes (the specification asks for on). When on, the director names the phase of the music and picks from what that phase allows.

| Phase | Entered when | Patterns |
|---|---|---|
| intro | silence for 1.5 s, or the start | Dormant Forest |
| groove | music with none of the below | Cross Slash, Thorn Volley |
| build | build above 0.45 (leaves below 0.36) | Ground Uprising, Thorn Volley |
| drop | within 8 bars of a drop, while energy holds | Cross Slash, Triple Lash |
| peak | sustained energy above 0.76 (leaves below 0.65) | Triple Lash, Thorn Volley, Cross Slash |
| breakdown | sustained energy below 0.30 (leaves above 0.38) | Aftershock Drift, Dormant Forest |

A drop or a strong phrase brings the Forest Closure on top of whichever pattern is playing. A phase lasts at least one bar (a drop or silence cuts in), and a choice inside a phase holds at least two bars and avoids the last two picks. The Mood Conductor drives scale attack reach, thorn tilt, sap intensity, environment response, fog, vine flex, strike speed, motion, spores, splinters, backlight, intensity and bloom from their authored values.

## Budgets

| Quality | Measured triangles | Specification |
|---|---|---|
| High | about 747,000 | 750,000 |
| Low | about 387,000 | 200,000 |

The vines, thorns and splinters are about 70,000 triangles at every quality (the specification asks for at most 130,000 on High, 75,000 on Standard and 35,000 on Low). Low and Medium thin the scattered forest and thicket only; the Standard tier's 400,000 total is very likely exceeded as well (not measured).

## Not implemented from the specification

- The two foreground slash tips end a few metres in front of the tangle, not close to the lens, and the near leaf clusters of the reference render are not reproduced.
- Confidence thresholds for beat and phrase, and the separate analysis bands: it reads the existing shared signals.
- Simpler vines for Low quality, and automatic GPU downscaling beyond the shared quality modes.
- A manual cue button for the closure: choose the Forest Closure pattern.

## Review status

Unit tests pass. Two browser render passes were reviewed during the build. All five views were seen in the first; Establishing, Oblique Attack and Thorn Line again after the sap, thorn, vine shape and floor changes, so Low Rake and Overhead Reveal have not been seen since. A final brightness lift shows only in the thumbnail frame. Not yet seen rendered: Dormant Forest and Aftershock Drift, which are checked by the tests only. Still open: review with a real track, frame rate and GPU cost, Low and Medium quality, ultrawide and portrait.

The 2026-12-29 wood and wrap were reviewed in two browser render passes at 1280 × 720: all five views and Forest Closure. Not seen: the wrap moving in real time, portrait and ultrawide (the wrap's framing there is checked by a test), Low and Medium quality, and frame rate. The catalog thumbnail predates this change.
