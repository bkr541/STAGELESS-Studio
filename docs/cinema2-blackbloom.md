# BLACKBLOOM (Cinema 2.0)

Preset `drmvyz.cinema2.blackbloom`, native module `blackbloom-native`, category Environment, catalogued as `role: 'reference'` (human visual acceptance pending). A towering carnivorous flower stands in a corrupted forest: its petals bite to the kick, its fangs strike on the snare and it bursts into full bloom on the drop.

Source files: `presets/Cinema2BlackbloomPreset.ts`, `modules/Cinema2BlackbloomNativeModule.ts`, `modules/blackbloom/` (`Domain` views, patterns, phases and palette; `Performance` audio response, director and pose; `Flower` petals, mouth, stem, roots and tendrils; `Textures` petal tissue painted at runtime; `Forest` and `Effects` the clearing; `Scene` lights and fog; `MusicalAuthoring`). Geometry builders are shared with HOLLOWKING. Test: `__tests__/Cinema2BlackbloomPreset.test.ts`.

The design came from an owner-supplied reference package (one render and a written specification, no model or textures), so the flower and clearing are built procedurally in code.

## Assets

No new shipped textures or models. Bark and forest floor reuse the CC0 Poly Haven textures registered for HOLLOWKING (`cinema2-hollowking-*`), and the petal skin, sap veins and relief are generated at runtime. The only new shipped file is the thumbnail.

## Camera views

| View | What it shows |
|---|---|
| Establishing (default) | the whole flower from the front |
| Under Bloom | from near the ground, the mouth overhead |
| Oblique Lashing | from the side, the cup of the petals and the whips |
| Throat Close | into the fangs and stamens |
| Canopy Overlook | from above |

Each view drifts on a slow 34-second path. Camera Motion adds approach on a build, a jolt on kicks (Camera Impact) and a lens opening on a drop; off holds the view.

## Patterns

| Pattern | What the flower does |
|---|---|
| Closed Bud | petals folded shut, veins dim, whips breathing |
| Bite Bloom (default) | even petals snap in, the odd group on the next hit |
| Alternating Saw | bites run round the mouth on eighth notes and hits |
| Thorn Volley | fangs drive out on the snare, hooks twist, spores burst |
| Venom Vortex | petals wring, the stem rises, sap runs outward |
| Full Bloom | draws in, unfurls in two stages and pours spores, every four bars |
| Wilt & Reset | petals fold one after another in reverse order, the stem sinks |

Pattern Change / Trigger follow the shared contract; a manual pick takes effect at once.

## Musical response

A kick or snare must reach **Onset Threshold** to move the petals. Its strength sets the level, and **Trigger Ladder** caps it.

| Level | Response |
|---|---|
| L1 | sap, throat and flex |
| L2 | one petal group bites; a whip lashes |
| L3 | full-strength bite and spores |
| L4 | strongest hits: fangs, twist and a throat burst |
| L5 | Full Bloom: only on a drop, or on a high-energy phrase, never on loudness alone |

Closed Bud and Wilt & Reset stay at L1. A petal takes at most two hits a beat and a group attacks at most three times; Pause holds the pose. Music Reactivity at zero stops the music moving it.

Motif intelligence has one target per petal, so a recurring percussion or low-end motif returns to the same petals.

## Auto Performance

Off by default. When on, the director names the phase of the music and picks from what that phase allows.

| Phase | Entered when | Patterns |
|---|---|---|
| intro | silence for 1.5 s, or the start | Closed Bud |
| groove | music with none of the below | Bite Bloom, Thorn Volley, Full Bloom |
| build | build above 0.45 (leaves below 0.36) | Venom Vortex |
| drop | within 8 bars of a drop, while energy holds | Bite Bloom, Alternating Saw, Thorn Volley |
| peak | sustained energy above 0.76 (leaves below 0.65) | Alternating Saw, Thorn Volley, Bite Bloom |
| breakdown | sustained energy below 0.30 (leaves above 0.38) | Wilt & Reset, Closed Bud |

A phase lasts at least one bar (a drop or silence cuts in), and a choice inside a phase holds at least two bars and avoids the last two picks. The Mood Conductor drives scale bite, fangs, vein glow, environment response, fog, twist, curl, motion, whip reach, spores, backlight, intensity and bloom from their authored values.

## Budgets

| Quality | Measured triangles | Specification |
|---|---|---|
| High | about 740,000 | 750,000 |
| Low | about 500,000 | 200,000 |

The flower is about 100,000 triangles at every quality (the specification asks for 35,000 on Low). Low and Medium thin the scattered forest only.

## Not implemented from the specification

- A beat-quantization control (off, beat, eighth, sixteenth), its timing window and the confidence thresholds for beat and phrase.
- A simpler flower for Low quality, and automatic GPU downscaling beyond the shared quality modes.
- New audio analysis: it reads the existing shared signals.

## Review status

Unit tests pass. Two browser render passes were reviewed during the build. After the second, the bud was shut further and the whips were moved behind the petals; both are checked by geometry in the test and have not been seen rendered, apart from the thumbnail frame. Still open: review with a real track, frame rate and GPU cost, Low and Medium quality, ultrawide and portrait.
