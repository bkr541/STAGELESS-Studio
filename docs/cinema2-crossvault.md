# CROSSVAULT

Native Cinema scene, `drmvyz.cinema2.crossvault`. The user's spelling and fixed,
front-etched centerpiece supersede CROSSVAULT and the freely presented model in
the supplied brief. The three EXOSHELL PNGs are visual references only; none ship.

## Visual and implementation specification

World coordinates: X right, Y up, +Z toward the audience. Enclosed chamber:
walls X ±6.6, floor Y −4.2, ceiling Y 4.8, rear Z −15, front Z 15. Four
diagonal telescopic arms connect fixed outer trunnions to independent beveled
armor carriers. Two lateral retaining jaws connect to the stationary central
plate. Floor guides, recessed wall slits, ceiling coffers and nested rear diamond
frames establish foreground, midground and background. Coated armor, machined
trim, dark recesses and brushed deck have distinct PBR roughness/metalness.
Cyan architecture, magenta mechanisms and cool white service lights match the
references. Fixtures have bounded local illumination in addition to emission.

The shared Three.js bridge owns the renderer, camera, HDR target, environment,
shadow rig and output. Scene-local geometry/materials/instance buffers and a
cached front-depth texture belong to this module. There is no additional renderer
or animation loop. Static details are instanced; four mechanism groups articulate
independently. The bridge's supported `prepareRender` hook captures the selected
model with its existing renderer only when model content or manual fit changes.
That depth/silhouette map becomes a negative bump and darkened recess in the
center plate's PBR surface. This is a surface etching approximation, not a CSG
cut. The original model is hidden, never animated, and never recolored in storage.
Its +Z front is captured with actual transformed bounds and uniform XY fit; wide,
tall, deep and multi-mesh sources retain front proportions. The plate and etching
stay stationary through every pattern, audio event and automatic performance.

## Ownership and authority

| Property | Authority | Manual / automation behavior |
| --- | --- | --- |
| Pinned source and version | User | Standard Source selector, cache, authorization, fallback and stale-request protection |
| Model visibility, etching scale/X/Y/depth | User | No automatic drives, source asset unchanged; Design rows locked while Auto Performance is on |
| Palette (six roles) | User | Always editable; never automated |
| Auto Performance, BPM Sync | User | Always editable, persisted |
| Camera Motion, Motion Safety | User permission | Hard gates on all camera/mechanical movement |
| Saved Pattern / Pattern Change / Trigger | User | Shared controller advances runtime base only; no persistent writes |
| Articulation, deployment, jaws, frame travel, fixture coverage, rates | User base + modulation | Bounded resolved module targets; locked while Auto Performance is on |
| Bloom, atmosphere, finish, reflection, spill, shadow | User base + modulation | Native effect/light targets; zero remains off for multiplicative drives |
| Temporary events, pattern override, effective trigger | Intelligence | Shared event identity, conductor policy and temporary pattern helper; reset at discontinuities |

Music Input and Audio Intelligence are shared. Music Synchronizer supplies the
transport/beat clock. Creative Designer's Visual Director supplies build/impact,
Mood Conductor supplies mood and effective trigger policy, native choreography
resolves bounded targets. Visual Animator consumes those values without writing
parameter state. Source and Output retain the standard Cinema surfaces.

## Parameters and visible consumers

All IDs are `crossvault-<key>`, except the shared quality control. All scene
parameters persist per preset and reset to authored defaults. No special
visibility except Trigger (saved Pattern Change = true) and the hidden Source
model binding. Boolean and enum choices are discrete; numeric step is .01 unless
specified. Numeric manual fit controls are explicitly exempt from auto coverage.

