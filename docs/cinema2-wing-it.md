# WING IT (Cinema 2.0)

Preset `drmvyz.cinema2.wing-it`, native module `wing-it-swarm`, category Abstract, catalogued as `role: 'reference'` (human visual acceptance pending). A swarm of glowing butterflies flies in a dark, empty night. Four species each answer one kind of sound. At least 40 are always in the air (52 by default), and others keep arriving and leaving.

Source files: `presets/Cinema2WingItPreset.ts`, `modules/Cinema2WingItNativeModule.ts`, `modules/wingIt/` (`Domain` species, patterns, formations and palette; `Performance` swarm and audio state; `Scene` Three.js mesh and shaders; `MusicalAuthoring`; `noctiluca.glb`). Tests: `__tests__/Cinema2WingItPreset.test.ts`. Browser review: `node scripts/run-cinema2-wing-it-browser.mjs` against a running Vite server (`PLAYWRIGHT_BASE_URL`; writes to git-ignored `artifacts/wing-it/`).

## Species

| Species | Answers to | Wing light | Default color |
|---|---|---|---|
| Space | low end | glowing wing edges | red |
| Vocals | tonal sound while vocals are present | sine waves | cyan |
| Melodic | other tonal sound | streaks | purple |
| Highs | percussion | diamond crystals | gold |

Each species is split into four voices.

## Motif Intelligence

This works whenever the track has been analysed. It does not need Auto Performance or Arrangement Choreography.

- **Sound family to butterflies.** A new attack picks its species from its lane (low, percussion, tonal) and its voice from its family. That voice lights, turns its hue slightly, takes one of three wing light patterns and makes its species' move. The same family always gets the same butterflies, color turn and light pattern.
- **Motif to formation.** A recurring motif gathers one species into a ring, chevron, spiral or wave. The same motif always draws the same shape with the same species. Only one formation is held at a time, for up to 8 seconds.
- **Rests.** During a motif rest the wings glide and the light dims.

Without analysis (live input, or analysis still running), kicks fire Space voices, snares fire Highs voices and detected melodic notes fire Melodic voices. No formations are drawn.

## Arrivals and departures

A butterfly enters and leaves past an edge of the frame or from far back in the dark. It leaves only after its replacement has arrived, so the count in the air never drops below the Butterfly Count setting. A new phrase or section sends some of them off early.

## Patterns

| Pattern | Movement |
|---|---|
| Free Flight (default) | an even spread, each wandering on its own |
| Migration | the swarm crosses the frame |
| Vortex | a slow whirl, faster at the center |
| Species Rings | one ring per species, turning against each other |
| Bloom | a breathing flower |
| Cascade | nine falling columns |
| Murmuration | a flock that moves as one |
| Mandala | eight turning arms |

Pattern changes morph over about 2.2 s. Pattern Change / Trigger follow the shared contract.

## Musical response

| Evidence | Visible result |
|---|---|
| sub, bass, vocal, mid, high | resting wing light of the matching species |
| energy | travel speeds up |
| build | the swarm draws inward, flies faster and beats faster |
| kick | the swarm shoves toward the lens |
| downbeat | wing lights lift |
| phrase, section | some butterflies leave and new ones arrive |
| drop | the swarm bursts outward and returns |

Wing beats lock to the beat with BPM Sync on. With no source the swarm drifts slowly. Pause holds the pose.

## Controls

- **Master:** Auto Performance, BPM Sync, Master Intensity, Motion Amount, Music Reactivity, Camera Motion and its Intensity.
- **Design:** Pattern, Pattern Change, Trigger, Camera View, Butterfly Count (40 to 72), Butterfly Size, Motif Formations, Flow Speed, Wing Beat, Beat Punch.
- **Effects:** Wing Light, Bloom, Depth Fade, Field of View.
- **Palette:** Night Sky, Space (Low End), Vocals, Melodic, Highs (Percussion).

There are no media slots. With Auto Performance on, the Mood Conductor drives Flow Speed, Wing Beat, Beat Punch, Motion Amount, Wing Light, Motif Formations, Depth Fade, Master Intensity and Bloom, and the shared coverage rules move the other sliders. Butterfly Count always stays at the saved value. Automation never writes a saved value.

## Camera views

Front, Left Quarter, From Above, From Below, Inside the Swarm. Camera Motion adds gentle drift, a build push and a drop recoil; off holds the view.

## Arrangement

The score addresses the four species, their sixteen voices, the whole swarm and the camera. It needs both the system Arrangement Choreography setting and Auto Performance.

## Model asset

`modules/wingIt/noctiluca.glb` (about 1.06 MB, four meshes, 7,900 to 14,600 triangles each) is built by `scripts/build-wingit-butterflies.mjs` from the four source models kept in git-ignored `.asset-sources/wingit/`. The script welds, simplifies and packs each model's colors, wing hinges and light roles into vertex attributes. The hinge angles come from the supplied `render_flight.py`.

The sources came from the owner's `WINGIT_Flight_Studies` folder. Its README states that no AI-generated images or textures were used. It carries no licence file.

| Source | SHA-256 |
|---|---|
| `NOCTILUCA_Space.glb` | `e629341188a2a1d9d404c54653ef8f2c91c453fbb09a978fead5862b43060c65` |
| `NOCTILUCA_Vocals.glb` | `99ce225df527351b2b1c3df9264d95646d8f8fedde9f08dd8e3c32a53e5af318` |
| `NOCTILUCA_Melodic.glb` | `b6295a2779d1b4836a557d2118d9e1d7b1bc61a49a0d9b3e07f2bf6a464b03bb` |
| `NOCTILUCA_Highs.glb` | `936e8b99c5f3515980721df3a660def0b2a3f6a87775b081f634beec91255a36` |

## Review status

Checked: unit tests and two headless browser renders with synthetic music and motifs. Not yet done: human visual acceptance, review with real analysed music in the app, arrangement playback on a real track, GPU performance measurement, and the release acceptance suite.
