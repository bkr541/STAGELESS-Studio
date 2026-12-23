# SHARDS (Cinema 2.0)

Preset `drmvyz.cinema2.shards`, native module `shards-window`, category Architecture, catalogued as `role: 'reference'` (human visual acceptance pending). The chosen media sits behind a pane of glass that cracks to the music, shatters, floats as media-filled shards and closes again.

Source files: `presets/Cinema2ShardsPreset.ts`, `modules/Cinema2ShardsNativeModule.ts`, `modules/shards/` (`Domain` views, patterns and palette; `Geometry` model reading; `Formations` floating poses; `Performance` lifecycle and audio state; `Scene` Three.js meshes and shaders; `MusicalAuthoring`). Test: `__tests__/Cinema2ShardsPreset.test.ts`. Browser review: `npx vite --port 5191` then `node scripts/run-cinema2-shards-browser.mjs` (writes to git-ignored `artifacts/shards/`).

## Asset

`public/cinema2/models/shards-window.glb` (207 KB), record in `assets/cinema2/cinema2-shards-window/`. Prepared from an owner-supplied download (9.3 MB, not in the repository) by `scripts/cinema2-assets/prepare-shards-window.mjs <source.glb>`.

**Credit (required):** [Breaking Glass Window](https://sketchfab.com/3d-models/breaking-glass-window-cdeb461c6dca41e5ba636b21a640f66d) by [cyberhirsch](https://sketchfab.com/cyberhirsch), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The credit is in the preset author line, the asset record and `public/cinema2/attributions.json`.

Changes to the original: the pane is refitted to 16:9 (stretched about 25%); the 130 shards are merged into one quantized, meshopt-compressed mesh; the 50 s animation is trimmed to its first 3.55 s of movement and resampled; the glass material is replaced by the scene's own shaders.

## Lifecycle

| Stage | What happens | Leaves when |
|---|---|---|
| Intact | the media is seen through the glass; cracks spread from the impact point | damage is full (on the next beat), or a drop after at least 2 beats |
| Breaking | the file's burst, then settling into the formation (5 beats) | the settle ends |
| Floating | the shards fly in the current formation | Float Length is reached, or a phrase or section change after half of it (8 beats at least) |
| Closing | the far pieces come home first, the impact last | Reassembly beats have passed |

Damage comes from time (48 beats on its own), kicks, snares and builds, all scaled by Crack Speed. **Glass** can instead hold the window intact (it cracks but does not give way) or shattered; a held mode animates without a source.

## Media

The media comes from **Window Media** (image, video or SVG).

| Selection | Behind the whole glass and in puzzle pieces | In mini screens |
|---|---|---|
| Chosen media | the chosen media | the chosen media and up to 3 pool items |
| Media pool only | one pool item, the next one after each break | the pool items |
| Neither | a built-in night-lights scene in palette colors | the same scene |

**Media Fill:** Puzzle Then Screens (default: the large shards turn into screens during the float), Glitch Swap (screens and puzzle pieces trade places on the beat grid; Glitch Rate, and snares jolt), Puzzle Pieces, Mini Screens. Specks too small to read (under 0.4% of the pane) always stay puzzle pieces.

While the window is whole the picture shifts with the viewpoint, as if it stood behind the glass, and the pane turns part of the way toward a moving camera. Once it breaks, a dimmed, blurred copy stays behind (**Backdrop After Break**).

## Camera views

Front Window (default), Three Quarter, Low Angle, Side Slice, Inside The Break, Orbit 360. Camera Motion adds gentle drift and lets a build tighten the lens and a drop open it; off holds the view (Orbit 360 is itself a moving view).

## Patterns

| Pattern | Formation |
|---|---|
| Frozen Burst (default) | the file's burst held mid-flight |
| Orbit Ring | two tiers of large shards circling |
| Glass Tunnel | shards streaming past on a tube |
| Gallery Wall | the large shards as a loose wall of screens |
| Vortex | a spiral disc |
| Ripple Wave | the pane opened and waving from the impact |
| Double Helix | two rising strands |
| Glass Rain | falling and turning |

Pattern Change / Trigger follow the shared contract (11 canonical Triggers; a manual pick takes effect at once). A change while floating morphs over 2 beats.

## Musical response

| Evidence | Visible result |
|---|---|
| sub, bass | cracks glow, shard sectors lift |
| high | the eight largest shards brighten, alternate sectors lift |
| mid | the other sectors lift |
| energy | formations turn faster |
| vocal | formations slow down |
| build | wears the glass faster, lens tightens |
| kick | extends the cracks; jolts loose shards outward |
| snare | extends the cracks; jolts a glitch swap |
| downbeat | every sector and the large shards lift |
| bar | a light sweeps round the sectors |
| phrase, section | can close the window early |
| drop | shatters the window; while floating, jolts the shards; lens opens |
| notes (when available) | the sector for that pitch class stays lit; without note data this is simply absent |

With no source the window waits whole. Pause holds the pose. BPM Sync on follows the track grid; off counts at the shared fixed tempo.

## Controls and authority

| Control | Default | With Auto Performance on |
|---|---|---|
| Master Intensity, Spread, Spin Speed, Beat Punch | 0.9, 1, 1, 0.6 | locked, moved by drives below |
| Crack Speed, Edge Glow, Reflections, Glitch Strength, Bloom | 1, 1, 0.5, 0.7, 0.3 | locked, moved by drives below |
| Music Reactivity, Camera Motion (and Intensity) | 0.8, on, 0.35 | locked |
| Pattern, Pattern Change, Trigger | Frozen Burst, off, Every 4 Bars | locked; music chooses cadence, arrangement may substitute a pattern |
| Camera View | Front Window | locked; music may choose a view |
| Motion Amount, Glass, Glass Blur, Float Length, Reassembly, Media Fill, Glitch Rate, Media Brightness, Backdrop, Field of View | 0.7, Music Breaks It, 0.4, 8, 4, Puzzle Then Screens, 1, 1, 0.14, 40 | locked, not driven |
| Window Media, BPM Sync, six Palette colors | none, on | editable |

Automation never writes a saved value.

### Mood Conductor drives (all multiply the saved value, scaled by Music Reactivity)

Crack Speed: build x1.5, calm x0.7. Spread: energy x1.2. Spin Speed: drive x1.5, calm x0.6. Beat Punch: peak x1.35. Edge Glow: peak x1.4. Glitch Strength: tension x1.3. Reflections: momentum x1.3. Master Intensity: shock x1.1. Bloom: shock x1.3.

### Palette roles

Room (Background, City Lights, Accent), Glass (Glass Tint, Crack Light, Shard Edges).

## Arrangement

Explicit score bindings: six sectors around the impact point (primary and secondary), the largest shards as hero (accent), the whole pane (impact), the crack lines (atmosphere) and camera. Needs both the system Arrangement Choreography setting and Auto Performance.

## Known limits

- The blur through the whole pane looks grainy at picture edges rather than smoothly soft.
- Shards are different shapes and sizes, so a mini screen crops its picture, and small ones show little of it.
- Reassembly is the shards moving back to the pane, not the file's animation reversed.

## Review status

The thumbnail (`public/preset-artwork/drmvyz.cinema2.shards.webp`, the window starting to break in Front Window over the built-in night lights, from the browser harness) was made at the owner's request. Reviewed only through the browser harness with generated still pictures and scripted audio. Not yet done: human visual acceptance, review with real music and real media (including video) in the app, the Source media and media pool clicked through in the signed-in app, arrangement playback on a real analyzed track, GPU performance measurement, and the release acceptance suite.
