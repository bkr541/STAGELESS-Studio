# TRUNK RATTLE — native Cinema 2.0 reference preset

## Visual and ownership specification

A front-facing, tightly packed asymmetric industrial speaker wall inspired by the supplied concept: dominant lower-right subwoofer, offset center-left woofer, cropped perimeter drivers, small tweeters, corrugated concave cones with dust caps, metallic guards, fasteners, warm orange LEDs and routed hoses. Twelve independently mounted drivers, 96 separately addressable ring segments and twelve cable routes are procedural native Three geometry, not an image plane or an asset-specific renderer. The wall extends beyond the viewport. No external asset or new dependency; no reference screenshot shipped. Artwork uses the existing native capture fallback. The catalog role is `reference` until real-canvas human visual approval.

Cinema 2.0 retains ownership of shared audio intelligence, transport, beat clock, Visual Director, mood conductor, choreography, parameter state, camera, effects, render graph and output. The native module owns the wall mesh, local light budget, pattern spatial functions and driver poses only. The shared bridge owns WebGL context, camera matrices, HDR and disposal. Existing presets and the shared engine are unchanged.

## Dark industrial reference refinement

The revised frontal composition uses deeper matte woven diaphragms, low-profile dust caps, separate rubber surrounds, dark recessed collars, bevelled gunmetal armor and socket fasteners. Unequal LED arcs sit inside dark pockets; grille banks and junction indicators share the existing chassis warning channels. The repeating background tiles are replaced by recessed trusses and machinery. Paired/tripled braided hoses and compression collars pass through visible inter-driver gaps. Two deterministic 128 × 128 relief textures are generated once, mipmapped, shared and disposed with the scene. No asset files or external dependencies were added.

The shared lighting manifest now uses lower fill and shorter warm spill; the existing Reflection slider scales the shared environment into a darker material range. Local lighting remains limited to 2/4/6 active lights by quality. Emission is calibrated for narrow HDR highlights and remains driven by the existing eight patterns, audio channels and mood controls. Static repeated meshes are instanced within their moving parent; the diaphragms remain independently movable. The authored palette, parameter identifiers, preset revision, camera rigs, transport and Auto Performance behavior are unchanged. This applies the visual refinement without requiring a saved-state migration.

Regression coverage inspects the actual Three geometry/material tree, per-bank emission, light budgets and texture disposal. Production-canvas comparison against the supplied artwork is still required; the refinement was not approved as pixel-identical.

## Inspector and authority

| Group | Controls and visible output | Authority |
|---|---|---|
| Master Controls | Intensity (emission/spill), Music Reactivity (musical signal strength), BPM Sync (shared clock), Motion Safety (physical excursion and camera), Auto Performance, shared Quality | User-owned authorization; intensity receives shared mood scaling |
| Design / Pattern | Pattern, Pattern Change, Trigger | Manual establishes base; effective Trigger advances it; Auto Performance may temporarily substitute charge/detonation; base resumes. The saved values are never written by automation. |
| Design / Camera | Camera Mode (wide, approach, inspection, fixed), Camera Motion, Amount, Speed | Shared camera permission, limits and path; no native camera |
| Design / Speaker Drivers | Woofer Excursion, Tweeter Excursion, Chassis Rattle, Animation Rate | User baseline plus music / mood; separate cone frequency channels |
| Design / Signal Routing | Cable Flow, Ring Chase | Independent beat-phase travel speeds |
| Effects / Lighting | Chassis, Ring, Cable, Selective Illumination, Flash Accents, Reflection | Independent emission and local spill; flash is a user safety limit, reflection is shared environment strength |
| Effects / Finish | Bloom, Atmosphere, Cinematic Finish | Existing output effects |
| Palette | Background, Chassis Metal, Ring Energy, Cable Energy, Warning Accents, Cone Tint | Independent user color roles |

The shared Inspector supplies Design/Source/Output, locks Design and Effects during Auto Performance, and shows effective pattern policy without changing saved settings. Pattern Change defaults off, Trigger defaults Every 4 Bars and is visible only when saved Pattern Change is on. All eleven canonical options are reused. Auto Performance is off by default. BPM Sync uses `Cinema2BeatClock` with a 120 BPM free-run fallback; music event identities use the canonical shared resolver, not local detectors. Manual reselect is immediate, fresh events only; pause holds the scene, a source/seek/context change clears transient state. No pattern advancement occurs during no-source idle.

## Pattern library

| Pattern | Spatial choreography |
|---|---|
| Pressure Chamber | Radial pressure pulses and staggered ring glow |
| Crosswall Sweep | Horizontal chase across asymmetric drivers |
| Cable Relay | Sequential inter-driver paths and LED segments |
| Bank Alternator | Alternating driver banks on musical phase |
| Bass Charge | Slow radial buildup with cable acceleration |
| Ring Vortex | Angular travel around perimeter segments |
| Trunk Detonation | Outward impact wave, larger driver response, drop accents |
| Afterglow | Restrained slow breathing and dimmed routing |

Pattern transitions crossfade over 400 ms, including interrupted transitions. Explicit manual edits apply immediately. During authorized musical builds and drops, the shared Auto Performance chooser can temporarily select Bass Charge and Trunk Detonation (8-beat drop hold). The underlying shared pattern controller continues advancing as authorized.

## Audio and mood map

| Shared source | Visible response |
|---|---|
| Sub, bass, kick, impact | Large diaphragm excursion and chassis vibration |
| High, air, snare | Small driver excursion and high-frequency ring accent |
| Mid, vocal | Mechanical warning lamps |
| Overall energy | Cable route emission |
| Beat/downbeat | Ring accents |
| Bar/phrase/section | Warning-bank punctuation |
| Director build | Charge lighting and shared camera approach |
| Drop | Expanding ring/cable impact front and shared camera recoil |

Shared mood drives multiply user baselines: woofer `.70 × 1.35` momentum; tweeter `.85 × 1.15` tension; chassis `.65 × 1.25` complexity; cable flow `.78 × 1.25` build; ring chase `.55 × 1.40` activity; chassis light `.68 × 1.40` peak; cable light `.82 × 1.35` shock; local light `.78 × 1.25` energy; bloom `.32 × 1.25` peak; atmosphere `.12 × 1.40` tension; intensity `.78 × .25` silence. Each multiplier is weighted by the shared mood strength and constrained by the parameter/target bounds. The catalog's shared Auto Coverage handles uncovered eligible controls. Mood pattern choice is delegated to the shared resolver and chooser.

## Validation / outstanding acceptance

Included focused regression tests cover compiled manifest, catalog registration, four groups, all trigger options, eight spatial patterns, frequency separation, bounded motion, manual edits, pause, source reset and shared mood immutability. Standalone execution of the repository compiler, authoring validator and shared music fixture passed; full Vitest, typecheck, production build, WebGL captures, resize/seek visual QA, real inspector live display and asset audit still require an installed project environment. No npm dependencies could be fetched in the patch-generation environment. Do not promote the reference to keeper until these checks and human visual comparison are complete. Net new runtime asset storage: 0 bytes; code/tests/docs only. No legacy port or migration is needed.
