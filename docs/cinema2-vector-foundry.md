# VECTOR FOUNDRY

ID `drmvyz.cinema2.vector-foundry`, module `vector-foundry-native` v1. A procedural first-party Cinema 2.0 world, registered as a selectable **reference** entry. No model, texture or media asset; no mandatory source.

Source material: the supplied technical specification (section "05 VECTOR FOUNDRY"), the `render.py` study and its two stills (active hero and idle). The study's Python renderer is not a dependency. Its layout was ported from Z-up to native Y-up (camera looking toward -Z).

## World

Two tilted hull banks of 14 ribs, each rib carrying four bevelled wall bays with one actuator each (112 cells: diffuser cylinders on rows 0 and 2, louvred pistons on rows 1 and 3). Deep keel of 18 segmented tiles with slat grilles and accent strips, perimeter rails, cross pipes, vaulted ceiling bays and struts, and a three-ring terminus with an auxiliary inner ring. Bay furniture (grilles, service boxes, conduits) varies deterministically to reduce repetition.

Permanent structure is merged per material. Every actuator is a fixed bolted base plus instanced barrel, louvres or rods, and cap, so a stroke only changes matrices.

## Lighting

The hull is kept near black so the cells are the light in it; there are no broad practical lights.

- Each diffuser has four narrow LED slots between its rods; each ribbed piston has six LED rings in the gaps between its discs. Barrels are dark.
- The light fills from the wall toward the tip as a cell is driven, with a white-hot middle above the bloom threshold.
- An additive pool on the wall behind each cell stands in for spill (hidden on the low quality tier).
- Only the crest of a wave lights a cell; between crests it is off.

The technique follows LIVEWIRE (thin bright strips, unlit ones off, light on the nearby surface), written for these shapes.

### Architecture lights

Five families beyond the cells. Each pattern leads with one or two and the rest stay off; a drop lights all of them.

| Family | What it is |
|---|---|
| Rib arches | A strip up each rib on both banks, closed over the vault by a gable |
| Actuator collars | A ring just outside each base flange, trailing its cell |
| Ceiling slots | Two per vault bay |
| Trench glow | Pools below the cross pipes either side of the keel |
| Terminus core | The disc behind the far ring; charges on any build and flares on any drop |

| Pattern | Leads with |
|---|---|
| Forward Induction | Arches |
| Reverse Thrust | Ceiling, trench |
| Crossfire | Arches, collars |
| Compression Tunnel | Trench, core |
| Oscillating Field | Collars, ceiling |
| Hyperspace Release | Arches, core |

**Perimeter Accents** and Master Intensity scale all five; unlit they are black. Faint hemisphere and directional fill and a dim studio environment, exponential haze, HDR bloom and cinematic finish. The shared Three scene bridge owns the renderer and targets.

Code: `presets/Cinema2VectorFoundryPreset.ts`, `modules/Cinema2VectorFoundryNativeModule.ts`, `modules/vectorFoundry/` (`Domain` layout and pure cell field, `Performance` musical state, `Scene` geometry, `MusicalAuthoring` arrangement bindings).

## Patterns

| Pattern | Movement and lighting |
|---|---|
| Forward Induction (default) | Wave travels toward the terminus |
| Reverse Thrust | Wave comes back and turns on each bar line |
| Crossfire | Kick and snare alternate the banks; beat metronome without rhythm data |
| Compression Tunnel | Both banks close together on bass and build |
| Oscillating Field | Two wave fronts interfere |
| Hyperspace Release | A release front clears the bays in sequence, flashing as it passes |

## Camera

**Foundry Flight** (default) is one continuous 120-second lap: down the right of the tunnel, round near the terminus and back up the left, always looking ahead. It is a constant-speed spline, like CANOPY's flight, with half of CANOPY's drift and bank, a steady field of view and no beat sway. The flight holds while playback is paused. Patterns change lights and actuators only; they no longer move the hull.

A build leans the camera forward and a drop pulls it back. **Camera Movement** (default .35) scales the drift, bank and those two moves; at zero the flight still travels. **Reference Hero** is the still reference framing. **Keel Run** and **Center Bore** are separate authored paths.

