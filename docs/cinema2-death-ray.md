# DEATH RAY — Cinema system preset

## Authored visual specification

A suspended, articulated titanium skull inside a deep segmented reactor. No floor, horizon, platform, text, terrain or particle field. The hero must remain legible between reflective armor and dark recesses. Red optics and white cores punctuate blue gunmetal machinery. Five independently moving layers: enclosure ribs, outer armor, inner counter-rotor, optical vanes and receding bulkheads. Shared geometry feeds a six-head pool. Additional heads travel from depth when formations change.

Reference recording 1 (14.87 seconds, sampled at 0.25-second intervals) contributes broad moving chrome highlights, restrained red optics, strong silhouette hierarchy and overlapping heads. Its terrain, watermark and video controls are excluded. Reference recording 2 (18.09 seconds, same sampling) contributes foreground/background separation, opposing head orientations, formation reveal and contraction/recovery timing. Its green palette, text grids and fragmentation are inspirational only; no literal recreation.

Both supplied GLBs were rendered frontally and at three-quarter angles before implementation. Robot skull: 19,582 triangles, five mesh components (upper teeth, skull, lower teeth, jaw, paired optical assemblies), one textured material, four embedded maps, no animation. Native bounds approximately [-.828,-1.345,-.929] to [.828,1.002,1.150], front +Z. Separate jaw and lower teeth support a hinge without triangle cutting. Optical centers are calibrated in original model space. Surrogates: 199,999 triangles, three export chunks sharing one material and four maps, no clips or articulated hierarchy; recognizable but ten times the geometry and less suitable for a multi-head pool. The selected asset retains all triangles, normals, UVs, AO and normal maps. Runtime preparation neutralizes baked gold/orange, removes baked emission, assigns component-specific metals and records provenance. Supplied originals remain untouched in Downloads.

## Authority and architecture

The native preset uses Cinema2Runtime → Cinema2ThreeSceneModule → Cinema2ThreeSceneBridge, its reference-counted GLB cache, shared lighting/environment and standard HDR bloom/finish render graph. It creates no renderer, audio analyzer or camera owner. Shared transport/BeatClock freezes on pause and resets on discontinuity. Existing PatternControlResolver, MainframePatternController and PatternAutoPerformance resolve saved controls, fresh Trigger identities and bounded music overrides. Auto Performance uses the shared Mood Conductor. Arrangement/motif enhancement remains the engine's existing optional system.

| Control/domain | Authority and consumer |
| --- | --- |
| Pattern | User-authored base, immediate on edit; smoothly changes spatial poses without recreating scene |
| Pattern Change / Trigger | Shared music policy under Auto Performance, otherwise saved values; never persisted by automation |
| Auto Performance | User permission; bounded Singularity build and Annihilation drop, then base resumes |
| Formation / Laser Mode | User can choose a specific behavior, or Pattern to follow choreography |
| Count, size, radius, finish, density, color | Authored controls; no structural allocations during updates |
| Motion, optical activity, glow, bloom | User base plus bounded shared audio/mood rules, scaled by Audio Reactivity |
| Camera | Shared path/orbit controls and shared musical accents; user chooses composition and motion amount |
| Palette | Six independent roles; no automatic palette replacement |
| BPM Sync | Local toggle controls shared BeatClock and camera tempo even when host Sync is off |

## Programs

Sentinel: one hero. Duality: mirrored pair. Trinity: large central head plus two recessed supports. Orbital: heads cross depth on elliptical paths. Legion: six heads on staggered depth tiers. Convergence: heads point toward a shared target. Inactive heads park in depth and enter through animated spatial transitions; their beams are suppressed beyond the chamber.

Sentinel (quiet single hero), Surveillance (mirrored scanning), Crossfire (three-head intersecting optics), Overclock (accelerating orbit), Lockdown (symmetry with weighted stop/start), Inversion (multi-axis reversal), Annihilation (six-head radial discharge with recovery windows), Singularity (compression, focus and release). Focus, Sweep, Cross, Fan, Pulse and Radial optics interpolate their directions. Solid cylindrical beam cores and camera-facing luminous envelopes are attached to calibrated sockets and depth-tested. Intersections use bounded authored chamber surfaces rather than physical ray tracing.

## Independent eye firing and laser rendering

Each skull has its own sixteen-step firing rhythm. The second eye answers its skull’s rhythm three steps later, so both skulls and eyes can fire independently. The active pattern selects a cadence, gate length and phrase offset; Pulse doubles the cadence up to four subdivisions per beat. Short attack/release envelopes include genuine zero-output gaps. Musical accents boost scheduled shots, and musical rests suppress them completely. Laser Intensity, Optical Activity and Master Intensity at zero mute every beam, even during an accent. Firing is sampled from the shared beat clock without random state or timers, preserving pause and deterministic seek behavior.

