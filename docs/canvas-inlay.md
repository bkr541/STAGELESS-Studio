# INLAY

INLAY (`canvas-inlay`, renderer kind `inlay`, nested settings version 1) is the second implementation from the [source-derived CANVAS family](canvas-source-preset-family.md), following CONTOUR. It is selectable under CANVAS → SYSTEM for visual review. Final catalog artwork/publication remains subject to the user's acceptance of actual rendered examples. INFLATE, MEMBRANE and ANAMORPH are outside this change.

## Material design

The artwork's pixels define coverage and color; no hardcoded logo, extra source overlay, background animation, feedback or source displacement is involved. The shader generates aspect-correct source-coordinate fields, shades them in linear color and converts to encoded premultiplied output. Source Modulation preserves source colors by default. Material Replacement, Monochrome and Custom Ramp are explicit choices. Internal Emission is confined to coverage; there is no exterior glow.

| Material | Mechanism | Distinction |
| --- | --- | --- |
| Ferro | Bounded smooth noise and traveling surface bands; derivative normals, procedural reflected strip/softbox lights, reflectivity and roughness | Moving simulated metal shading on a flat source, rather than FLUIDITY glass/refraction or actual metal volume |
| Thermal | Traveling directional and moving-center heat fields, source-distance bending, contrast and a smooth three-stop ramp | Broad, coherent temperature fronts; custom warm/cool ramps are optional rather than silently replacing brand colors |
| Spectral | Two directional periodic fields with phase separation, angle evolution, spacing and derivative antialiasing | Structured moving light interference, rather than RGB displacement or static scanlines |
| Plasma | Interacting analytic sine fields and bounded advected coordinates; narrow crossing filaments and wider energy envelopes | Coherent branching internal energy; no sparks outside the artwork or claim of fluid simulation |

