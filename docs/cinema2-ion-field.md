# Cinema 2.0 · ION FIELD

Phase 1 of `docs/cinema2-environment-presets-plan.md`. A standalone preset: the user's 3D model (the shipped logo until they pick one in Source) in a dark field of thin electrical filaments, with arcs that strike the model and light its metal.

## Where it lives
- Manifest: `presets/Cinema2IonFieldPreset.ts` (catalog entry in `Cinema2FirstPartyPresetCatalog.ts`, Auto Performance exemptions in `Cinema2AutoCoverageExemptions.ts` under `ion-field`).
- Module: `modules/Cinema2IonFieldNativeModule.ts` (registered in `Cinema2ModuleRegistry.ts`).
- `modules/ionField/`: `IonFieldDomain` (palette, camera, 55% fit), `IonFieldPatterns` (Drift, Convergence, Storm Front, Strike, Cascade, Stillness), `IonFieldPerformance` (beat clock, patterns, musical channels), `IonFieldScene` (fog and light shafts, filaments, arcs, stage lighting), `IonArcScheduler` (when arcs fire).
- Tests: `__tests__/Cinema2IonFieldPreset.test.ts`. Render check: `node scripts/run-cinema2-ion-field-browser.mjs` (captures in ignored `artifacts/ion-field/`).

## Look and behaviour
- Palette defaults: Electric Blue, Ice White, Arc Core (pale cyan), deep black background; all editable.
- Verse: sparse filaments drift. Build: the filaments converge toward the model and the stage dims into a blackout just before the drop. Drop: the lights return at full power, filaments flare outward, a burst of arcs and a shock ring.
- Stage lighting (five off-camera directional lights, driven by pattern and music): ice-white key from above, electric-blue rims from behind left and right, ice-white back rim that lifts on kicks, faint blue underlight. The same levels drive the light shafts in the fog.
- Controls: Auto Performance, BPM Sync, Master Intensity, Music Reactivity, Motion Safety; Pattern; Camera; Model Scale/Yaw/Motion; Filament Density/Speed, Arc Rate/Intensity; Fog, Key, Rim and Underlight; Bloom, Atmosphere, Reflection, Finish; palette.

## Flash safety
At most 3 arcs in any rolling second, with a minimum gap between arcs, in every setting. Reduced Motion allows 1 per second at half power with a slower fade; Lock Off shows none. Filament pulses are continuous, not strobing. Covered by the scheduler tests (30 s of constant maximum stimulation).

## Quality tiers
Lightning ribbons 12 / 20 / 32 (low / medium / high), fog noise octaves 3 / 4 / 5, one arc slot on Low.

## Not done
Preset-card artwork (`public/preset-artwork/`) is not generated. The render check was one pass at high quality; Medium/Low and a user-imported model (other than the shipped logo) were not rendered.

## Thunderstorm revision (2026-12-02)

Revision 2 replaces smooth filament paths with angular, multi-scale lightning channels, grouped into trunks and offshoots. Triggered bolts have a 65-point midpoint-displaced trunk and four 16-point branches, an HDR core and blue edge. Strike endpoints raycast against the fitted model when possible, with a bounding-region fallback if no surface is intersected. The existing scheduler retains its three-strikes-per-second limit, Reduced behavior, Lock Off and shared musical authority.

The existing dark backdrop is retained with higher-frequency cloud structure. A new `IonStormClouds` scene component supplies 36 / 24 / 14 depth-tested cloud volumes (high / medium / low), distributed around and in front of/behind the model. Each camera-facing volume integrates eight density samples through a soft envelope; five further density samples estimate self-shadowing. Volumes sort back-to-front from the actual resolved camera position. These are bounded volumetric impostors, rather than a full scene volume ray tracer. Foreground clouds attenuate the logo and lightning; background clouds are occluded by opaque model surfaces.

Strike point lights illuminate the model, while the same strike position/envelope illuminates nearby clouds with bounded spatial falloff. The cloud density field is also sampled along an authored light direction to attenuate standard/physical PBR direct and environment lighting on the model. Texture, normal, roughness and other material maps remain attached. Material callbacks and cache keys restore on detach/disposal. Cloud shadows are a sampled transmittance approximation, not renderer shadow maps or exact multiple scattering. Custom ShaderMaterial/unlit rendering and independently emissive surfaces are not guaranteed to reproduce the reference lighting. The supplied example's faceted diamond material is not substituted for the user's chosen surface.

