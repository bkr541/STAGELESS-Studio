# BlenderKit material analysis (9 supplied files)

Analysed 2026-12-07 from `~/Downloads/materialsurface/` with Blender 5.3.0 (`bpy`), embedded scripts disabled.
Appearance descriptions come from one Cycles render of each on the same sphere and lights (AgX view).
Renders and full node dumps are in `artifacts/blenderkit-analysis/` (ignored, local only; `sheet.png` shows all nine).

## Licensing: only one may ship

Licences are as BlenderKit's public asset listing reported them on 2026-12-07.

| Material | Author | Licence | In STAGELESS |
| --- | --- | --- | --- |
| Lava metal | Pikademia | CC0 | **Added** |
| Ground Rocks | Danilo Castro | Royalty Free | Not added |
| Matte Brushed Stainless Steel 304 Sheet | MontagID Denhal | Royalty Free | Not added |
| Molten Lava Rock Ground | Vaishakh Vinod | Royalty Free | Not added |
| Oil Slick Metal | Xander Vanhaeren | Royalty Free | Not added |
| Porcelain Tiles | MontagID Denhal | Royalty Free | Not added |
| Rock and lava | Soran Mohammadi | Royalty Free | Not added |
| Rubber | MontagID Denhal | Royalty Free | Not added |
| Sci-Fi Detailed Material | Artem Tsarenko | Royalty Free | Not added |

The [BlendKit terms](https://www.blendkit.com/terms-and-conditions-2021/), Article 5, say for software that uses a
Royalty Free asset: "The product must be used in the project in such a format that it cannot be opened or separated by a
third party. At the same time, the software may not contain any functionality that would allow end users to export any 3D
model from the software or embed any open-format 3D model in the software."

STAGELESS serves material maps as ordinary image files and exports GLB models with those maps embedded, so on that wording
these eight cannot be offered. This is a reading of the text, not legal advice. Routes to clear it: written permission from
each author, or CC0 replacements.

## Makeup, appearance and conversion

All image maps below are 4096 × 4096 and packed inside the `.blend`. "Packed" is their combined stored size.
Runtime sizes after conversion were not measured except for Lava metal.

### Lava metal (added)
- **Makeup:** fully procedural, no images. Three FBM noises (scales 1.8, 66.7, and 15.7 with distortion 2.4), four colour
  ramps and two bump nodes (strength 0.62 and 0.13). One noise drives base colour (near-black warm grey to pale cream),
  roughness, metalness (the inverse of roughness) and a red emission mask at strength 173. Specular IOR level 0.18.
- **Appearance:** pale worn metal broken by rough grey crust, with white-hot pockets edged in red.
- **Conversion:** baked to four 1024 px maps (colour, normal, roughness+metalness, emission), 2.97 MB.

### Ground Rocks
- **Makeup:** six JPEG maps (colour, AO, height, metallic, normal, roughness), about 8 MB packed. AO multiplies colour at
  0.4. Displacement scale 0.015. IOR 1.45. Saved in Blender 2.83. The AO and metallic images are tagged sRGB, not data.
- **Appearance:** large irregular grey-green rock plates with deep seams and a damp, glossy sheen.
- **Conversion:** direct. Pack roughness and metalness; displacement becomes shading only.

### Matte Brushed Stainless Steel 304 Sheet
- **Makeup:** six high-bit-depth PNG maps, about 151 MB packed. AO multiplies colour at 0.3. OpenGL normal map.
  Displacement 0.0004. IOR 1.5.
- **Appearance:** mid-grey satin steel with a fine horizontal grain and soft, broad highlights.
- **Conversion:** direct, after downscaling. The grain depends on resolution and on the model's UV direction.

### Molten Lava Rock Ground
- **Makeup:** five PNG maps (colour, displacement, emission, normal, roughness), about 67 MB packed. Non-metal. Emission
  strength is 1 except on near-white emission pixels, where a ramp fades it out. Displacement 0.05, the largest of the nine.
- **Appearance:** charcoal cracked basalt crust with thin, dim orange-red fissures.
- **Conversion:** direct. Much of its depth comes from displacement, so it will look flatter on a model.

### Oil Slick Metal
- **Makeup:** five nodes, no images, no UVs. View angle drives a green-to-pink ramp, mixed 96% toward black. Metallic 1,
  roughness 0, IOR 1.54, sheen 0.2, slight anisotropy.
- **Appearance:** near-black mirror whose reflections shift violet, teal and cyan with the viewing angle.
- **Conversion:** a view-dependent colour cannot be baked. The nearest equivalent is physical-material iridescence,
  which would be an approximation tuned by eye.

### Porcelain Tiles
- **Makeup:** six high-bit-depth PNG maps, about 201 MB packed. AO multiplies colour at 0.3. Displacement 0.0014.
- **Appearance:** matte anthracite with a very fine speckle; no grout lines were visible at one repeat on the sphere.
- **Conversion:** direct, after downscaling.

### Rock and lava
- **Makeup:** five JPEG maps, about 6 MB packed. The colour map also colours the glow; the emission map times 1.2 sets its
  strength. The normal map's green channel is inverted in the node graph (a DirectX-style map). Displacement 0.003.
- **Appearance:** stylised dark rounded stones separated by bright orange glowing seams.
- **Conversion:** direct once the green channel is flipped and the glow is combined into one map.

### Rubber
- **Makeup:** six high-bit-depth PNG maps, about 238 MB packed. AO multiplies colour at 0.3. Displacement 0.0028.
- **Appearance:** dark grey rubber with a regular grid of small raised studs.
- **Conversion:** direct, after downscaling.

### Sci-Fi Detailed Material
- **Makeup:** one node group of 23 nodes, no images: a 3D noise and three Voronoi textures in object space, with exposed
  scale, colour, emission (blue, strength 4), metalness, roughness, bump and displacement controls.
- **Appearance:** dark gunmetal densely scattered with small blue lit flecks.
- **Conversion:** needs baking, like Lava metal. Its exposed controls would be lost.

## What differs in STAGELESS

The editor has no tone mapping, so pale surfaces look much brighter than in Blender; Lava metal shows this clearly.
Displacement is not applied. Baked glow does not light other surfaces.
