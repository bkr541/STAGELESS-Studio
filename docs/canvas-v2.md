# Canvas V2

## Purpose

Canvas V2 is the engine that will replace the current CANVAS (`docs/canvas.md`). The current CANVAS keeps running unchanged until Canvas V2 is complete (design, architecture, functionality and scenes); the legacy engine is then removed.

The React View engine ID is `canvasV2`. It is listed in the engine dropdown directly after CANVAS, with the label `CANVAS V2`.

## Current state

Canvas V2 has the standard React workspace, one scene (CLEAN), a Media Bank and the media actions. It has no other scenes, no controls and no effects, and it shares no renderer or settings with the current CANVAS. The one exception is Media Pools, described under Media actions.

| Area | Canvas V2 |
|---|---|
| Left window | SOURCE and LAYERS tabs. SOURCE holds the Media Bank (one row of the library's four-across tiles, holding up to 4 items) above the standard Media Library group. LAYERS is empty |
| Right window | SCENES, DESIGN, REACT and OUTPUT tabs. SCENES lists CLEAN under the standard search; DESIGN shows the four standard groups (Master Controls, Design, Effects, Palette) with no controls; REACT has PERFORMANCE (an empty Reactive Controls group) and ANALYSIS (the shared music analysis) subtabs; OUTPUT is the shared recording and cast panel |
| Centre | The stage (a canvas the Output tab captures), the shared Track Map and Performance Pads |

### CLEAN scene

Like CLEAN PLAYBACK in the current CANVAS, CLEAN shows the source as it is: the first Media Bank item, fitted inside the frame, with no effect or processing. An empty Media Bank shows an empty frame. Images and videos are loaded through the same cross-origin-safe loader Headliner's backdrop uses (`headliner/HeadlinerBackdrop.ts`), so the stage stays capturable. Videos play muted and looped; they are not yet tied to the transport.

### Media actions

Clicking a Media Library item opens the standard popover with two actions:

- **Add to Media Bank** appends the item to the Media Bank. It is refused, with a message in Notifications, when the item is already in the bank or the bank holds 4 items.
- **Add to Pool** is the current CANVAS's own `MediaAddToPoolPicker`, unchanged. Media Pools are therefore the current CANVAS's pools (`canvasOrchestrationSettings.mediaPools`), and the library has its POOLS tab so pools can be created. Canvas V2 does not yet use a pool for anything.

The Media Bank and the selected scene are saved per account in `drmvyz:canvas-v2` (`canvasV2Store.ts`). The bank stores media ids only, so an item shows "Loading…" until the library has loaded it.

## Files

- `src/components/vyzualz/react/canvasV2/CanvasV2Workspace.tsx`: the stage and the panels above. `CanvasV2Scenes.ts`: the scene list. `canvasV2Store.ts`: the saved Media Bank and scene.
- `reactEngineCatalog.ts`, `reactWorkspaceComposition.ts`, `ReactView.tsx`, `ReactEnginePanel.tsx`: the engine id, its left tabs and the wiring.
- `src/stores/reactStore.ts`: Canvas V2 is a standalone engine (no React preset), so choosing it clears the active preset and persists across restore.
- `public/layout-lab/engine-backgrounds/*-canvasV2.svg`: provisional dropdown artwork, the CANVAS artwork rotated in hue. Replace when Canvas V2 has its own identity.
- Tests: `canvasV2/CanvasV2Workspace.test.tsx`.

## Removing the legacy CANVAS

The Media Library group's layout comes from the `.rv-canvas-library-shell` and `.rv-canvas-engine-panel` rules in `src/styles/reactView.css`, which Canvas V2 shares with the current CANVAS. Keep or rename those rules when the old engine goes.

When Canvas V2 replaces CANVAS, remove the `canvas` engine id and its store state, panels, presets and tests (move `canvasOrchestrationSettings.mediaPools` and `MediaAddToPoolPicker` to Canvas V2 first, because Add to Pool uses them), then drop the Canvas V2 dropdown label's "V2" and the `-canvasV2` artwork suffix. Nothing in Canvas V2 imports the current CANVAS engine, so this removal does not touch it.
