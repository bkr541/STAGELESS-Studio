# RAWR (Cinema 2.0)

Preset `drmvyz.cinema2.rawr`, native module `rawr-clearing`, category Architecture, catalogued as `role: 'reference'` (human visual acceptance pending). A T-Rex holds a jungle clearing, prowls, turns on the camera and, on a drop or major impact, lunges in and snaps its jaws shut on the beat.

Source files: `presets/Cinema2RawrPreset.ts`, `modules/Cinema2RawrNativeModule.ts`, `modules/rawr/` (`Domain` views, patterns, bite timings and palette; `Performance` chomp scheduling and audio state; `Dinosaur` clip sampling and aim; `Jungle` the environment; `Scene` lights, fog, shake and sway; `MusicalAuthoring`). Test: `__tests__/Cinema2RawrPreset.test.ts`. Browser review: `npx vite --port 5191` then `node scripts/run-cinema2-rawr-browser.mjs` (writes to git-ignored `artifacts/rawr/`).

## Assets

Three assets, 3.3 MB shipped in total, records in `assets/cinema2/cinema2-rawr-{trex,banyan,foliage}/`. Prepared from owner-supplied downloads (not in the repository) by `scripts/cinema2-assets/prepare-rawr.mjs <source folder>`; source and output hashes are in `cinema2-rawr-trex/preparation.json`.

| File in `public/cinema2/models/` | Size | Tiers |
|---|---|---|
| `rawr-trex.glb`, `rawr-trex-low.glb` | 1.01 MB, 588 KB | high, low |
| `rawr-banyan.glb` | 840 KB | one |
| `rawr-foliage.glb`, `rawr-foliage-low.glb` | 640 KB, 220 KB | high, low |

**Credits (required, all [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)):**

