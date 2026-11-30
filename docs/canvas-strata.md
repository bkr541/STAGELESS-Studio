# STRATA

CANVAS preset `canvas-strata` (renderer kind `strata`): the user's own still images and SVGs rendered as a depth heat map. Inspired by two reference clips of concert footage run through monocular depth estimation and a heat gradient map; no reference footage is shipped. Video is not supported yet: a video selected as Active Media shows a brightness stand-in with a notice, and video items in a pool are skipped.

## Depth

| Source | Depth | Where |
| --- | --- | --- |
| Opaque raster image (Auto, or Depth Source = Depth Model) | Depth Anything V2 Small, int8 ONNX, run locally through the existing `onnxruntime-web` (proxy worker, off the UI thread). Input resized to a 518-pixel long edge in multiples of 14; output normalized between the 2nd and 98th percentiles (1 = nearest). | `StrataDepth.ts`; model in `public/models/depth-estimation/` with `NOTICE.txt` and the Apache-2.0 licence. Only the Small checkpoint is Apache-2.0; Base/Large/Giant are CC-BY-NC and must not be shipped. |
| SVG or transparent image (Auto, or Shape) | Distance inside the alpha shape from CONTOUR's exact distance worker, square-root rounded so shapes read as raised volumes. | `strataShapeDepth` |
| Brightness | A blurred luminance stand-in; also shown while model depth is preparing and for video/live sources. | shader |

Depth is computed once per image and kept in a 24-entry in-memory cache, so pool items are reused as the pool cycles. The renderer upsamples the low-resolution depth with a joint bilateral filter guided by the full-resolution source, so depth edges follow image edges.

Measured once in headless Chromium (SwiftShader, WASM backend): model depth 2.3 s for a 924 × 520 photo; shape depth 64 ms for an SVG. Not measured on real GPU hardware.

## Look and programs

Depth runs through a five-stop palette (near dark, far glowing; **Invert Depth** flips it): Ember, Infrared, Aubergine, Amber Stage, Plasma, Abyss or Custom. Six programs, blended over **Transition Duration**:

| Program | Behavior |
| --- | --- |
| Glow | Kicks pump the exposure up the ramp and decay (the first reference). |
| Palette Swap | Each bar cuts to the next palette in about 60 ms (the second reference's maroon / crimson / aubergine / amber cuts). |
| Sonar | Each kick sends a band of light from the nearest depth to the farthest. |
| Strata | Depth quantized into soft-edged bands; the count rises with the music. |
| Focus Sweep | A glowing slice sweeps through depth; a build pulls it from near to far. |
| Surge | Drop: all of the above, palette cuts and a stronger parallax push. |

Always on: a snare flashes a brief near/far inversion; depth-separated parallax drift (near moves more than far); rim light where depth changes sharply; far-field glow. Auto Performance maps sections: intro/outro/breakdown → Glow, verse → Sonar, bridge → Palette Swap, build → Focus Sweep, pre-drop → Strata, drop → Surge. Palette Cycling (default on) also cuts on the trigger and on a drop. Events come from the shared performance context with canonical identities (no replay after null frames, edits or resume); pause holds; seek, loop and track replacement reset.

## Sources and controls

Source: Active Media or Media Pool (stills only, in pool order, one per four-bar block with a beat grid). Controls follow the CANVAS groups: Form (Transformation, Source Mix, Depth Source, Invert Depth, Near/Far Limit, Depth Curve, Edge Detail, Strata Bands, Band Softness), Motion (Speed, Depth Parallax, Focus Width, Wave Spread, Recovery Speed), Material & Mood (Palette and custom colors, Exposure, Rim Light, Far Glow, Quality, Seed), Audio & Choreography (Audio Reactivity, Impact Strength, Pattern, Pattern Change and Trigger, Auto Performance, Palette Cycling, Sync BPM, Transition Duration). Transformation 0 or Source Mix 100% is the clean source.

## Files

`src/components/vyzualz/react/renderers/strata/` (settings, source policy, depth, performance, shaders, renderer, layer, controls, tests). Shared integration mirrors INLAY: `ReactTypes.ts`, `ReactCanvasEngineShell.tsx`, `canvasPerformance/CanvasPresetProvenance.ts`, `stores/reactStore.ts`, `styles/reactView.css`.

## Status

Focused tests: `npx vitest run src/components/vyzualz/react/renderers/strata`. One headless render of a photo and an SVG in four looks (git-ignored `artifacts/strata/`). Not yet checked: the preset inside the running app (Source panel, pool cycling with music), real-GPU timing, catalog artwork, and owner visual acceptance.