The shared camera now uses an orbit rig at radius 5.8, authored angular velocity 12 degrees/second, and safety bounds allowing both signs of X/Z. Camera Motion, Motion Safety, shared transport and tempo retain authority. Orbit captures verify front, side and rear views; Camera Motion off holds the camera. Reflections and ambient illumination are reduced for the dark environment. Six pattern IDs and all source/model selection behavior remain intact.

Focused validation: nine tests pass, covering manifest compilation/registration, camera orbit bounds, model fit, pattern distinctions, flash limits, quality tiers, cloud front/back placement, material texture preservation and callback restoration/disposal. The real GPU workflow is `node scripts/run-cinema2-ion-field-browser.mjs`; evidence is ignored under `artifacts/ion-field/`, including active lightning, verse/build/drop, fog off/on, orbit views and reports. Visual matching still requires human review; technical success does not establish an exact match to the supplied image. No new runtime or fixture binaries are introduced, and no supplied original is modified. Changes are uncommitted; no publication or commit was requested.

Final checks passed: nine focused tests; hardware GPU verse/build/drop/active-strike, fog-permission and orbit captures with zero page/shader errors; TypeScript plus production build (existing chunk-size advisory); focused lint; asset audit (zero policy violations); and development-export dry run. The diff was reviewed and unrelated workspace edits preserved. Versus HEAD, this revision adds 8,507 bytes runtime source, 1,786 bytes test source and 523 bytes tooling, plus documentation. Runtime binaries: +0 bytes; binary test fixtures: +0 bytes; binary source assets: +0 bytes. No originals were removed. `artifacts/ion-field/reference-comparison.png` puts the supplied reference on the left and an actual revised strike frame on the right; differences remain visible and are not presented as pixel-equivalent.


## ZIP integration and neutral atmosphere (revision 3, 2026-12-02)

The user rejected the previous billboards and bolt ribbons, then supplied two source ZIPs. Inspected code: Donitzo `VolumeRenderer.js`, `VolumeSamplers.js`, `App.js`, README/license; eXoddiS `LightningArc.js`, its complete embedded LightningStrike/SimplexNoise implementations, demo controls, README/license. Sources are vendored under `modules/ionField/vendor/`, with the supplied MIT notices and the Three.js MIT notice. No remote demo, bundled copy of Three.js, medical data, sample texture or image is shipped. Both implementations import the application's existing `three` dependency and render through `Cinema2ThreeSceneBridge`.

Donitzo supplies the actual fullscreen world-volume raymarcher: ray/box intersection, density cutoff, extinction accumulation, gradient normals, point lighting and opaque scene-depth clipping. It replaces all cloud billboards. The shared bridge's optional `prepareRender` callback prepares the model depth using the same renderer and final camera; it restores the target, camera layers, override material, background and clear color. Model layer masks restore on detach. The volume uses 24/40/56 steps by quality and a generated 32³ noise texture. The model's material hooks sample the same field for approximate atmospheric shadow transmittance; custom/unlit shader support remains limited as described above.

Volume source adaptations: application Three import; custom global shader declarations alongside the source's custom sample-function body; correction of projected eye depth to distance along the world ray; clamping inside-volume entry to zero; low neutral ambient scattering. Host controls expose Fog density, Extinction, Cloud Scale, Density Cutoff, Wind Speed, Volume Radius and Volume Height. Density-based alpha cutoff and point illumination use the supplied renderer's paths.

LightningArc supplies the actual recursively generated tube geometry, branching, UV-based core/edge colors, saturating glow and node-to-node chains. The previous authored ribbon renderer is removed. Nodes surround the model; model attachment nodes raycast to its actual geometry. Controls expose chain count, hops, thickness, branching, roughness, straightness and core glow, alongside the retained density/evolution/rate/intensity controls and palette. Pool and recursion limits are bounded for quality tiers. Host adaptations make scheduling use the shared 30 Hz time index, supply repeatable random generators, freeze unchanged time, and gate chain retarget permission through the existing arc scheduler. No local wall clock or extra audio detector is introduced. Bright illumination remains constrained by the scheduler; Lock Off hides lightning.

**User color correction:** the background default and cloud palette are neutral charcoal/grayscale. Continuous blue directional/rim lights do not illuminate the volume. Only strike point lights can tint nearby fog, with a 2.4-unit range; lightning and logo lighting retain their existing editable colors. This supersedes prior descriptions or rejected screenshots with a blue environment. Saved user background overrides remain authoritative.

Original ZIP SHA-256:

