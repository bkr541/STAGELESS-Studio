# ROOTMAW (Cinema 2.0)

Preset `drmvyz.cinema2.rootmaw`, native module `rootmaw-native`, category Environment, catalogued as `role: 'reference'` (human visual acceptance pending). A predatory mouth of intertwined root jaws rises over a pit in a forest clearing: it bites to the kick, drives its fangs out on the snare, raises thorns on the build and swallows itself at a phrase.

Source files: `presets/Cinema2RootmawPreset.ts`, `modules/Cinema2RootmawNativeModule.ts`, `modules/rootmaw/` (`Domain` views, patterns, phases, palette and floor; `Performance` audio response, director and pose; `Maw` jaws, fangs, sap, anchors, pit, flanking roots, thorns, splinters and embers; `Sweep` the bending root tubes; `Textures` bark cracks painted at runtime; `Scene` lights and fog; `MusicalAuthoring`). The forest and air are BLACKBLOOM's (`BlackbloomForest`, `BlackbloomEffects`) with ROOTMAW's own layout, floor and rising particles; geometry builders are shared with HOLLOWKING. Test: `__tests__/Cinema2RootmawPreset.test.ts`.

The design came from an owner-supplied reference package (one render and a written specification, no model or textures), so the maw and clearing are built procedurally in code.

## Assets

No new shipped textures or models. Bark and forest floor reuse the CC0 Poly Haven textures registered for HOLLOWKING (`cinema2-hollowking-*`); cracks and embers are generated at runtime. The only new shipped file is the thumbnail.

## Camera views

| View | What it shows |
|---|---|
| Establishing (default) | the whole mouth from the front |
| Low Bite | from near the ground, the arches overhead and the thorns in the foreground |
| Three Quarter | from the left, the depth of the jaws |
| Pit Reveal | from above, into the pit |
| Fang Line | close along the rows of fangs |

Each view drifts on a slow 34-second path. Camera Motion adds approach on a build, a jolt on kicks (Camera Impact) and a lens opening on a drop; off holds the view.

## Patterns

| Pattern | What the maw does |
|---|---|
| Hidden Hunger | sunk low and half shut, sap dim |
| Main Bite (default) | all four jaws bite, the lower pair trailing by Jaw Phase Offset |
| Alternating Maws | left pair, then right; both on the downbeat |
| Fanged Stutter | short bites on eighth notes (sixteenths at full energy), never closing fully |
| Ground Teeth | jaws held wide while the thorn banks rise in turn, back to front |
| Swallow & Emerge | over 8 beats: gapes, snaps shut, sinks into the pit and comes back; every four bars |
| Root Recovery | slack and settled, thorns down |

Pattern Change / Trigger follow the shared contract; a manual pick takes effect at once.

## Musical response

A kick or snare must reach **Onset Threshold** to move the jaws. Its strength sets the level, and **Trigger Ladder** caps it.

| Level | Response |
|---|---|
| L1 | sap and glow |
| L2 | half-strength bite, fang extension, root flick |
| L3 | full bite, splinters and sparks; stutter ticks |
| L4 | strongest hits: a thorn bank erupts and splinters fly from both sides |
| L5 | a drop gapes and slams with every bank; a high-energy phrase swallows. Never loudness alone |

Hidden Hunger and Root Recovery stay at L1. A jaw cannot be struck again within 85 ms and a beat allows three attacks; Pause holds the pose. Music Reactivity at zero stops the music moving it. Mid bass moves the left and right jaws out of phase and bends the flanking roots; treble runs light down the sap lines and lifts sparks.

Motif intelligence has one target per jaw and per thorn bank, so a recurring motif returns to the same place.

## Auto Performance

Off by default. When on, the director names the phase of the music and picks from what that phase allows.

| Phase | Entered when | Patterns |
|---|---|---|
| intro | silence for 1.5 s, or the start | Hidden Hunger |
| groove | music with none of the below | Main Bite, Alternating Maws, Swallow & Emerge |
| build | build above 0.45 (leaves below 0.36) | Ground Teeth |
| drop | within 8 bars of a drop, while energy holds | Main Bite, Alternating Maws, Fanged Stutter |
| peak | sustained energy above 0.76 (leaves below 0.65) | Fanged Stutter, Main Bite, Alternating Maws |
| breakdown | sustained energy below 0.30 (leaves above 0.38) | Root Recovery, Hidden Hunger |

A phase lasts at least one bar (a drop or silence cuts in), and a choice inside a phase holds at least two bars and avoids the last two picks. The Mood Conductor drives scale bite, fang extension, sap, environment response, fog, root bend, thorn height, motion, embers, backlight, intensity and bloom from their authored values.

## Budgets

| Quality | Measured triangles | Specification |
|---|---|---|
| High | about 707,000 | 750,000 |
| Low | about 476,000 | 200,000 |

The maw is about 87,000 triangles at every quality (the specification asks for at most 130,000 on High and 35,000 on Low). Low and Medium thin the scattered forest only.

## Not implemented from the specification

- A beat-quantization control (off, beat, eighth, sixteenth), its timing window and the confidence thresholds for beat and phrase.
- A simpler maw for Low quality, and automatic GPU downscaling beyond the shared quality modes.
- A manual cue button for the swallow: choose the Swallow & Emerge pattern.
- New audio analysis: it reads the existing shared signals.

## Review status

Unit tests pass. Two browser render passes were reviewed during the build (all five views). After the second, the resting thorns were raised; that is seen only in the thumbnail frame. Not yet seen rendered: the swallow, the drop slam, the sunk Hidden Hunger pose and Root Recovery, which are checked by the tests only. Still open: review with a real track, frame rate and GPU cost, Low and Medium quality, ultrawide and portrait.