The implementation is independently authored. [Liquid Logo](https://collidingscopes.github.io/liquid-logo/) and [Paper Liquid Metal](https://shaders.paper.design/liquid-metal) were reviewed as conceptual references; no third-party demo implementation, asset or package was imported.

## Coverage and sources

Alpha defaults to actual antialiased source coverage, including holes, disconnected pieces and near-transparent pixels. Opaque images retain their entire frame. Explicit Luminance and Inverted Luminance use threshold and smoothstep softness relative to covered pixels; no automatic foreground extraction is attempted. Preserve Unaffected leaves output alpha equal to source alpha. Mask Only intentionally fades unselected coverage away as Transformation increases. Transformation 0 or Source Reconstruction 100% bypasses all processing, including Mask Only, and restores the original.

Static images/SVG reuse CONTOUR's independently implemented exact distance-transform worker and RGBA32F field. Only distance is consumed; a nearest-filtered texture is bilinearly reconstructed in the shader without requiring float-linear extensions. Boundary influence bends material flow and shading. The field is cached by source/revision, dimensions, mask, threshold and quality. Softness affects compositing directly and does not trigger an unnecessary distance rebuild. A 100 ms debounce, one worker, cancellation and job identity prevent stale analysis from appearing on a new source. The current original is shown while preparing. If analysis cannot be read or allocated, the current original remains visible with a status. Empty/low-coverage analysis uses direct coverage gradients, without imposing an unrelated shape.

Video and dynamic canvas sources sample current RGB/coverage and use direct alpha/luminance gradients. They never regenerate an expensive distance field per frame. Smooth distance-based curvature is consequently less extensive than on static artwork; local boundary response remains available. Video uploads key off decoded-frame counts where available, falling back to media time. Unchanged static images upload once. Large uploads downsample to the device/4096 edge. The Source inspector includes an explicit white-coverage mask preview for Active Media and Default Visual; video preview is its first decoded frame and does not play another stream. Pool mode uses the standard source browser rather than a misleading fixed mask preview.

Active Media, named/active Media Pools and explicit Default Visual use the normal media library and decoder. Pool items advance on the qualified shared four-bar block and skip missing entries. Selecting media manually returns to Active Media. A missing selected item or empty pool never substitutes the sample. The explicit sample is original abstract geometry in a data URI, outside the renderer.

Fit contain/cover/stretch, scale, XY position, rotation, viewport sizing and output opacity use the existing Canvas contract. The direct adapter publishes the same performance canvas consumed by screenshot/recording/CAST. Shows and authored Layers retain ownership; INLAY is a direct preset, not an authored layer recipe.

## Performance patterns and authority

Material and Pattern are independent. Every pattern supports every material; changing a pattern preserves authored material and color settings. Material Cycling starts off. It requires both explicit permission and active Auto Performance or Pattern Change. A manual material selection resets the cycling origin and takes effect immediately; material transitions blend aligned interior results using the same coverage.

| Pattern | Performance behavior |
| --- | --- |
| Current | Restrained directional flow with coherent highlights |
| Impulse | Qualified kick/drop events launch up to eight independently aged traveling highlight, heat or phase fronts; they decay spatially rather than flash the entire source |
| Interference | Evolving phase/angle interaction between coherent fields |
| Surge | Build progress increases complexity, flow and contrast within brightness limits; restrained movement remains without audio |
| Overdrive | Drop-oriented stronger flow, extra field interaction and coordinated fronts, with periodic intensity recovery |
| Resolve | Slows the fields, reduces material contribution to zero, then holds exact original pixels |

The controller consumes existing Shared Performance context and canonical musical-event identities, not another analyzer or guessed note/motif detector. Bass/high descriptors and qualified build progress modulate bounded energy; snare accents phase/direction. Auto Performance maps builds to Surge, drops to Overdrive, pre-drop/breakdown/outro to Resolve, intro to Current and ordinary active sections to Interference. Unsupported or unreliable grids fall back to elapsed motion time. No audio is required for ambient material movement.

All eleven canonical triggers are available: beat, kick, snare, downbeat, beat2, beat4, bar, bar4, bar8, phrase and drop. Pattern Change and Auto Performance are mutually exclusive. Manual pattern edits disable Auto while preserving Pattern Change; active events are consumed without replay after edits, null frames or resume. Audio Reactivity zero immediately clears accents/fronts/energy, including while paused, and returns Auto to the manual pattern. Pause freezes clocks, front ages and in-progress blends while allowing intentional manual edits. Speed zero freezes ambient motion independently of canonical accents. Seek, loop, track/source replacement and timing discontinuities reset bounded transient state; arbitrary-seek historical event reconstruction is not claimed.

## Settings and integration

The existing four collapsible groups and shared controls are used: Form, Motion, Material & Mood, Audio & Choreography. Material-specific controls hide unless the selected material or cycling permission makes them relevant; changing modes retains their values. Trigger is visible only with Pattern Change. Reset restores the full authored recipe.

Defaults follow the supplied brief: Transformation .65, Reconstruction 0, Identity .7, Ferro, Alpha mask, threshold .5, softness .05, Preserve Unaffected, detail/boundary .55; speed 1, direction 35°, turbulence .4, wave spread .5, phase separation .45, cycling off; Source Modulation/Source Colors, neutral ramp `#202b3b`/`#a6b5c8`/white, reflectivity .65, roughness .3, thermal contrast .55, spectral spacing .45, plasma interaction .5, brightness .55, emission .25; audio .8, impact .65, recovery .55, Current, Pattern Change/Auto/BPM Sync off, Phrase trigger, transition .65 seconds, Auto quality and seed 62891.

Registration, default restoration for older documents, finite/clamped normalization, serialization, provenance and modified/user-copy recipes use the existing catalog/store infrastructure. No database migration or separate entitlement is introduced. Source/Output UI and the standard direct layer enforce the normal lifecycle, context recovery and output-publication contract.

Changed implementation files are in `src/components/vyzualz/react/renderers/inlay/` (settings, controls, mask preview, source policy, performance controller, shader, renderer, layer and focused tests). Necessary shared integration is limited to `ReactTypes.ts`, `ReactCanvasEngineShell.tsx`, `CanvasPresetProvenance.ts`, `stores/reactStore.ts` and the existing direct-layer CSS selector groups. The prior CONTOUR implementation and concurrent Cinema changes are retained.

## Resource budget

One program, one VAO, one RGBA8 source texture, one RGBA32F field texture and at most one preparation worker are owned by the renderer. There are no feedback buffers or render targets. Two/three noise octaves and fixed eight-front/six-pattern/four-material bounds keep loops finite. Normally one material executes; explicitly enabled transitions can evaluate additional aligned materials.

Analysis long edge: Low 256, Balanced/Auto 512, High 768. Maximum padded field is about 1,572² pixels, approximately 37.7 MiB. Worst-case 4096² source plus field is approximately 101.7 MiB texture storage, excluding driver/drawing-buffer and bounded worker CPU storage. Transferred CPU field data is released after upload. Output long edge follows the existing Low 960, Balanced 1920, High 2560 and viewport-based Auto policy. Auto is a bounded viewport policy, not a measured GPU feedback controller. Disposal cancels workers/timers and deletes program, VAO and textures; context recovery uses the shared adapter.

## Validation and remaining review

Repeatable native-browser command: `node scripts/verify-canvas-inlay.mjs`. Ignored evidence is in `artifacts/canvas-inlay/`: material studies/contact sheet, all four materials × six patterns on five source families, clean references, three-source verse/build/pre-drop/drop/recovery frames, actual application-surface output, standard controls/mask preview, `review.json` and a WebM recorded from the published canvas while changing materials/patterns. No generated concept image is used as rendered evidence.

- 16 INLAY unit cases passed: public registration, old-save normalization, serialization/provenance, invalid values, exact endpoints, missing pool behavior, all material/pattern combinations, explicit cycling/manual precedence, all eleven trigger identities, pause/manual changes, bounded fronts, audio-zero authority, transport resets, section recovery and unreliable-grid fallback. Existing CONTOUR and render-routing suites also passed (18 additional cases).
- 260 distinct browser checks passed without page/WebGL errors. Angular SVG with holes/islands, thin PNG geometry, multicolor PNG with low alpha, portrait-aspect opaque artwork and the existing wide STAGELESS wordmark exercised every material/pattern. Default output alpha matched clean output within one 8-bit level. Exact endpoint sampling matched the existing clean renderer for all fits and rotated/positioned/scaled transforms; real application Clean Playback equivalence passed. Explicit luma/mask-only and replacement colors, visible material controls, cached fields, empty alpha, A→B→A, rapid source replacement, decoded video updates, canonical fronts, Resolve's exact hold, actual source/store routing, Show/Layer precedence, context recovery, normal output capability, serialization and published-canvas recording passed.
- Chromium reported ANGLE/Vulkan SwiftShader. Static fixture preparations took approximately 19–32 ms plus debounce/worker startup. Four-frame samples including `gl.finish()` averaged 5.53 ms at 480×270, 19.85 ms at 960×540, and 19.53 ms for logical 1920×1080 capped to 960×540 by Low quality. Fixture source/field storage was approximately 2.36 MiB; the published transition recording was 79,775 bytes. These are short software-renderer measurements, not certification of sustained 60 FPS at native 1080p.
- Focused TypeScript passed for all 14 touched/new TS/TSX files; touched-file ESLint passed with zero warnings; `npx vite build` passed (existing chunk-size advisory); `npm run audit:assets -- --check` passed with zero policy violations; diff whitespace review passed. Full repository TypeScript/build remains limited by the previously recorded `ModelArtifact.effectiveGeometry` test fixtures in `src/features/models/state/modelEditorStore.test.ts:57,146`; the known unrelated broad Canvas control/store failures were not rerun.
- Added runtime/test/source asset binaries: **0 bytes**. Only code, test tooling and Markdown are added; captures/recordings remain ignored. No original media or visual quality was removed.

Human visual acceptance precedes final catalog artwork/publication. Native target-GPU sustained performance, long-duration endurance, real portrait photography, authenticated cloud save/reload and physical Electron CAST receivers remain unverified. The local harness verifies the shared published frame and standard output capability, not external hardware or authenticated accounts. Review the material sheet/recording, then load real branding/photo/video in Canvas Source and compare preview, screenshot, recording and CAST at equal fit/aspect before final publication. No commit is requested by this task.