| Parent / subgroup | Key / label | Type, default, range | Runtime output |
| --- | --- | --- | --- |
| Master Controls / Playback | auto-performance / Auto Performance | bool false | Mood drives, effective pattern policy, shared Inspector lock |
| Master Controls / Playback | bpm-sync / BPM Sync | bool true | Shared mechanical and lighting clock; camera tempo |
| Master Controls / Playback | intensity / Master Intensity | float .75, 0–1 | Lighting and response gain |
| Master Controls / Playback | reactivity / Music Reactivity | float .70, 0–1 | All musical modulation strength |
| Master Controls / Playback | motion-amount / Motion Amount | float .55, 0–1 | Mechanical pattern/audio amplitude |
| Master Controls / Playback | motion-safety / Motion Safety | full, reduced, lockoff; full | Full / 35% / zero movement |
| Design / Pattern | pattern / Pattern | enum docked, eight choices below | Native mechanism program |
| Design / Pattern | pattern-change / Pattern Change | bool false | Fresh-event progression |
| Design / Pattern | trigger / Trigger | enum bar4, canonical eleven | Shared event identity |
| Design / Mechanics | arm-articulation / Arm Articulation | float .45, 0–1 | Telescopic elbow bias |
| Design / Mechanics | armor-deployment / Armor Deployment | float .35, 0–1 | Outward carrier travel |
| Design / Mechanics | armor-articulation / Armor Articulation | float .30, 0–1 | Armor hinge tilt |
| Design / Mechanics | jaw-opening / Jaw Opening | float .25, 0–1 | Retaining jaw extension |
| Design / Mechanics | motion-rate / Mechanical Motion Rate | float 1, .25–2 | Integrated mechanical phase |
| Design / Mechanics | shell-clearance / Shell Clearance | float .25, .12–.5 | Extra outward carrier margin, user owned |
| Design / Mechanics | rear-travel / Rear Frame Travel | float .35, 0–1 | Nested frame depth travel |
| Design / Lighting | relay-rate / Lighting Sequence Rate | float 1, .25–2 | Independent fixture propagation |
| Design / Lighting | coverage / Fixture Coverage | float .8, 0–1 | Spatially distributed fixture occupancy |
| Design / Centerpiece | model-visible / Model Visible | bool true | Etching visibility; plate remains |
| Design / Centerpiece | model-scale / Model Scale | float 1, .5–1 | Uniform front fit |
| Design / Centerpiece | model-x, model-y / Model X/Y Offset | float 0, −.12–.12 | Fit-window placement |
| Design / Centerpiece | etch-depth / Etching Depth | float .045, 0–.09, .001 | Negative surface relief |
| Design / Centerpiece | hero-emission / Centerpiece Illumination | float .65, 0–1 | Neutral plate reveal light |
| Design / Camera | camera-motion / Camera Motion | bool true | Hard camera motion permission |
| Design / Camera | camera-amount / Camera Amount | float .35, 0–1 | Shared bounded drift and musical accents |
| Design / Camera | camera-heading / Camera Heading | float 0, −18–18, 1 | Shared orbit base heading |
| Design / Camera | camera-elevation / Camera Elevation | float 2, −10–15, 1 | Front / low / elevated perspectives |
| Effects / Finish | bloom / Bloom | float .22, 0–1 | Native HDR bloom |
| Effects / Finish | atmosphere / Atmosphere | float .06, 0–1 | Native depth atmosphere |
| Effects / Finish | finish / Cinematic Finish | float .2, 0–1 | Native grading |
| Effects / Lighting | reflection / Reflection Strength | float .5, 0–1 | PBR environment intensity |
| Effects / Lighting | shadow / Shadow Strength | float .55, 0–1 | Shared shadow-casting key |
| Effects / Lighting | spill / Light Spill | float .65, 0–1 | Local architectural/mechanical light families |
| Palette / Colors | background | color #101827 | Environment and dark chamber recesses |
| Palette / Colors | armor | color #354257 | Coated arm/armor panels |
| Palette / Colors | trim | color #758799 | Bearings, plate borders, machined details |
| Palette / Colors | primary | color #45DBFF | Architecture, floor guides, cyan illumination |
| Palette / Colors | secondary | color #FF3876 | Arms/jaws and magenta illumination |
| Palette / Colors | service | color #BEDAFF | Ceiling/wall service fixtures and illumination |

## Pattern and timing specification

