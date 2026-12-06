# Cinema · CRYSTAL VAULT

Status: the user approved a freshly authored native 3D adaptation and the proposed behavior/authority scope on 2026-12-06. Implementation and validation are in progress; human visual acceptance remains the final gate.

## Reference and visual target

The user supplied `Futuristic_Crystal_Environment.blend` (Blender 4.2). The reference is Matteo Pascale's Futuristic Crystal Environment: https://www.blendkit.com/asset-gallery-detail/6514f733-7e17-4376-8e7b-bdd58893a5dd/. Its saved camera frames a large, irregular green crystal suspended inside a dark circular architectural vault with inward pillars, yellow emitter insets, cables, a stepped platform and reflective ground. The reference's silhouette, hierarchy, mineral surface, floor contact and restrained green/yellow lighting are mandatory. Subtle runtime motion and authored musical lighting are additions.

Source inspection and the rendered reference remain ignored under `artifacts/crystal-vault/`. Embedded scripts were disabled during inspection. The original stays in Downloads. Source SHA-256: `a68f448b8ad8c73b23e19e02b9080366e36669a58b43d54dbfb99b33a800cf35`.

## Geometry and camera contract

Construct original procedural mineral, arch, pillars, platform and cables from native geometry in the shared Three scene; no source vertices, textures, materials or node graphs are copied. No independent renderer or camera. Cinema coordinates are Y-up; proportions are independently authored from the reference composition. Keep the source camera relation: approximately [0.0014, 0.1767, 6.2365], looking toward [0, 1.6, 0]. The vault stands approximately three units high and the crystal remains suspended near [0, 1.6, -0.02]. Ground, stairs, cables and architecture stay stationary. Crystal motion pivots around its actual bound center; deformation is reversible from stored rest transforms.

The shared Camera Runtime owns a restrained frontal dolly/sway, never a full orbit behind the authored set. Camera Motion off holds the authored view; amount zero also holds it. Preserve vertical composition at narrow aspects with minAspect framing. Use real depth and opaque architecture; additive emission enhances rather than obscures the mineral surface. Far/near planes encompass the authored environment. Extreme controls must keep the crystal inside the opening and above the platform.

## Native pattern library

| ID | Label | Authored behavior |
|---|---|---|
| containment | Containment | Slow crystal precession and a balanced, steady containment glow. |
| circuit-chase | Circuit Chase | Emission travels around the vault segments while the core turns gently. |
| resonance | Resonance | Bounded crystal breathing and alternating inner-pillar light pulses. |
| split-poles | Split Poles | Opposing banks alternate; the suspended crystal sways between their fields. |
| spiral-charge | Spiral Charge | A rising angular light wave winds toward the core; the crystal lifts slightly. |
| core-release | Core Release | A short outward energy release and brighter facet highlights, resolving to containment. |

Pattern, Pattern Change and conditional Trigger use generic Design parameters. Trigger offers the exact eleven canonical Cinema options. The native controller consumes the shared Pattern Control Resolver. Manual selection is immediate and leaves saved Pattern Change on; stale or duplicate events cannot undo it. Auto Performance may temporarily use Spiral Charge in builds and Core Release on drops, then return to the maintained base pattern. Saved selections never change.

## Parameter-to-output and authority matrix

All numeric controls are clamped to their authored ranges. Shared live readouts show transient resolved values, and the generic Auto Performance lock applies without scene-specific UI.

