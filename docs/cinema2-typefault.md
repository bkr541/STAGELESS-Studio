# TYPEFAULT (Cinema 2.0)

Preset `drmvyz.cinema2.typefault`, native module `typefault-stage`, category Architecture, catalogued as `role: 'reference'` (human visual acceptance pending). Typed words stand as heavy extruded letters in a basalt fault, propped on stones, with bright faces that the music lights selectively.

Source files: `presets/Cinema2TypefaultPreset.ts`, `modules/Cinema2TypefaultNativeModule.ts`, `modules/typefault/` (`Domain` views, patterns and palette; `Glyphs` outlines; `Layout` resting physics; `Performance` audio state; `Scene` Three.js meshes and lights; `MusicalAuthoring`). Tests: `__tests__/Cinema2TypefaultLayout.test.ts`, `__tests__/Cinema2TypefaultPreset.test.ts`. Browser review: `npx vite --port 5191` then `node scripts/run-cinema2-typefault-browser.mjs` (writes to git-ignored `artifacts/typefault/`).

## Visual reference

`Downloads/TYPEFAULT/` (not in the repository): three rendered stills, the `.blend`, its Python source and shot transforms. The extruded bevelled letters, white emissive faces beside dark metal, steel and bronze sides, basalt blocks, amber seams and near-black sky come from it. Intended differences:

- Every letter rests on the floor or a ledge against an object; the reference letters float or stand unsupported (owner request).
- The word is typed by the user, and each camera view is its own arrangement.
- Real-time lighting and HDR bloom replace path tracing.

## Text input

**Source > Input > Text** (default `TYPEFAULT`). Up to 12 letters; spaces and characters without an outline are skipped. Glyph outlines come from the STAGELESS font already bundled for MONUMENT. The whole arrangement is scaled to fit a 16:9 frame.

## Stacking and reshuffling

- One or two letters stand in a single row. Three or more are stacked: a back row raised on ledges behind a front row, split at a word break near the middle when there is one.
- Letters come in four sizes (0.86 to 1.14), the front row drawing from the larger ones.
- Every change of the text, including each keystroke, deals a new arrangement: the row split, row offset, spacing, ledge heights, letter turns, sizes and what each letter leans on. The draw comes from the engine's random service, so canvases sharing an activation agree. Up to five deals are tried and the one with the largest letters is kept.
- A wall lean that would take more than 52 degrees falls back to a slab, and a dealt word never leans a letter on a wall: either tips it far enough to read as another letter. Words of eight letters or more also use no boulders and turn their letters less, to stay large.
- Before the text is first changed, each view shows its own authored arrangement.

## Resting physics

Each letter's roll, back lean, height and support are solved from its own outline (`TypefaultLayout.ts`):

- It touches the floor or a ledge, and a leaning letter touches its support.
- A letter that would topple gets a chock block under it.
- Supports are slabs, columns, boulders (spheres), drums, walls and steps. Boulders and drums rest on the floor, so a letter raised on a block leans on a slab instead.
- A leaning letter is tipped far enough that its weight is behind its foot, whatever Lean Amount asks.
- Letters do not pass through each other or their supports.

A kick rocks a letter away from its support and it falls back; a drop throws the word up. Both only open a gap. Motion Amount or Music Reactivity at zero keeps the letters still. These rules are geometric, not a physics simulation.

## Camera views

Rupture (default, left and slightly low), Impact (right, near floor level), Aftershock (behind and raised), Faultline (head on), Undercut (far right, at floor level), Overlook (left, high).

Choosing a view also rebuilds where the letters and stones are (a short dip to black covers the change). Camera Motion adds gentle drift and lets a build tighten the lens and a drop open it; off holds the view. When music chooses the view, the staging follows the camera.

## Stage lights

The room is deliberately dark, so the light in the frame comes from the letters and the amber bars. Eleven bars run along the floor, and every background block carries a light bar (some also two vertical strips) with a glow down its face. The blocks light in twelve groups from left to right.

