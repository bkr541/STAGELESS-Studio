# Layout Lab tab workspace

Layout Lab opens from the application launcher into a separate 1600×1000 window. Its outer canvas has 48px top/bottom padding and 128px left/right padding. Its underline tabs contain design studies with local interaction state. The popup injects shared controls, tab spacing, typography and the styles each study uses.

Click a tab to select it. Click the selected tab again, double-click a tab, or press F2 to rename it. Enter or leaving the input saves; Escape cancels the edit without closing the popup. Blank names are discarded, and names are limited to 80 characters. Arrow keys, Home and End select tabs.

Names and the selected slot persist in localStorage under `drmvyz.layoutLab.tabs.v1`, as `{ version: 1, tabs: [{ id, name }], activeTabId }`. Storage belongs to this browser/application origin; clearing its data removes saved names. If saving fails, Layout Lab displays a session-only message.

The former Preset Cards slot (`layout-lab-tab-02`) was retired when Matte Frame became the [production poster style](react-preset-thumbnails.md). Saved workspaces keep the names and IDs of the remaining slots. The Left nav bar slot (`layout-lab-tab-05`) and its mockups are also retired after promotion to the production sidebar. The Audio Dock slot (`layout-lab-tab-14`) and its mockups are retired. The Performance Pad slot (`layout-lab-tab-01`), Preset Filter (`layout-lab-tab-16`), Output (`layout-lab-tab-17`) and DOC OPTIONS (`layout-lab-tab-18`) are also retired. Their study sources remain available as references; their IDs are not reused. A workspace last opened on a retired slot defaults to Engine dropdown (`layout-lab-tab-03`); remaining names and IDs are preserved.

## Permanent content references

| Default name | Permanent tab ID | Permanent panel ID |
| --- | --- | --- |
| Engine dropdown | `layout-lab-tab-03` | `layout-lab-tab-03-panel` |
| Tab 6 | `layout-lab-tab-06` | `layout-lab-tab-06-panel` |
| Brand Kit | `layout-lab-tab-07` | `layout-lab-tab-07-panel` |
| AUTH | `layout-lab-tab-08` | `layout-lab-tab-08-panel` |
| Record Listing | `layout-lab-tab-09` | `layout-lab-tab-09-panel` |
| UI Preview | `layout-lab-tab-12` | `layout-lab-tab-12-panel` |
| Mobile | `layout-lab-tab-13` | `layout-lab-tab-13-panel` |
| Live Input | `layout-lab-tab-15` | `layout-lab-tab-15-panel` |
| Track Manager | `layout-lab-tab-19` | `layout-lab-tab-19-panel` |

Renaming changes only `name`. Future elements must be associated with these permanent IDs, never a label or a slug derived from a label. Tab wrappers and panels expose `data-layout-lab-tab-id`; each tab's `aria-controls` points to its panel. Panels remain mounted while switching tabs. To locate a renamed study in a later session, read its current label and permanent ID from the DOM or the stored mapping above. This storage schema saves tab metadata, not study data.

The `layoutLab/` directory contains the tab metadata, study components, styles and tests. Other `layout-lab-*.md` documents describe archived studies.

## Live Input studies

Level Meter, Frequency Bars, Live Scope, and Meter with Expandable Detail are four static dock mockups. Each shows the selected device, live status, signal display, and source control at compact height. The last study shows the collapsed meter and the expanded spectrum together.

## Track Manager studies

Proposal mockups for renaming Lyric Manager to Track Manager, for approval before production work. Each study renders the production Lyric Manager components and stylesheets inside its own iframe: Overview, Overview with details being edited, Track Map, Lyrics, the four AI Extract steps (No lyrics yet, Choose source, Extracting, Done), the 960px laptop layout (Tracks as a slide-over drawer, Inspector docked) and the renamed sidebar item. The page loads only the production `layoutLab*Fixture.ts` fixtures and `trackManagerFixture.ts`; nothing reads or writes app data. Stem linking, the Rekordbox card, the per-card status line and the Track Details inspector are proposals and not yet in production.

