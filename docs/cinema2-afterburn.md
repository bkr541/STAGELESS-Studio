# AFTERBURN

Implementation base: `ab94d69e0881bb80398f47184e1efcd6a42da2a9`.

## Behavior specification

AFTERBURN is a native SYSTEM Cinema scene, `drmvyz.cinema2.afterburn`, registered as a first-party reference pending human acceptance. The native catalog is the local system selection path; remote pack membership/publication remains admin-owned and needs no database migration.

The hero is the user's contour-extruded text: blackened brushed alloy, machined bevels, stationary solid faces. A recessed furnace wall, opening louvers, incandescent foundation troughs and sparse instanced embers establish the stage. A bounded surface temperature field interpolates red, orange and pale heat independently of cold steel albedo. Cold text remains identifiable with emission and effects disabled. Heat haze uses moving translucent thermal ribbons, the supported fallback rather than a new distortion postprocessor.

Source owns a single editable text field and a font selector. Progress loads the unmodified supplied `afterburn_font.ttf` from the native runtime font path; Anton supplies the alternate font and unsupported Progress glyphs. Case and whitespace are retained; layout is bounded to 64 Unicode characters with explicit diagnostics. Whitespace has no hero glyphs. Geometry is cached per font/glyph/thickness/bevel/quality, built before atomic replacement, and disposed on replacement/unmount. Geometry edits are debounced; shader/transform modulation never rebuilds geometry.

Unified shares a baseline. Depth and Offset distribute words over grounded rows in Z. Sequential reveals complete words at a common baseline. Orbit distributes coherent word groups on a shallow facing arc around the target. All use actual glyph bounds; the shared camera fits the union including maximum extrusion and bevel. Desktop-only Layout appears for multiple words. Camera uses the shared runtime: restrained truck at rest, build dolly, impact pullback, elevated recovery; off/zero and Motion Safety prevail.

| Pattern | Surface route and stage lane |
| --- | --- |
| IGNITION | Base-to-crown heat front; lower vents lead. |
| COMBUSTION | Opposing lateral fronts converge; paired vent banks. |
| THERMAL WAVE | A continuous front crosses word groups; traveling trough. |
| FLASHPOINT | Isolated glyph-local hot spot and long decay; short vent opening. |
| MELTDOWN | Broad sustained saturation; fully charged furnace. Solid geometry remains unchanged. |
| COOLDOWN | Faces cool from outer edges inward; louvers close. |
| FORGE | Hot bevels alternate against cold faces; alternating vent banks. |
| HEAT SINK | Descending heat feeds foundation; floor troughs lead. |
| TEMPER | Slow heating/cooling cycles with surface gradients; measured vent breathing. |
| AFTERGLOW | Low contour heat; closed vents with residual seams. |

Pattern transitions blend the actual current ten-channel weight vector, including interrupted transitions. Manual selection is immediate in the native runtime, consumes stale events and preserves Pattern Change. One shared PatternControlResolver and generic Mainframe pattern controller own advancement, using canonical Afterhours trigger identities. No local beat detector, cadence or mood policy. No temporary pattern substitution: build/drop lanes modulate the evolving selected base. The shared Inspector retains its canonical Auto Performance lock.

| Authority / control | Consumer |
| --- | --- |
| Text, Font, Palette | Always authored; never rewritten by automation. |
| Pattern, Pattern Change, Trigger | Authored base, effective shared mood policy, shared event deduplication. |
| Master Intensity, Music Reactivity, Motion Amount, Flash Accents, Motion Safety | Bounded emission, audio gains, transport motion, event highlights and safety caps. |
| Metal Thickness, Bevel Width | Cached native extrusion depth and bevel geometry. |
| Heat Capacity, Heating Rate, Cooling Rate | Stored heat ceiling and independent attack/release constants. |
| Heat Conductivity, Hot Zone Width | Surface propagation velocity and front width. |
| Vent Aperture | Physical louver opening. |
| Thermal Emission, Oxide Contrast | Thermal emission and directional metal surface variation. |
| Ember Density, Heat Haze, Atmosphere | Fixed instance budget, thermal ribbons and depth fog; zero removes each. |
| Reflection Strength | Shared reflective-floor pass and environment response. |
| Shadow Strength | Geometric contact shadows under the exact glyph silhouettes. |
| Light Spill | Local furnace point-light intensity. |
| Bloom, Cinematic Finish | Existing HDR bloom and cinematic finish passes. |
| Background, Structural, Primary Energy, Secondary Energy, Accent | Background/fog, cold metal, hot fronts/vents, transition heat, pale peaks/embers. |

Sub/bass sets stored heat, kick injects base pulses, snare drives opposing fronts, mid drives conduction, high drives sparse sparks. Existing choreography envelopes deliver event targets independently of Auto Performance; Music Reactivity zero suppresses every audio lane. Shared Director build/drop/vocal/section facts shape charge, recovery, accents and camera routes only when authorized. Pause freezes clock, thermal integration and particles; stop/source/seek/analysis/context changes reset transient state. Without shared motif identity, deterministic word/glyph order is used; no semantic motif recognition is claimed.

## Assets and release status

The supplied font identifies itself as **PROGRESS PERSONAL USE**, copyright 2018 Billy Argel; its embedded license says **Personal Use Only**. The runtime TTF, generated metric data and `public/cinema2/licenses/AFTERBURN-Progress.txt` retain that attribution. Commercial distribution approval is unresolved. The original remains in the supplied Downloads location; no original is removed. Anton is already bundled under `public/cinema2/licenses/Anton-OFL-1.1.txt`.

