# AFTERSTREET (Cinema 2.0)

Preset `drmvyz.cinema2.afterstreet`, native module `afterstreet-native`. A night alley, lit for the small hours (dark brick and sky, with the lamps, floodlights, neon and typed words as the bright points), between two brick apartment facades, closed by a wall with the typed words sprayed across it under four floodlights. The facades have recessed windows with rooms behind them, fire escapes, air units, cables and four neon signs; the pavement is wet; behind the wall are three rows of city skyline (brick tenements, stone blocks and glass towers with windows, parapets, water tanks and rooftop plant) and a sky with drifting cloud, stars and a moon.

Source files: `presets/Cinema2AfterstreetPreset.ts`, `modules/Cinema2AfterstreetNativeModule.ts` and `modules/afterstreet/` (`Domain` layout and lighting field, `Performance` audio state, `Scene`, `Block` facade and street detail, `Road` wet asphalt and its reflection, `Sky`, `Beam` light cones, `Materials`, `Wall` paint shader, `Text` layout and painting, `MusicalAuthoring`, generated glyph outlines). The geometry builder is shared with THUNDER GOD and the media pool with METROPOLIS. The only models loaded are the signs. Occlusion, bloom, finish and anti-aliasing are the shared engine effects.

## Surfaces

Concrete and corrugated steel are colour, normal and roughness photographs from [ambientCG](https://docs.ambientcg.com/license/) (CC0 1.0): `Concrete042A` and `CorrugatedSteel009`, resized and converted to WebP with half-size `low` variants. Each surface has records under `assets/cinema2/cinema2-afterstreet-*`. The side buildings and the graffiti wall share one brick, from the BlendKit royalty-free material "Brick Wall" by Abdelrahman Mohamed (owner-supplied `Brick_Wall.blend`): its packed 4K maps reduced to 1024 px at most for a 2 m square, with the mortar-joint shade from its height map baked into the colour; the wall shader adds uneven tone, damp and soot behind the paint. As with the asphalt, confirm with BlendKit that shipping the textures as files is allowed before a commercial release.

### Road

The asphalt is baked from the owner-supplied BlendKit material **Asphalt Complete** ("Procedural Asphalt by Galindo"), a procedural Blender node material with no image textures of its own. It was baked with Blender 5.1.2 (Cycles) on an 11.6 m square at 2048 px, with `ponds opacity` 0 (which is the setting that shows puddles) and `lateral strips opacity` 0 (the scene's own lit strips are the edge lines); every other control is as authored, including the worn centre line. The `roughness` map is black where water stands.

Licence: [BlendKit Royalty Free](https://www.blendkit.com/docs/licenses/) (`BlendKit-RF` on the asset allowlist): commercial use without credit, but the asset may not be resold, and the [licensing FAQ](https://www.blendkit.com/docs/licenses/licensing-faq/) says assets should not be directly extractable from what is distributed. The FAQ does not say whether baked image textures count. **Confirm this before a commercial release.**

`Road` reflects a mirrored render of the scene (a planar reflection), not the screen-space floor effect, which drew blocks and stray lines on this road. That means the scene is drawn twice each frame, the second time at 0.75 (high), 0.55 (medium) or 0.4 (low) of the frame size.

### Neon signs

Four owner-supplied Sketchfab models, each CC BY 4.0 with its credit in the asset record (shipped in `attributions.json`): **Night club sign** by Mantas Stankaitis, **Japanese Neon Street Sign** by Jackmcm, **Neon Sign** (the chilli "OPEN") by NikiYani and **Neon sign "Motel" in 3 types** by Black vizual (one variant, pole shortened). `scripts/cinema2-assets/prepare-afterstreet-signs.mjs` turns each to face the camera, keeps its colour and glow maps at screen size and compresses it. Placement and glow strength are `AS_SIGNS` in `modules/afterstreet/AfterstreetDomain.ts`; the tubes brighten with their side of the street.

## Typed text

**Source → Input**: one or two lines of up to 24 characters, default `AFTERSTREET`, painted across the end wall: a cloud, a 3D block, a keyline, the outline, the letter faces and drips. Each face is sprayed in layers (an uneven two-colour fade, bursts of a third colour, runs and overspray) over a rounded glossy shoulder with shine lines, and no two letters are sprayed alike. Letters shrink to fit and stretch upward to fill the wall; nothing else is written on the wall, so empty lines leave bare brick. A change of words sprays on from the left when the transport allows text transitions.

Printable ASCII is supported. Curly quotes, long dashes, ellipses and accents are reduced to plain characters; anything else becomes `?`. The font and its drawn punctuation are described in [the font note](../assets/fonts/afterstreet/README.md).

## Patterns

| Pattern | Windows and floodlights | Paint |
|---|---|---|
| Street Pulse (default) | Each hit sends a front down the alley; floods are band meters | The newest hit crosses the piece; kick and snare light each half of the keyline |
| Call and Response | Kick answers on the left, snare on the right | Kick lights the left keyline, snare the right |
| Floor Climb | Floors and floods fill over the bar or build | The piece lights from the foot up |
| Cross Town | One front per bar: left wall, floods, right wall | A band crosses the piece in the middle of the bar |
| Checker Shift | Alternating windows and floods swap each beat | Upright stripes through the fill swap each beat |
| Block Takeover | Alternating floors with downbeat accents | The whole keyline flashes on the downbeat |

Each new section repaints the piece in the next of three colourways, made from the palette. A drop makes the paint glow as under a blacklight.

**Pattern Change** is off by default. When on, the pattern advances only on a new event of the selected **Trigger** (the 11 shared options). A manual Pattern pick takes effect at once.

## Controls

| Control | Output |
|---|---|
| Auto Performance (off) | Mood drives, automatic pattern cadence and, when enabled in System Settings, arrangement choreography |
| Master Intensity (.75) | Every emitter and practical light |
| BPM Sync (on), Music Reactivity (.65) | Beat clock; strength of band, rhythm and structural signals |
| Camera View (Design > Camera) | Street Level (the whole wall), Street Approach, Lateral Track, Upward Reveal, Tag Close |
| Camera Movement (.65), Zoom on Kick (off) | Shared camera rig |
| Wave Speed (1) | How fast a hit travels |
| Window Lighting (1), Warm Windows (.55) | Musical window light; steady apartment light |
| Floodlights (1) | The lamps over the wall |
| Neon Accents (1) | Ledges, road edges, neon signs and colored light |
| Text Size (1), Text Glow (.8) | Size of the piece; how brightly the paint answers the music |
| Wet Ground (.65) | How wet the road is: puddles, sheen and reflection strength |
| Bloom (.24), Haze (.2), Cinematic Finish (.35) | Effects |

Palette: Blue Light, Pink Light, Warm Window, Tag Paint, Night Sky. There is no Motion Safety control.

## Musical behavior

Kick and snare launch the travelling fronts (the beat clock stands in when a track has no rhythm facts). Bass, mids, highs and energy feed the floodlight meters, a few of the skyline windows and the searchlights; vocal presence dims the street lamps slightly; loaded-file notes, when available, hold a window column for the length of the note. Arrangement choreography binds the floodlights, six facade zones per side, road edges, the painted piece and a bounded camera intent, following [Cinema arrangement choreography](cinema2-arrangement-choreography.md).

No source or stopped playback leaves a dim street with warm windows. Pause holds the pose. Seek and track change reset event and motion state.

## Verification

- `npx vitest run src/components/vyzualz/cinema2/__tests__/Cinema2AfterstreetPreset.test.ts`
- `npx vite --port 5189 --strictPort` then `node scripts/run-cinema2-afterstreet-browser.mjs` (headless Chromium, synthetic music; output in ignored `artifacts/afterstreet/`)

Not run: listening review with real tracks, review inside the application UI (typing in Source → Input), the Upward Reveal view, the reflection in motion, the spray-on text change in motion, drop and section choreography in a render, low and medium quality renders, frame-rate and memory profiling, other GPUs and browsers, long-session soak, and owner visual approval.
