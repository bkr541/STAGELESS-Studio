# Crystalized

## Cave floor and steady camera correction

The production camera now follows only the smooth dolly spline. Handheld drift, banking, beat bob/weave, roll envelopes and build/drop camera and lens offsets are removed. Camera Motion still locks travel at zero, and BPM Sync still controls travel timing. The internal Three Model Reference keeps its independent camera treatment.

The complete cave floor and 280 irregular, partially buried cave rocks reuse the highlighted monolith's existing base-color, normal and roughness textures, without emissive veins on the ground. The old rippled procedural surface is removed. The virtual floor fallback sits below the rocky mesh, preventing it from replacing lower patches with a different surface; Floor Reflection now also controls the bedrock material's roughness.

All 220 field crystals and the five focal formations extend below the shared terrain height. Original formations are fitted from their transformed geometry bounds and keep their buried foundations through Crystal Scale and Monolith Height changes. Pressure panels separate laterally so their bases cannot lift away from the floor; the recessed cores also shrink around their bases instead of lifting from the ground. The ground owns and disposes its geometry, instance buffers and material while borrowing the existing texture maps.

Validation: 21 focused Crystalized/monolith tests passed, including steady camera aim/roll/FOV under music, buried field and cave-rock bounds, scale extremes, fracture cells, floor material controls and borrowed-map ownership. Scoped lint and TypeScript passed. `node scripts/cinema2-assets/accept-crystalized.mjs --ground-review` rendered the production camera at high and low quality with zero browser/shader/render errors; captures and the report are in ignored `artifacts/cinema2-crystalized/`. Reported GPU use is about 136 MiB high / 46 MiB low. Live desktop playback has not been independently checked.

Net asset storage impact: **0 bytes**; no texture/model files or originals were added, changed or removed. The asset audit measures 674.88 MiB / 700 MiB and reports only the existing `scripts/cinema2-assets/sources/opendecks/Open_Decks_Master.svg` policy violation. No commit was requested or created for this correction. Earlier sections record historical revisions and validation.

## Current PRESSURE visual revision

The existing scene retains its stable preset and module IDs, public name, all supplied GLBs, 220 field instances and four palette roles. The center and amber rear monolith now have independently displaced mineral panels derived from their imported geometry, thick cut edges and a recessed glowing core. Remaining crystals retain instancing and authored texture maps; crack emission widens without illuminating entire faces. The rough terrain and amber light spill frame the low-angle camera.

The six shared Pattern choices are Critical Mass (`prism`), Compression (`orbit`), Rupture (`pulse`), Expansion (`cascade`), Implosion and Fault Shift. Existing saved pattern values remain valid. Internal Pressure, Fracture Spread, Fracture Width and Energy Retention are authored Design parameters. The shared audio routes feed a bounded pressure reservoir; held drop envelopes release it only once. Existing Pattern Change, Trigger, Auto Performance, user authority, pause and seek handling remain in the shared framework. Master Intensity and Music Response continue to gate their respective effects. No new renderer, audio detector, asset or dependency.

Validation: use the existing Crystalized performance test suite and `scripts/cinema2-assets/accept-crystalized-performance.mjs` to verify the production canvas and shader compilation. The manifest compiler and authoring validator passed for this revision; production canvas and full tests remain unverified because dependencies could not be installed in the patch preparation environment. Earlier sections below describe prior revisions and their historical validation, not acceptance of this revision.

The former Atmosphere Reference preset is now displayed as **Crystalized**.
Its stable preset, module, scene and parameter IDs are retained for saved-state
compatibility.

## Matching the original dark materials

All 220 added crystals now use the original monoliths’ actual live materials: blue-black stone base color, angular fracture/grain normal map (normal scale 1.1), mixed polished/chipped roughness, zero metalness, and a sparse emissive crack mask. Each crystal has one stable accent role from the existing cyan, violet, magenta and amber palette; the four roles each contain 55 added crystals. Imported rainbow diffuse colors and whole-surface emission are replaced at runtime by this original material treatment.

Sharing the live reference material also shares its palette edits, Crack Glow, Prism/Color Orbit/Pulse/Cascade envelopes, physical-material upgrades and Master Intensity. Layout, silhouettes and source GLBs are unchanged. Field instances stay outside the original monolith deformation pivots. The previously untextured faceted model receives planar UVs on an owned geometry clone so it can display the same stone/crack maps without modifying cached geometry. This material correction adds no runtime assets (net asset storage change: 0 bytes).

Material matching validation: 15 focused tests, TypeScript and scoped lint passed. Four high-quality camera directions and the low-quality view were rendered after shader preparation and visually reviewed with no browser/shader/render errors. The asset audit remains within the 700 MiB repository budget and reports only the existing Open Decks SVG policy violation. No commit was requested or created.

## Surrounding crystal field

