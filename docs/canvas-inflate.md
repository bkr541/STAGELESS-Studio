# INFLATE

INFLATE (`canvas-inflate`, renderer kind `inflate`, nested settings version 1) is the fourth implementation from the [source-derived CANVAS family](canvas-source-preset-family.md). It is selectable under CANVAS → SYSTEM for visual review. Final catalog artwork/publication awaits user acceptance of real rendered examples. ANAMORPH remains outside this change.

## Source-derived volume

Transparent PNG/rasterized SVG coverage determines the geometry, including internal holes and disconnected regions. A worker thresholds the explicit Alpha, Luminance, Inverted Luminance or Full Frame mask, labels connected regions and applies Minimum Island Area only when the user sets it above zero. Two exact Euclidean distance transforms supply signed distance, positive inside. Source RGB is used for front material, not geometry height; this differs from TERRAFORM luminance relief.

A consistent planar triangulation is clipped against signed zero. Interior vertices receive positive front and negative rear heights. Boundary intersections share a single zero-height vertex between both shells. Front/rear triangles have opposite winding, joining at a genuinely closed curved perimeter. Averaged triangle normals smooth the curved cross-section, including the seam. There are no stacked logo planes, prebuilt wordmarks, inferred SVG paths or static original overlaid on the sculpture. Side/rear captures and mesh edge-incidence tests demonstrate volume and depth testing.

| Profile | Thickness function |
| --- | --- |
| Pillow | Bounded square-root distance profile with a rounded crown; thin-region depth is capped |
| Local-width Dome | Distance normalized by connected-region maximum, with a smooth elliptical dome and bounded thin-region compensation |
| Rounded Slab | A uniform cap beyond a configurable rounded edge region |

Volume Depth, pressure and bounded traveling depth waves deform the cached volume in the vertex shader. Normals use the corresponding inverse-transpose deformation, including the wave gradient. XY topology remains unchanged and depth scale stays positive while active, avoiding fold-through. Projection and depth testing show actual sides and the generated rear. Contain/stretch framing uses conservative rotated bounds to keep ordinary inspection views readable; Cover preserves intentional cropping. Existing scale, XY position, rotation and source fit remain authoritative.

Opaque images explicitly use a full-frame textured pillow/slab; there is no subject extraction. Explicit tonal masks are available for user-selected high-contrast regions. Source Colors preserves front colors; Chrome/Solid are deliberate material alternatives. Satin retains source modulation. Side/rear material comes from Tint and independently authored procedural reflections, not information recovered from a flat image. Roughness, metallic, ambient light and moving studio highlights are bounded. The supplied VecTools/3DOS links are conceptual references; no third-party implementation, package or asset was copied.

## Source handling, caching and restoration

Analysis long edges are Low 256, Balanced/Auto 512, High 768. Geometry long edges are approximately 160/320/512 cells, plus padding cells. Full-frame sources need at most 128 cells along their long edge because the domain has no silhouette holes. All tiers have explicit vertex/index budgets. Small strokes, holes and regions can simplify below the selected grid: status reports grid dimensions and any entirely missed connected regions. Increase Geometry Detail or adjust the explicit threshold for delicate artwork. Zero Minimum Island Area performs no intentional island filtering; it cannot guarantee sub-grid detail recovery.

Geometry preparation debounces for 125 ms and runs off the render loop. Cache identity includes source/revision, dimensions, mask/threshold, profile, roundness, island filter and geometry tier. Threshold dragging stays local to the inspector and commits to the recipe on interaction end, including keyboard/blur. Obsolete jobs are terminated and stale IDs rejected. While preparing, the active original is displayed. Empty masks, unreadable sources, worker/allocation failure and geometry-budget excess retain the original with a status; no fabricated object replaces it.

Static source textures cache once. Video and dynamic canvas input use a stable full-frame volume and update only source pixels. Video uploads use decoded-frame counts where available, otherwise media time. Dynamic alpha/luminance remeshing is intentionally unavailable and reported. A Source inspector preview shows the committed threshold mask; video preview explicitly describes full-frame treatment. Pool mode uses the source browser instead of a misleading fixed mask preview.

