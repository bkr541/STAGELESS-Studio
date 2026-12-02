# Cinema 2.0 environment presets: phased plan

**Status (2026-12-02):** Phase 1 (ION FIELD) is implemented (see `docs/cinema2-ion-field.md`). Phase 4 (GRAVITY FIELD) and Phase 3 (CRYSTAL DUST, including floating embers) are implemented for visual review at the user's request (see `docs/cinema2-gravity-field.md` and `docs/cinema2-crystal-dust.md`). Phase 2 remains planned, not started.

Four new presets, each a **dark cinematic environment around the user's own 3D model**. Pressure Wave was dropped (it needs a screen-space pass and a visible backdrop to distort; it was the riskiest and is not wanted).

| Phase | Preset | Environment | Default palette | Cost (judgment, not measured) |
|---|---|---|---|---|
| 1 | **ION FIELD** | Thin electrical filaments, occasional arcs that light the model | Electric blue, ice white, deep black | Medium |
| 2 | **LIGHT CURRENT** | Luminous ribbons flowing through foreground and background | Deep teal, cyan, white | Low to medium |
| 3 | **CRYSTAL DUST** | Thousands of reflective particles with glints | Platinum, frosted silver, cool white | Low to medium |
| 4 | **GRAVITY FIELD** | Floating metal and obsidian fragments in orbit | Graphite, gunmetal, silver | Medium |

Order: Ion Field first because it establishes the ribbon rendering and lighting approach; Light Current next because it reuses Ion Field's ribbon rendering; Crystal Dust and Gravity Field last because they add new systems (particles, instancing).

## What every phase delivers

A standard Cinema 2.0 preset, the same shape as the four model previews:

- **The user's own 3D model.** The preset uses the shared user-model slot (the Model control in Source) and the 55% auto-fit, so any imported model works.
- **Standard preset requirements:** a manifest that passes the first-party authoring gate, an entry in the first-party catalog, Auto Performance (shared Mood drives) with its coverage exemptions, Choreography rules (kick, snare, drop, build) through the standard choreography rules, the standard Master Controls (Master Intensity, BPM Sync, Auto Performance, Reactive Strength), the Atmosphere group, and the palette group with the environment's colours as defaults.
- **A Motion Safety control** (Full, Reduced, Lock Off) because every environment moves light; any flashing element has a hard rate limit that does not depend on the setting, and is softer or off under Reduced and Lock Off.
- **Stage lighting that belongs to the environment.** Each preset owns its lighting rig: which colour each off-camera light uses, its direction and strength, how dense the fog is and how tight the light shafts are. The director's section lighting (intro, groove, build, pre-drop blackout, drop, breakdown, breakdown spotlight) drives it, so every environment gets the same musical structure with its own look.
- **Quality tiers.** Element counts and shader octaves step down at Medium and Low.
- **Verse, build and drop behaviour** as specified for the environment.
- **Tests, a doc page, and a render check** (at most two render passes per phase). Anything not checked is listed in the phase's hand-off.

## Standalone structure (decided 2026-12-02)

Each preset is self-contained, like LIL BOY and MONUMENT: its own module type, scene, performance (patterns, beat clock, Auto Performance), lighting rig, manifest, tests and doc page. There is no shared environment layer and the four effect previews (Dust, Hologram, Shatter, Slices) are unchanged.

- **Fit:** the model auto-fit is **55%** of the frame for every model preset (`CINEMA2_PREVIEW_FILL`), which leaves the environment room around the model.
- **Model:** the user's own model through the shared user-model slot (the Model control in Source); the shipped logo until they pick one.
- **Reuse:** the Monument manifest shape, the LIL BOY pattern and performance machinery, and the shared Three bridge. Ion Field's ribbon rendering may be copied into Light Current (Phase 2); extract it only if the duplication hurts.

## Phase 1: ION FIELD

- **Look:** a dark environment with thin electrical filaments travelling through the space around the logo; occasional arcs light its metal surfaces without overwhelming it.
- **Palette:** Electric blue (primary), ice white (secondary), pale ice cyan (accent), deep black background.
- **Stage lighting:** cold and hard. Ice-white key from above, electric-blue rim lights from behind left and right (strong, to edge the metal), a faint deep-blue underlight, an ice-white back rim that lifts on kicks. Thin fog so the filaments read.
- **Verse:** sparse filaments drift. **Build:** activity rises and the filaments converge toward the logo. **Drop:** a burst of arcs and a brightness spike on musical accents, filaments flare outward.
- **Construction:** animated filament ribbons computed on the GPU, a pooled set of jagged arc ribbons, two pooled point lights that follow the arcs, bloom from the preset's cinematic finish.
- **Safety:** at most 3 arcs in any rolling second (WCAG flash limit), a minimum gap between arcs, softer and rarer under Reduced, none under Lock Off.
- **Controls (Environment group):** Filament Density, Filament Speed, Arc Rate, Arc Intensity, Motion Safety. Atmosphere group as the other model presets.
- **Hand-off lists** anything not run.

## Phase 2: LIGHT CURRENT

- Smooth tapered ribbons that flow through the foreground and background and pass around the logo, with moving reflections across its surfaces.
- Palette: deep teal, cyan, white. Lighting: wide soft teal key with cyan side lights and a white sweep light.
- Verse: gentle, elongated streams. Build: streams multiply and speed up. Drop: large synchronized sweeps travel around the logo and past the camera.
- Starts from Ion Field's ribbon rendering. Foreground ribbons are depth-tested and capped in brightness so they never wash out the model.

## Phase 3: CRYSTAL DUST

- Thousands of small reflective particles at varying depths; they glint rather than glow.
- Palette: platinum, frosted silver, cool white. Lighting: a soft white key with a cool rim and a slow orbiting glint light.
- Verse: slow drifting particles. Build: they form circulating currents around the logo. Drop: particle bursts and synchronized directional lighting.
- GPU particle field with a light-direction sparkle term, since the scene's environment lighting is deliberately dark.
- User-requested extension: warm floating embers throughout the same depth-tested 3D environment, with buoyancy, turbulence and lifecycle cooling adapted from the supplied GlitterFX archive.

## Phase 4: GRAVITY FIELD

- Small metal and obsidian fragments floating in zero gravity, each with its own rotation, depth and orbit.
- Palette: graphite, gunmetal, silver. Lighting: low contrast graphite fill with silver edge lights so the fragments read.
- Verse: slowly rotating, suspended fragments. Build: they gravitate inward and accelerate. Drop: they disperse and return to orbit.
- Instanced low-poly geometry with procedural displacement. It must read differently from the Shatter preset: fragments orbit and return as an environment; they never break up the logo.

## Not in scope

- Pressure Wave (dropped).
- HAZE and EMBER, which the proposal listed as existing concepts; their presets are unchanged.
- Preset-card artwork images (`public/preset-artwork/`), which are generated by a script that captures the real renderer; a phase's hand-off says whether they were generated.
