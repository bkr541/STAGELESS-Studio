import { MeshPhysicalMaterial } from 'three'
import { MODEL_MATERIAL_PRESETS } from './modelMaterials'
import { applyModelTextureSet, loadModelTextureSet } from './loadModelTexture'
import { loadModelLibraryMaterial } from './modelMaterialLibrary'

export type ModelMaterialPresetId = keyof typeof MODEL_MATERIAL_PRESETS
export async function loadModelMaterialPreset(id: string): Promise<MeshPhysicalMaterial> {
  if (!Object.hasOwn(MODEL_MATERIAL_PRESETS, id)) return loadModelLibraryMaterial(id)
  const preset = MODEL_MATERIAL_PRESETS[id as ModelMaterialPresetId]
  const material = new MeshPhysicalMaterial({ color: preset.color, metalness: preset.metalness, roughness: preset.roughness, opacity: preset.opacity, transparent: preset.opacity < 1, emissive: preset.emissive })
  if ('textureId' in preset) applyModelTextureSet(material, await loadModelTextureSet(preset.textureId))
  material.userData.modelMaterialSource = { name: id, warnings: materialPresetWarnings(id) }
  return material
}
export function materialPresetWarnings(id: string): string[] {
  if (id === 'Alien Stone') return ['Baked color, glow and surface detail. Blender subsurface shading and true displacement are approximated; the model’s shape stays unchanged.']
  if (id === 'Lava Metal') return ['Baked from a procedural Blender material (CC0). The glow is baked at display brightness and does not light other surfaces; the model’s shape stays unchanged.']
  if (id === 'Gray Diagonal Ribbed Rock') return ['Baked surface detail follows the supplied Blender material. True displacement and silhouette changes are not applied to the model.']
  return []
}
