# NEEDLE ARRAY (Cinema 2.0)

Preset `drmvyz.cinema2.needle-array`, native module `needle-array-native`. A mechanical spider (egg-shaped caged body, faceted face plate with two eyes, two slatted collector fins, eight two-segment legs) stands in an open clearing of 160 canted, hinged needle towers on a dark tiled floor with lit channels. Energy arcs run from tower emitters to the collector fins, charge rings spin round the body, and a pounce or drop sends shock rings across the floor that recoil the towers by distance. The narrative the patterns follow is Convergence → Overcharge → Pounce → Shockwave → Recovery.

Source files: `presets/Cinema2NeedleArrayPreset.ts`, `modules/Cinema2NeedleArrayNativeModule.ts` and `modules/needleArray/` (`Domain` patterns, layout and the pure field, `Performance` audio state, `Scene`, `Spider`, `Materials`, `MusicalAuthoring`). Layout seed is 92230; everything is deterministic.

## Patterns

| Pattern | Towers | Spider |
|---|---|---|
| Bend (default) | Hinges lean toward the spider with the bass; one bank lights per beat in order | Legs tap in turn to the beat |
| Ripple | A wave runs outward from the clearing; emitters light on the wavefront | Gentle leg taps |
| Recoil | Kick snaps the near towers back; snare snaps alternating banks | Body dips and legs flex on the kick |
| Convergence | Charge flows from the far towers inward over 16 beats while the forest leans in | Forelegs rise and reach, fins open |
| Overcharge | Every emitter climbs, towers tremble and arcs strengthen over the bar or build | Body rises, legs tense, charge rings spin |
| Pounce | Towers lean in as the spider crouches (4 beats), then recoil on landing | Crouch, leap forward with the forelegs thrust, land; a shock ring leaves on landing |
| Shockwave | Rings leave every 4 beats (and on every kick) and recoil each tower as they pass | Planted low, legs braced wide, fins flared |

**Pattern Change** is off by default. When on, the pattern advances only on a new event of the selected **Trigger** (the 11 shared options). A manual Pattern pick takes effect at once. A drop always throws a shock ring, whatever the pattern.

## Controls

| Control | Output |
|---|---|
| Auto Performance (off) | Mood drives, automatic pattern cadence and, when enabled in System Settings, arrangement choreography |
| Master Intensity (.75) | Emitters, arcs, eyes, rings and practical lights |
| BPM Sync (on) | Beat clock for patterns, shock timing and camera tempo |
| Music Reactivity (.65) | Strength of every band, rhythm and structural signal |
| Camera View (Design > Camera) | Pounce Front (default), Overcharge High, Convergence Wide, Shockwave Low, Array Orbit |
| Camera Movement (.65), Zoom on Kick (off) | Shared camera rig |
| Needle Sway (.8) | How far the towers hinge and sway |
| Energy Arcs (1), Arc Rate (1, .25–2) | Arc brightness / how often an arc finds a new path |
| Shockwave Rings (1) | Brightness of the floor rings |
| Floor Channels (1) | The lit channels in the floor tiles |
| Leg Motion (1), Collector Fins (1) | Foot lift and stride / fin opening |
| Bloom (.30), Haze (.35), Cinematic Finish (.40) | Effects |

Palette: Background `#111A26`, Hero Armor `#485765`, Needle Structure `#343C36`, Energy `#B3E65B`, Metallic Trim `#8A97A1`, Ground `#28312C`. Palette values stay user-owned. There is no Motion Safety control.

The four views use the supplied reference cameras (position, target, vertical FOV): Pounce (0.05, 0.80, 7.60) → (0, 2.75, 0.90) at 63°; Overcharge (5.80, 8.20, 10.00) → (0, 2.10, 0) at 48°; Convergence (−10.00, 3.90, 12.30) → (0, 3.60, −1.20) at 50°; Shockwave (10.20, 1.45, 5.80) → (0, 2.46, −0.40) at 50°. Array Orbit stays about 13 m out. Towers are kept 3.5 m clear of every view and of the orbit path.

## Audio to visual

