# TYPEPOP (Cinema Engine)

Preset `drmvyz.cinema2.typepop`, module `typepop-native`. A wall of deeply extruded blocks that push toward the camera with the music.

## Sources

The Source tab starts with a **Text / Model** choice (the same cards ION FIELD uses).

- **Text** (default, `TYPE` / `POP`): up to two lines of 24 characters, STAGELESS (default, its outlines thickened to a heavy display weight) or Anton. Every letter is
  its own block. The words repeat edge to edge across the wall and the middle copy is the **hero**: it stands well out in front, lit, with the rows round it set back.
- **Model**: the shipped logo until the user picks a model. The model is shown front-on only, its depth pressed into a shallow relief, and raised in front of the
  wall. Its front outline is traced (holes kept) and extruded into the blocks that tile the wall. **Model Surface** switches the hero between the scene finish and
  the model's own materials.

## Look

A wide lens close to the wall. Blocks rest at very different depths (more so away from the middle) and slide slowly in and out, so their long smooth sides fan out
in perspective, with ambient occlusion darkening the crevices between them. The wall is near-black gloss with a thin chamfer that catches the light and soft local
pools of color. The hero is the one bright face, lit by a single soft light across the whole word, with an HDR bloom halo. Six palette colors.

A workspace that opened the first build saved that build's lens, font, bloom and two colors; those exact stock values are dropped on restore
(`Cinema2PresetDefaultsMigration.ts`). Anything the user changed is kept.

## Music

| Signal | What it does |
| --- | --- |
| Bass / sub | Depth of the pattern push; the hero drives out and swells |
| Mids / vocal / energy | Spectrum and cascade patterns; side circuits |
| Highs / air | Glitter on single blocks' trim |
| Kick | A ring travels out from the centre; the hero punches out and pulses in size |
| Snare | Alternating letters, shifting to the accent color |
| Downbeat | Alternate rows light |
| Bar / phrase / section | A sweep crosses the wall |
| Build | The wall rises from the bottom up |
| Drop / impact | The whole wall is thrown forward |

The middle word or model runs the same pattern as the wall, letter by letter, pushing out and drawing back while staying in front of the blocks round it.

With no music the wall drifts on its own; with Music Reactivity at zero it ignores the audio. Pause holds the blocks and lights.

**Patterns:** Pistons, Shockwave, Equalizer, Cascade, Vortex, Typewriter, Breathe, Sparks. Pattern Change advances them on the chosen trigger. Auto Performance
follows the mood (build → Cascade, drop → Shockwave), the arrangement score (`TypepopMusicalAuthoring.ts`) and picks the camera view. While it runs, a pattern
holds for at least four bars (a drop or a user change cuts in sooner), patterns cross-fade over about a second, blocks move in smoother strokes and the score
lights blocks without shoving them. It never drives Block Size, which would rebuild the wall.

**Camera views:**

| View | What it shows |
| --- | --- |
| Head On | The word square to the lens, the wall fanning out round it |
| From the Floor | Looking up past the undersides of the blocks |
| Overhead | Pulled back and looking down across the wall |
| Left Side | From well to the left, down the long sides of the blocks |
| Right Close-Up | Close in from the right, the word large |

Past the Head On frame the wall carries on and curves toward the lens, so the angled views do not see beyond its edge (checked at the default FOV of 55°; a much
wider FOV may). The further the camera is from head on, the closer the hero letters keep to one shared depth, so a letter standing proud never hides its
neighbour. The word still pushes out and draws back as a whole.

## Files

`src/components/vyzualz/cinema2/modules/typepop/` (layout, choreography, outline tracer, material, scene, performance, score),
`modules/Cinema2TypepopNativeModule.ts`, `presets/Cinema2TypepopPreset.ts`, `__tests__/Cinema2TypepopPreset.test.ts`.

## Origin

Modelled on a 24 second monochrome reference clip of the word "WORD" tiled into an extruded wall. The composition follows the clip (dominant raised word, near-black
wall, deep sides, uneven depth). Changed on purpose: color instead of black and white, audio reactivity (none was found in the clip), pushed letters flare rather than
darken, a 16:9 frame instead of portrait, and no hard jump at a loop point.

## Not yet checked

Motion in real time (including the moves between camera views), the running app (including picking an uploaded model from the Source tab), real music, frame rate, and very complex user models. Stills came
from a browser harness with a synthetic music fixture and the shipped logo.
