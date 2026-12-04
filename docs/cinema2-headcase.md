# headcase — artifact rendering study

Scope: the requested rendering/animation phase only. The new discoverable Cinema system preset is named **headcase**. It uses the existing Cinema Three scene module, renderer, asset cache, camera, HDR bloom and cinematic finish. It adds no separate renderer or audio analyzer. Full performance patterns, Auto Performance authoring and production optimization are deferred for this phase.

## Supplied artifact

`human skull.zip` contains `exploded_skull.OBJ` (266,189,672 bytes) and `skull.OBJ` (143,290,099 bytes). The exploded file contains 3,871,785 source vertices and 50 logical named groups; repeated OBJ group declarations are merged by name, preserving all original faces. Fan triangulation of the source faces produces **7,743,369 triangles**. There are no supplied material libraries, texture images, normals or animation clips. The intact version was inspected for comparison; the exploded version is the runtime subject.

The conversion preserves the source positions and faces without decimation. It generates smooth normals, packs these newly generated normals as normalized signed 16-bit vectors, and uses lossless Meshopt compression. Each named group becomes an independently animated GLB node with its pivot at its own bounding-box center. Fragment names, centers, counts, bounds and source/runtime SHA-256 values are recorded in `assets/headcase/model.json`. The original archive remains unchanged in Downloads. Extraction and inspection copies live under ignored `artifacts/headcase/source/`.

## Rendering and animation

The skull is centered and uniformly scaled for the standard world camera. A parent rig adds slow yaw, pitch, roll and vertical motion. All 50 fragment nodes retain their authored positions and receive individually phased outward/inward displacement and restrained local rotation. **Fragment Spread 1** retains the supplied exploded arrangement; it does not claim to reconstruct an assembled skull. Fragment Motion adjusts this independent motion; Animation Speed controls the whole sequence. The shared BeatClock supplies timing, local BPM Sync and pause behavior; seeking resets the clock through the existing transport contract.

The original material appearance is replaced with three physical surface roles: brushed titanium, reflective chrome and recessed gunmetal. Each has distinct metallic/roughness behavior and clearcoat. Shader-authored etched panel seams and fine roughness variation add a manufactured finish without changing the supplied geometry. Existing image-based lighting, authored key/rim lights and two rectangular light panels make reflections visible. Camera heading, elevation, distance and field of view support artifact inspection. Four independent palette controls govern the background and three metals.

The controller owns only its replacement materials and motion groups. It restores original transforms/material assignments on disposal and never disposes the cached source geometry. Geometry, materials and render targets are not created during animation updates.

## Asset handling

The artifact is registered through a preset-local `Cinema2ThreeAssetRegistry`, an existing extension point of `Cinema2ThreeSceneModule`. It uses the shared GLB loader, decoder pool and cache. It is explicitly a **review-only asset**, separate from the production asset allowlist: the supplied archive contains no license metadata and its geometry greatly exceeds the production per-model budget. This does not change any production asset limits or other presets.

Runtime file: `public/cinema2/models/headcase-skull.glb`, **63,447,992 bytes (60.51 MiB)**. Binary test fixtures: **0 bytes added**. Tracked original source models: **0 bytes added**. Source/code/metadata/documentation adds only small text files. The runtime model is staged so the required repository audit and development export include it; no commit was requested or created. Existing DEATH RAY work remains in place.

Optional regeneration:

```sh
unzip -p '/path/to/human skull.zip' exploded_skull.OBJ > artifacts/headcase/source/exploded_skull.OBJ
node --max-old-space-size=4096 scripts/cinema2-assets/prepare-headcase.mjs artifacts/headcase/source/exploded_skull.OBJ
```

Normal app build and rendering require only the shipped GLB, not the original OBJ or archive.

## Validation

- Three focused tests passed: production registry/manifest/control binding validation; runtime hash and preservation of all 50 groups and 7,743,369 triangles; skull/fragment motion, metallic material replacement, pause, idle animation without an audio source, and source-resource restoration.
- Focused TypeScript diagnostics: zero. Focused ESLint passed.
- Production-path headless Chromium checks passed with no errors: visible skull, all 50 fragment groups, independent whole-skull/fragment motion, pause, manual spread, distinct robotic PBR roles, and zero active render-target leases after disposal.
- Actual rendered captures were inspected. Evidence: `artifacts/headcase/rendered/default.png`, `animated.png`, `spread.png`, and `report.json`.
- Repository asset audit passed: **634.97 MiB / 650 MiB**, zero policy violations. Existing duplicate candidates were retained.
- Development export dry run passed and includes the staged review model. No additional broad build was run: the repository's previously reported unrelated `src/hooks/useAudioEngine.ts:950` TS2367 error remains outside this rendering phase.
- Working tree and diff reviewed for unintended changes.

## Try it

Select **Cinema → headcase**. The skull and fragments animate immediately; use Fragment Spread, Fragment Motion and the camera controls to inspect them. Stop motion with Animation Speed 0 or pause playback. The supplied artifact is deliberately retained at full detail; it is **not yet optimized or certified for live-performance frame rates**, and lower-tier GPU memory behavior has not been certified.

For the reproducible browser harness, start Vite, then run `PLAYWRIGHT_BASE_URL=http://127.0.0.1:5175 node scripts/run-cinema2-headcase-browser.mjs` (adjust the URL to the active server). The harness runs `Cinema2Runtime` with the registered preset, production Three bridge, lighting and output effects.

Changed files: `Cinema2HeadcaseNativeModule.ts`, `headcase/HeadcaseMotion.ts`, `Cinema2HeadcasePreset.ts`, module/preset registries, `Cinema2Headcase.test.ts`, `Cinema2HeadcaseBrowserHarness.ts`, `cinema2-headcase.html`, `prepare-headcase.mjs`, `run-cinema2-headcase-browser.mjs`, the runtime GLB, `assets/headcase/model.json`, and this document.
