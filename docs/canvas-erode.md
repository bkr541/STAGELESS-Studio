# ERODE

CANVAS preset `canvas-erode` (renderer kind `erode`): the user's own wordmarks, logos and type artwork (still images and SVG) split into pieces, usually letters, each animated on its own: typeset, eroded like decaying ink, stuttered, smeared, scattered and reassembled with the music, under a film layer and a lens layer. Inspired by three reference clips (distressed film type, digital stutter and smear, chromatic glow); no reference material is shipped. Video is not supported yet: a video selected as Active Media gets the film and lens layers only, and video items in a pool are skipped.

## Pieces

`ErodePieces.ts` (in a worker) labels 8-connected components of the source mask: alpha, or brightness when the source is opaque (Piece Detection: Alpha / Brightness / Inverted Brightness, with a threshold). Parts under 10% of the largest piece's area (an i's dot, accents, punctuation) merge into the nearest larger piece they overlap horizontally. Pieces are ordered in reading order and capped at 64 (extras fold into the nearest piece). A two-pass chamfer distance gives each covered pixel its distance from its piece's edge, so erosion can start at the edges. The result is one RGBA8 texture (piece index, edge distance, coverage) plus a box per piece.

Limit: letters that touch in the artwork (some serif pairs, script, heavy kerning) are one piece and move together. Measured once: 4 pieces for a bold serif "CHAOS" whose H and A touch, prepared in 29 ms.

## Look and programs

Per piece, the shader maps each output pixel back into the piece's own frame (offset, scale, rotation) and keeps it only where the field says it belongs to that piece, then applies smear (directional trail), ghost (a faint copy of the next piece, the letter-morph look), edge-biased grunge erosion (stains and cracks anchored to the piece) and visibility. Over the frame: film (grain, dust, occasional scratches, frame flicker) and lens (RGB split, bloom, softness), with a tint.

| Program | Behavior |
| --- | --- |
| Typeset | Pieces arrive one after another (restarting each bar), then hold. |
| Erode | Ink decays and regrows in waves across the pieces. |
| Stutter | Each piece steps between brightness levels, sometimes to nothing, with baseline jitter. |
| Smear | Directional trails and ghosting. |
| Scatter | Pieces drop below the line, shrink, tilt and reassemble over two bars. |
| Signal | Clean type with RGB split and bloom pulses. |

Music: kick bursts erosion and dropouts on a seeded share of pieces; snare spikes the RGB split; transients flicker the film; build deepens erosion; drop scatters every piece, then they reassemble. Auto Performance: intro/outro → Typeset, verse → Smear, build → Erode, pre-drop → Stutter, drop → Scatter, otherwise Signal. The Readability Floor keeps a seeded share of pieces legible. Events use canonical identities from the shared performance context; pause holds; seek, loop and track replacement reset.

## Sources and controls

Source: Active Media or Media Pool (stills only, in pool order, one per four-bar block with a beat grid). Controls: Form (Transformation, Source Mix, Piece Detection, Detection Threshold, Erosion Depth, Edge Bias, Readability Floor), Motion (Speed, Baseline Jitter, Drop Distance, Smear Length, Smear Direction, Recovery Speed), Material & Mood (Ink Grunge, Film Grain, Dust & Scratches, Flicker, RGB Split, Bloom, Softness, Tint, Quality, Seed), Audio & Choreography (Audio Reactivity, Impact Strength, Pattern, Pattern Change and Trigger, Auto Performance, Sync BPM, Transition Duration). Low quality skips bloom and softness taps.

## Files

`src/components/vyzualz/react/renderers/erode/` (settings, source policy, pieces and worker, performance, shaders, renderer, layer, controls, tests); shared integration mirrors STRATA in `ReactTypes.ts`, `ReactCanvasEngineShell.tsx`, `canvasPerformance/CanvasPresetProvenance.ts`, `stores/reactStore.ts` and `styles/reactView.css`.

## Status

Focused tests: `npx vitest run src/components/vyzualz/react/renderers/erode`. One headless render of a wordmark in four programs (git-ignored `artifacts/erode/`). Not yet checked: the preset inside the running app with music, real-GPU timing (the shader loops over pieces and samples the scene several times for split, bloom and softness), catalog artwork, and owner visual acceptance.
