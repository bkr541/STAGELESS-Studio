# Procedural Fake Diamond material evaluation

The supplied `Procedural_Fake_Diamond.blend` was inspected using Blender's `bpy` API, then its actual **Procedural Fake Diamond** material was appended with `bpy.data.libraries.load(link=False)`. This is a local evaluation of the user's private model, not a new shipped preset. The original private model remains unchanged.

The exact source was downloaded through Media Manager's **Download Original GLB** on **DVYDRM Logo Pure Diamond 3D · v1**. Neither similarly named Downloads wordmark was used. It contains outer outline, cloud body and lower star meshes, totaling 10,648 triangles, with no animation. Local provenance hashes and the complete node/connection/socket inventory are in `artifacts/cinema2-fake-diamond/`.

## Source material inspection

The datablock contains 26 nodes (including two organizational frames), 30 links, no node groups, no image textures and no external libraries. Key inputs are white base color, metallic 1, roughness 0.005, IOR 1.5, transmission 0, coat weight 0, sheen weight 1 and sheen roughness 0.5. Coat IOR 2.41 is inactive because coat weight is zero.

Generated coordinates → uniform scale 1 → normalized 4D Euclidean F2 Voronoi (scale 5, W/seed 1) supplies both cell color and displacement distance. Remapped cell colors offset a second normalized 3D F2 Voronoi (scale 10). Overlay combines their colors; red and green plus fixed blue 1 feed a tangent normal map. This drives the Principled normal, coat normal and the view-color branch. Distance is clamped/remapped from 0.1–0.4 to 0–1, then feeds object-space displacement with midlevel 0.5 and scale 0.05. The source material uses displacement and bump.

The view-color branch crosses the perturbed normal with reflection coordinates, maps with scale (5,1,1), evaluates 3D noise (scale 2, detail 2, roughness 0), then applies HSV (hue 0.5, saturation 10, value 2). Dielectric Fresnel with IOR 2.41 multiplied by 0.8000000715 mixes white with that color into sheen tint. This is not a transmissive glass or dispersion shader.

## Conversion and boundaries

The `.blend` preserves both the imported original collection and independent object/mesh copies with the unchanged appended graph assigned to all duplicate surfaces. Originals are hidden for reference rendering. Verification compares topology, vertex positions, transforms, parent hierarchy, UV0, smoothing flags, and all shader socket values/connections against a fresh append of the supplied file.

Separate bake material copies add a non-overlapping UV atlas and bake three 2048px tangent normal maps. The source normal node explicitly retains the original UV basis during baking. New UVs and glTF's necessary vertex splits do not change the surface triangles or silhouette. No decimation, geometry modifiers or transform application is used. The native source graph remains intact in the delivered `.blend`.

A 64³ lookup volume is baked from the actual source reflection-noise/HSV graph into a 512px atlas. Values are divided by two for PNG storage and restored in the shader. The GLB embeds the three normal maps and this shared LUT. Supported scalar PBR properties remain authored. `KHR_materials_sheen` keeps the LUT as a standard loader texture dependency; the opt-in `cinema2MaterialProfile` material extra enables the Cinema shader hook. Other viewers show an approximate static sheen and cannot reproduce that hook.

`Cinema2FakeDiamondMaterial.ts` samples the source LUT using world-space cross/reflection coordinates, converts the coordinate basis back to Blender's axes, and computes dielectric Fresnel. It chains preceding compile hooks and reinstalls after per-instance/representation/slice material clones. Unmarked original models are unaffected. It uses the existing Three physical material, renderer and lighting architecture. No Audio Intelligence, choreography, Auto Performance or audio-reactive material behavior is added.

## Visual evaluation and limitations

`comparison-front-neutral.png`, `comparison-oblique-neutral.png` and `comparison-oblique-colored.png` place the untouched Blender reference on the left and the converted Cinema renderer fixture on the right. The fixture uses the production Cinema renderer host, runtime GLB validator and material hook; it is an isolated material comparison rather than a full preset capture. Camera framing and light positions/colors are reproduced; Blender disk area lights and Three rectangular area lights/photometric response differ. Background/display response is also visibly different. These are comparative renders, not calibrated pixel-equivalence evidence.

The crystalline normal pattern survives and responds to camera and lighting changes. The converted result remains visibly darker, with less pastel sheen and different highlight coverage than the Blender reference. This evaluation does **not** establish a faithful visual match or production visual acceptance. Known losses:

