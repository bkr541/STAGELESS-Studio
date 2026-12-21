# Headliner scene thumbnails

Every Headliner scene card shows `public/preset-artwork/<preset-id>.webp` (480×270 WebP), loaded by the existing `PresetBlueprintImage`. The 22 files are authored artwork: abstract, effect-specific compositions drawn with Canvas 2D code. No photographs, stock images, AI imagery or people are used, and nothing is drawn at runtime.

- **Source:** `scripts/headliner-artwork/headliner-artwork.mjs`. One composition function and one palette per preset id. Only low-level drawing helpers are shared; each preset owns its primary geometry, palette and background. Randomness is a seeded generator, so output is repeatable.
- **Regenerate:** `npm run artwork:headliner` (all) or `npm run artwork:headliner -- aura x-ray`. Add `--check` to render twice and fail on any difference, `--sheet` for a contact sheet in `artifacts/headliner-artwork/` (git-ignored). Needs Playwright's Chromium; no dev server.
- **Not overwritten:** `scripts/generate-preset-artwork.mjs` skips Headliner presets (it printed "Preserved"), because its stick-figure fixture would replace the artwork.
- **Review:** `node scripts/review-headliner-thumbnails.mjs` renders the real `ReactPresetCard` grid to `artifacts/headliner-artwork/review.png` and a standalone `review.html`.
- **New Headliner preset:** add a composition and palette with the preset's id; `HeadlinerArtworkCoverage.test.ts` fails until the file, size, uniqueness and palette rules hold.
- **Tests:** `src/components/vyzualz/react/headliner/HeadlinerArtworkCoverage.test.ts` (coverage, 480×270 WebP, ≤ 64 KB, no byte-identical files, perceptual layout distance, unique palettes, generator guard).

The cards crop the 16:9 image to their own shape, so keep key content away from the left and right edges.