| Pattern | Physical / lighting program |
| --- | --- |
| Docked | Balanced X, restrained breathing, local bass/kick accents |
| Crossfire | Opposite diagonal pairs alternate, kick/snare split |
| Relay | Sequential four-carrier strokes and traveling packets |
| Compression | Inward tension, jaw tightening, concentrated illumination |
| Breakout | Outward deployment, jaw release, center-to-edge light wave |
| Counterphase | Upper/lower opposition; vocal restraint |
| Throat | Rear diamond travel dominates; arms remain composed |
| Service | Slow staggered hinge inspection, ceiling/wall scanning |

Pattern Change OFF holds the manual selection. ON uses the existing eleven
Afterhours triggers, fresh-event identities, duplicate suppression and shuffled
non-repeating cycle. Manual edits take effect immediately and suppress the
already-active event without disabling Pattern Change. Shared automatic build
Compression and drop Breakout overrides restore the underlying progressed base.
Mood options are calm Docked/Service/Throat, driving Crossfire/Relay, tense
Compression/Counterphase, peak Breakout/Crossfire. No local mood or beat detector.

BPM Sync uses `Cinema2BeatClock` and the host BPM Sync permission for mechanics
and fixtures; OFF runs those domains at an authored 90 BPM while band/event
response continues. The shared camera has its own authored 120 BPM reference.
Mechanical phase and fixture routing integrate separately at their rates. Pause freezes phase, seeks/loops,
track/analysis/source changes reset volatile state and prime event suppression.
Idle uses restrained free motion, never fabricated musical events.

## Audio and mood drive map

Sub/bass control mechanical compression and arm range; mid controls armor and
rear-frame activity; high/air control independent fixture detail. Overall energy
scales performance, vocals restrain movement. Kicks accent one diagonal pair,
snares the opposite pair; downbeats coordinate architectural accents; phrases
develop the rear throat. Director build compresses; drop/impact releases. Band
inputs smooth 100–220 ms. Event attack/hold/release: kick .03/.025/.24 s,
snare .02/.02/.18 s, downbeat .055/.05/.38 s, phrase .15/.1/.8 s,
drop .17/.1/1.23 s. Rhythmic rules use not-silent; drops do not.

Authored mood drives: deployment +.22 shock, articulation +.12 energy, motion
rate ×1.3 momentum, rear travel +.18 tension, coverage ×1.2 brightness,
bloom ×1.4 peak, spill ×1.3 activity, intensity −.6 silence. Shared automatic
coverage supplies remaining eligible numeric targets. Fit/etch controls and
camera base heading/elevation are exempt; motion/camera permissions stay hard.
All resolved values clamp to their declared ranges and never persist.

## Camera, resources and acceptance

Shared perspective orbit about [0,0,0], radius 17.8, 38° FOV, minAspect 16:9.
Heading ±18°, elevation −10°…15°, bounded drift behind Z 15 and inside the
chamber. The plate cannot move; mechanics remain outside its fixed clearance
volume at all settings. Narrow output fits the authored width. Shadow maps and
light count are bounded. No reference image assets or new dependencies ship.

Use the standard Source user-model parameter, `config.userModel`, parameter
binding, `Cinema2UserModelSlot`, default STAGELESS model lease and bridge detach
callbacks. Projection clones borrow cached geometry, own no cached materials,
and dispose only local target/material resources. Late loads cannot attach after
disposal. Re-entry constructs a fresh performance controller and etch cache.

Validation results, captures and known limits are recorded below after execution.
Human visual acceptance remains outstanding until the owner reviews the native
captures. Do not classify the scene as a finished keeper before that acceptance.

## Implementation and validation record — 2026-12-21

Native code is registered as a discoverable **reference** scene pending human
acceptance. No shared Inspector, renderer, audio analyzer or model library was
changed. The only shared changes register the scene/module and exempt manual fit
and camera base controls from automatic numeric coverage.

Executed checks:

- 50 distinct focused tests passed: six scene/compiler/persistence/geometry and
  motion-authority tests, 16 shared model runtime tests and 28 shared pattern
  Auto Performance tests. The six scene tests passed on the final native code.
- `npm run build` passed after the final runtime changes. Vite reports the
  repository's large-chunk advisory; no build error.
