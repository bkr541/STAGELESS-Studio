# THUNDER GOD (Cinema 2.0)

Preset `drmvyz.cinema2.thunder-god`, native module `thunder-god-native`. A storm sanctuary in a basin of crags: a paved court, a three-step altar, six monoliths with energy channels and a floating rune-carved hammer that throws lightning.

Source files: `presets/Cinema2ThunderGodPreset.ts`, `modules/Cinema2ThunderGodNativeModule.ts` and `modules/thunderGod/` (`Domain` patterns and layout, `Performance` audio state, `Scene`, `Hammer`, `Lightning`, `Materials`, `Builder`, `MusicalAuthoring`).

## Patterns

| Pattern | Lightning and light | Hammer |
|---|---|---|
| Stormheart (default) | Every channel alive; the two tall monoliths stay struck, kick and snare add the others | Float |
| Pillar Circuit | One monolith per beat in order, with its bolt and a sweep of the ring | Float |
| Counter Strike | Kick strikes the left monoliths, snare the right; beat metronome without rhythm data | Float |
| Ascending Charge | Channels and ring fill over the bar or build, then discharge | Rises |
| Thunder Crown | Opposite pairs chase, sky bolts and sheet lightning | Float |
| Hammerfall | A flash runs outward from the front of the court after each bar line | Falls and recovers |

**Pattern Change** is off by default. When on, the pattern advances only on a new event of the selected **Trigger** (the 11 shared options). A manual Pattern pick takes effect at once.

## Controls

| Control | Output |
|---|---|
| Auto Performance (off) | Mood drives, automatic pattern cadence and, when enabled in System Settings, arrangement choreography |
| Master Intensity (.75) | Lightning, channel, ring and light output |
| BPM Sync (on) | Beat clock for strikes, pattern timing and camera tempo |
| Music Reactivity (.65) | Strength of every band, rhythm and structural signal |
| Camera View (Design > Camera) | Sanctuary Front, Ascension Low, Sigil Close, Altar Reveal, Reverse Storm, Ring Orbit |
| Camera Movement (.65), Zoom on Kick (off) | Shared camera rig |
| Lightning (1) | Bolt brightness and the light they cast; 0 hides them |
| Strike Rate (1, .25–2) | How often a bolt finds a new path |
| Sky Flashes (1) | Sheet lightning behind the crags |
| Energy Channels (1) | Monolith channels and altar ring |
| Levitation (.5) | Float height and pattern lift |
| Hammer Motion (.25) | Slow sway |
| Bloom (.30), Haze (.35), Cinematic Finish (.40) | Effects |

Palette: Lightning `#D4E9FF`, Energy `#639CFF`, Bronze Trim `#D1A86B`, Stone `#5A6271`, Storm Sky `#101A29`. Palette values stay user-owned. Hammer steel and leather are fixed materials.

There is no Motion Safety control.

## Audio to visual

| Signal | Response |
|---|---|
| Bass | Lifts the channels and the hammer |
| Mids, highs | Face circuit lines |
| Energy | Knot and lightning over the hammer head |
| Vocal presence | Up to 35% dimmer monolith bolts |
| Kick / snare | Strikes (by pattern), arcs to the altar and hammer head |
| Downbeat, bar, phrase | Ring and knot accents, sheet lightning |
| Section change | Moves which monoliths are struck |
| Build / drop | Charge and lift / every channel struck |
| Loaded-file notes (optional) | A sounding pitch class holds its monolith and bolt for the length of the note |

## Auto Performance drives

| Mood signal | Control | Limit |
|---|---|---|
| Momentum | Strike Rate | ×1.35 |
| Calm | Lightning, Energy Channels, Sky Flashes | ×0.65 |
| Tension | Levitation | ×1.3 |
| Activity | Hammer Motion | ×1.3 |
| Shock | Haze | ×1.25 |
| Peak | Bloom | ×1.3 |

## Arrangement choreography

Native bindings: hammer-to-monolith bolts (primary), monolith channels (answer), eight ring sectors (accent), the distant sky (atmosphere), an impact gesture and a bounded camera intent. It follows the shared gates in [Cinema arrangement choreography](cinema2-arrangement-choreography.md).

## Lifecycle and performance

No source or stopped playback removes the lightning and leaves the channels faintly lit. Pause holds the pose. Seek, track change and re-entry reset event and motion state. Stone, metal and leather maps are generated once from fixed seeds; every lightning fork is built in advance, so no geometry is created per frame. The key light casts shadows except on the Low quality tier. Dispose releases geometry, materials, textures, haze and the resource lease.

## Against the reference study

The layout, five views and hammer design follow the supplied sanctuary study. Deliberate differences: denser and more textured rock, shadowed key light, lightning that lights the monoliths it strikes, and channel fill, ring sectors and sheet lightning that the still study did not need. It is not pixel-identical.

## Verification

- `npx vitest run src/components/vyzualz/cinema2/__tests__/Cinema2ThunderGodPreset.test.ts`
- `npx vite --port 5189 --strictPort` then `node scripts/run-cinema2-thunder-god-browser.mjs` (headless Chromium, synthetic music; output in ignored `artifacts/thunder-god/`)

Not run: listening review with real tracks, review inside the application UI, low-quality tier render, frame-rate and memory profiling, other GPUs and browsers, long-session soak, and owner visual approval. Keeper promotion needs native visual approval.

## Auto Performance and Camera View

With Auto Performance on, the music chooses the Camera View, the same way it chooses the Pattern (no separate toggle). The dropdown is tagged
`moodPolicy: 'cameraView'` with views per feel (calm, driving, tense, peak). The choice is made only on a musical boundary, holds each view at
least 10 s, never repeats the current view, and is repeatable for a given track. The camera eases into the new view over about 2.4 s. The saved
view is never rewritten, and the Inspector shows the music's view while Auto Performance is on. Shared code: `conductor/Cinema2CameraView.ts`,
`spatial/Cinema2CameraRuntime.ts`.
