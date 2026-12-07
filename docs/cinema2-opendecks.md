# Cinema OPENDECKS preset

OPENDECKS (`drmvyz.cinema2.opendecks`) is a front-facing relief of the owner-supplied Open Decks logo on a near-black wall, with an LED dot grid and concentric LED rings behind it and a yellow USB stick below the logo that holds the user's typed text. The wall, the USB outline and the letters are lit by the music (see below); the scene has no Auto Performance and no authored choreography rules, so it carries no BPM Sync or Auto Performance toggle (it is tagged `reference` and `static`, which the catalog tests treat as exempt).

This is a different scene from the earlier CDJ-and-club "Open Decks" preset, which was removed.

## What it shows

The model is built from `scripts/cinema2-assets/sources/opendecks/Open_Decks_Master.svg`. Each of the SVG's colour layers is extruded at its own height, so the artwork reads as stacked, slightly raised pieces:

| Layer (part name) | SVG content | Front face height above the granite |
| --- | --- | ---: |
| `granite` | Backdrop plane with an embedded near-black granite texture | 0 |
| `dots` | Small LED discs on a 0.4 grid across the wall, continuing behind the USB | 0.012 |
| `usb` | Yellow USB outline below the logo, shaped after the supplied USB icon (`usb-svgrepo-com.svg`): a body with a 20-unit wall, a narrower plug with two windows on the left and a keyring eyelet on the right end | 0.50 |
| `text` | The typed letters, built at runtime inside the USB (the GLB holds a one-triangle stand-in) | 0.50 |
| `rings` | Five concentric rings (radius 5.2 to 13.2) of short LED arcs, 0.18 wide  | 0.012 |
| `outline` | Shared black outline and the transparent counters | 0.34 |
| `sunburst` | Yellow sunburst behind the O | 0.50 |
| `open` | OPEN lettering | 0.70 |
| `decks` | DECKS lettering | 0.70 |
| `cable` | Orange microphone plug and cable, in front of the O | 0.88 |
| `bulldog` | Yellow bulldog outline holding the N (line art on the black slab, so only just proud of it) | 0.46 |

World units: the artwork is 16 wide (1752 x 897 SVG units, aspect preserved). Every extruded edge has a 1 px chamfer so edges catch light; the chamfer is inset so the SVG silhouette is unchanged.

The black outline layer is one shape with its counters as holes, so the granite shows through them. Colour layers rise from the outline's front face.

## Lit background