Active Media, named/active Media Pools and explicit Default Visual use existing media resolution and decoding. Qualified shared four-bar blocks select available pool entries. Manual media selection returns to Active Media; missing selected media and empty pools do not silently substitute the default. The explicit sample is original abstract geometry outside the renderer.

Transformation zero, Source Reconstruction 100%, Volume Depth zero and a completed Resolve hold use the existing exact clean-source presentation and a dedicated original-sampling shader. A flattened threshold mesh is not presented as exact restoration. Near zero, deformation, lighting, alpha and framing converge toward source; the final endpoint restores all original antialiasing and pixels. Material interpolation stays on the current surface, without a persistent second original image. The browser harness checks near-zero convergence as well as exact endpoints against Clean Playback at all fits and transformed framing.

## Choreography and controls

| Pattern | Behavior |
| --- | --- |
| Pressurize | Starts flat, increases pressure and settles at a readable angle; qualified Auto build progress drives pressure directly |
| Chrome | Sustained volume with a broad moving reflection/highlight and gentle orbit |
| Pulsation | Bass/energy and canonical kicks modulate bounded depth, with secondary traveling pressure waves |
| Compression | Depth contracts periodically and a qualified impact releases it toward volume |
| Sculpture | An explicitly selected object inspection excursion reveals sides/rear and returns smoothly; the camera itself stays within Orbit/Pitch ranges |
| Resolve | Flattens and aligns, reduces the material contribution, then holds exact original source |

The controller consumes the existing Shared Performance context, event identities and transport helpers. It adds no analyzer, private beat grid, guessed notes or motif detector. Qualified high-band evidence adds restrained highlights; snare/transient accents alter lighting. Phrase facts produce a bounded frontal settle. Auto maps build to Pressurize, drop to Pulsation, pre-drop/breakdown/outro to Resolve and ordinary passages to Chrome. Pattern Change supports beat, kick, snare, downbeat, beat2, beat4, bar, bar4, bar8, phrase and drop. Pattern Change and Auto are mutually exclusive; manual pattern edits disable Auto while preserving Pattern Change and consuming already-active events.

Pause holds clocks, pressure progress and pattern blends while allowing intentional manual edits. Speed zero holds ambient travel; structural pressurization/recovery remains separate. Invalid/missing grids use elapsed time. Audio Reactivity zero clears audio accents and returns Auto to the manual pattern. Seek, loop, track/source replacement and timing discontinuities reset transient controller state, without historical event replay. Material/finish settings remain user-owned. Seed changes the repeatable wave/light phase, not source topology.

The four standard shared control groups are Form, Motion, Material & Mood, and Audio & Choreography. Percentages persist normalized, with degrees/multipliers where appropriate. Defaults follow the brief: Transformation .65, Reconstruction 0, Identity .7; Alpha mask, threshold .5, Pillow, depth .5, roundness .65, minimum island 0, Auto geometry; pressure travel/compression .45, orbit 25°, pitch 10°, dolly .1, speed 1; Source finish/colors on, white Tint, metallic/roughness .35, light sweep .45, ambient .3; audio .8, impact .65, recovery .55, Pressurize, Auto/Pattern Change/BPM Sync off, Phrase trigger, transition .65 s, Auto quality and seed 84863.

Registration, finite/clamped normalization, older-save defaults, serialization, provenance and modified/user-copy behavior use the existing catalog/store. The direct adapter owns lifecycle, context recovery and publication. Preview, screenshot, recording and supported CAST paths consume the same published frame. Shows and authored Layers retain ownership; INFLATE is direct-only, not an authored layer recipe. No database migration, entitlement or new engine is introduced.

## Resources and implementation

One worker, two shader programs (volume/clean), two VAOs, one source texture and one vertex/index buffer pair are owned per layer. Geometry uploads once after preparation; source/depth/material/camera animation does not remesh. Limits are 70k/240k/600k vertices and six indices per vertex for Low/Balanced/High. Over-budget input reports a failure and original fallback. Source uploads cap at the device/4096 edge. The maximum source texture is 64 MiB and High geometry buffers are bounded to about 32 MiB; worker temporary arrays/maps, color/depth/MSAA drawing buffers and driver allocations are additional. Transferred CPU mesh arrays are released after upload.