- `Donitzo-three.js-volume-renderer-5bce883.zip`: `46045c77b066479aebfcce41d4787175b0b8b4559b8b9019e06a834316dc07f5`
- `eXoddiS-lightning-arc-ca694ab.zip`: `2baf092f806844c2b9da146d531920401c2f615383cc06dd84ff1ff2f71ba4f8`

Source originals remain in Downloads, unchanged. Development captures stay ignored under `artifacts/ion-field/` and source inspection files under `artifacts/ion-zip-analysis/`. Exact visual equivalence to the reference is not claimed.

Neutral-atmosphere verification: nine focused tests and the hardware GPU workflow passed with zero page/shader errors, including strikes, fog permission and front/side/rear orbit views. Source and diff reviewed; TypeScript/production build and focused lint passed (existing chunk-size advisory). Asset audit reports zero policy violations; development-export dry run passed. No runtime, fixture or source binary assets were added. The ZIP-based integration adds roughly 82 KiB runtime source plus tests and license/documentation text. No source originals were removed. The continuous blue background wash is removed; exact reference matching and human visual acceptance remain outstanding. No commit was requested.

## Visible neutral cloud illumination correction (2026-12-02)

The user reported that the neutral-color correction made clouds invisible. The supplied Donitzo raymarcher now has an opt-in custom neutral-lighting callback: a grayscale key with density-gradient shaping and five density samples for self-shadowing, while strike point lights retain their local color. Cloud albedo is grayscale; a soft fade at volume boundaries avoids hard box walls. Stable ray-start jitter reduces marching bands. Density Cutoff defaults to .45 to leave distinct cloud banks/dark gaps, and the new Cloud Illumination control defaults to .55 (range 0–3), separate from Fog density and Extinction. Master Intensity scales it. No continuous blue directional light illuminates the volume.

The focused hardware fog-on/fog-off check at 1280×720 excludes the logo region and disables strike illumination: fog-on mean luminance 36.17/255, spatial variation 9.47, fog differential 34.73, mean RGB channel spread 0.26. This demonstrates visible structured neutral fog rather than a black frame or blue wash. Evidence: ignored `artifacts/ion-visible-fog/fog-on.png`, `fog-off.png`, and `report.json`. Nine focused tests, focused lint, TypeScript/production build, asset audit and development-export dry run passed. The code/diff was reviewed; no commit requested. No runtime, source or fixture binary assets were added. Exact artistic reference matching remains subject to review.

## Stable orbit and separated storm lighting (2026-12-02)

The user rejected the competing camera motions and foreground gray veil. The camera now has a fixed-radius/fixed-height orbit around an origin target, driven only by shared `motion.orbit` (6°/s before Camera Amount/Motion Safety). The base orbit rig has zero angular velocity; drift, tempo weave/bob, FOV pumping and the preset's two camera build/drop offset rules are removed. Smoothing is zero because the orbit is analytic. Shared transport still owns progression/pause. The model's automatic sway/bob is removed; its legacy parameter ID remains hidden for saved-state compatibility, with manual model yaw/scale retained. Existing musical lighting, pattern and conductor infrastructure remains in place.

A soft camera-to-hero density reduction prevents foreground fog from uniformly obscuring the subject, while surrounding cloud banks remain volumetric. Neutral Cloud Illumination defaults to .3. The stronger point lights follow actual active lightning chain/contact nodes, with a gentle continuous level and scheduler-constrained strike boosts. Their 2.4-unit range remains bounded. Volume scattering uses a separate 0.08 gain, preventing strong physical model lights from blowing out the fog. A neutral camera-facing key and revised stage-light balance keep the model readable from the orbit. ION FIELD now applies its own reflection intensity after the shared bridge's Original-material studio environment assignment; map textures stay attached and the instance's prior intensity restores on detach/disposal.

The raymarched fog renders at half resolution into an owned HDR target, then composites through the existing renderer. Opaque model depth remains full resolution. Point lights are mirrored into the volume-only scene; render targets, camera layers and scene overrides restore after both preparation passes. No second renderer is created. A short 1280×720 browser frame-time sample improved from approximately 40.15 ms to 11.92 ms; this is an indicative isolated-harness measurement, not a full application/output-hardware benchmark.

Focused GPU checks verify fixed camera height, radius, target and FOV across twelve successive build/drop samples. Steady/strike and light-on/off captures are under ignored `artifacts/ion-stable-storm/`. Nine tests pass, including removal of competing camera drives and restoration of material reflection intensity. Source/diff review, focused lint, TypeScript/production build, asset audit and development-export dry run passed. No additional runtime, source or fixture binary assets were added. Changes remain uncommitted; no commit requested. Exact reference matching and human visual acceptance remain outstanding.
