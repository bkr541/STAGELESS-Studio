# VECTOR FOUNDRY

ID `drmvyz.cinema2.vector-foundry`, module `vector-foundry-native` v1. A procedural first-party Cinema 2.0 world, registered as a selectable **reference** entry. No model, texture or media asset; no mandatory source.

Source material: the supplied technical specification (section "05 VECTOR FOUNDRY"), the `render.py` study and its two stills (active hero and idle). The study's Python renderer is not a dependency. Its layout was ported from Z-up to native Y-up (camera looking toward -Z).

## World

Two tilted hull banks of 14 ribs, each rib carrying four bevelled wall bays with one actuator each (112 cells: diffuser cylinders on rows 0 and 2, louvred pistons on rows 1 and 3). Deep keel of 18 segmented tiles with slat grilles and accent strips, perimeter rails, cross pipes, vaulted ceiling bays and struts, and a three-ring terminus with an auxiliary inner ring. Bay furniture (grilles, service boxes, conduits) varies deterministically to reduce repetition.

Permanent structure is merged per material. Every actuator is a fixed bolted base plus instanced barrel, louvres or rods, and cap, so a stroke only changes matrices. Six practical point lights (two on the low quality tier), hemisphere and directional fill, studio environment, exponential haze, HDR bloom and cinematic finish. The shared Three scene bridge owns the renderer and targets.

Code: `presets/Cinema2VectorFoundryPreset.ts`, `modules/Cinema2VectorFoundryNativeModule.ts`, `modules/vectorFoundry/` (`Domain` layout and pure cell field, `Performance` musical state, `Scene` geometry, `MusicalAuthoring` arrangement bindings).

## Patterns

| Pattern | Movement and lighting | Reference Hero camera track |
|---|---|---|
| Forward Induction (default) | Wave travels toward the terminus | Slow forward track and return |
| Reverse Thrust | Wave comes back and turns on each bar line | Retreat |
| Crossfire | Kick and snare alternate the banks; beat metronome without rhythm data | Centred |
| Compression Tunnel | Both banks close together on bass and build | Centred |
| Oscillating Field | Two wave fronts interfere | Offset tracking |
| Hyperspace Release | A release front clears the bays in sequence, flashing as it passes | Faster forward run |

The track is a bounded shift of the hull around the reference camera (no more than 1.9 m off centre, -0.6 to 5 m along the tunnel), scaled by Camera Movement. **Keel Run** and **Center Bore** use their own authored paths instead.

**Pattern Change** is off by default. When on, the pattern advances only on a new event of the selected **Trigger** (the 11 shared options). A manual Pattern pick takes effect at once and leaves Pattern Change on.

## Controls

| Control | Output |
|---|---|
| Auto Performance (off) | Mood drives, automatic pattern cadence and, when enabled in System Settings, arrangement choreography |
| Master Intensity (.75) | Cell, strip, rail and practical light output |
| BPM Sync (on) | Beat clock for wave travel, pattern timing and camera tempo |
| Music Reactivity (.65) | Strength of every band, rhythm and structural signal |
| Camera Movement (.65), Camera View, Zoom on Kick (off) | Pattern track, shared camera rig |
| Cell Stroke (1 m, 0–1.75) | Actuator travel; each bay takes its own share |
| Wave Length (.55) | Spacing of wave fronts |
| Phase Offset (.5) | Right bank's lag behind the left |
| Propagation Rate (1, .25–2) | Wave travel per beat |
| Perimeter Accents (.75) | Keel strips, bay lines and rails |
| Bloom (.22), Haze (.10), Cinematic Finish (.40) | Effects |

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

No source or stopped playback retracts and darkens the hull; the rails stay lit. Pause holds the pose. Seek, track change and re-entry reset all event and motion state. No geometry is created per frame. Dispose releases geometry, materials, instances, haze and the resource lease.

Camera limits: x ±1.9, height 1.7–3.5, depth 9 to -42, FOV 58–68. Each actuator's maximum length is computed to stop short of that box.

## Verification

- `npx vitest run src/components/vyzualz/cinema2/__tests__/Cinema2VectorFoundryPreset.test.ts`
- `npx vite --port 5189 --strictPort` then `node scripts/run-cinema2-vector-foundry-browser.mjs` (headless Chromium, synthetic music; output in ignored `artifacts/vector-foundry/`)

Not run: listening review with real tracks, review inside the application UI, low-quality tier render, frame-rate and memory profiling, other GPUs and browsers, long-session soak, and owner visual approval. The browser render uses the studio's materials and lighting, so it approximates the Python study and is not pixel-identical. Keeper promotion needs native visual approval.
