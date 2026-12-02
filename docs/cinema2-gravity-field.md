# Cinema 2.0 · GRAVITY FIELD

## Authored specification

Standalone Phase 4 of `cinema2-environment-presets-plan.md`, authorized by the user. The user's model remains intact at the center, fitted to approximately 55% of the frame. A suspended field of irregular metal and obsidian stones surrounds it, with independent rotation and layered orbits. It is an environment, not model destruction: no slicing, mesh fragmentation or texture replacement of the model.

World axes are Y up, target/origin (0,0,0). The shared orbit camera has a 7.5-unit radius, a fixed 38° lens and low constant elevation, with no bob, weave, shake, dolly envelopes or model sway. Full 360° travel uses the shared transport and camera authority. Neutral black background, graphite/gunmetal fragment surfaces, silver edge lights and subdued depth haze. No blue wash, emissive particles or floor.

Four instanced batches use procedurally displaced low-poly solids, with 36/72/120 fragment caps for low/medium/high quality. Default count 72. Stable per-fragment seeds control shape, scale, spin, inclination and orbit phase. A model-bounds exclusion radius plus each fragment's bounding radius and user clearance prevents intersection during inward motion. Foreground placement protects the model's central silhouette and keeps fragments away from the camera.

Six visual programs: Drift, Convergence, Counter Orbit, Release, Polar Flow, Stillness. Verse suspends/slowly rotates; build increases bounded pull and orbital speed; drop disperses the field without exceeding its camera clearance. Shared response envelopes settle back into orbit. BPM Sync, Trigger scheduling, Pattern Change and Auto Performance use existing shared services. Zero movement holds the pose; pause/lockoff freeze geometry while manual changes remain previewable. Model maps/materials and original transforms restore on detach/disposal. Palette remains user-owned. Auto Performance is off by default and applies temporary baseline-relative mood drives.

Controls: shared Master Controls; source model; Pattern/Trigger; stable camera permission/amount; model scale/yaw; fragment count/size/distortion/clearance; orbit spread/speed/tilt, movement/pull/release; key/rim/overhead light; roughness/reflection; restrained haze/bloom/finish; Background, Graphite, Gunmetal, Silver palette. The shared Three bridge and its lighting/shadow budget own rendering. No new rendering engine, analyzer or musical clock.

## Acceptance and asset hygiene

Validate registration/authoring, six distinct programs, model preservation and clearance under extreme controls, build/drop contrast, zero-motion/pause/lockoff, user-model replacement, GPU rendering from several orbit views, material/map preservation, resource disposal and quality caps. Evidence stays ignored under `artifacts/gravity-field/`. Catalog role remains `reference` pending artistic acceptance. Preset-card artwork is outside the phase plan. No external binary asset is required; the existing shared logo is the default until a user model is selected.

## Implementation review · 2026-12-02

- Focused tests cover authoring/catalog compilation, six programs, maximum-size fragment clearance, model geometry/maps, build/drop radius contrast, pause/zero movement/lockoff, master zero, matrix/fog restoration and shared Auto Performance baseline preservation.
- Validation result: all eight focused tests, focused ESLint, production build and whitespace checks pass. The build retains its existing large-chunk advisory.
- The actual Cinema 2.0 GPU runtime review passed default model loading, clearance, build/drop contrast, pattern switching, pause/lockoff, constant-radius/elevation camera orbit, portrait output and disposal (zero active leases). Console errors and failed modules: zero. Front and side captures were inspected for readable model lighting and solid fragment depth.
- The global Auto Performance coverage run passed 269 checks; its remaining inventory assertion differs for existing Brain Drain, Lil Boy, Optical and Purity controls. The new Gravity Field inventory matches. This unrelated inventory was left unchanged.
- Standard asset audit: zero policy violations; development export dry run succeeds. No runtime binary or test-media bytes are added, removed or recompressed. Source, documentation and test harnesses are the only tracked storage additions. Render evidence is ignored and excluded from production/export.
- Net storage impact: approximately 70 KiB of source/documentation/test code; runtime binary +0 bytes, test media +0 bytes. No unique originals were removed.
- Remaining review: user artistic acceptance, interactive account/library model replacement and measured frame-rate performance on lower-end hardware. The haze is subtle native depth fog, not volumetric cloud simulation. Low quality deliberately reduces fragment count and uses the existing shared shadow budget. No preset-card artwork was generated.
