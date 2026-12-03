# Cinema 2.0 preset thumbnails

Every discoverable built-in preset has its own `public/preset-artwork/<preset-id>.webp`.
The refresh captures each preset's current authored appearance at a fixed point
0.5 seconds after the deterministic drop marker. Preset controls and Auto
Performance settings retain their authored values. Only the fixture supplies
peak drop audio evidence; captures do not change saved presets or user settings.

Capture directly at 480 × 270 using high render quality, then encode WebP at
quality 86. Each file is limited to 64 KiB and the discoverable catalog to 4 MiB.
No user media or accounts are used. Original thumbnails and capture evidence stay
in ignored `artifacts/cinema2-thumbnail-refresh/`.

With Vite running, regenerate using
`node scripts/cinema2-assets/capture-preset-thumbnails.mjs`.
Use `--preset=<full-preset-id>` to retry an individual capture. The command writes
the image to its preset's runtime path and records diagnostics and review sheets.
This explicit thumbnail refresh does not certify renderer release acceptance.

Cinema 2.0 cards request shipped images eagerly. Missing artwork never starts a
WebGL renderer or queues a runtime capture. Other engines retain their existing
lazy image behavior. `Cinema2ThumbnailCoverage.test.ts` checks complete catalog
coverage, image dimensions, encoding, and size budgets in the normal test suite.

The December 3, 2026 refresh covers all 89 discoverable presets: 1,672,696
runtime bytes in total, largest file 49,038 bytes. Net runtime growth is 812,652
bytes; test-fixture and preserved-source asset growth is zero. PURITY required a
GLSL local-variable rename (`active` is reserved) before its authored shader could
compile. The rendered shader calculation is unchanged. Capture sheets were
inspected, and coverage, focused tests, asset audit and export checks passed.