The scene now includes all four newly supplied files: `crystal (1).glb` (Punin8r), `fantasy_stylized_crystals.glb` (KZNYKN), `crystal.glb` (SebastianSosnowski), and `crystals.glb` (Eydeet). Every supplied mesh is retained: 28 templates, 434,205 triangles, with source material maps retained in the GLBs and source CC BY 4.0 attribution. Source hashes are embedded in the three template packs; the input files remain untouched in their source directory.

The native controller places **220 grounded crystals** in six staggered banks at radii 3.7, 4.7, 12.5, 18, 25 and 33, around the existing scene center (x 0 / z -1.2). All azimuths have crystals beyond the original monoliths and beyond the camera. Uniform size fitting preserves each source silhouette while keeping the camera's existing 6.2–8.4 radius dolly corridor clear. The original hero crystal, four monoliths, camera choreography and existing controls remain. Master Intensity also gates the field's materials.

The field batches instances by template and assigned accent color, sharing cached geometry and the original monolith materials. Detailed minerals occupy the inner and first outer banks; the low-poly faceted/stylized variants populate the distant banks. Three packs keep each asset within its triangle/file budgets. Texture tiers are 512px for high/medium and 256px for low, chosen for the repeated environment's GPU footprint; geometry is losslessly compressed without simplification. Source meshes are hidden, and field instances release their own instance buffers and any generated UV geometry on disposal. Physical-material upgrades remain shared with the original monolith materials.

Rebuild using `node scripts/cinema2-assets/build-crystalized-field.mjs /path/to/source-directory`, then `npm run assets:build`. The generated asset manifest and bundled attributions include the four creators. New runtime GLBs add **39,887,296 bytes (38.04 MiB)**; no existing runtime assets or originals were removed. The Cinema installer asset budget is now 270 MiB and the repository budget 700 MiB to accommodate this requested field without simplifying its models.

Focused validation: `Cinema2CrystalizedField`, `Cinema2CrystalizedPerformance`, and `Cinema2AtmosphereMonoliths` cover complete mesh/triangle retention, floor anchoring, 360-degree coverage, shared instancing, material upgrades, disposal and existing performance behavior. `node scripts/cinema2-assets/accept-crystalized.mjs` renders four high-quality camera directions and a low-quality view into ignored `artifacts/cinema2-crystalized/`.

Validation for the surrounding field passed: 13 focused tests, TypeScript, scoped lint, asset generation, and all six GLBs validated with zero errors/warnings. Four fully prepared high-quality camera directions and the low-quality view rendered without browser/shader errors and were visually reviewed. Reported scene GPU use is approximately 133 MiB high and 42 MiB low. The repository asset audit measures 674.75 MiB / 700 MiB and reports only the existing `scripts/cinema2-assets/sources/opendecks/Open_Decks_Master.svg` policy violation. New model assets are staged for inventory/audit; implementation changes remain uncommitted.

The central procedural crystal, gold frame and synthetic internal fracture
meshes have been replaced by the earlier owner-supplied Zambur `crystal.glb`
(distinct from the new file with the same name). The replacement retains the source's
1,800 triangles and its base-color, normal, metallic/roughness and emissive maps.
It is scaled to 3.9 world units tall and centered at x 0.35 / z -1.75, with its
base on the existing floor at y -1.2. The original four monoliths, camera,
lighting rig, fog and reflective-floor effects remain in place. Beat-driven
crack colors still apply to the surrounding monoliths; removed synthetic
crystal-fracture meshes no longer receive actions or expose internal targets.

The crystal starts with its textured surface (Crystal Clarity 0). Clarity and
Sparkle remain available; saved values retain user authority. The supplied
model's surface maps are preserved rather than forcing the old gold-framed
clear-glass recipe onto them.

All four 4096px source textures are reduced to 1024px for high/medium quality
and 512px for low quality. Combined with the existing monolith maps, estimated
GPU use is 42.9 MB for high/medium and about 10.9 MB for low, within their tier
budgets. During repackaging, legacy monolith base-color factors above glTF's
legal maximum were clamped to 1. Source attribution is bundled in the asset
record and generated attribution list: Crystal by Zambur, CC BY 4.0, with the
source URL and a SHA-256 provenance record.

To reapply the replacement after regenerating the procedural monolith base:

```sh
node scripts/cinema2-assets/replace-atmosphere-crystal.mjs /path/to/crystal.glb
npm run assets:build
```

Five focused tests, TypeScript, scoped ESLint and asset generation pass. Both
GLBs pass glTF validation with no errors. The four existing monoliths still
produce tangent-space warnings; their normal maps use renderer-generated
tangents. High and low browser renders pass without browser/shader/render
errors and were visually reviewed. Run
`node scripts/cinema2-assets/accept-crystalized.mjs`; its captures and report
are written to `artifacts/cinema2-crystalized/`.