Beams use pooled three-dimensional cylindrical cores surrounded by a broad camera-facing luminous envelope. At Beam Width 1, the solid core is 0.048 world units across and the envelope is 0.34; its bright inner spine, saturated colored sheath and soft halo make the shaft readable at the normal camera distance. The Beam Width control scales both layers together. The old traveling brightness bands and broad mist are removed. Eye socket and impact materials are allocated independently once per emitter; their light follows that emitter’s own shot. Inactive cores, envelopes and impacts are hidden together. Geometry remains pooled, socket origins remain calibrated, and material/geometry ownership and disposal remain local to the scene. No model or texture asset was changed.

Focused validation covers all eight patterns and all six optical modes, distinct rhythms for six skulls and both eyes, real rests, deterministic sampling, accent gating, independent materials, mute controls, socket anchoring and resource disposal. Browser evidence for firing and pause is kept in ignored `artifacts/death-ray-firing/`; default-intensity rendering checks and captures for the thicker 3D shafts are in `artifacts/death-ray-shafts/`. The shaft revision adds no runtime asset storage.

## Testing and release status

Implementation and measured results are recorded below after validation. This is a discoverable system preset registered as a reference pending human visual acceptance; it is not a claim of festival-grade approval or target-hardware certification. Select Cinema → DEATH RAY, start with Sentinel, then try Pattern Change and Auto Performance with a track. Arrangement/motif choreography requires the existing system setting Enable Arrangement Choreography and available loaded-track analysis.

## Rendering and performance

The GLB cache supplies one decoded asset; six pooled heads share its geometry, textures and component material clones. Jaw hinges move the original jaw and lower teeth together. Outer armor, teeth, optical hardware and jaw use separate metallic responses, retained AO/normal detail and adjustable roughness. The bridge's studio image-based lighting and two authored panel lights produce moving specular highlights; material environment rotations animate those reflections. Neutral key/rim lights preserve readability. The six palette roles independently reach the background/fog, armor, chrome, laser envelope/socket/impact, machinery and white beam core.

Mechanical segments, ribs, bolts and receding bulkheads use GPU instancing. Each layer has a separate weighted angular velocity; opposing assemblies accelerate and stop smoothly. Optical strips sequence around the machinery. A fixed pair of local eye lights illuminates the primary head. The beams use derivative-smoothed white cores, saturated envelopes and restrained scattering in depth-tested world space. Analytic cylinder intersection approximates the enclosing structure; it is not exact triangle collision against individual ribs or moving panels. No physical ray tracing or full volumetric simulation is performed.

Six owned geometry resources serve the procedural system; updates allocate no geometry, materials or render targets. The measured bridge GPU estimate was about 23.6 MB at the captured resolution. This is an estimate, not a hardware performance benchmark. The completed disposal check reported zero active leases, pooled allocations and estimated render-target GPU bytes. Unit checks also verify that shared source geometry is not disposed by the preset controller.

The shared camera supplies Optical Close-Up, Axial Tunnel, Low-Angle Dominance, Profile Orbit, Cinematic Roll, Formation Reveal, Mechanical Flythrough and Manual Orbit. An authored choreography path combines push-in, pullback, lateral movement and target tracking. The existing controller orbit hook adds bounded pattern-specific yaw without creating another camera. Camera safety, tempo synchronization, kick zoom, output aspect handling and final projection remain owned by Cinema.

## Musical responsibilities

| Evidence | Response |
| --- | --- |
| Sub energy | Bounded chamber scale displacement |
| Bass modulation | Optical sweep extent |
| Mid energy | Head tracking extent |
| High energy | Optical socket lighting |
| Kick | Short laser discharge; shared optional kick zoom |
| Snare | Mechanical lighting accent |
| Downbeat | Formation/environment displacement accent |
| Selected Trigger | Fresh-event advancement through the native patterns |
| Shared build state | Bounded Singularity override, progressing from the override's start beat |
| Shared drop event | Bounded Annihilation override; low-energy automatic choices are restricted to Crossfire |
| Shared mood and silence | Motion, optical activity, glow, bloom and recovery, gated by Auto Performance |
| Available arrangement/motif score | Recalled sequences across twelve eye addresses and five independent mechanical layers |

The explicit native arrangement authoring reuses Cinema's score compiler, recurrence memory and transport sampling. It maps introductions/rests to Sentinel, builds to Singularity and drop chapters to Annihilation/Crossfire. Missing or stale arrangement data falls back to the existing native runtime. Auto Performance and the existing Enable Arrangement Choreography setting grant permission; no new detector, motif recognizer or analysis pipeline was introduced.

## Validation results

