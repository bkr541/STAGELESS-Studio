# Media Manager library groups

The Media Library's All Visuals and Favorites views have separate Images and
Videos groups, each with its own search field and the shared grid/list control.
Opened collections use the same two groups. The Images and Videos filter tabs
show only the matching group. Models keeps its independent search. Group
headers contain their title and icon, with no item count or Newest First copy.

Image/video searches match titles, filenames, descriptions and tags independently.
They filter canonical media metadata without changing the other group's search.
The existing store continues to load newest-first pages; active group searches
continue through remaining metadata pages so results are not limited to the first
page. A missing media type also advances paging to avoid a false empty group.
This preserves the existing signing, refresh, error/retry and card-action paths.
Multi-selection order follows images then videos, matching the rendered groups.

Checked user-media thumbnails publish their delete action to the Media Manager
toolbar. Delete uses the same confirmation, busy state and removal handler as
right-click Delete, including when no item is open in the Inspector. Checked
thumbnails take precedence over the previewed item; clearing the checks restores
the Inspector's normal delete action. Cancel keeps the checks, and completed
deletion clears them. Other media-browser contexts do not publish this action.

The change is scoped to Media Manager. Other media-browser contexts retain their
existing search and grouping behavior.

Validation: 41 focused media-browser/model-card tests passed, covering independent
searches, paging, card actions, selection, collections, loading states and model
paging. Two pre-existing audio-loader assertions were excluded after failing on
the unrelated `notifyOnBlocked` argument. TypeScript, focused ESLint and diff
checks passed. The running native app showed separate Images/Videos search
fields and clean group headings. No production build was run for this change.

## Materials and Surface Texture (Models tab)

The Models tab lists two further groups below the models: **Materials** (the
built-in presets plus materials imported on this device) and **Surface Texture**
(the choices of the editor's Surface texture control). Each has its own search
and grid/list control. Picking a card shows the surface on a
rounded-edge block in the Media Preview, which can be dragged to orbit, zoomed
and panned like a 3D model (Fit Model and Reset Camera work too). Previewing does
not change any model; surfaces are still applied from the model editor.

Thumbnails show each surface on the same block under the editor viewport's default
lights. Built-in thumbnails are static files in `public/model-swatches/`;
regenerate them with `node scripts/model-assets/render-material-swatches.mjs`
after changing a material, a texture or the viewport lighting. A test fails when
a built-in has no thumbnail file. Imported materials are drawn in the browser
and kept in memory for the session.

Limits: surface textures are shown on a plain white base, whereas on a model
most keep the slot's color and metallic values; pattern size depends on each
model's UVs; Cinema scenes light models differently. The viewport lights have no
tone mapping, so pale surfaces such as Gloss and Matte render as near-identical
white in these thumbnails.

## Unsupported media tiles

When the active engine or scene cannot use an item (a Cinema slot that does not accept its type, CANVAS or PixGrid limits, an engine that takes no generic media), its grid tile is covered edge to edge by a dark panel with "Not supported" centred on it. The type chip and the name are not drawn. The full reason stays in the tile's tooltip. A tile that is disabled for another reason keeps the old reason text over the picture: media still uploading or pending deletion, media with no source, or the Show Manager's "Create or open a Canvas Show" case (it passes `disabledIsUnsupported={false}`). List view is unchanged. The code is `unsupported` in `MediaCard` (`MediaLibraryBrowser.tsx`) and `.vz-media-sheet-unsupported` in `vyzualz.css`.
