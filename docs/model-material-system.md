# 3D model material system

Media Manager's model editor offers **Material slot**, **Material**, and **Surface texture** as separate controls. Material slot selects the target slot and is shown only when the model has multiple slots; single-slot models show Material directly. Material replaces its complete supported PBR surface; Surface texture is the older image-map override. Alien Stone and Gray Diagonal Ribbed Rock are material options. Legacy saved texture assignments remain readable without forcing a migration.

## Selecting and importing materials

Open **Media Manager → 3D model → Edit → Materials**. Select a slot, then select **Gray Diagonal Ribbed Rock**, Alien Stone, or another material. The builder exposes Material separately for Front / Caps and Sides. Original / Custom restores the imported slot's original surface, and the existing Revert action restores the model's complete saved edit state. No saved model is overwritten by selection alone; use Save New Version or Save As New Model.

The visibly labeled **Import material GLB** button reads the materials from a self-contained `.glb`; it never substitutes the file's model geometry, animation or lights for the target model. A one-material file applies immediately; multi-material files add named choices to the dropdown. Imported materials are stored locally in IndexedDB, scoped to the current Studio account (or the local offline session). The library survives reloads. Limits are 16 files / 256 MiB per account, 64 MiB per file, 128 materials and 64 images per file, plus the existing texture-size/memory checks. Remove local material file removes the options from that file with an explicit confirmation. Applied surfaces and exported models retain their own data. Re-importing the same original file restores its stable material IDs.

A generated recipe can reference a local library material. Regeneration on another device requires importing the same GLB there; the editor reports a missing source instead of substituting a generic material. Saved GLBs embed supported maps/properties and load without the material library. Removing a local source is not a way to remove its already-embedded appearance from saved models.

Native `.blend` files are not browser-importable shader programs. They must first be inspected and converted with Blender. The supplied rock file was processed with `bpy`, using its actual appended material datablock. No generic substitute was authored.

## Supported properties and compatibility

Full replacement uses `MeshPhysicalMaterial` and preserves supported metallic/roughness PBR properties and textures, including normal/occlusion/emission, opacity/masking/sidedness, IOR, transmission, volume, clearcoat, sheen, iridescence, dispersion, anisotropy, specular and texture transforms. Standard PBR materials are upgraded without discarding their standard properties. Materials remain on the existing Three rendering paths; no additional rendering engine or audio-reactive behavior is introduced.

The importer inspects material/resource extensions before accepting a file. Unknown required effects are rejected. Unknown optional effects, custom Cinema shader profiles and geometry-baked height are reported. Unlit materials are refused as physical surfaces. External and data-URI resources are refused; unsupported compressed GLB resources report the existing decoder limitation. Destination UV channel mismatches reject replacement before changing the visible material. Existing UV0 is retained; the legacy projection supplies UV0 where absent. Authored texture transforms and channels are not silently replaced.

Imported and generated material edits keep supported properties through ordinary GLB export/reload. Physical defaults omitted by glTF (such as IOR 1.5) are interpreted correctly. Reverting restores all original PBR properties/maps, including emission and IOR; source textures are protected while replaced materials and owned textures are released. Account changes and stale editor operations cannot apply an asynchronously loaded private material to a different session.

The compatibility message makes the boundary explicit: matching source renders also requires matching geometry, UVs, lighting, environment and color management. A GLB cannot recover shader logic omitted by its exporter. Arbitrary Blender node networks, path-traced effects and undisclosed custom shaders are not promised to render identically.

## Gray Diagonal Ribbed Rock

The supplied `Gray_Diagonal_Ribbed_Rock.blend` contains **Gray Diagonal Ribbed Rock**, with 16 nodes, 14 links and five packed maps. UVs drive base color multiplied by AO, roughness, an OpenGL tangent normal map, and physical displacement. The source Principled material has metallic 0 and IOR 1.5, with no transmission, sheen, clearcoat or subsurface contribution. Height uses scale **0.16000977158546448** and midlevel **0.499969482421875**.

Four lossless runtime maps retain AO-multiplied color, normal, roughness and height. The packed color/AO/roughness/height inputs are 16384px; normal is 8192px. The original is untouched. A documented **2048px balanced runtime tier** is necessary to fit Studio's 8192px image limit and decoded/GPU texture budgets. This is a finite-resolution conversion, not lossless preservation of the entire 16K source appearance. Provenance, source image hashes, tier rationale and runtime hashes are in `assets/materials/gray-diagonal-ribbed-rock.json`. The user supplied the material; author and redistribution license were not supplied and no third-party license is inferred.

### Geometry Relief

For existing models with the rock material selected, **Geometry relief** is an explicit opt-in. It samples the height map at the material's UVs and moves the model's existing vertices along their original normals. It recomputes normals/bounds and updates viewport framing/floor/shadows. The GPU does not apply displacement a second time. The operation is cached between edits and does not run per animation frame.

The relief is real vertex geometry, so ordinary exported GLBs preserve the changed shape even though standard glTF has no general Blender displacement-node representation. Disabling relief or reverting restores the original positions and normals without cumulative deformation. There is no automatic tessellation or geometry redesign: coarse models cannot express fine ridges. The height scale is in the model's local units. Shared mesh geometry is diagnosed and relief is disabled rather than applying conflicting displacements to shared instances. Multi-material boundaries and UV seams can limit continuity. The generated-model builder currently supplies the surface conversion; the opt-in geometry-relief editor applies to existing models.

## Lava Metal

