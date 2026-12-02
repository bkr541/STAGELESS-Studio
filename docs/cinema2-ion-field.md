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
