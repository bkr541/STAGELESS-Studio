# Cinema · CRYSTAL DUST

## Logo rotation and beat lighting

- **Logo Rotation** (default one turn per four bars) reads the shared beat clock, so it follows the track's tempo and beat grid with BPM Sync on, and a 96 BPM reference without it or with no track. **Beat Snap** surges the turn on each beat. The turn is measured from the camera, so the orbit does not change its visible rate. Pause holds it; Lock Off holds it; Reduced Motion halves the rate and removes the snap.
- **Outline** is a core line and halo drawn from offset back faces (`CrystalDustOutline.ts`); the user model is not modified. Looks: Chase (one lap per bar), Split (halves alternate each beat), Beat Pulse, or Sequence (changes every four bars; builds fill and chase, drops hit and widen the halo). Kick and snare add accents. Low quality drops the halo.
- **Light Choreography** makes the two rim lights trade beat hits in the Outline color.
- **Logo Transition** (default every four bars, plus drops) dissolves the logo along a wavy front with a hot edge into a glowing grid wireframe with sparks on the boundary, holds, and re-forms (3 + 2 + 3 beats), cycling through upward, sideways, downward and outward sweeps (`CrystalDustTransition.ts`). Transition Depth, Wireframe Glow, Edge Sparks and the Hologram color tune it. Off and Lock Off keep the logo solid; Reduced Motion halves the depth and stops spark drift. These are original shaders made to match reference screenshots; no third-party asset or code is included. The model's shadow stays whole during a dissolve.
- Limits: skinned and instanced meshes, models past 600,000 vertices and single-sided flat planes get no outline. A full turn shows the back of a flat logo.

## Authored specification · 2026-12-02

Phase 3 of the environment plan, with the user's requested floating embers. An intact user model, approximately 55% fit, sits inside thousands of platinum/frosted-silver crystal grains and a sparse warm ember population. The default shared logo retains its supplied material until the user selects a model. Dark neutral background; white key, silver rim and a slow directional glint light. No blue background wash, camera shake, gray overlay or model fragmentation.

World space: Y up, center (0,0,0), fixed 38° perspective lens, 7.5-unit shared orbit at constant low elevation. No bob, roll, lens pumping or audio-driven camera displacement. Particles occupy front, side, upper, lower and rear volumes, with perspective sizing, depth testing against the model, a bounds-based exclusion radius and a near-camera fade. Crystal glints follow light/view/facet alignment rather than uniform glowing dots. Embers rise with buoyancy/drag, curl in wind, fade at both lifecycle boundaries and cool from pale gold through orange to red. They are not a screen overlay.

Six programs: Drift (suspended grains), Circulation (build currents), Crosswind (diagonal flow), Radiance (dispersed drop), Ember Veil (more buoyant motion), Stillness (minimal movement). Verse is restrained drift; build intensifies circulating currents; drop expands the field and briefly strengthens directional lighting, followed by shared envelope decay. Vocal presence lowers particle radiance by up to 25% to favor the hero. No full-frame flashes. Shimmer is asynchronous and slow at default settings; Reduced suppresses sharp glints and slows movement, Lock Off holds particle and shimmer state. Pause and zero Movement freeze all particle animation. Manual edits remain previewable while held. Orbit and ember lifecycle velocities integrate continuously so changing musical strength or rise does not retime particle history.

Two GPU point batches with persistent seeded attributes, not thousands of JS objects. Quality caps: low 1,200 crystals/160 embers; medium 2,800/320; high 6,000/640. Default 2,800 crystals and 240 embers. Point sizes are bounded and foreground coverage is restrained. The shared Three bridge, HDR finish, camera authority, user-model slot, Music Synchronizer, Choreography and Mood Conductor remain the sole existing infrastructure. No second renderer, requestAnimationFrame loop, dependency or audio analyzer.

## Controls and authority

Master Controls: intensity, BPM Sync, Auto Performance, Music Reactivity and Motion Safety. Design: Pattern/Pattern Change/Trigger, camera permission/amount, model scale/yaw, crystal and ember counts, particle size, model clearance, Movement, Flow Speed, Circulation, Field Spread, Build Current, Burst Spread, Ember Rise, Wind and key/rim/glint lighting. Effects: Sparkle, Ember Glow, Reflection Strength, Depth Haze, optional shared Atmosphere, Bloom and Cinematic Finish. Palette: Background, Platinum, Frosted Silver, Cool White and Ember.

User-owned: model, palette, fit/yaw, minimum clearance, particle counts, reactivity and all hard-zero permissions. User base + shared intelligence: movement/flow/current/burst/rise/wind and lighting/finish. Auto Performance is off by default; when enabled, shared Mood drives are temporary and baseline-relative. Pattern changes use existing event scheduling and blending. Zero ember count or glow hides embers; zero sparkle removes the glint term; master zero hides the scene. Model geometry, maps and transforms remain intact and restore on detach.

