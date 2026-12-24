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
| Bass / sub | Depth of the pattern push; the hero leans out |
| Mids / vocal / energy | Spectrum and cascade patterns; side circuits |
| Highs / air | Glitter on single blocks' trim |
| Kick | A ring travels out from the centre; the hero punches |
| Snare | Alternating letters, shifting to the accent color |
| Downbeat | Alternate rows light |
| Bar / phrase / section | A sweep crosses the wall |
| Build | The wall rises from the bottom up |
| Drop / impact | The whole wall is thrown forward |

With no music the wall drifts on its own; with Music Reactivity at zero it ignores the audio. Pause holds the blocks and lights.

**Patterns:** Pistons, Shockwave, Equalizer, Cascade, Vortex, Typewriter, Breathe, Sparks. Pattern Change advances them on the chosen trigger. Auto Performance
follows the mood (build → Cascade, drop → Shockwave), the arrangement score (`TypepopMusicalAuthoring.ts`) and picks the camera view.

**Camera views:** Head On, From Below, From Above, From Left, From Right.

## Files

`src/components/vyzualz/cinema2/modules/typepop/` (layout, choreography, outline tracer, material, scene, performance, score),
`modules/Cinema2TypepopNativeModule.ts`, `presets/Cinema2TypepopPreset.ts`, `__tests__/Cinema2TypepopPreset.test.ts`.

## Origin

Modelled on a 24 second monochrome reference clip of the word "WORD" tiled into an extruded wall. The composition follows the clip (dominant raised word, near-black
wall, deep sides, uneven depth). Changed on purpose: color instead of black and white, audio reactivity (none was found in the clip), pushed letters flare rather than
darken, a 16:9 frame instead of portrait, and no hard jump at a loop point.

## Not yet checked

Motion in real time, the running app (including picking an uploaded model from the Source tab), real music, frame rate, and very complex user models. Stills came
from a browser harness with a synthetic music fixture and the shipped logo.
