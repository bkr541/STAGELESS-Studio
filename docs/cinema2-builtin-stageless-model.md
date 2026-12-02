# Cinema 2.0 built-in STAGELESS model

Cinema 2.0 bundles `public/cinema2/models/stageless-logo.glb` as the first-use model for replaceable model presets: the shared model effects, ION FIELD, COLOSSUS, EXOSKELETON, CHAMBER and BASS SIGIL. A saved user model still takes precedence. Removing the selection restores the built-in model. MONUMENT retains its authored typography default and typography fallback; authored scenes with their own assets retain their visual identity.

The Source tab identifies the default as **STAGELESS · Built-in model**, with the brand silhouette as its thumbnail. The GLB ships inside the app, is loaded by the preset before rendering and uses the existing reference-counted asset/slot lifecycle. It requires no upload, signed URL, account lookup, texture download or additional decoder. The default is not inserted into users' private model libraries.

The owner supplied `stageless-hero-mark.png`. Its matching, larger `public/stageless_logo.png` provided the silhouette for the cleaned cubic paths in `public/cinema2/models/stageless-logo.svg`. The SVG is both the regeneration input and the Source thumbnail. Tiny raster flecks were excluded from the two main links; the original PNG is preserved. Ownership: STAGELESS, generated in-house; no third-party model content.

The model has two separate solid links, front/back cyan faces, darker metallic bevels and side walls, with real open space between the links. It faces +Z, uses Y up, is centered at the origin and measures approximately 1.57 × 2.04 × 0.216 units including bevels. It contains 8,412 triangles and four meshes, two shared PBR materials and no textures or animation. Presets retain control of presentation, palette, scale, camera and choreography.

Regenerate with `node scripts/cinema2-assets/generate-stageless-logo.mjs`, then `npm run assets:build`. The app build consumes the shipped GLB directly. Asset integrity and slot declarations are covered by `Cinema2BuiltinModel.test.ts`; source-card and replacement/restore behavior use the existing Source panel and slot tests. Visual evidence belongs under ignored `artifacts/stageless-model/`.

Validation: 180 focused tests passed, changed-file ESLint passed, and the production build passed (Vite retains its existing large-chunk advisory). Metal/WebGL first-use checks loaded all nine affected presets without a private-model selection or GL errors. The model preview and ION FIELD render were visually inspected. Asset manifest checks, asset governance (`0` policy violations) and the standard development-export dry run passed.

Storage impact: the GLB and shared SVG add 257,015 bytes (251 KiB) of runtime assets, plus a 566-byte attribution entry. Test-media fixtures add 0 bytes; regeneration, registration, tests and documentation add approximately 11 KiB of source. No originals or existing runtime models were removed.