| Property | Manual baseline | Audio / director response | Auto Performance | Edit behavior |
| --- | --- | --- | --- | --- |
| Model, fit/yaw, counts, clearance | Source and structural controls | None | Exempt | Shared inspector authority; original materials preserved |
| Camera | Permission and amount | Shared transport only; no shake | Shared coverage within permission | Permission zero always holds |
| Flow, current and dispersal | Movement, Flow Speed, Circulation, Build Current, Burst Spread | Build circulation; drop expansion; vocal readability | Momentum/energy/tension/peak multiply baseline | Locked while Auto Performance is on; hard zero remains authoritative |
| Embers | Count, Rise, Wind, Glow | Shared beat/time motion; no new analyzer | Shared bounded coverage | Same inspector lock; zero count/glow disables |
| Lighting and finish | Key/rim/glint/overhead, sparkle, reflection, haze, bloom/finish | Drop glint-lamp lift | Shock rim and peak bloom, plus shared bounded coverage | Same inspector lock; saved baseline is unchanged |
| Pattern scheduling | Pattern, Pattern Change, Trigger | Existing trigger events and section context | Shared Mood pattern policy and build/drop override | Same inspector lock; explicit selection works when manual |
| Palette | Five independent colors | None | None | Always editable |
| Playback authority | Intensity, safety, reactivity, BPM Sync, Auto Performance | Existing transport and synchronized beat clock | User permissions gate all drives | Auto Performance and BPM Sync remain editable |

## Supplied source analysis and provenance

Inspected `FarazShahid-glitterfx-v2.0.0-alpha.0-7-gb2d57d1.zip`, commit `b2d57d101f6f3417c75b3a461af1a69ee8500aa9`: README, architecture, WebGL particle renderer, glitter-shimmer/ember-storm GLSL, common behavior functions and ember CPU reference. Its renderer uses `depthTest: false`, screen-resolution placement and additive particles, so directly embedding it would repeat the overlay/depth problem. This implementation adapts its slow two-frequency shimmer, drag-limited buoyancy, turbulence and lifecycle fade into true 3D seeded shader motion, using Cinema's depth buffer and light/view-dependent crystal highlights. No package engine or second canvas is embedded.

The archive's LICENSE is the Unlicense (public-domain dedication, unrestricted adaptation, no warranty). The supplied archive remains in Downloads; inspected originals and visual evidence are ignored under `artifacts/crystal-dust/`. No external binary asset is needed. Authored shader adaptations are attributed in source.

## Acceptance

Reference catalog role pending artistic acceptance. Validate manifest/conventions, quality budgets, deterministic motion, exclusion, material preservation, pause/zero/lockoff, build/drop contrast, lifecycle disposal, actual GPU depth/rendering, orbit/aspect changes and shared intelligence baseline authority. Record results and genuine limitations here after implementation. Preset-card artwork remains outside this phase.

## Validation and handoff

- Ten focused preset tests and three targeted shared Auto Performance coverage checks pass. They cover compilation/authoring/catalog binding, programs, persistent GPU budgets, model replacement/material/transform restoration, exclusion uniforms, build/drop, pause/zero/lockoff/seek, velocity continuity, hard zeros, fog cleanup and baseline authority. The previously reported unrelated global coverage inventory mismatch was not rerun.
- Focused ESLint, production build and whitespace checks pass. The production build retains the existing large-chunk advisory.
- Actual Cinema GPU runtime checks pass: default model, two depth-tested populations, zero ember count, build/drop envelopes, programs, zero/pause/lockoff, extreme particle budget/size, steady camera radius/elevation, portrait resize, re-entry and complete resource disposal (zero active leases). Shader/console errors and failed modules: zero. Front and side renders were visually inspected. A follow-up GPU run was necessary after correcting velocity continuity; no further visual tuning was made afterward.
- Asset audit: zero policy violations. Standard development export dry run: 388.40 MiB uncompressed. Net addition: approximately 77 KiB of source, documentation and test harness code; runtime binary +0 bytes; test media +0 bytes. No originals removed, assets recompressed or package dependencies added. Temporary source inspection and render evidence remain ignored under `artifacts/crystal-dust/`.
- Remaining acceptance: the user's artistic review, account-backed library selection through the full Studio UI, and measured frame-rate performance on lower-end hardware. Embers use aggregate warm spill lighting rather than hundreds of shadow-casting lights. Crystal grains have shader facet/specular highlights rather than refractive solid geometry; they are intentionally tiny particles. Haze is restrained depth fog, not a volumetric cloud simulation. Preset-card artwork was not generated. Changes remain uncommitted.