The three requested public reference URLs could not be opened by the web tool. Their pixels were not reviewed or bundled. The written material/composition brief is the implemented reference. User acceptance and real-track/live musical review remain distinct from automated fixtures.


## Validation and evidence (2026-12-06)

- `npm run build`: passed TypeScript and Vite production build; existing chunk-size notices remain.
- Initial focused suite: 50/50 passed (AFTERBURN, SAY IT, LIVEWIRE, EVERYWHERE). After additional lifecycle/trigger coverage: AFTERBURN 28/28; canonical Afterhours choreography 4/4; schema Inspector 16/16 under jsdom. The first Inspector invocation used the default Node environment and failed because `document` was absent; rerunning with its required jsdom environment passed. Repeated kick/snare fixtures were corrected to retain their upstream publication identity when replaying the same timestamp; production Audio Intelligence was unchanged.
- `node scripts/verify-cinema2-afterburn.mjs`: passed 16 pixel/authority assertions; rendered all ten patterns, cold/heating/peak/cooling, eight readability cases plus empty/whitespace, all five layouts, Anton change, every independent palette role, active shared build/drop fixtures, camera hard disable, exact pause freeze, portrait resize, and context loss/recovery. No browser page or shader errors. These are production CinemaRuntime renders, not a separate renderer.
- `node scripts/verify-cinema2-afterburn.mjs --budgets`: rendered all three tiers at 960×540 in Chromium SwiftShader. Estimated native geometry/bridge memory: high **78,741,164 B**, medium **54,082,220 B**, low **39,758,636 B**. Initial software CPU frame samples (including warmup) were approximately 1215/262/168 ms; sampled GPU times 122/66/38 ms. This is software-renderer evidence, not a hardware throughput or 60 FPS claim. Dense supplied outlines retain original detail; long messages reduce tessellation before dropping content.
- Rendered catalog artwork: `public/preset-artwork/drmvyz.cinema2.afterburn.webp`, 480×270, generated from the production hero capture. Review images and JSON snapshots remain ignored in `artifacts/cinema2-afterburn/`.

Existing shared Output, recording, fullscreen, casting and thumbnail routes use the same native scene surface. Portrait/context recovery were exercised; a real cast receiver, screen recording and fullscreen UI were not exercised. Human artistic approval, real loaded-track/live musical review across BPMs, exhaustive per-control min/default/max visual sweeps, and long-duration resource soak remain pending. Reference classification is deliberate. No publication or remote pack mutation was performed. The current shared Inspector locks Pattern while Auto Performance is on; runtime/manual API edits still take effect without disabling Pattern Change. This preserves the repository's shared UI authority contract, as requested.

Heat Haze is the allowed thermal-ribbon fallback and is omitted on Low. Shadow Strength controls projected geometric contact silhouettes, rather than adding another shadow render pipeline. Source media/model/image/video pools are inapplicable to this typed-font scene; the new scene uses ordinary native parameter persistence/copy/reset rather than extending the older text-library preset allowlist.

## Integration and changed files

- `Cinema2AfterburnPreset.ts`: independent manifest, parameters, ten routes, five colors, shared camera/lighting/effect graph and canonical mood authoring.
- `Cinema2AfterburnNativeModule.ts` and `modules/afterburn/`: shared musical policy/clock/controller, contour-based grounded layout/framing, cached geometry, PBR thermal shader, furnace stage, pooled embers and ownership/disposal.
- Native module registry, first-party catalog, runtime framing hook and index export register the new reference SYSTEM scene. This catalog has no local pack-membership declaration; admin-owned pack assignment is intentionally not synthesized through a migration.
- Generic Inspector metadata adds multiword relevance and desktop-only controls; MobilePerformPage passes its existing mobile context. No shared typography styles change.
- Existing production typography harness accepts AFTERBURN; focused tests and its verifier cover the native integration.
- SAY IT reuse: Source metadata, parameter-state ownership and native typography layout contracts; shared pattern event/controller conventions. LIVEWIRE reuse: grounded five-layout vocabulary, floor coordinate, bounds fitting approach, native camera routes and reflective-floor/HDR/finish graph. AFTERBURN owns its actual font-contour meshes, temperature field and furnace; the original presets remain unchanged.

The final portable patch is under `artifacts/cinema2-afterburn/afterburn.patch`. It includes the unmodified binary font and rendered catalog artwork. No commit was requested or created.


Final checks: focused ESLint passed; AFTERBURN’s own 480×270 WebP validation passed; the catalog-wide thumbnail coverage test failed on the pre-existing missing `drmvyz.cinema2.particle-dust.webp` (absent in the base commit), and was not rerun; asset audit passed with **0 policy violations** (11 existing duplicate candidate groups, no deletions); development export dry-run passed. Net runtime assets: **+1,066,936 bytes** (font, poster, license); new test-media fixtures: **0 bytes**; source/tests/documentation: approximately **+112 KB**. Working-tree diff reviewed with `git diff --check`. New files have intent-to-add entries solely for complete Git patch/audit accounting; contents remain uncommitted.

Patch applicability is checked in an isolated temporary directory containing the exact affected files from the base commit, without reverting or replacing the working checkout. `git apply --check` and a complete apply followed by byte-for-byte comparison verify text and binary payloads.