- Focused ESLint passed for the new native code, manifest, tests and harness.
- `npm run audit:assets -- --check` passed: zero policy violations. Existing
  duplicate candidates were retained. Runtime binary assets: **+0 bytes**;
  binary test fixtures: **+0 bytes**. Implementation, tests and documentation add
  approximately 100 KiB of text. The references remain outside the repository.
- Actual native browser captures use `Cinema2Runtime`, the production registry,
  shared Three.js bridge (Three.js 0.186.1), render graph and native effects.
  Front, low three-quarter and elevated-oblique views are 1600 × 900; focused
  control/pattern/music captures use 800 × 450. Musical publications are staged
  deterministic test fixtures at 10 Hz, not an FPS measurement or live audio.
- Visual refinements corrected occluded floor guides, added mounting linkages,
  separated ceiling coffers, improved practical light color, strengthened the
  eight pattern programs, made Rear Frame Travel meaningful in every pattern,
  connected Background to the enclosed wall materials, and prevented resolved
  automatic controls from moving mechanics under Lock Off.
- Browser validation passed in focused phases: eight pattern captures;
  wide/tall/deep models, rapid replacement and failure fallback; twenty scalar
  controls at minimum/maximum; all six palette roles (Background rechecked after
  its binding fix); staged continuous/rhythmic/build/drop response; Camera Motion
  OFF; fresh Trigger advancement and duplicate suppression; manual Pattern
  selection with Pattern Change preserved; automatic policy/live markers and
  unchanged Inspector slider-row heights; Reset Parameters lock; editable BPM
  Sync; Sync ON/OFF and independent rate consumers; resize; pause/seek; persisted
  re-entry. Final cleanup reported zero active leases, surfaces, allocations and
  estimated engine-owned GPU bytes, with no browser console errors.

Reproduce: `node scripts/run-cinema2-crossvault-browser.mjs`. `--views` captures
only the three default reference perspectives. `--resume` runs focused acceptance
without repeating those expensive full-resolution views. `--draft` retains an
internal construction capture. `--tail` and `--finish`, together with `--resume`,
continue later checks after an earlier phase has passed. They do not claim to
rerun skipped phases. All PNGs, stage previews, review contact sheets
and the machine-readable browser report belong in ignored
`artifacts/cinema2-crossvault/`.

New files:

- `presets/Cinema2CrossvaultPreset.ts`
- `modules/Cinema2CrossvaultNativeModule.ts`
- `modules/crossvault/CrossvaultGeometry.ts`
- `modules/crossvault/CrossvaultScene.ts`
- `modules/crossvault/CrossvaultEtching.ts`
- `modules/crossvault/CrossvaultPerformance.ts`
- `__tests__/Cinema2CrossvaultPreset.test.ts`
- `src/test/browser/Cinema2CrossvaultBrowserHarness.ts`
- `src/test/browser/cinema2-crossvault.html`
- `scripts/run-cinema2-crossvault-browser.mjs`
- This specification.

The first seven paths above are relative to
`src/components/vyzualz/cinema2/`. Modified shared files are
`modules/Cinema2ModuleRegistry.ts`, `presets/Cinema2FirstPartyPresetCatalog.ts`
and `presets/Cinema2AutoCoverageExemptions.ts` under that same directory.

Known limits / outstanding acceptance:

- Human reference-fidelity and musical-quality acceptance is outstanding.
- Etching uses front-depth PBR bump relief and recess shading, not a Boolean
  geometry cut. Front means the imported asset's authored +Z view. There is no
  automatic semantic detection of an arbitrary artifact's intended front.
- Browser source replacements use a test-only cache lease fixture through the
  real pinned binding, slot, bridge and etching. A signed-in account's private
  model library, network authorization and upload workflow were not exercised.
  The shipped default model uses the actual native GLB asset loader.
- Hardware-specific GPU throughput, long-duration playback, explicit context
  loss/recovery, exhaustive control combinations and every diagnostic
  normal/depth/material-isolation pass were not validated. No FPS or completed
  production visual-approval claim is made.
- Changes are uncommitted; unrelated pre-existing working-tree edits are retained.
