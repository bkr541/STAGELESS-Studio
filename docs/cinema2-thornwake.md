# THORNWAKE (Cinema 2.0)

Preset `drmvyz.cinema2.thornwake`, native module `thornwake-native`, category Environment, catalogued as `role: 'reference'` (human visual acceptance pending). Eight living root claws curve round a suspended organic seed in a dark forest: they strike on the kick, thorns burst on the snare and the carapace splits open on a drop.

Source files: `presets/Cinema2ThornwakePreset.ts`, `modules/Cinema2ThornwakeNativeModule.ts`, `modules/thornwake/` (`Domain` views, patterns, phases, palette and floor; `Performance` audio response, director and pose; `Roots` claws, sap, bark thorns, feet, stones and ground thorns; `Seed` the nine hinged ribs and living tissue; `Scene` lights and fog; `MusicalAuthoring`). The forest and air are BLACKBLOOM's (`BlackbloomForest`, `BlackbloomEffects`) with THORNWAKE's own layout and floor; the bending tubes are ROOTMAW's (`RootmawSweep`, `RootmawTextures`); geometry builders are shared with HOLLOWKING. Test: `__tests__/Cinema2ThornwakePreset.test.ts`.

The design came from an owner-supplied reference package (one render and a written specification, no model or textures), so the claws, seed and clearing are built procedurally in code.

## Assets

No new shipped textures or models. Bark and forest floor reuse the CC0 Poly Haven textures registered for HOLLOWKING (`cinema2-hollowking-*`); cracks are generated at runtime. The only new shipped file is the thumbnail.

## Camera views

| View | What it shows |
|---|---|
| Establishing (default) | the seed centred between the two claws |
| Low Root | from near the ground, the claws overhead |
| Side Draw | from the right, the two claws at different depths |
| Seed Reveal | close on the carapace |
| Canopy Claw | from above, the clearing and the four talons of each claw |

Each view drifts on a slow 34-second path. Camera Motion adds approach on a build, a jolt on kicks (Camera Impact) and a lens opening on a drop; off holds the view.

## Patterns

| Pattern | What happens |
|---|---|
| Seed Dormancy | shut seed breathing slowly, roots relaxed, sap dim |
| Heartbeat | the seed swells on each kick and the roots draw gently toward it |
| Alternating Claws (default) | left claw, then right; thorns rise in a lane with each strike |
| Thorn Volley | thorn lanes run in sequence, the roots recoil and the ribs twitch |
| Sap Convergence | sap fronts travel inward on each beat while the seed opens over two bars |
| Seed Rupture | over 4 bars: the claws draw in, the ribs open in two waves, the claws spread clear and it closes |
| Constrict & Reset | the roots pull in and ease back, the seed shut |

Pattern Change / Trigger follow the shared contract; a manual pick takes effect at once.

## Musical response

A kick or snare must reach **Onset Threshold** to move anything. Its strength sets the level, and **Trigger Ladder** caps it.

| Level | Response |
|---|---|
| L1 | seed breath and a sap front |
| L2 | one root of a claw flexes; the ribs twitch on a snare |
| L3 | a claw strikes (80 ms out, 200 ms back); a thorn lane bursts |
| L4 | strongest hits: both claws, more thorns and spores |
| L5 | Seed Rupture: only on a drop, or on a high-energy phrase, never loudness alone |

Seed Dormancy and Constrict & Reset stay at L1. When a kick and a snare arrive together the stronger moves the claws and floor and the other only the seed. A claw cannot be struck again within 85 ms and a beat allows three strikes. **Beat Quantization** (off, beat, eighth, sixteenth, auto) makes a strike wait for the grid only when the next line is at most 45 ms away. Pause holds the pose. Music Reactivity at zero stops the music moving it.

Mid bass turns and floats the seed, curls the roots and sets how far apart a claw's four roots land (30 to 90 ms). Treble sends sap fronts and spores. A root is never allowed into the space the seed needs, including when the ribs are open.

Motif intelligence has one target per claw and per thorn lane, so a recurring motif returns to the same place.

## Auto Performance

Off by default, as in the other scenes (the specification asks for on). When on, the director names the phase of the music and picks from what that phase allows.

| Phase | Entered when | Patterns |
|---|---|---|
| intro | silence for 1.5 s, or the start | Seed Dormancy |
| groove | music with none of the below | Alternating Claws, Heartbeat |
| build | build above 0.45 (leaves below 0.36) | Heartbeat, Sap Convergence |
| drop | within 8 bars of a drop, while energy holds | Alternating Claws, Thorn Volley |
| peak | sustained energy above 0.76 (leaves below 0.65) | Thorn Volley, Alternating Claws |
| breakdown | sustained energy below 0.30 (leaves above 0.38) | Constrict & Reset, Seed Dormancy |

A drop or a strong phrase opens the Seed Rupture on top of whichever pattern is playing. A phase lasts at least one bar (a drop or silence cuts in), and a choice inside a phase holds at least two bars and avoids the last two picks. The Mood Conductor drives scale root reach, thorn height, seed glow, environment response, fog, curl, sap speed, motion, spores, backlight, intensity and bloom from their authored values.

## Budgets

| Quality | Measured triangles | Specification |
|---|---|---|
| High | about 703,000 | 750,000 |
| Low | about 474,000 | 200,000 |

The claws, seed, thorns and stones are about 84,000 triangles at every quality (the specification asks for at most 130,000 on High, 75,000 on Standard and 35,000 on Low). Low and Medium thin the scattered forest only; the Standard tier's 400,000 total is very likely exceeded as well (not measured).

## Not implemented from the specification

- Confidence thresholds for beat and phrase (0.7 and 0.75), and the separate 20–60 Hz to 16 kHz analysis bands: it reads the existing shared signals.
- A simpler claw and seed for Low quality, and automatic GPU downscaling beyond the shared quality modes.
- A manual cue button for the rupture: choose the Seed Rupture pattern.

## Review status

Unit tests pass. Two browser render passes were reviewed during the build (all five views). After the second, the moss was brought back on the stones, the walls of the seed ribs were darkened and the rupture's light was lowered; only the thumbnail frame shows these. Not yet seen rendered: Seed Dormancy, Heartbeat and Constrict & Reset, which are checked by the tests only. Still open: review with a real track, frame rate and GPU cost, Low and Medium quality, ultrawide and portrait.
