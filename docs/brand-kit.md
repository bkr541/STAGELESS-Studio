# Brand Kit

## Purpose

Brand Kit is the shared personalization system for palettes, logos, image assets, overlays, application accents, and engine-aware preset treatment. It provides one normalized source of brand identity without requiring each engine to invent a separate asset store.

## Canonical implementation

| Responsibility | Current authority |
| --- | --- |
| Types | `src/features/personalization/BrandKitTypes.ts` |
| Store | `src/features/personalization/brandKitStore.ts` |
| Database adapter | `src/features/personalization/brandKitDb.ts` |
| Normalization | `src/features/personalization/brandKitNormalization.ts` |
| Effective palette | `src/features/personalization/effectivePalette.ts` |
| Palette extraction | `src/features/personalization/paletteExtraction.ts` |
| Color-space utilities | `src/features/personalization/paletteColorSpace.ts` |
| Asset runtime | `src/features/personalization/brandAssetRuntime.ts` |
| Asset compositing | `src/features/personalization/brandAssetCompositor.ts` |
| React preset resolution | `src/features/personalization/resolveBrandedReactPreset.ts` |
| Effective React presets | `src/features/personalization/useEffectiveReactPresets.ts` |
| Active overlay | `src/features/personalization/useActiveBrandOverlay.ts` |
| Settings UI | `src/features/personalization/components/` |
| LaserDMX integration | `src/features/personalization/laserDmxPersonalization.ts` |

## Settings interface

Brand Kit uses a compact Brand Library beside a padded kit detail pane. The preview and tab strip stay fixed at the top of the detail pane; only the selected tab content scrolls. The library scrolls independently when needed. Below 760px the library stays above the detail in a separate pane.

- **Brand Library**, headed by the standard Carbon folder glyph, lists every kit as a card: the name in the kit's primary color, and "Active kit" or "Saved kit". A card also shows "Syncing" or "Sync failed" for that kit only. The icon-only plus action at the right of the library heading opens an inline name field. Each record has a right-aligned, icon-only overflow menu with Rename, Duplicate, Export, Personalization diagnostics and Delete. Opening a record menu selects that kit; Delete asks for confirmation.
- **Kit detail** starts with the Brand Preview and tab strip, without a duplicate name/status row. "Set as Active" is available from an inactive kit's record menu. Rename fields, deletion confirmation, diagnostics, and sync status appear in the scrolling tab content.
- **Brand Preview** draws the selected kit's name and palette from the kit itself, so an inactive kit can be previewed and edited without changing the performance.
- **Tabs:** Overview (Personalization toggles plus Brand Assets and Engine Configuration summaries), Assets, Palette, and Engines. Everything inside the detail uses the nested group-header role (`DualRailNestedScope`).
- **Asset groups** use two columns when the detail pane is wider than 600px, falling back to one column in narrower panes.
- **Sync status** at the bottom reports this kit's own state from `kitSync` in the store, with Retry on failure.

Selecting or editing a kit never activates it; only "Set as Active" does. A newly created kit becomes active only when no kit is active. Duplicate copies the settings and asset links into a new, inactive kit named "<name> copy". Export downloads a `stageless.brand-kit` JSON file of the kit's settings; linked media is listed by role and name, not embedded. There is no import yet.

The personalization diagnostics describe the active kit and open only from the overflow menu.

## Data model

Brand Kit data includes normalized identity, palette, extracted palette metadata, assets, and engine personalization settings as defined by `BrandKitTypes.ts`.

The store is the client authority. `brandKitDb.ts` persists supported fields through Supabase when configured. An unavailable database must be represented as a clear synchronization state, not by silently discarding local edits.

Normalization is required at every storage boundary. Renderer-facing code must not consume unvalidated database JSON directly.

## Palette authority

`effectivePalette.ts` resolves the palette available to engines. The effective palette may incorporate authored colors, extracted media colors, and configured fallback behavior.

Palette extraction and color-space conversion are preparation tasks. They must not run in the render hot loop.

Engines may map palette roles into their own typed color parameters, but they must retain a traceable relationship to the effective palette and must not mutate the saved Brand Kit while rendering.

## Assets and overlays

`brandAssetRuntime.ts` resolves stored assets into runtime image resources. `brandAssetCompositor.ts` applies supported compositing behavior.

`useActiveBrandOverlay.ts` owns the active React View overlay state. It must:

- Resolve only the selected valid asset
- Report idle, loading, ready, and error states
- Release replaced runtime resources
- Keep failed assets from blocking the base engine output
- Avoid storing decoded image objects in persistent state

Brand overlays are output treatment, not a substitute for an engine's own media source model.

## Engine integration

Current integration paths include:

- React preset palette and overlay resolution
- Shader palette uniforms, color parameters, and texture assets
- PixGrid recolor and overlay modes
- LaserDMX color personalization within fixture and safety limits
- Sound Drawing shortcuts and source treatment
- Application accent personalization

An engine integration must use the shared effective palette and asset runtime rather than reading Brand Kit storage independently.

## Preset resolution

`resolveBrandedReactPreset.ts` and `useEffectiveReactPresets.ts` derive runtime preset variants. Derived presets must preserve stable base preset identity and must not overwrite built-in definitions.

Branding is a runtime or user-authored overlay. Removing or disabling Brand Kit treatment must restore the canonical preset without requiring a reload.

## Persistence and synchronization

Persistent Brand Kit fields must remain serializable. Do not persist:

- `ImageBitmap`, `HTMLImageElement`, canvas, texture, or blob handles
- Subscription callbacks
- Loading promises
- Render diagnostics
- Temporary extracted-pixel buffers

Database failure, signed-URL expiry, missing assets, and incomplete palette extraction require explicit recoverable states.

## Accessibility and diagnostics

Palette and asset controls must use text labels in addition to swatches or thumbnails. Errors and synchronization status must not rely on color alone.

`BrandPersonalizationDiagnostics.tsx` is the user-facing diagnostic surface. Diagnostic history and extraction samples must remain bounded.

## Validation

Brand Kit tests cover storage foundations, settings, palette extraction, effective palette resolution, asset runtime and compositing, React integration, application accents, and LaserDMX personalization under `src/features/personalization/__tests__/`.