Each frame mounts its page only after its iframe has a width. The timeline canvases size themselves on mount, and the popup's `ResizeObserver` does not report elements inside the iframe.

## Archived Preset Filter studies

Five interactive Inspector previews start with Cinema 2.0 System presets. Inline Dropdown and Filter Popover share the Filters button beside search. Inline Dropdown uses the searchable shared dropdown and applies one value per group immediately. Filter Popover uses the shared popover to stage multiple selections before Apply. Criteria combine across groups. Categories and tags match any selected value within their group. Visual and audio capabilities require every selected value.

Both popovers cover search field (name, description, engine, category, tag or author), engine, source, category, tags, author, visual capabilities, audio capabilities, built-in/custom type, favorites, personal tags, collections, preset pack, year added and year updated. Catalog dates appear at year granularity. The studies use local fixtures to represent preset manifests, catalog and library metadata, including records with missing dates. Publication workflow, display order, internal IDs, store artwork and render parameters serve catalog administration or playback.

Quick Chips offer tag shortcuts. Expandable Facets show result counts for categories and tags. Search Tokens accept expressions such as `tag:laser`, `category:architecture` and `engine:laserdmx` alongside free text.

## Engine Dropdown and AUTH studies

All engine-name labels in the fourteen Engine Dropdown mockup rows use the bundled STAGELESS Modular ExtraLight face through the engine-mockup typography role in `src/styles/typography.css`. This includes PixGrid, which uses text rather than the production pixel wordmark in these studies. Existing card sizes, compact/noncompact title sizes, and Engine eyebrows are retained; production engine-selector typography is unchanged.

The final five rows reproduce rows **1, 2, 3, 5 and 6** of the user-supplied `STAGELESS_Engine_Dropdown_Backgrounds_Updated.html`: **Luminous Performance Fields**, **Engine Architecture Diagrams**, **Minimal Dark Material Surfaces**, **Branded Abstract Worlds**, and **Prismatic Optics**. Each has all six engines, in catalog order, at the production **330 × 84 px** size. The original material treatments, subtle readability overlay, and cyan selection treatment are retained. Text uses the app's bundled STAGELESS Sans eyebrow and STAGELESS Modular ExtraLight engine-name roles, rather than the HTML's embedded font copies or viewport-dependent text sizes. Selection stays local to each study.

`importedEngineStudies.ts` maps those rows to 30 SVG files in `public/layout-lab/engine-backgrounds/`, needed to render the studies. These user-supplied design assets were decoded byte-for-byte from the HTML's embedded image data without redrawing, rasterization, external dependencies, or quality changes. No separate license or attribution was supplied in the HTML. Source HTML SHA-256: `2ed5d6049084e7b4b8bccafc7fd809cd75d351a2cb22f3fbeeb11cfc8531a2f2`. Net runtime asset addition: **576,985 bytes (563.5 KiB)**; no existing assets or originals removed, and no duplicate font assets added.

Minimal Dark Material Surfaces adapts four illustrations while retaining its original brushed graphite background, metal/glass fills, subdued accents, and left-side text fade. CANVAS uses the tilted media panels from Prismatic Optics; Sound Drawing XY uses the trace, orbit guides, and sample points from Engine Architecture Diagrams. LaserDMX uses three crossing floor-mounted laser fans from the supplied laser reference, and PixGrid shows all three highlighted pixel-reference motifs together: an orbiting rocket, a sun, and an alien, built from subdued metal tiles with scattered pixels. HEADLINER’s DJ silhouette has a thicker, lighter grey outer contour and clearer grey interior details; its contour stays open at the bottom without a horizontal baseline. A recessed pair of CDJ decks and a central mixer sit behind the DJ, with platter rings, waveform displays, and small controls. HEADLINER’s DJ and decks now use the Branded Abstract Worlds slate-blue, pale blue (`#9fbddd`), and ice-blue (`#c6e1f5`) palette while retaining the brushed material finish and existing geometry. These are edits to the existing SVGs; the other study rows keep their source artwork. Cinema 2.0, CANVAS, and PixGrid use brighter saturated blue, lavender, and mint subject fills respectively, with stronger highlights against the original dark background. Net runtime asset change for this revision: **+19,627 bytes**; no new runtime files or binary assets.