- Finite UV and LUT sampling smooths or aliases procedural cell boundaries and changing hue, especially close up. Low quality tiers also reduce normal-map resolution.
- Shader interpolation, tangent reconstruction, displacement-as-normal baking and rasterized derivatives differ from Cycles. True displacement silhouette changes, occlusion and path-traced interreflection are not reproduced; mesh topology is preserved.
- Three's sheen BRDF and minimum effective physical roughness (0.0525 before geometry roughness) differ from Blender's 0.005 source roughness and sheen implementation. The authored GLB roughness remains 0.005.
- The private-model editor/import thumbnail uses its standard preview path, not the Cinema material hook. Use Cinema 2.0 with original material styling to evaluate the dynamic effect.
- Timings from the bounded SwiftShader fixture are CPU/driver submission measurements, not target-GPU frame-rate certification. No long-duration live-performance or casting certification is claimed.

## Local deliverables and reproduction

All private models, textures and visual evidence stay in ignored `artifacts/cinema2-fake-diamond/`, outside shipped runtime assets and documentation binaries:

- `DVYDRM Logo Procedural Fake Diamond.blend`: independent copy with the actual appended source shader, original preserved separately.
- `DVYDRM Logo Procedural Fake Diamond.glb`: converted self-contained evaluation model.
- `*-normal.png`, `sheen-lut.png`: associated source-derived maps.
- `blender-*.png`, `cinema2-*.png`, `comparison-*.png`: three-view evidence.
- `material-inspection.json`, `conversion-report.json`, `browser-report.json`: inspection, provenance and bounded measurements.

Use a Python environment with `bpy` (evaluation used 5.3.0):

```sh
python scripts/cinema2-assets/evaluate-fake-diamond.py --model <downloaded-private-original.glb> --material <Procedural_Fake_Diamond.blend> --output artifacts/cinema2-fake-diamond
python scripts/cinema2-assets/bake-fake-diamond-sheen.py --material <Procedural_Fake_Diamond.blend> --output artifacts/cinema2-fake-diamond/sheen-lut.png
node scripts/cinema2-assets/package-fake-diamond.mjs artifacts/cinema2-fake-diamond
node scripts/run-cinema2-fake-diamond-browser.mjs
```

The browser runner needs the project Vite server (`PLAYWRIGHT_BASE_URL`, default port 5173). The downloaded material and private logo are user-supplied evaluation sources; no redistribution license is inferred and neither is bundled publicly.

## Validation and handoff (2026-12-02)

- 29 focused tests passed across the material hook, actual mesh slicing and unified model representations. The material tests were rerun after the final shader coordinate correction and passed (2/2).
- TypeScript and focused ESLint checks passed. The working diff passed `git diff --check`. Unrelated edits in this shared working tree were preserved; no commit was requested or created.
- GLB validation returned zero errors and three tangent-space warnings (normal-mapped meshes have no explicit tangents; Three reconstructs them). The Cinema private-model runtime validator accepted the GLB.
- All 10,648 source triangles match the exported GLB at 1e-5 position precision. The `.blend` graph/independence verification passed.
- Three camera/lighting cases rendered through the existing Cinema renderer host without shader, page or GL errors, with three draw calls. Visible surface-detail checks passed. This does not establish visual equivalence; see the darker real-time result in the comparisons.
- Asset governance audit passed with zero policy violations; development-export dry run passed.
- The corrected **DVYDRM Logo Procedural Fake Diamond** is registered independently in Media Manager. An earlier conversion is retained under **DVYDRM Logo Fake Diamond — Initial UV Study**, preserving evaluation history. The original **DVYDRM Logo Pure Diamond 3D · v1** remains unchanged.
- After a transient unrelated Vite import error cleared through concurrent work, the corrected private duplicate was selected and visibly rendered in the live **3D SLICES** Cinema 2.0 preset. The source panel confirmed its pinned v1 binding. The live HUD showed approximately 526 FPS / 1.9 ms at High quality in one observation; this is a momentary app counter, not a sustained GPU benchmark. The faceted surface is visible in the actual stage environment. No track was loaded and no audio behavior was changed. No unrelated catalog repair was made.

Net shipped runtime binary assets: **0 bytes**. Net tracked binary test fixtures: **0 bytes**. Net tracked binary source assets: **0 bytes**. The final private evaluation GLB is **4,335,980 bytes**; the earlier private UV study adds **4,107,180 bytes**, plus account-generated thumbnails. The `.blend`, maps and captures remain local ignored deliverables. No existing binary was removed or quality-reduced for storage.