- [Animated T-Rex Dinosaur Biting Attack Loop](https://sketchfab.com/3d-models/animated-t-rex-dinosaur-biting-attack-loop-5bbcadb7d9274843abb5ada35767dba1) by [LasquetiSpice](https://sketchfab.com/LasquetiSpice)
- [Big banyan tree](https://sketchfab.com/3d-models/big-banyan-tree-3d-model-free-730023dc312a45668e0734bf6c66c265) and [Jungle Ground with Water](https://sketchfab.com/3d-models/jungle-ground-with-water-3d-model-free-3781a00ddb6146ceb51144d00349a240) by [iGauravRajput](https://sketchfab.com/iGauravRajput)
- [Organics assets](https://sketchfab.com/3d-models/organics-assets-6ea6e28ae7a94ef48893c27ffa656726) by [Kat_Cheese](https://sketchfab.com/Kat_Cheese)

The credit is in the preset author line, the asset records and `public/cinema2/attributions.json`.

Changes to the originals: the T-Rex is converted to metal-rough materials with smaller textures and a resampled animation; the banyan's trunk is decimated and its meshes merged; only textures are taken from the ground and plant files, and the scene builds its own floor, ferns, grass and leaves from them. A second supplied jungle model was left out because its CC BY-NC-SA licence does not allow commercial use.

The installer asset limit in `assets/cinema2/budgets.json` was raised by 10 MiB (to 305,135,616 bytes) with the owner's approval.

## The environment

The clearing has no edge in view: a sky dome with no seam that meets the fog colour at the horizon, a 210 x 210 floor, two rings of banyans, shrubs, ferns, grass, canopy leaves and vines, plus sun shafts, mist banks, fireflies and dust. **Jungle Density** and the quality tier (low 0.5, medium 0.75, high 1) thin the scattered plants; the trees keep at least three quarters of their number.

## The T-Rex

The model has one animation clip: four bites followed by a calm prowl. The scene plays the calm part back and forth between bites and plays a bite's wind-up timed so the jaws shut on a chosen moment. Its hips are held over the centre (the clip would walk it out of frame), and the body and neck are turned toward the camera on top of the clip. The roar is blended from the difference between the open and closed jaw.

## The chomp

**Chomp On:** Drops & Major Impacts (default), Drops Only, or Every Phrase (adds phrase starts).

| Source | When the jaws shut |
|---|---|
| Analyzed track | on the analyzed drop or impact; the wind-up starts up to 3 beats early |
| Live input, or no analyzed moments | on the next beat after the drop is heard (at least 0.25 s later) |

A new big bite waits at least 4 beats after the last one. **Snap Series** adds short bites on every second beat. At the shut the world jolts, the light flashes and dust jumps. Pause holds the bite where it is. Music Reactivity at zero stops the music from making it bite.

## Camera views

Eye to Eye (default), Ground Level, Flank, Canopy, Jaws. Camera Motion adds a slow side-to-side orbit, moves with the beat, tightens the lens on a build and opens it on a drop; off holds the view.

## Patterns

| Pattern | What the T-Rex does |
|---|---|
| Prowl (default) | shifts and turns, a new heading each phrase or section |
| Stare Down | crouches, head locked on the camera |
| Snap Series | a bite every second beat |
| Roar | head up and jaws wide for 2 beats of every 8 |
| Head Sweep | swings its head from side to side |
| Low Hunt | crouched, creeping in and back over 16 beats |
| Side Glare | side on, looking at the camera |
| Charge | steps at the camera once every 4 beats |

Pattern Change / Trigger follow the shared contract (11 canonical Triggers; a manual pick takes effect at once).

## Musical response

| Evidence | Visible result |
|---|---|
| sub, bass | the mist thickens, sectors of light lift |
| mid, high | alternate sectors lift (light shafts and fireflies) |
| energy | the scene and the prowl move faster |
| vocal | motion slows down |
| build | sectors lift, lens tightens |
| kick | a small ground jolt and dust, alternate sectors lift |
| snare | a light flash, alternate sectors lift |
| downbeat | every sector lifts, ground jolt |
| bar | a light sweeps round the sectors |
| phrase, section | the T-Rex turns to a new heading |
| drop | the chomp; lens opens |
| notes (when available) | the sector for that pitch class stays lit; without note data this is simply absent |

With no source the T-Rex prowls slowly and does not bite.

## Controls and authority

| Control | Default | With Auto Performance on |
|---|---|---|
| Master Intensity, Stare, Lunge Reach, Prowl Speed | 0.9, 0.7, 0.8, 1 | locked, moved by drives below |
| Mist, Sun Shafts, Rim Light, Fireflies, Bloom | 0.5, 0.6, 0.6, 0.5, 0.25 | locked, moved by drives below |
| Music Reactivity, Camera Motion (and Intensity) | 0.8, on, 0.35 | locked |
| Pattern, Pattern Change, Trigger | Prowl, off, Every 4 Bars | locked; music chooses cadence, arrangement may substitute a pattern |
| Camera View | Eye to Eye | locked; music may choose a view |
| Motion Amount, Chomp On, Size, Time of Day, Jungle Density, Field of View | 0.7, Drops & Major Impacts, 1, Dusk, 0.8, 40 | locked, not driven |
| BPM Sync, six Palette colors | on | editable |

Automation never writes a saved value.

### Mood Conductor drives (all multiply the saved value, scaled by Music Reactivity)

Stare: tension x1.3. Lunge Reach: peak x1.2. Prowl Speed: drive x1.5, calm x0.6. Mist: calm x1.4. Sun Shafts: energy x1.35. Rim Light: peak x1.4. Fireflies: momentum x1.4. Master Intensity: shock x1.1. Bloom: shock x1.3.

### Palette roles

Sky (Sunlight, Jungle Haze), Jungle (Leaves, Ground), Accents (Rim Light, Fireflies).

## Arrangement

Explicit score bindings: six sectors of the clearing (primary and secondary), the T-Rex as hero (accent), the whole clearing (impact), the ground mist (atmosphere) and camera. Needs both the system Arrangement Choreography setting and Auto Performance.

## Known limits

- There is no walk cycle, so its feet can slide when it turns or lunges.
- Live input chomps on the beat after the drop, not on the drop itself.
- Leaves are flat cards; a few can show as thin slivers overhead.
- About 780,000 triangles were drawn in the browser harness; GPU performance has not been measured.

## Review status

The thumbnail (`public/preset-artwork/drmvyz.cinema2.rawr.webp`, the open-jawed lunge in Eye to Eye from the browser harness, cropped toward the T-Rex) was made at the owner's request. Reviewed only through the browser harness with scripted audio. Not yet done: human visual acceptance, review with real music and an analyzed track in the app, the controls clicked through in the signed-in app, arrangement playback, the low quality tier by eye, GPU performance measurement, Electron, and the release acceptance suite.