Engine Dropdown adds **Cinema Still**, **Film Gate**, **Record Sleeve** and **Lightbox** to its five blueprint studies. The new rows use the same engine art with four crops and layouts. HEADLINER uses the supplied DJ silhouette. Cinema 2, CANVAS and LaserDMX use existing preset artwork. OpenAI ImageGen produced the remaining backdrops from these briefs. The cropped image assets for Layout Lab are stored in `public/layout-lab/`.

Cinema Still uses original ImageGen backgrounds for Cinema 2.0 (blue architectural light portal), Sound Drawing XY (violet phosphor oscilloscope), CANVAS (coral media planes and refractive glass), and LaserDMX (magenta/cyan concert beams). Each leaves the left side dark for the existing title and keeps the subject in the banner's central crop. Headliner uses the original supplied DJ image unchanged, fitted in full on the right with a gamma exposure filter and lighter overlay to reveal its existing detail at card size; the person is not regenerated. PixGrid retains its existing background; the other artwork rows retain their previous sources. Full generation prompts and final asset paths are recorded in [Cinema Still artwork](layout-lab-cinema-still-artwork.md).

| Engine | Image brief |
| --- | --- |
| Sound Drawing | Mint CRT waveform rising on the right, with dark space on the left for the engine name. |
| Sound Drawing XY | Violet stereo XY Lissajous trace on a dark CRT with a legible left edge. |
| PixGrid | Amber physical LED matrix with stepped pixel patterns and a dark left edge. |

AUTH preserves the original production sign-in/sign-up layout on desktop and mobile, including the original logo, `AuthVisualizer` animated engine scenes, glows/mist, responsive behavior, `DreamVizTextInput` underline fields, `IconMorphToggle`, and production button sizing and treatment. Cinema 2.0, CANVAS and HEADLINER use custom procedural interpretations of their Cinema Still artwork, drawn entirely with Canvas paths, projected surfaces and gradients in `AuthCinemaStillScenes.ts`; no artwork images are loaded or composited into AUTH. Cinema 2.0 has depth-sorted turning chrome toruses, luminous seams and stage reflections. CANVAS has deforming coral petals inside independently moving glass planes with caustic ribbons. HEADLINER uses a stationary, front-facing DJ in a hoodie and headphones, built from jointed limbs and back-lit with a cyan-to-mint rim light, working a booth of two players and a four-channel mixer drawn in perspective: the left hand rests on a jog wheel and the right reaches in to a channel fader, with lit jog rings and a glowing booth edge. Only the backlight haze, a pulsing aura and the cyan, mint and teal silhouette echoes behind the DJ animate, spreading and fading with the synthetic pulse to suggest Aura, Energy Outline and Outline Echo. These scenes share the existing scene timing, synthetic pulse, crossfades, cleanup and static reduced-motion treatment. The Sound Drawing XY, LaserDMX and PixGrid scenes retain their motion, with violet, magenta/cyan and amber palettes respectively to match the Cinema Still cards. Scene labels and depth particles use the matching engine palette; production authentication retains its existing colors. The CAST reference is applied as local palette colors: pale aqua `#a5eeee`, blue-green `#17272e`, near-black `#0b151a`, and muted teal accents. No panel reordering, replacement identity panels, control boxes, spacing changes, or font overrides are applied. Interactions remain local to isolated iframe previews; production authentication is unchanged.

## Retired Performance Pad tab

The Performance Pad tab (`layout-lab-tab-01`) and its panel are removed from Layout Lab. Saved names and selections for that slot are discarded on load, and its permanent ID is not reused. The study source remains available as a reference; production React and Performance Manager pads, and the separate Performance Pad styling column in Record Listing, retain their existing behavior.

