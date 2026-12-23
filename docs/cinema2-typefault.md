# TYPEFAULT (Cinema 2.0)

Preset `drmvyz.cinema2.typefault`, native module `typefault-stage`, category Architecture, catalogued as `role: 'reference'` (human visual acceptance pending). Typed words stand as heavy extruded letters in a basalt fault, propped on stones, with bright faces that the music lights selectively.

Source files: `presets/Cinema2TypefaultPreset.ts`, `modules/Cinema2TypefaultNativeModule.ts`, `modules/typefault/` (`Domain` views, patterns and palette; `Glyphs` outlines; `Layout` resting physics; `Performance` audio state; `Scene` Three.js meshes and lights; `MusicalAuthoring`). Tests: `__tests__/Cinema2TypefaultLayout.test.ts`, `__tests__/Cinema2TypefaultPreset.test.ts`. Browser review: `npx vite --port 5191` then `node scripts/run-cinema2-typefault-browser.mjs` (writes to git-ignored `artifacts/typefault/`).

## Visual reference

`Downloads/TYPEFAULT/` (not in the repository): three rendered stills, the `.blend`, its Python source and shot transforms. The extruded bevelled letters, white emissive faces beside dark metal, steel and bronze sides, basalt blocks, amber seams and near-black sky come from it. Intended differences:

- Every letter rests on the floor or a ledge against an object; the reference letters float or stand unsupported (owner request).
- The word is typed by the user, and each camera view is its own arrangement.
- Real-time lighting and HDR bloom replace path tracing.

## Text input

**Source > Input > Text** (default `TYPEFAULT`). Up to 12 letters; spaces and characters without an outline are skipped. Glyph outlines come from the STAGELESS font already bundled for MONUMENT. Words of six letters or more stand in two rows, split at a word break near the middle when there is one. The whole arrangement is scaled to fit a 16:9 frame.

## Resting physics

Each letter's roll, back lean, height and support are solved from its own outline (`TypefaultLayout.ts`):

- It touches the floor or a ledge, and a leaning letter touches its support.
- A letter that would topple gets a chock block under it.
- Supports are slabs, columns, boulders (spheres), drums, walls and steps.
- Letters do not pass through each other or their supports.

A kick rocks a letter away from its support and it falls back; a drop throws the word up. Both only open a gap. Motion Amount or Music Reactivity at zero keeps the letters still. These rules are geometric, not a physics simulation.

## Camera views

Rupture (default, left and slightly low), Impact (right, near floor level), Aftershock (behind and raised), Faultline (head on), Undercut (far right, at floor level), Overlook (left, high).

Choosing a view also rebuilds where the letters and stones are (a short dip to black covers the change). Camera Motion adds gentle drift and lets a build tighten the lens and a drop open it; off holds the view. When music chooses the view, the staging follows the camera.

## Patterns

| Pattern | Which letters light |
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
| sub, bass | amber fault seams brighten |
| high | lit letters brighten |
| mid, energy | drive Spectrum Stack |
| vocal | lit letters ease down |
| build | letters charge from left to right |
| kick | alternate letters rock off their supports, lit letters flash |
| snare | shifts Faultline and Counter Strike |
| downbeat | middle letter hops, letters and fault pulse |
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

Explicit score bindings: twelve letter places (primary and secondary), the first letter as hero (accent), the word (impact), the fault (atmosphere) and camera. Needs both the system Arrangement Choreography setting and Auto Performance.

## Review status

The thumbnail (`public/preset-artwork/drmvyz.cinema2.typefault.webp`, the Rupture view from the browser review) was made at the owner's request. Not yet done: human visual acceptance, review with real music in the app, the Source text field clicked through in the signed-in app, arrangement playback on a real analyzed track, GPU performance measurement, and the release acceptance suite.