Live desktop playback was not tested. Changes remain uncommitted; no commit
was requested.

## Standard Design and performance controls

Crystalized now uses the shared four-parent Design layout. The existing saved
parameter IDs are retained.

| Parent | Controls |
| --- | --- |
| Master Controls | Quality, Master Intensity, Motion Amount, Music Response, BPM Sync, Auto Performance, Camera Motion |
| Design | Crystal Scale, Monolith Height; Pattern, Pattern Change and conditional Trigger; existing surface/crack controls |
| Effects | Haze Density, Beam Intensity, Ground Mist, Floor Reflection, Bloom, Cinematic Finish |
| Palette | The four monolith accent colors |

Geometry transforms use floor-anchored pivots around the existing meshes.
Crystal Scale changes the imported model about its base; Monolith Height scales
only the surrounding stones vertically. The center crystal stays on the floor
with a fixed orientation. Motion Amount controls floor-anchored audio deformation;
zero removes that deformation. BPM Sync follows the shared
beat clock; off uses 120 BPM. Pause/stop holds the native performance, and
missing analysis does not restart the geometry clock.

The four native patterns are Prism, Color Orbit, Pulse and Cascade. Pattern
Change cycles them using the same eleven Trigger choices as the other presets.
Trigger appears only when Pattern Change is enabled. Auto Performance can
briefly choose Pulse for a canonical drop envelope or Cascade during a supported
build, then restore the current base pattern. A manual selection, including
reselecting the same value, reclaims authority until that musical episode clears.
Runtime choices never overwrite the saved Pattern.

Audio Intelligence remains the source of musical facts. Nine continuous shared
Choreography routes deliver energy, bass, highs, vocal restraint, build pressure
and Visual Director intensity, momentum, build and qualified impact. Canonical
kick, snare, beat and drop rules provide bounded envelopes. The native controller
uses those resolved targets for restrained geometry pressure, glints, supporting
light restraint, program crossfades and temporary performance. It does not detect
beats, estimate BPM, infer builds/drops or run an alternate musical clock.
Music Response zero removes musical contributions; manual patterns keep working.
Master Intensity gates all five live materials, all rig lights and every effect.

The preset uses a dedicated native module built with the existing Three scene
factory. A small optional model-controller hook retains shared loading, quality,
material and resource ownership. The controller addresses the live materials
after the bridge's Standard-to-Physical upgrade, so glow and master blackout
continue working on physical/refraction materials. The internal Three Model
Reference preset excludes Crystalized-only controls and routes.

Validation covers the canonical groups/consumers, saved controls, conditional
Trigger, BPM, pause/zero motion, analysis gaps, seeks, duplicate events, manual
takeover, automatic restore, floor pivots, physical material upgrades and master
gates. The existing monolith and shared Three scene suites also pass. Run
`node scripts/cinema2-assets/accept-crystalized-performance.mjs` for UI and pixel
checks, with captures under `artifacts/cinema2-crystalized-performance/`. The
fixture holds the dolly when comparing geometry/audio pixels and disables moving
mist for the isolated response check. Production camera timing remains authored.
Parent headers and nested headings use the shared 12px/700 and 11px roles;
portaled Trigger choices are checked through the real Inspector. No workspace
font overrides were added.

The completed performance pass has 28 focused unit tests and 14 full rendered
checks passing, plus a separate seven-check production UI/typography review.
The parent headings measure 12px/700, nested headings 11px, and the portaled
Trigger text 11px. TypeScript, scoped lint and diff whitespace checks pass.
No browser, shader, render or disposal failures remain. Changes are uncommitted;
live desktop playback has not been independently tested.


## Grounded center crystal correction

The center crystal no longer levitates or rotates. Removed Crystal Float and
Crystal Rotation from the preset schema and module state so old saved settings
cannot restore those motions. Crystal Scale and rhythmic scale pulses still use
the floor pivot at y = -1.2, keeping the base in contact with the same floor as
the surrounding stones. Lighting, patterns and camera controls retain their
existing behavior. Regression checks include world-space floor contact across
scale extremes under active music and legacy saved motion values, plus a
production-canvas stationary-crystal comparison with the camera held.

Validation for this correction: 11 focused tests passed (CrystalizedPerformance
and AtmosphereMonoliths), including the active-music floor-contact regression.
The production-canvas acceptance passed with no browser/shader/render errors;
the center-crystal comparison held steady while the floor lighting continued
independently. Focused ESLint and diff whitespace checks passed. No commit was
requested or created.

Pressure-shell UV reads use attribute component accessors for both regular and
interleaved model buffers. This avoids the narrower Three.js `Vector2` helper
type that blocked deployment compilation, while preserving authored UVs and
cached source geometry. Regression coverage includes interleaved UVs with a
nonzero offset and padding.
