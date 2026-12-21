# AFTERSTREET (Cinema 2.0)

Preset `drmvyz.cinema2.afterstreet`, native module `afterstreet-native`. A night street between two apartment facades: a graffiti barrier carrying the typed lettering, the supplied chrome sculpture in front of a rolling shutter, seven moving display panels on a truss, sidewalks and street lamps.

Source files: `presets/Cinema2AfterstreetPreset.ts`, `modules/Cinema2AfterstreetNativeModule.ts` and `modules/afterstreet/` (`Domain` layout and lighting field, `Performance` audio state, `Scene`, `Text`, `MusicalAuthoring`, generated glyph outlines). The geometry builder and stone and metal maps are shared with THUNDER GOD.

## Typed text

**Source → Input**: one or two lines of up to 24 characters, default `AFTERSTREET`, drawn as extruded graffiti lettering on the barrier under the sculpture. The sculpture itself does not change. Letters shrink to fit; an empty line leaves the barrier bare. A change of words sprays on letter by letter when the transport allows text transitions.

Printable ASCII is supported. Curly quotes, long dashes, ellipses and accents are reduced to plain characters; anything else becomes `?`. The font and its drawn punctuation are described in [the font note](../assets/fonts/afterstreet/README.md).

## Patterns

| Pattern | Windows and lights | Panels |
|---|---|---|
| Street Pulse (default) | Each hit sends a front down the street | Band meters, snare alternates |
| Call and Response | Kick answers on the left, snare on the right | Left and right panels answer |
| Floor Climb | Floors fill over the bar or build | Rise in a staircase |
| Cross Town | One front per bar: left wall, panels, right wall | Lit as the front passes |
| Checker Shift | Alternating windows swap each beat | Alternating strips |
| Block Takeover | Alternating floors with downbeat accents, shutter lifts | Level banner |

Each new section moves the panels to the next formation (scatter, banner, arch, stairs); a drop forms the arch and raises the shutter.

**Pattern Change** is off by default. When on, the pattern advances only on a new event of the selected **Trigger** (the 11 shared options). A manual Pattern pick takes effect at once.

## Controls

| Control | Output |
|---|---|
| Auto Performance (off) | Mood drives, automatic pattern cadence and, when enabled in System Settings, arrangement choreography |
| Master Intensity (.75) | Every emitter and practical light |
| BPM Sync (on), Music Reactivity (.65) | Beat clock; strength of band, rhythm and structural signals |
| Camera View (Design > Camera) | Street Level (the reference framing), Street Approach, Lateral Track, Upward Reveal, Tag Close |
| Camera Movement (.65), Zoom on Kick (off) | Shared camera rig |
| Wave Speed (1) | How fast a hit travels |
| Window Lighting (1), Warm Windows (.55) | Musical window light; steady apartment light |
| Panel Lighting (1), Panel Travel (.7) | Strip brightness; panel movement |
| Neon Accents (1), Shutter Lift (.6) | Ledges, road edges, barrier bars and colored light; shutter travel |
| Sculpture Motion (.4), Text Size (1), Text Glow (.8) | Sculpture float; lettering |
| Bloom (.24), Haze (.2), Cinematic Finish (.35) | Effects |

Palette: Blue Light, Pink Light, Warm Window, Tag Paint, Night Sky. There is no Motion Safety control.

## Musical behavior

Kick and snare launch the travelling fronts (the beat clock stands in when a track has no rhythm facts). Bass, mids, highs and energy feed the panel meters; vocal presence dims the street lamps slightly; loaded-file notes, when available, hold a window column for the length of the note. Arrangement choreography binds panels, six facade zones per side, road edges, the shutter and a bounded camera intent, following [Cinema arrangement choreography](cinema2-arrangement-choreography.md).

No source or stopped playback leaves a dim street with warm windows. Pause holds the pose. Seek and track change reset event and motion state.

## Sculpture and budgets

`crux 3d graffiti` by danieltokyschott, CC BY 4.0, listed in `public/cinema2/attributions.json`. `scripts/cinema2-assets/prepare-afterstreet-graffiti.mjs` removes its never-visible emissive map, recompresses geometry and textures losslessly and writes one file for all quality tiers (5.05 MB, 39,572 triangles).

The installer asset budget is essentially full after this asset (about 0.04 MB left of 276 MB).

## Against the reference

The hero view matches the supplied composition. Differences:

- The reference hero shows the sculpture mirrored, as seen from behind. Here it faces front and reads `CRUX`.
- The facades are darker and less washed with blue and pink, and the road is lighter and less glossy.
- The barrier carries the typed lettering, which the reference does not have.

## Verification

- `npx vitest run src/components/vyzualz/cinema2/__tests__/Cinema2AfterstreetPreset.test.ts`
- `npx vite --port 5189 --strictPort` then `node scripts/run-cinema2-afterstreet-browser.mjs` (headless Chromium, synthetic music; output in ignored `artifacts/afterstreet/`)

Not run: listening review with real tracks, review inside the application UI (including typing in Source → Input), the spray-on text change in motion, drop and section choreography in a render, low-quality tier render, frame-rate and memory profiling, other GPUs and browsers, long-session soak, and owner visual approval.