## Record Listing

Record Listing stacks Presets, Audio Tracks and 3D Models in one column, in that order. Its width uses the production `--fw-performance-rail-width` token shared by the left windows. Each
group has its own production `LibraryViewToggle` and independently switches
between grid and list views. The cards reuse Preset Manager’s `PresetLibraryCard`, `AudioTrackCard`
and the store-free `ModelLibraryCard` presentation also used by Media Manager.
Preset cards retain their wide blueprint artwork, capability icons and favorite button. Models use Media Manager’s four-column square contact sheet and 58px list cards without Lab size overrides. Production styles are scoped to this study. Sample metadata and thumbnail assets
are local; selection, favorites and the loaded indicator do not affect application
data, load audio or activate presets. Existing tab names and permanent IDs survive
the addition of the new slot.

### Performance Pad styling column

A second lane sits to the right of the production column, labelled "Performance Pad styling". It lists the same sample records (`recordListingData.ts`) as one restyled column of the same three groups, each with its own list/grid toggle, selection, favorites and loaded state. All three record types use one component, `RecordRow` in `RecordPadStudies.tsx`. The lane is a lab study and does not change the production cards. An earlier pass with colour-coded signal lines, uppercase titles, glow and lift was replaced by the standard list pattern below.

- **Surface:** the Performance Pad's compact background (#10171b), 1px edge and 5px radius.
- **Layout (list):** one text-row anatomy for all three groups: a bold title, a muted secondary line, an optional metadata line, and supplemental actions right-aligned. There is no leading image, because most audio tracks have no cover art and a preset-only image made the groups look different. A flush fading thumbnail and an inset tile were both tried and removed. Imagery survives only in the 3D Models grid, where the preview is what you choose by (a square tile with the actions on a scrim over its corner). Grid tiles without a preview (Presets, Audio Tracks) put their actions in a row above the title.
- **State:** hover and press change only the surface; selection is the app's library-card treatment (cyan border, light tint, 2px inset bar) and is also exposed as `aria-pressed`; focus is the pads' #8ef4ff outline. No glow, lift or per-category colours.
- **Same information as production:** presets keep the name, "Cinema 2.0", capability icons (Camera, User Media, 3D Environment) and favorite; audio keeps artist, title, duration, BPM, key, the loaded indicator and the More menu (Load/Reload Track); models keep the name, "GLB · v1", the grid preview and favorite. Preset artwork is not shown in this column. The audio selected dot is replaced by the selected styling above.
- **Typography:** the `--type-record-title`, `--type-record-secondary` and `--type-record-meta` roles in `src/styles/typography.css`, set to the 12.5px/700 and 11px/600 hierarchy the library cards already share; no font overrides.
- **Research basis:** Material list specs (dense two/three-line rows, leading tile, supplemental actions at the right, maximum three lines, one layout per list, grid for image-led content), Carbon selectable tiles (selection shown by a border change, hover and focus as separate states, internal controls with their own click targets) and Nielsen Norman Group guidance (lists for scanning, grids when the image carries the choice).
- **Checked in Chromium** at 1100px and 1500px viewports: select, favorite, the Load Track menu and keyboard focus work, with no console errors. At the narrowest 242px rail the third audio stat wraps to a second line and two-column grid titles wrap to two lines; at a 1500px viewport they fit.

### Index styling column

A third lane, "Index styling", sits to the right of the Performance Pad column. It lists the same sample records as one more restyled column of the same three groups, each with its own list/grid toggle (all three start in list view), selection, favorites and loaded state. All three record types use one component, `IndexRow` in `RecordIndexStudies.tsx`, styled by `recordIndexStudies.css`. It is a lab study and does not change the production cards.