Bars and blocks run the same pattern and step as the letters, across their own row. On top of it: the floor takes kick and low end, the blocks take high, mid and a snare strike on alternate groups; downbeat lifts both, a build charges them left to right, a bar sweeps across, a drop lights everything, and a sounding note holds the block for its pitch class. **Fault Light** scales them all; Master Intensity also dims them.

## Patterns

| Pattern | Which letters, bars and blocks light |
|---|---|
| Faultline (default) | a scattered selection that shifts every four steps and on snares |
| Relay | one letter runs along the word with a fading tail |
| Spell Out | the word lights letter by letter, holds and restarts |
| Counter Strike | every other letter, swapping each step and on snares |
| Center Surge | from the middle outward |
| Shatter | a new random selection each step |
| Ignition | the whole word, brighter with bass |
| Spectrum Stack | each letter follows one band, low to high (Faultline without a source) |

Pattern Change / Trigger follow the shared contract (11 canonical Triggers; a manual pick takes effect at once).

## Musical response

| Evidence | Visible result |
|---|---|
| sub, bass | floor bars brighten |
| high | lit letters and blocks brighten |
| mid, energy | lit blocks brighten (mid); both drive Spectrum Stack |
| vocal | lit letters ease down |
| build | letters charge from left to right |
| kick | alternate letters rock off their supports, lit letters flash, floor bars pulse |
| snare | shifts Faultline and Counter Strike, strikes alternate block groups |
| downbeat | middle letter hops, letters, bars and blocks pulse |
| bar | a soft light crosses the word |
| phrase, section | dark letters lift slightly |
| drop | the word is thrown up and flashes; the lens opens |
| notes (when available) | the letter for that pitch class stays lit; without note data this is simply absent |

With no source the lights step slowly. Pause holds the pose. BPM Sync on follows the track grid; off counts at the shared fixed tempo.

## Controls and authority

| Control | Default | With Auto Performance on |
|---|---|---|
| Master Intensity, Motion Amount, Light Speed, Beat Knock | 0.9, 0.6, 1, 0.6 | locked, moved by drives below |
| Letter Illumination, Light Spill, Fault Light, Bloom | 1, 1, 1, 0.45 | locked, moved by drives below |
| Reactivity, Camera Motion (and Intensity) | 0.8, on, 0.35 | locked |
| Pattern, Pattern Change, Trigger | Faultline, off, Every 4 Bars | locked; music chooses cadence, arrangement may substitute a pattern |
| Camera View | Rupture | locked; music may choose a view |
| Letter Size, Lean Amount, Field of View | 1, 1, 32 | locked, not driven |
| Text, BPM Sync, ten Palette colors | TYPEFAULT, on | editable |

Automation never writes a saved value.

### Mood Conductor drives (all multiply the saved value, scaled by Music Reactivity)

Light Speed: drive x1.5, calm x0.6. Beat Knock: peak x1.35. Motion Amount: energy x1.25. Letter Illumination: energy x1.25. Light Spill: tension x1.35. Fault Light: build x1.6. Master Intensity: shock x1.12. Bloom: shock x1.3.

### Palette roles

Fault (Background, Basalt Floor, Support Stone, Fault Light), Letters (Letter Light, Unlit Face, Steel Sides, Bronze Sides), Stage Lights (Key Light, Rim Light).

## Arrangement

Explicit score bindings: twelve letter places (primary and secondary; the block groups follow the same places), the first letter as hero (accent), the word (impact), the fault (atmosphere, the floor bars) and camera. Needs both the system Arrangement Choreography setting and Auto Performance.

## Known limits

- In a stacked word the front row hides the lower part of some back letters.
- Long words render smaller: typed words of 3 to 6 letters fill the frame at about 1.0 to 1.3 times the letter size, 12 letters at about 0.55 to 0.65.

## Review status

The thumbnail (`public/preset-artwork/drmvyz.cinema2.typefault.webp`, the Rupture view of the default word with the Ignition pattern, from the browser harness) was made at the owner's request. Not yet done: human visual acceptance, review with real music in the app, the Source text field clicked through in the signed-in app, arrangement playback on a real analyzed track, GPU performance measurement, and the release acceptance suite.