| Signal | Response |
|---|---|
| Bass | Hinge deflection, body height, core brightness |
| Mids | Leg stride, fin opening, wave strength |
| Highs, energy | Emitter amplitude, eye brightness |
| Kick | Floor pulse; Recoil snap, Shockwave ring |
| Snare | Alternating tower-bank snap, fin flick |
| Downbeat, bar | Bank accents and ordered activation |
| Phrase, section | Which bank is lit / pattern advance via the score |
| Build | Charge accumulation (Overcharge) |
| Drop | Shock ring, flash, pounce landing |
| Silence, no source | Everything settles; eyes and emitters stay faintly lit |
| Loaded-file notes (optional) | A sounding pitch class holds its tower bank, its leg and the arcs of that bank for the length of the note (12 pitch classes onto 8 banks) |

## Auto Performance drives

| Mood signal | Control | Limit |
|---|---|---|
| Momentum | Arc Rate | ×1.35 |
| Calm | Energy Arcs, Floor Channels, Shockwave Rings | ×0.65 |
| Tension | Needle Sway | ×1.3 |
| Activity | Leg Motion | ×1.3 |
| Peak | Collector Fins, Bloom | ×1.2, ×1.3 |
| Shock | Haze | ×1.25 |

## Arrangement choreography

Native bindings: eight tower banks (primary), sixteen arcs (secondary), eight legs (accent), an impact gesture across everything, the floor and core hum (atmosphere) and a bounded camera intent. It follows the shared gates in [Cinema arrangement choreography](cinema2-arrangement-choreography.md).

## Lifecycle and performance

No source or stopped playback leaves the spider standing with dim eyes and faintly lit emitters. Pause holds the pose. Seek, track change and re-entry reset event and motion state. The 160 towers are four instanced families (lower segment, hinged upper segment, two emitter strips, hinge collar), the arcs are pre-forked variants stretched between two points, and the rings are instanced, so a frame only rewrites matrices and colors. Footings, struts and the 90-silhouette far horizon are merged into a few static meshes. Floor and armor maps are generated once from fixed seeds. The key light casts shadows (spider and floor only) except on the Low quality tier. Dispose releases geometry, materials, textures, haze and the resource lease.

## Against the reference study

The cast, the four cameras, the patterns, the palette and the narrative follow the supplied specification and renders. Deliberate or known differences: the spider and towers are simpler procedural forms than the concept renders (plain slats on the fins, no per-tower braces beyond two struts on the nearest layer); there is no separate hero lock-off view (Pounce Front is the default and plays that role); the optional user-model source slot from the specification is not implemented, the default procedural spider is the only one; the preset does not ship its own energy-arc sound or particles. It is not pixel-identical to the reference images.

## Verification

- `NODE_OPTIONS=--no-experimental-webstorage npx vitest run src/components/vyzualz/cinema2/__tests__/Cinema2NeedleArrayPreset.test.ts`
- `npx vite --port 5191 --host 127.0.0.1 --strictPort` then `node scripts/run-cinema2-needle-array-browser.mjs` (headless Chromium, synthetic music; output in ignored `artifacts/needle-array/`)

Not run: listening review with real tracks, review inside the application UI, low-quality tier render, frame-rate and memory profiling, other GPUs and browsers, long-session soak, and owner visual approval. Keeper promotion needs native visual approval.

## Auto Performance and Camera View

With Auto Performance on, the music chooses the Camera View, the same way it chooses the Pattern (no separate toggle). The Camera View
dropdown is tagged `moodPolicy: 'cameraView'` and lists, per feel (calm, driving, tense, peak), the views that suit it. The choice is made
only on a musical boundary (a drop, a section change or a phrase), holds each view at least 10 s, never repeats the current view, and is
repeatable for a given track. The camera eases into the new view over about 2.4 s. The saved view is never rewritten: turning Auto
Performance off returns to it, and the Inspector shows the music's view (greyed, with the reason in the tooltip) while it is on.
Shared code: `conductor/Cinema2CameraView.ts`, `spatial/Cinema2CameraRuntime.ts`; tests: `__tests__/Cinema2CameraView.test.ts`.
