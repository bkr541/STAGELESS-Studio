# HOLLOWKING (Cinema 2.0)

Preset `drmvyz.cinema2.hollowking`, native module `hollowking-native`, category Environment, catalogued as `role: 'reference'` (human visual acceptance pending). A possessed ancient tree is rooted in a moonlit clearing: it slams its claws to the kick, roars, uproots and lunges on the drop.

Source files: `presets/Cinema2HollowkingPreset.ts`, `modules/Cinema2HollowkingNativeModule.ts`, `modules/hollowking/` (`Domain` views, patterns, phases and palette; `Performance` audio response, director and pose; `Entity` the creature; `Forest` and `Effects` the clearing; `Scene` lights and fog; `Geometry` shared builders; `MusicalAuthoring`). Test: `__tests__/Cinema2HollowkingPreset.test.ts`.

The design came from an owner-supplied reference package (one render and a written specification, no model or textures), so the creature and clearing are built procedurally in code.

## Assets

Four tiling textures, about 1 MB shipped in total, records in `assets/cinema2/cinema2-hollowking-{bark,soil}-{color,normal}/`. Both sources are CC0 from [Poly Haven](https://polyhaven.com) (`bark_willow`, `forrest_ground_01`).

## Camera views

| View | What it shows |
|---|---|
| Establishing (default) | the whole creature from the front |
| Low Menace | from near the ground, looking up |
| Three Quarter | from its side, the trunk and arms in depth |
| Face Impact | close on the eyes and jaws |
| Canopy Watch | from above |

Each view drifts on a slow 34-second path. Camera Motion adds approach on a build, a jolt on kicks (Camera Impact) and a lens opening on a drop; off holds the view.

## Patterns

| Pattern | What the creature does |
|---|---|
| Sleeping Sentinel | hunched, arms low, eyes dim |
| Twin Claw (default) | alternating claw slams on the kick |
| Crown Roar | arms wide, a roar every other bar |
| Frenzy | swipes across the body on kick and snare |
| Uproot | rises and walks its roots forward, rear pair first |
| Lunging King | drives both arms at the camera every other bar |
| Replant | settles, bark sifting down each bar |

Pattern Change / Trigger follow the shared contract; a manual pick takes effect at once.

## Musical response

A kick or snare must reach **Onset Threshold** to move the body. Its strength sets the level, and **Trigger Ladder** caps it.

| Level | Response |
|---|---|
| L1 | eyes and fissures light |
| L2 | snare opens the jaw; claws flex |
| L3 | kick strikes with an arm (snare too in Frenzy) |
| L4 | strongest hits; roar in Crown Roar |
| L5 | lunge: only on a drop, or on a high-energy phrase in Twin Claw or Frenzy, never on loudness alone |

Sleeping Sentinel and Replant stay at L1. A beat allows at most three strikes, and Pause holds the pose. Music Reactivity at zero stops the music moving it.

## Auto Performance

Off by default. When on, the director names the phase of the music and picks from what that phase allows.

| Phase | Entered when | Patterns |
|---|---|---|
| intro | silence for 1.5 s, or the start | Sleeping Sentinel |
| groove | music with none of the below | Twin Claw, Sleeping Sentinel, Crown Roar |
| build | build above 0.45 (leaves below 0.36) | Crown Roar, Uproot |
| drop | within 8 bars of a drop, while energy holds | Twin Claw, Lunging King, Frenzy |
| peak | sustained energy above 0.76 (leaves below 0.65) | Frenzy, Lunging King, Twin Claw |
| breakdown | sustained energy below 0.30 (leaves above 0.38) | Replant, Sleeping Sentinel |

A phase lasts at least one bar (a drop or silence cuts in), and a choice inside a phase holds at least two bars and avoids the last two picks. The Mood Conductor drives scale reach, jaw, eye glow, environment response, fog, root speed, motion, embers, lunge, lean, moonlight, intensity and bloom from their authored values.

## Budgets

The creature is held to 130,000 triangles and the high-quality scene to 750,000 (checked by the test). Low and Medium quality thin the scattered forest.

## Not implemented from the specification

- A beat-quantization control (off, beat, eighth, sixteenth) and its timing window.
- Automatic GPU downscaling beyond the shared quality modes.
- New audio analysis: it reads the existing shared signals.

## Review status

Unit tests pass. Two browser render passes were reviewed during the build; the Establishing, Three Quarter and Canopy Watch framing was changed afterwards and checked by projection in the test; only Establishing has been seen since, in the thumbnail capture. Still open: review with a real track, frame rate and GPU cost, Low and Medium quality, ultrawide and portrait. Known visual limits from the last render pass: distant foliage reads flat, and a near-black band shows behind the trunks in some views.
