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
Filaments 18 / 32 / 52 (low / medium / high), fog noise octaves 3 / 4 / 5, one arc slot on Low.

## Not done
Preset-card artwork (`public/preset-artwork/`) is not generated. The render check was one pass at high quality; Medium/Low and a user-imported model (other than the shipped logo) were not rendered.