The dots and rings are lit one LED at a time by the shared three-scene segment lighting (`Cinema2ThreeSegmentLighting`, the system CONDUIT uses). It is not Mainframe's own pattern engine, which is wired only into Mainframe's dedicated module; it is the closest reusable system, with the same kinds of programs: outward pulses, ring chases, left/right trades, breathing and relays between bands. Each dot and arc is one segment carrying `_SEGMENT` (ring band, angle, side, random) and `_GLOW_PHASE` (distance from the logo's centre, 0 to 1).

| Pattern | What the dots and rings do |
| --- | --- |
| Outward Pulse (default) | A ring of light runs outward from the logo on every beat. |
| Ring Chase | Comets circle each ring, neighbouring rings in opposite directions. |
| Split | The left and right halves trade on every beat (every bar when calm). |
| Pulse | Everything breathes with the beat and bass. |
| Core Discharge | Light charges inward, then fires outward. |
| Route Relay | Accents pass between bands of dots. |

With no track loaded the lighting free-runs at 120 BPM; with a track it follows the track's tempo and responds to its energy and drops. Controls: Auto Performance, Reactivity and BPM Sync (Master Controls), Pattern (Design, Lighting), Light Strength (Effects) and Light Color (Palette).

## Selective illumination and Audio Intelligence

The scene rests almost black and the music lights it:

- **Resting state.** The wall is near-black, the environment fill is low (`environmentIntensity` 0.1), the key spot rests at 0.08, and the dots and rings pass through a brightness curve (`segmentContrast` 2.6, an exponent on every segment's brightness) so a resting segment is close to black while a peak keeps its full light.
- **Key and rim lights** are choreographed light groups. The key swells on every downbeat, lifts through a build and with the song's intensity, and flares on a drop; the cool rim swells on the downbeat. Each rule is scaled by Reactivity.
- **The USB outline and its letters** take part twice: they are segment roles in the lighting (the outline is a `feed`, the letters the `core`, so they light as part of whichever pattern is running), and they stand forward on every kick and drop (`letterPop`, up to 80% taller; rules `opendecks-pop-kick` and `opendecks-pop-drop`).
- **Auto Performance** (default on) lets the music choose the pattern (a drop fires Core Discharge, a quiet or vocal passage uses Pulse, a build uses Outward Pulse, otherwise the patterns rotate every four bars; your Pattern applies when it is off) and moves the Design and Effects controls with the mood through the shared Mood Conductor. Reactivity is user-owned and never self-modulated. **BPM Sync** (default on) locks the patterns, the beat lighting and the text changes to the track's grid; off, they run at 120 BPM.

## Typed text (the USB)

Text and Font are Source inputs, so they appear in the left window's Source → Input like the other typed-text scenes (`metadata.sourceInput` is `text` and `font`; the host's Pause Before Updating Text applies unchanged). The default text is DVYDRM, up to 24 characters, in Anton or STAGELESS outlines (the shared bundled Monument font contours). The letters are extruded to the USB's height and fitted inside its window (`CINEMA2_OPENDECKS_TEXT_WINDOW`, which mirrors `usb` in the generator; a test keeps them equal).

**A change lands on a beat, never instantly.** With System Settings → Transitions → Animate text changes on, a typed change does this (`OpendecksTextSequencer`, driven only by the beat position):

1. The old letters retract one after another from the plug end. The retraction is timed to finish exactly on the next beat, and needs at least a quarter beat of run-up, so text typed just before a beat waits for the following one.
2. On that beat the new letters are built and replace the old ones.
3. They rise over the next three quarters of a beat.

Typing again while the old text is retracting changes over to the latest text on the same beat; typing while the new letters rise retracts them and changes over on the next beat. A Font change goes through the same sequence. The first text (preset load) and every change made with Animate text changes off appear at once.

The beat position (`OpendecksBeatPosition`) is the shared beat clock: locked to the track's grid while a track plays, otherwise free-running at the 120 BPM reference. The runtime reports a zero frame delta while the music is stopped or paused, so in that case the position keeps counting at 120 BPM from the wall clock (a beat every 500 ms) instead of waiting forever.

The USB is about 7 units long and 2.1 tall (the logo is 16 wide), so it is narrower than the OPEN DECKS lettering. Its proportions come from the icon (body 188 wide, plug 151 wide and 112 long, wall 20, eyelet radius 38/17 icon units; 0.0112 world units per icon unit); the body is stretched along its length to leave room for the text, so the text window is about 4.4 by 1.3 and longer names shrink to fit.

**Choreography and audio intelligence.** The USB outline (`feed`) and the letters (`core`) are lit by the same shared segment lighting as the dots and rings, with the same Pattern, Light Strength and Light Color controls. The outline carries 24 lit segments round the stick in four groups (plug, top, end, bottom), with energy entering at the plug and running to the eyelet end; the letters are one segment group each, left to right, with the same phase. Beats, downbeats, kicks, drops and the track's energy therefore drive all three at once.

## Lighting and camera

A raking key spot from the upper left casts each layer's shadow down and to the right (shadows need medium or high quality); a cool rim and a soft frontal fill keep the faces readable. The camera is an orbit camera aimed at the front of the relief (distance 18, aimed at the middle of the logo and USB together, heading 0, elevation 0) with a 16:9 minimum aspect, so the logo's width is kept on narrower Stages.

## Controls

| Group | Control | Behaviour |
| --- | --- | --- |
| Master Controls | Exposure | Overall brightness (0.1 to 3). |
| Design | Text, Font | The USB's typed text and its letter outlines (Source → Input). |
| Design | Camera Distance / Heading / Elevation | Orbit framing (6 to 40; plus or minus 35 degrees; plus or minus 35 degrees). |
| Design | Pattern | The background lighting program (see above). |
| Effects | Light Strength | Brightness of the dots and rings. |
| Effects | Contrast, Saturation | Shared finish grade. |
| Palette | Color Temperature, Color Tint, Light Color | Shared finish grade; the color of the lit dots and rings. |
| Performance | Quality | Shared render tier. |

## Regeneration

```sh
node scripts/cinema2-assets/generate-opendecks.mjs   # writes public/cinema2/models/opendecks.glb
npm run assets:build
npm run assets:check
node scripts/verify-cinema2-opendecks.mjs --artwork   # renders through the runtime; writes artifacts/ and the thumbnail
```

The generator is deterministic. It reads the SVG's closed `M`/`L`/`C`/`Z` contours, samples curves, simplifies them (0.22 SVG-unit tolerance), nests contours by the SVG's even-odd fill, and extrudes them. The granite is generated by the same script (a near-black gradient, soft mottling and sparse flecks, with its reflections held down so it reads like the matte surface of a black CDJ) and embedded as a JPEG. The model is quantised (`KHR_mesh_quantization`).

## Known limits of this pass

- The pattern engine is the shared segment lighting, not Mainframe's own six programs (Outward Bus, Inward Boot, Bank Alternator, Quadrant Relay, Radar Sweep, System Surge).
- The granite is a procedural approximation: it reads as dark speckled stone but has little of real granite's coarse grain. In the front render it measures about rgb(21-29) across most of the wall (the bulldog's black body is about rgb(36)), with a lighter upper edge near rgb(43) where the key light reaches it.
- The OPEN and DECKS lettering keeps the master's white (`#FDF8EC`, a very light cream). Its surface is matte (roughness 0.85, specular 0.15) with the albedo scaled to 0.5 and the key light at 1.0, so it reads as neutral white (about rgb 229-236 on the faces at the default Exposure) without the blue-white glare. The faces are near the top of the output range, so the albedo scale changes them little; lowering it far (0.2 gave about rgb 170-185) turns them warm grey rather than a dimmer white.
- The resting light levels were set from software-WebGL renders only. The music-lit state (key swell, patterns, pop) was not rendered; it is covered by unit tests and by the compiled choreography, not by a capture of a playing track. The `letterPop` scale of the USB outline is applied to the mesh's depth axis and was not compared visually.
- The resting wall brightness is carried by the key spot and the environment fill, so a very high Exposure lifts the wall as well.
- A change typed while the new letters are mid-rise, or a seek or resume that moves the beat position backwards, abandons the running change rather than waiting for a beat that has passed.
- Beat timing was proven with unit tests that step the real controller frame by frame. The browser render (software WebGL, roughly 0.8 s per screenshot) can show the swap and the rise but is too slow to resolve a beat.
- The thumbnail (`public/preset-artwork/drmvyz.cinema2.opendecks.webp`) is a capture of the front view, rendered with software WebGL.