A CC0 BlenderKit material by Pikademia, offered in the Material list. It is procedural in Blender, so it ships as four
baked 1024 px maps; the roughness image carries metalness in its blue channel. The noise is resampled to tile, so the
pattern is not identical to the source. Rebuild with `scripts/model-assets/build-lava-metal.py --source <Lava_metal.blend>`
then `package-lava-metal.mjs`; provenance is in `assets/materials/lava-metal.json`. The other eight materials supplied with
it are analysed, and withheld for licensing, in `docs/material-analysis-blenderkit.md`.

## Reproduction and evidence

```sh
python scripts/model-assets/build-ribbed-rock.py --source /path/to/Gray_Diagonal_Ribbed_Rock.blend
node scripts/model-assets/package-ribbed-rock.mjs
node scripts/model-assets/verify-material-system.mjs
node scripts/model-assets/compare-ribbed-rock.mjs
```

The Blender builder requires `bpy` (5.3.0 used here). It appends the actual datablock, renders source references and exports an unchanged 256×256-cell, one-metre patch for coordinate-consistent testing. Local evidence, source inspection and test exports are ignored under `artifacts/ribbed-rock/`. No binary source or evidence is added to documentation or production assets.

- `baked/blender-oblique.png`, `baked/blender-grazing.png`: original source material with true Blender displacement.
- `editor-ribbed-rock-surface.png`, `editor-ribbed-rock-relief.png`: actual editor before/after opt-in vertex relief.
- `ribbed-rock-displaced.glb`: test export with real changed geometry and embedded PBR maps.
- `comparison-oblique.png`, `comparison-grazing.png`: Blender left, exported model in the production Cinema renderer host right, with matched nominal camera/light arrangement.
- `cinema-colored-light.png`: additional colored-light response.
- `browser-report.json`, `comparison-report.json`: workflow and bounded rendering evidence.

The source's raised ridges and general grayscale structure survive. The real-time result is lighter in some recessed areas and differs in fine detail/self-shadowing. Existing vertex density, 2048px sampling, 8-bit runtime height quantization, normal reconstruction and rasterized lighting differ from the 16K Blender source and path-traced shadows. The comparison does not assert pixel-equivalent lighting or universal source-render fidelity. SwiftShader timings are CPU/driver submission observations, not hardware frame-rate or long-duration live-performance certification.

## Validation and asset hygiene

40 focused tests passed across material import, account separation, compatibility reporting, full restoration, UV rejection, legacy materials, editor preview and recipe parsing. The browser workflow selected the actual material dropdown, rendered surface and geometry relief, exported/reloaded a 29,819,540-byte GLB, imported its material, reused it on a generated model, verified library persistence after reload and restored the unchanged original geometry. A separate physical-material round trip preserved transmission, IOR and clearcoat; glTF's sheen weighting is represented in sheen color. Two Cinema camera renders plus colored lighting passed without page/shader/GL errors, rendering 131,072 triangles in one draw call. No universal GPU performance claim is made. Previously observed source-loading lifecycle test failures were not rerun; the current focused suite passes.

Runtime binary addition for this enhancement: **15,815,576 bytes (15.08 MiB)**. New tracked binary source assets: **0 bytes**. New binary test fixtures: **0 bytes**. The earlier Alien Stone runtime maps are retained, and the supplied 489 MB `.blend` remains external. No unique original was removed or quality changed solely to save storage. TypeScript, focused ESLint, the production build, asset-policy audit (zero violations) and development-export dry run passed. The production build retains the existing large-chunk advisory. The working diff was reviewed for unintended changes, and unrelated concurrent changes were preserved. No commit was requested or created.

## Imported granite black-render fix (2026-12-02)

The user-supplied `locker3d-flamed-blue-granite-001-1k.glb` exposed a material application bug on logos without stored `NORMAL` attributes. Material-only GLB extraction bypasses Three's `GLTFLoader.assignFinalMaterial`, which normally enables derivative face normals for that geometry and adapts normal-map Y direction for meshes without tangent attributes. The old replacement path left flat shading off, producing a black silhouette despite successfully loading all three texture maps.

Full material replacement now adapts to the destination mesh's normal/tangent layout, retaining authored flat shading and vertex-color use. It adjusts normal and clearcoat-normal scales for derivative tangents; meshes with explicit tangents keep the authored scales. Geometry and UV buffers are unchanged. The generated-model library-material path makes the same destination adjustments. A slot shared across incompatible vertex layouts is rejected explicitly instead of applying an inconsistent shared material. Revert continues to restore the original material.

The focused reproduction uses the actual supplied granite GLB and a local normal-less logo. It verifies UI import/application, visible rendering, unchanged positions/indices/normal availability, and exported GLB reload with color, normal and roughness maps. Evidence is ignored under `artifacts/granite-material/`; the source file and logo are not bundled or committed. Run `node scripts/model-assets/verify-granite-material.mjs /path/to/granite.glb /path/to/normal-less-logo.glb`. The script's default paths point to the supplied Downloads material and the earlier local logo evaluation artifact. New tests cover normal-less targets with and without explicit tangents, including clearcoat-normal orientation and revert.

No runtime binary assets, binary fixtures or source assets were added (net binary storage impact: **0 bytes**). This fixes a renderer integration defect; it does not change the supplied granite's colors or substitute another material. Existing imported library entries load through the corrected code, so re-importing the original file is unnecessary; choose Original / Custom and reselect the granite to replace an already-active black material instance.

Validation for this fix: 21 focused tests, the actual-material browser reproduction/export check, TypeScript, focused ESLint and the asset audit passed. The diff was reviewed; unrelated working-tree edits were preserved. No commit was requested or created.