| Property / control | Visible output | Audio / Director contribution | Auto Performance | Manual edit behavior |
|---|---|---|---|---|
| Master Intensity | Gates all geometry emission, lights and effects; zero is black | Bounded multiplicative impact | Mood silence reduces toward off | Locked while Auto Performance is on |
| Music Reactivity | Scales all musical contributions; zero removes them | Strength authority | Scales mood drives | Locked while Auto Performance is on |
| BPM Sync | Crystal and pattern evolution use the shared beat clock; off uses authored 120 BPM | No alternate detector | No override | Editable |
| Pattern / Pattern Change / Trigger | Six geometry/lighting programs and qualified transitions | Canonical shared event identities | Shared policy owns effective change/trigger; bounded build/drop override | Locked while Auto Performance is on; immediate selection when off |
| Movement / Speed | Bound and rate of the core's motion; zero freezes its pose | Energy and momentum add restrained movement | Momentum multiplies speed up to 1.3× baseline, in range | Locked while Auto Performance is on |
| Crystal Scale | Mineral hero size about its center | None | None | Locked while Auto Performance is on |
| Levitation | Bounded crystal vertical displacement | Builds compress and drops release the suspended pose | Build increases within the safe opening | Locked while Auto Performance is on |
| Core Glow | Mineral highlights and interior emission | Highs/kicks/drop accents | Energy multiplies up to 1.4× baseline | Locked while Auto Performance is on |
| Vault Glow | Independently addressed frame emitters | Beat/snare patterns, build pressure | Tension multiplies up to 1.3× baseline | Locked while Auto Performance is on |
| Key Light | Readable physical mineral/architecture surfaces | Vocal restraint | No override | Locked while Auto Performance is on |
| Camera Motion / Amount | Shared restrained frontal motion; off/zero remains off | None | No re-enable | Locked while Auto Performance is on |
| Haze / Bloom / Finish | Depth falloff, restrained highlight spread and contrast | Drop bloom envelope | Tension adds haze; peak adds bloom within range | Locked while Auto Performance is on |
| Background | Independent dark backdrop and fog color | None | No color override | Editable |
| Crystal | Independent mineral tint and core emission | Brightness only | No color override | Editable |
| Vault | Independent warm emitter color | Brightness only | No color override | Editable |
| Rim | Independent cool mineral/architecture rim lighting | Brightness only | No color override | Editable |
| Auto Performance | Enables the shared mood drives and temporary pattern direction | Shared Mood Conductor only | Toggle is authoritative | Editable |

## Musical response and timing

Audio Intelligence supplies facts. The Music Synchronizer supplies transport and canonical timing. Shared Choreography delivers continuous energy/bands/vocals/build/significance plus once-per-event kick/snare/drop/phrase envelopes through resolved module/effect targets. Visual Director contributes broad significance only. Creative Designer owns mood direction; the native Visual Animator owns scene motion and materials.

BPM Sync composes with the host sync permission: both must permit sync. Off uses the shared beat-clock utility at 120 BPM, preserving audio accents. Pause holds phase and envelopes, resume suppresses stale events, and seek/loop/track/context changes reset transient state. Idle has slow authored motion and restrained illumination; it invents no beats. Missing analysis falls back to transport timing without fabricating musical structure. Shared Mood silence quiets the automatic show and stops grid accents; drops are never silence-gated.

## Asset and acceptance gates

The source listing identifies a Royalty Free license, which is not in this repository's shipping allowlist. Blendkit's licensing FAQ permits game use when assets cannot easily be extracted: https://www.blendkit.com/docs/licenses/licensing-faq/. Cinema's ordinary public GLB files are directly accessible. The user chose an independently authored native adaptation. Only original geometry-generation code ships; the source and its render remain development references. No license allowlist exception or original asset redistribution is needed.

Required validation: source/runtime visual comparison, static camera and resize safety, every primary control at minimum/default/maximum, all patterns and palette roles, Sync on/off, motion frames, continuous/rhythmic/structural audio response, duplicate/stale trigger suppression, manual authority, temporary override restoration, shared mood differential/strength/silence, real Inspector lock/live-marker/no-layout-shift behavior, pause/seek/track/re-entry/disposal, focused unit tests, typecheck/lint, production build, GLB integrity/budgets, asset audit and development-export dry run. Human A/B approval remains the final acceptance gate.