- **79 distinct focused tests passed** across DEATH RAY, Pattern Control Policy, Pattern Auto Performance, Auto Performance Inventory and Limit Break Musical Pilot. These cover compilation/registration, four Design parent groups, fixed asset hash and triangle count, calibrated socket attachment, pooled resource ownership, counter-rotation, local BPM Sync, pause/seek handling, shared motif recall and rest suppression. The Limit Break inventory expectation was updated to include the new explicit arrangement authoring.
- **Focused ESLint passed.**
- **Production-canvas Chromium checks passed:** eight patterns; six formations; six laser modes; seven authored camera compositions; exact transformed beam origins; pause/resume; fresh Trigger and held-event suppression; manual Pattern authority; low-energy restraint, Singularity build and Annihilation drop; preservation of saved controls; seek; portrait/wide resize; re-entry and disposal. Eight primary controls and all six palette roles produced measured pixel differences while paused. Tests use deterministic upstream musical fixtures, not a claim of full-song listening validation.
- **Vite production bundling passed** in 18.27 seconds, with the repository's large-chunk advisory.
- **The complete TypeScript/build gate is blocked** by the unchanged `src/hooks/useAudioEngine.ts:950` TS2367 comparison involving AudioContext state. The final TypeScript run reports no DEATH RAY errors. `npm run build` therefore cannot pass its TypeScript prerequisite; bundling was checked separately with `npx vite build`.
- **Asset manifest/integrity checks passed:** 53 registered assets, 180.75 MB shipped. **Asset governance passed:** zero policy violations; existing duplicate candidates were retained. **Development export dry run passed:** 4,891 files, 393.71 MiB uncompressed at the time of the check.
- Reviewed the working tree and diff for unintended edits. No commit was requested or created. Only the new runtime GLB is staged, so the asset audit and development export can include it; the remaining changes are unstaged.

Captures and machine-readable reports are ignored development evidence in `artifacts/death-ray/`. The initial report retains the pattern/formation checks and captures; the focused finish report completes camera, control, music and lifecycle validation. Its error list is empty. Representative captures: `rendered/default.png`, `rendered/pattern-crossfire.png`, `rendered/pattern-overclock.png`, `rendered/pattern-annihilation.png`, `rendered/music-low.png`, `rendered/music-build.png`, `rendered/music-drop.png`, and `rendered/camera-close.png`. The local `artifacts/death-ray/review.html` gallery groups the captures for visual review.

## Storage and changed files

Runtime model: **+2,951,568 bytes (2.815 MiB)**. Binary test fixtures: **0 bytes added**. Tracked original source models: **0 bytes added**. New code, metadata and documentation total roughly 0.11 MB, plus small registry/generated attribution edits. Both supplied originals remain intact outside the repository. The Cinema installer asset allowance increased by exactly the new model's byte count; no unrelated asset was removed or reduced in quality. Reference videos, inspection copies and captures remain ignored and are excluded from production/export.

Added:

- `public/cinema2/models/death-ray-skull.glb`
- `assets/cinema2/cinema2-death-ray-skull/asset.json` and `preparation.json`
- `scripts/cinema2-assets/prepare-death-ray-skull.mjs`
- `scripts/run-cinema2-death-ray-browser.mjs`
- `src/components/vyzualz/cinema2/modules/Cinema2DeathRayNativeModule.ts`
- `src/components/vyzualz/cinema2/modules/deathRay/Cinema2DeathRayScene.ts`
- `src/components/vyzualz/cinema2/modules/deathRay/Cinema2DeathRayPatterns.ts`
- `src/components/vyzualz/cinema2/modules/deathRay/Cinema2DeathRayMusicalAuthoring.ts`
- `src/components/vyzualz/cinema2/presets/Cinema2DeathRayPreset.ts`
- `src/components/vyzualz/cinema2/__tests__/Cinema2DeathRay.test.ts`
- `src/test/browser/Cinema2DeathRayBrowserHarness.ts` and `cinema2-death-ray.html`
- `docs/cinema2-death-ray.md`

Modified: `Cinema2ModuleRegistry.ts`, `Cinema2FirstPartyPresetCatalog.ts`, `Cinema2AssetManifest.generated.ts`, `Cinema2LimitBreakMusicalPilot.test.ts`, `assets/cinema2/budgets.json`, and `public/cinema2/attributions.json`.

## Review and remaining limits

Select **Cinema → DEATH RAY** in Studio. Start with Sentinel, then try Crossfire and Annihilation. Formation and Laser Mode can follow the Pattern or be selected manually. For manual camera inspection, select Manual Orbit; distance, heading and elevation then become available. Start a track and enable Auto Performance to review musical direction. Enable Arrangement Choreography in the existing system settings when reviewing an analyzed track with motif data.

To reproduce browser validation, start Vite on port 5174 and run `node scripts/run-cinema2-death-ray-browser.mjs`. The harness uses the production Cinema runtime, registry, effects and Inspector. Run the DEATH RAY Vitest file for focused structural/ownership tests. Rebuilding the shipped app never requires the original Downloads files; optional asset regeneration uses the documented preparation script.

**Human visual acceptance and target-hardware performance certification remain pending.** Rendering evidence was collected in headless Chromium with software WebGL available. The supplied references were visually analyzed, but comparable festival quality is a human judgment, not established by pixel-difference tests. No full analyzed-song performance review, live-input listening review, native Electron GPU benchmark, external-display session or recording/export session was separately exercised. These paths retain the shared engine implementation; their compatibility is not claimed as separately verified. Production release also requires clearing the unrelated TypeScript blocker above.
