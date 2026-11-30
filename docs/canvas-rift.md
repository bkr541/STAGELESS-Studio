# RIFT

CANVAS preset `canvas-rift` (renderer kind `rift`): the user's own wordmarks, logos and SVGs (still images) cut along straight lines that snap apart with the music, extruded into a stack of outline copies with coloured sides, under glow, downward streaks, chromatic edges, grain, vignette, a close-up camera and procedural light-leak flashes. Inspired by an After Effects "split text" tutorial clip (CC Split plus repeated stroke layers); none of its text or assets are used. Video is not supported yet: video shows the background and light only, and video items in a pool are skipped.

## How it works

The source's outline is CONTOUR's exact signed distance field (`ContourDistance.worker.ts`, reused unchanged). Everything else is one shader, working in aspect space (short side = 1):

- **Camera:** zoom about a drifting focus, so a wordmark plays as extreme close-ups.
- **Cuts:** one to four lines (angle, offset, gap, slide). Each side of each line is pushed away from it and slid along it; a pixel whose sample crosses its line is in the gap. Slot 0 follows Cut Angle; the others are seeded and re-angled on each snare and drop.
- **Line-stack extrusion:** up to 64 stepped copies of the outline toward Extrusion Direction, nearest first; each copy is a thin line (Line Weight) plus a faint side fill (off when the front face is hidden), coloured from the side colour (front) to dark (back).
- **Front face:** white, the source's colours, or hidden (lines only), with chromatic fringes at its edge.
- **Light:** halo glow, downward streaks, a three-blob warm light leak (screen blend), vignette and grain over a filled background (or transparent).

Side colours: Split (cyan on the left half of the artwork, red on the right; a snare swaps them), Cyan, Red or Custom.

## Programs and music

| Program | Behavior |
| --- | --- |
| Slice | One cut that breathes open and closed. |
| Shatter | Two to four cuts opening in turn. |
| Extrude | Extrusion depth swells and recedes. |
| Outline | Front face hidden; the line stack draws itself over each bar. |
| Flythrough | Close-up camera pushing across the artwork. |
| Leak | Light-leak flashes on bars with breathing cuts. |

Kick snaps the gaps open; snare re-angles the cuts and swaps the sides; transients flicker the streaks; build deepens the extrusion and pushes the camera in; drop opens every cut with a light-leak flash. Auto Performance: drop → Shatter, build → Flythrough, pre-drop → Extrude, breakdown/outro → Outline, bridge → Leak, otherwise Slice. Events use canonical identities from the shared performance context; pause holds; seek, loop and track replacement reset.

## Sources and controls

Source: Active Media or Media Pool (stills only, in pool order, one per four-bar block with a beat grid). Controls: Form (Transformation, Source Mix, Shape Detection, Detection Threshold, Cuts, Cut Gap, Cut Slide, Cut Angle, Extrusion Depth, Extrusion Lines, Line Weight, Extrusion Direction, Front Face), Motion (Speed, Close-Up Zoom, Camera Drift, Recovery Speed), Material & Mood (Side Colors and custom colours, Glow, Streaks, Chromatic Edge, Grain, Vignette, Light Leak, Fill Background and colour, Quality, Seed), Audio & Choreography (Audio Reactivity, Impact Strength, Pattern, Pattern Change and Trigger, Auto Performance, Sync BPM, Transition Duration). Low quality caps extrusion at 16 lines. Shape Detection Alpha treats an opaque photo as a full-frame shape; Brightness extrudes its bright regions.

## Files

`src/components/vyzualz/react/renderers/rift/` (settings, source policy, performance, shaders, renderer, layer, controls, tests); shared integration mirrors ERODE in `ReactTypes.ts`, `ReactCanvasEngineShell.tsx`, `canvasPerformance/CanvasPresetProvenance.ts`, `stores/reactStore.ts` and `styles/reactView.css`.

## Status

Focused tests: `npx vitest run src/components/vyzualz/react/renderers/rift`. One headless render of a wordmark in four programs (git-ignored `artifacts/rift/`); the outline field took 49 ms. Known look differences from the reference: the Split scheme divides colour at the artwork's vertical centre line rather than per letter. Not yet checked: the preset inside the running app with music, real-GPU timing (the extrusion loop is the heaviest part), catalog artwork, and owner visual acceptance.
