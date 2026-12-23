# CROSSVAULT

Native Cinema scene, `drmvyz.cinema2.crossvault`. Redone to follow the STAGELESS Scene Creation Visual Protocol v3.0
and the supplied reference render. The model the user picks is welded onto the dock plate on the core and never moves.

## What the scene is

World units are metres, Y up, the tunnel runs along Z and the camera looks toward −Z.

- **Tunnel:** an octagon (apothem 6.2) with 22 bevelled ring frames at 3 m pitch (z 18 → −45). Every bay and face has a
  steel slab, a recessed service plate, rails, ribs, louvered vents, conduits with clamps, grated decks and brackets.
  A dark sealed end closes the far end.
- **Surfaces:** a procedural PBR inventory (`CrossvaultMaterials.ts`): sRGB albedo, tangent normal and a packed
  roughness/metalness map, in two kinds (brushed steel, panelled service plate). Five MeshStandard materials
  (`wall-steel`, `service-plate`, `machined-trim`, `core-hull`, `blackened-hardware`) plus transparent `strut-glass`.
  Surface coordinates are box-projected in world space, so grain keeps one physical size on every part.
- **Core:** a flat-shaded icosphere hull with raised, individually lifting facet plates (`Core Plate Lift`), eight
  strut collars, a trim band, and a front octagonal dock boss with a bezel, four pins and eight clamps that open with
  `Dock Clamp Opening`. The logo sits on the dock plate (square 2.6 m window).
- **Welded logo** (`CrossvaultEtching.ts`): the model's own geometry, pressed in depth to a shallow relief with its back on
  the plate and drawn in dark welded steel (`welded-logo`); source materials are untouched. `Logo Relief Height`
  (id `crossvault-etch-depth`, kept so saved values survive) sets how far it stands off: 3× the value, 135 mm by default,
  270 mm at most. A front mask is captured once per placement and turned into a lumpy weld bead (about 58 mm wide) with a
  heat tint and a soft contact shadow on the plate. A perfectly flat model has no sides, so it sits at that height as a
  floating face with the bead below it.
- **Struts:** eight two-link struts (sleeve, glass section, glowing rod, collars, clevis ends) from the core collars,
  through a knee, to carriages that slide on wall rails. Eight stabilizer rods tie the core to the rings.
  Four gate rings behind the core travel in depth.
- **Ring fixtures:** two per face on every ring (352), standing 6–8 inches (0.15–0.20 m) off the ring's inner face at
  1.25 m either side of the carriage rails: tube bar on standoffs, caged beacon, tilted projector on a yoke, and blade
  with a lit leading edge. Neighbouring faces carry different kinds and the mix shifts ring by ring. Tube and projector
  lenses use Cool LED; beacon and blade use Amber LED. They run the pattern program with a kick, snare and high-band
  accent, and follow Fixture Coverage and Tunnel Light Reach.
- **Lighting:** about 1,140 individually addressable fixtures (hex LED banks, ring-edge strips, deck slots, ring fittings)
  in six depth zones, plus six depth-station point lights, a core light and a dock reveal light. A shared image-based environment
  (`CINEMA2_STUDIO_NEUTRAL_ENVIRONMENT_ASSET_ID`) supplies reflections.

## Camera View (Design > Camera)

`Hero Three-Quarter` (default), `Axial Front`, `Low Oblique`, `High Oblique`, `Logo Close-Up`. All five keep the welded
logo in frame. Each is a held 24 s path with about 3% drift; field of view and roll are authored per view. Camera Motion
and Camera Amount scale the drift; Motion Safety bounds it. Camera bounds: x ±5.5, y ±4.8, z 6.2–15.5.

## Patterns

Docked, Crossfire, Relay, Compression, Breakout, Counterphase, Throat, Service. Each drives both the struts and a
program that travels the tunnel's LEDs: breathing, face alternation on kick/snare, a depth packet, a far-to-near build,
an outward drop ripple, vertical/horizontal face opposition, far-zone strobes, and a face-by-face sequence.

## Audio intelligence and choreography

- Continuous bands feed hex (mid/high), ring (kick/downbeat/phrase) and deck (bass/mid) families; events feed pulses.
- The arrangement score (`CrossvaultMusicalAuthoring.ts`) addresses `zone:0..5`, `face:0..7`, `piston:0..7`,
  `gate:0..3`, `core` and `dock`, and prefers parent patterns per section role.
- Motif intelligence: with a loaded file, a sounding pitch class holds one strut and one wall face for as long as the note
  lasts.
- The mood conductor still owns automatic pattern selection; the score steers lighting and mechanics only.
- Mood drives on elbow bend, carriage travel, motion rate, gate travel, coverage, bloom and spill; silence lowers intensity.

## Auto Performance and Camera View

With Auto Performance on, the music chooses the Camera View, the same way it chooses the Pattern (no separate toggle). The Camera View
dropdown is tagged `moodPolicy: 'cameraView'` and lists, per feel (calm, driving, tense, peak), the views that suit it. The choice is made
only on a musical boundary (a drop, a section change or a phrase), holds each view at least 10 s, never repeats the current view, and is
repeatable for a given track. The camera eases into the new view over about 2.4 s. The saved view is never rewritten: turning Auto
Performance off returns to it, and the Inspector shows the music's view (greyed, with the reason in the tooltip) while it is on.
Shared code: `conductor/Cinema2CameraView.ts`, `spatial/Cinema2CameraRuntime.ts`; tests: `__tests__/Cinema2CameraView.test.ts`.

## Parameters

Ids are `crossvault-<key>`. Mechanics keep their old ids so saved values survive, but are relabelled:
`arm-articulation` (Strut Elbow Bend), `armor-deployment` (Carriage Travel), `armor-articulation` (Core Plate Lift),
`jaw-opening` (Dock Clamp Opening), `rear-travel` (Gate Travel), `shell-clearance` (Dock Margin; kept for saved presets, not
read by the new scene). New: `camera-mode`, `tunnel-depth` (Tunnel Light Reach). Removed: `camera-heading`,
`camera-elevation`. Palette roles: Void, Wall Steel, Machined Trim, Cool LED, Amber LED, Glass & Service Glow.
Model visibility, scale, offset and relief height are user-owned and never automated.

## Verification state

Checked: 9 unit tests (manifest compile and conventions, pattern poses, tunnel/core/strut/lighting build, lighting
programs and score steering, model fit, state round trip, motion lock, fixture reach on the near rings, logo relief
height and seating), `tsc`, ESLint on the touched files, and a GPU render of the Hero and Logo Close-Up views with the
default logo.

Not checked: the welded logo and ring fittings in the real app; a user's own model; the parameter-extremes,
model-replacement, Inspector, resize and re-entry gates of `scripts/run-cinema2-crossvault-browser.mjs`; real audio
playback; frame rate on lower-end GPUs; Layout Lab. On 2026-12-23 the runner's `--views` pass timed out on its first
screenshot in software rendering; the same page drew at about 7 ms a frame with the GPU enabled.

Run `node scripts/run-cinema2-crossvault-browser.mjs --views` to regenerate the camera captures in
`artifacts/cinema2-crossvault/`.
