# CARDSTORM (Cinema 2.0)

Preset `drmvyz.cinema2.cardstorm`, native module `cardstorm-deck`, category Abstract, catalogued as `role: 'reference'` (human visual acceptance pending). Forty-five obsidian playing cards with neon rims and holographic suits drift in a dark void. The user can replace the suit with one of their own uploaded SVG files.

Source files: `presets/Cinema2CardstormPreset.ts`, `modules/Cinema2CardstormNativeModule.ts`, `modules/cardstorm/` (`Domain` layout, patterns, masks and palette; `Performance` audio state; `Scene` Three.js meshes and shaders; `MusicalAuthoring`). Tests: `__tests__/Cinema2CardstormPreset.test.ts`. Browser review: `npx vite --port 5191` then `node scripts/run-cinema2-cardstorm-browser.mjs` (writes to git-ignored `artifacts/cardstorm/`).

## Visual reference

`Downloads/CARDSTORM/` (not in the repository): `CARDSTORM_HOLOGRAPHIC.png/.py/.blend`, plus alternate and neutral-geometry renders. Card positions, orientations, sizes, edge colors, lens and the one clearance push come from the Python source. Intended differences:

- The square brackets in the card corners are removed (owner request).
- Real-time shaders replace Cycles path tracing: reflections are two fixed colored lobes, the foil is an analytic spectrum with a diffraction grating, and there is no render grain.

## Geometry and budget

World space, camera at the origin looking down -Z, vertical lens 31.4 degrees with a 16:9 minimum aspect. Five draw calls: the void, instanced card bodies (rim, inset frame and reverse diamond drawn analytically), instanced rank and pip quads, instanced fog puffs and instanced halos. Each card has an exterior glow in its edge color (Neon Edge Glow). The fog belongs to no card (Haze): thirty wisps in the neon colors drift across the deck at their own depths and paces, and ten larger banks sway far behind. It runs on its own clock in real seconds, so card patterns, Flow Speed, Motion Amount and tempo do not move it; pause holds it. The fog is kept muted so dark space stays between the cards. Haze also fades cards that sit behind the front of the deck: less color, less contrast and a weaker halo. Fog and halos add light and are hidden behind nearer cards. Cards never come nearer than 3.6 units.

## Suit artwork

Media slot `cardstorm-suit-art` accepts `svg` only. The Source tab shows the standard Active Source and Media Library groups; for an SVG-only slot the library lists only uploaded SVG files (tabs SVG, Collections, Favorites). Uploading stays in Media Manager. The file's **alpha shape** becomes every suit pip and keeps the scene's foil, so its own colors are not used and an SVG with an opaque background appears as a solid block. SVGs with embedded or external raster images are not eligible (shared rule). Removing the source restores the classic suits. Ranks are unchanged.

## Patterns

| Pattern | Movement |
|---|---|
| Void Drift (default) | the reference pose with a slow float and tumble |
| Cyclone | the field wheels around the view axis, near cards faster |
| Card Rain | cards fall and re-enter from above |
| Warp Rush | cards race past the lens and return from the fog |
| Flip Wave | a wave crosses the frame turning cards over |
| Royal Fan | thirteen cards open into one hand, the rest recede |
| Double Helix | two strands of cards twist across the frame |
| Dealer's Wall | a nine by five wall that ripples on the beat |

Pattern changes morph over about 1.1 s. Pattern Change / Trigger follow the shared contract (11 canonical Triggers; a manual pick takes effect at once and keeps Pattern Change on).

## Musical response

| Evidence | Visible result |
|---|---|
| sub, bass | spread breathes, rims brighten, void accents lift |
| high, energy | foil travels faster and brightens; energy speeds travel |
| vocal | travel slows, supporting rims dim |
| build | the deck draws inward and speeds up |
| kick | cards shove toward the lens, rims flash |
| snare | a rotating fifth of the deck flips |
| downbeat | the hero ace turns and brightens |
| bar | a light sweeps the columns |
| phrase, section | the foil hue steps |
| drop | the deck bursts apart and reassembles |
| notes (when available) | cards of that pitch class hold lit rims; without note data this is simply absent |

With no source the deck drifts slowly. Pause holds the pose. BPM Sync on follows the track grid; off counts at the shared fixed tempo (kick, snare and other detected events still respond).

## Controls and authority

| Control | Default | With Auto Performance on |
|---|---|---|
| Master Intensity, Flow Speed, Tumble, Beat Punch, Storm Spread | 0.9, 1, 0.45, 0.6, 1 | locked, moved by drives below |
| Neon Edge Glow, Holographic Shift, Haze, Bloom | 1, 0.5, 0.2, 0.3 | locked, moved by drives below |
| Motion, Reactivity, Camera Motion (and Intensity) | 0.65, 0.8, on, 0.45 | locked |
| Pattern, Pattern Change, Trigger | Void Drift, off, Every 4 Bars | locked; music chooses cadence, arrangement may substitute a pattern |
| Camera View | Hero Front | locked; music may choose a view |
| Card Count, Card Size, Suit Size, Diffraction Lines, Field of View | 45, 1, 1, 0.6, 31.4 | locked, not driven |
| BPM Sync, nine Palette colors | on | editable |

Automation never writes a saved value.

### Mood Conductor drives (all multiply the saved value, scaled by Music Reactivity)

Flow Speed: build x1.5, drive x1.2. Tumble: tension x1.4. Beat Punch: peak x1.35. Storm Spread: peak x1.12, calm x0.92. Neon Edge Glow: energy x1.35. Holographic Shift: momentum x1.45. Haze: calm x1.25. Master Intensity: shock x1.12. Bloom: shock x1.3.

### Palette roles

Background (void and fog), Card Face, Neon Cyan / Violet / Pink / Mint / Amber / Blue (each tints its own cards' rims and frames and is a foil band), Foil Highlight (the warm foil band).

## Camera views

Hero Front, Alternate Right, Low Left, High Right, Inside the Storm. Camera Motion adds gentle drift, a build push and a drop recoil; off holds the view.

## Arrangement

Explicit score bindings: nine card columns (primary), six edge colors (secondary), four suits (accent), hero and void (impact and atmosphere), camera. Needs both the system Arrangement Choreography setting and Auto Performance.

## Review status

Not yet done: human visual acceptance, review with real music in the app, the Source panel clicked through in the signed-in app, arrangement playback on a real analyzed track, GPU performance measurement, and the release acceptance suite.