**Pattern Change** is off by default. When on, the pattern advances only on a new event of the selected **Trigger** (the 11 shared options). A manual Pattern pick takes effect at once and leaves Pattern Change on.

## Controls

| Control | Output |
|---|---|
| Auto Performance (off) | Mood drives, automatic pattern cadence and, when enabled in System Settings, arrangement choreography |
| Master Intensity (.75) | Cell, spill, strip and rail output |
| BPM Sync (on) | Beat clock for wave travel, pattern timing and camera tempo |
| Music Reactivity (.65) | Strength of every band, rhythm and structural signal |
| Camera Movement (.35), Zoom on Kick (off) | Shared camera rig (see Camera) |
| Camera View (Design > Camera) | Foundry Flight, Reference Hero, Keel Run, Center Bore |
| Cell Stroke (1 m, 0–1.75) | Actuator travel; each bay takes its own share |
| Wave Length (.55) | Spacing of wave fronts |
| Phase Offset (.5) | Right bank's lag behind the left |
| Propagation Rate (1, .25–2) | Wave travel per beat |
| Perimeter Accents (.75) | Arches, collars, ceiling, trench, core, keel strips, bay lines and rails |
| Bloom (.42), Haze (.10), Cinematic Finish (.40) | Effects |

Palette: Induction `#A3DAFF`, Auxiliary `#FFAE63`, Wall Metal `#525C67`, Structural Channel `#141B25`, Background `#080B10` (also the haze color). Palette values stay user-owned.

There is no Motion Safety control. The specification proposed one; the product decision is that motion is full and the control is not shown.

## Audio to visual

| Signal | Response |
|---|---|
| Bass | Up to 0.5 m extra stroke; drives Compression Tunnel |
| Mids | Wave length |
| Highs | Level of the auxiliary accent diffusers |
| Energy | Rails and terminus |
| Vocal presence | Up to 35% less displacement |
| Kick / snare | Independent impulses down the left / right bank |
| Downbeat, bar, phrase | Lift, terminus and keel response |
| Section change | Row emphasis |
| Build / drop | Coordinated extension / release, faster travel |
| Loaded-file notes (optional) | Register picks the row; the note travels down the tunnel on file time |

Signals arrive through choreography rules with attack/hold/release (ms): kick 30/25/240, snare 20/20/180, downbeat 55/50/380, bar 80/60/400, phrase 150/100/800, drop 170/100/1230, section 150/100/800. Events fire once; silence suppresses all but drop.

## Auto Performance drives

| Mood signal | Control | Limit |
|---|---|---|
| Activity / calm | Cell Stroke | ×1.3 / ×0.65 |
| Momentum | Propagation Rate | ×1.35 |
| Tension | Wave Length | ×1.2 |
| Peak | Perimeter Accents, Bloom | ×1.2, ×1.3 |
| Shock | Haze | ×1.25 |

Other numeric controls are covered by the shared Auto coverage pass.

## Arrangement choreography

The preset authors native bindings: left ribs (primary), right ribs (answer), the four cell rows (accent), the terminus (atmosphere), an impact gesture and a bounded camera intent. It follows the shared gates described in [Cinema arrangement choreography](cinema2-arrangement-choreography.md). Without analysis the ordinary performance runs.

## Lifecycle and safety

No source or stopped playback retracts and darkens the hull; only the rails glow faintly. Pause holds the pose. Seek, track change and re-entry reset all event and motion state. No geometry is created per frame. Dispose releases geometry, materials, instances, haze and the resource lease.

Camera limits: x ±1.9, height 1.7–3.5, depth 9 to -42, FOV 58–68. Each actuator's maximum length is computed to stop short of that box.

## Verification

- `npx vitest run src/components/vyzualz/cinema2/__tests__/Cinema2VectorFoundryPreset.test.ts`
- `npx vite --port 5189 --strictPort` then `node scripts/run-cinema2-vector-foundry-browser.mjs` (headless Chromium, synthetic music; output in ignored `artifacts/vector-foundry/`)

Not run: listening review with real tracks, review inside the application UI, low-quality tier render, frame-rate and memory profiling, other GPUs and browsers, long-session soak, and owner visual approval. The browser render uses the studio's materials and lighting, so it approximates the Python study and is not pixel-identical. Keeper promotion needs native visual approval.