Output follows the existing Low 960, Balanced 1920, High 2560 and viewport-based Auto policy. Auto is bounded, not a GPU feedback controller. Disposal cancels timers/workers and releases programs, textures, VAOs and buffers. Sustained performance on native target hardware remains an acceptance item.

New implementation files are in `src/components/vyzualz/react/renderers/inflate/`: settings, controls, source/mask preview, geometry/worker, controller, shaders, renderer, layer and tests. Shared integration is limited to `ReactTypes.ts`, `ReactCanvasEngineShell.tsx`, `CanvasPresetProvenance.ts`, `stores/reactStore.ts` and the established direct-layer CSS selectors. Concurrent Admin Console changes are outside this task and retained.

## Validation and remaining review

Repeatable command: `node scripts/verify-canvas-inflate.mjs`. Ignored evidence is in `artifacts/canvas-inflate/`: five source families × six patterns, profile comparisons, front/side/rear views, three-source verse/build/pre-drop/drop/recovery captures, real application output and controls, `review.json` and a recording from the published canvas. Contact-sheet labels are development evidence only; none appear in performance output.

- **21 new unit cases passed:** closed seam edge incidence, positive volume/outward winding, finite unit normals, sphere/annulus Euler characteristics, thin strokes, separated islands and edge-touching/full-frame masks; distinct profiles and explicit island filtering; opaque/tonal/empty domains; registration, normalization, serialization/provenance and endpoints; all eleven trigger identities; pause/manual/resume authority, qualified build progress, audio zero, Resolve hold and transport resets.
- **126 distinct browser checks passed**, with no page/WebGL errors. Five sources cover angular SVG with holes/islands, thin PNG, multicolor/low-alpha PNG, portrait-aspect opaque artwork and the existing wide STAGELESS wordmark. Verified six patterns, side/rear geometry and generated rear material, all three profiles, caching, shape regeneration, empty/tonal masks, exact clean fits/transforms, near-zero restoration, A→B→A with obsolete-worker cancellation, video retaining a full-frame volume, canonical pressure accents/recovery, actual source/store routing, Show/Layer ownership, context recovery, controls/serialization, threshold commit and published recording.
- **Measured software-renderer evidence:** Chromium reported ANGLE/Vulkan SwiftShader. Low-tier preparations on the five sources took about 19–30 ms, excluding the 125 ms debounce and worker startup. Angular artwork generated 5,214 vertices/10,416 triangles; the full-frame portrait generated 19,640/39,276. No entire connected regions were missed on these fixtures. Short samples including `gl.finish()` averaged 6.18 ms at 480×270, 11.88 ms at 960×540 and 9.95 ms for logical 1920×1080 capped to 960×540 by Low. The angular fixture used about 0.49 MiB source texture and 0.28 MiB mesh buffers. The published transition recording was 452,707 bytes. These are software samples, not sustained native 1080p/60 FPS certification.
- Focused TypeScript passed for 16 touched/new TS/TSX files; touched-file ESLint passed. `npx vite build` passed with the existing chunk-size advisory; the MEMBRANE, preset-provenance and render-routing suites passed 30 regression cases; asset audit passed with zero policy violations. Diff review passed. Previously identified full-repository `ModelArtifact.effectiveGeometry` fixture errors and unrelated broad Canvas control/store failures were not rerun.
- Runtime/test/source asset binaries: **+0 bytes**. Only code, test tooling and Markdown are added; captures/recordings remain ignored. No original media was removed or downgraded. No commit was requested.

Human visual acceptance precedes final catalog artwork/publication. Native GPU sustained performance, long-duration endurance, real portrait photography, authenticated cloud save/reload and physical Electron CAST receivers remain unverified. Dynamic video cutout remeshing is outside the supported initial mode. Review the real side/rear views and recording, then test branding/photo/video in Canvas Source and compare preview/screenshot/recording/CAST at equal fit/aspect before final publication.