- **Thumbnails only for 3D Models.** Most uploaded audio has no cover art, so Presets and Audio Tracks are text-only. 3D Models always have a preview, so they carry a square thumbnail (before the text in list view, above it in grid view). Every record reads the same three lines: an accent eyebrow (artist, engine, or file format), the title, then its facts (audio: duration, BPM, key; presets: capability icons; models: version). No row numbers.
- **Structure:** rows are inset cards with the panel's 12px padding and a 6px gap (8px in grid view). Every row always has a 1px border, transparent-to-faint when idle, so selecting never shifts the padding. Grid view uses the same card with the thumbnail above the text and the actions in the top corner.
- **STAGELESS brand language** (from `public/stageless_logo.png` and `stageless_wordmark.png`: a cyan-to-azure gradient, one continuous rounded stroke, round node terminals, heavy STAGE against hairline LESS): the eyebrow text uses the mark's gradient (#00cfe1 to #0090dc, sampled from the PNG), rows are 8px-rounded, action buttons are round, the selection stroke is a rounded gradient bar inside the border, and the loaded track is a gradient node with a soft ring, the round terminal of the mark's stroke. The logo image itself is not placed in the column, and the wordmark's heavy/light weight contrast is not used because fonts come from the shared roles.
- **State:** selection is a primary border, a tint, the gradient stroke and `aria-pressed`; hover and press change only the surface; focus is a 2px primary outline.
- **Tokens:** app theme colour tokens (`--color-primary`, `--color-text*`, `--color-border-*`) and the `--type-record-*` roles in `typography.css`; no font overrides.
- **Checked in Chromium** at 1800px wide, list and grid views for all three groups (including the model thumbnails), with no console errors. Not yet checked at the narrowest rail width or in the light theme.

## PixGrid Deck popover

The PixGrid Deck tab (`layout-lab-tab-10`) shows the PixGrid create-deck popover that Preset Manager's Create PixGrid Deck key opens (the tab mocks that toolbar with the real header keys). The popover is the production component, `PixGridDeckPopover` (`react/pixGrid/`), a controlled component; Preset Manager drives it from the real Deck and the tab drives it from local fixtures, so nothing here is wired to the store, the Media Library or the compiler. The workflow is documented in [pixgrid.md](./pixgrid.md).

- **Shell:** the application's dialog family, using the real Media Upload modal classes (`mum-backdrop`, `mum-modal`, `mum-header`, `mum-close`, `mum-footer`: same surface, border, radius, shadow, header and close control), the shared `ConfirmDialog` for Delete Deck, `IconChipButton` (Back, Next, a primary Create Preset), `DreamVizTextInput`, `Dropdown`, `IconMorphCheckbox` and `NoticeCard`. Only the content layout is the popover's own (`src/styles/pixGridDeckPopover.css`, shared by both hosts; `pixGridDeckStudies.css` holds just the tab's toolbar mock and state buttons).
- **Five screens, one popover** (a step bar under the header, Back and Next in the footer): **Images** (name, upload with phase, error and warnings, the ordered image list with per-image duration, move, duplicate, on/off, remove and drag reorder, plus a live pixel preview, the sequence strip and the transition scrubber); **Playback** (order, default duration, loop, audio reaction profile); **Transitions** (motion profile and reset, mode, length, timing anchor, arrival event when arriving on the boundary, pair overrides); **Sections** (PreDrop behavior, and per song section a duration, an assigned image and a scene motion); **Review** (summary, compile readiness for images and transitions with errors, the development-only Export for shipping, Delete Deck, and Create Preset, followed by a confirmation screen). The option lists are the builder's own (exported from `PixGridDeckBuilder.tsx`). In Preset Manager the live preview is the real PixGrid render, the readiness card shows the compiler's status, and Create Preset ends on the confirmation screen; the tab fakes each of those (a canvas preview, a timer, a local confirmation).
- **States to open:** New Deck (empty), Editing a Deck (five images, one with its own duration, one off), Compiling (Create Preset stays disabled) and Compile error. A checkbox shows or hides the development-only shipping action.
- **Checked** in Chromium at 1440 x 900: every screen, the empty, error and compiling states, the arrival event, and the delete confirmation. A press inside the confirmation does not dismiss the popover behind it (it is a sibling of the backdrop).

