import { Mesh, MeshPhysicalMaterial, type Group } from 'three'
import type { ModelGeneratorRecipe } from '../domain/modelAssetTypes'
import type { ModelTextureId } from '../domain/modelTextures'
import { checkAbort } from '../geometry/modelQualityBudget'
import { loadModelLibraryMaterial, disposeOwnedModelMaterial } from './modelMaterialLibrary'
import { applyModelTextureSet, disposeModelTextureSet, loadModelTextureSet, type ModelTextureSet } from './loadModelTexture'
export const MODEL_MATERIAL_PRESETS = {
  Chrome: { color: '#d7dce5', metalness: 1, roughness: 0.1, opacity: 1, emissive: '#000000' },
  'Black Chrome': { color: '#15171c', metalness: 1, roughness: 0.18, opacity: 1, emissive: '#000000' },
  Gold: { color: '#e7b64c', metalness: 1, roughness: 0.2, opacity: 1, emissive: '#000000' },
  Holographic: { color: '#64dfff', metalness: 0.6, roughness: 0.15, opacity: 0.55, emissive: '#133848' },
  Gloss: { color: '#eeeeee', metalness: 0, roughness: 0.1, opacity: 1, emissive: '#000000' },
  Matte: { color: '#bcbcbc', metalness: 0, roughness: 0.9, opacity: 1, emissive: '#000000' },
  Clay: { color: '#bb7964', metalness: 0, roughness: 1, opacity: 1, emissive: '#000000' },
  'Gray Diagonal Ribbed Rock': { color: '#ffffff', metalness: 0, roughness: 1, opacity: 1, emissive: '#000000', textureId: 'gray-diagonal-ribbed-rock' },
  'Alien Stone': { color: '#ffffff', metalness: 0, roughness: 1, opacity: 1, emissive: '#ffffff', textureId: 'alien-stone' },
  'Lava Metal': { color: '#ffffff', metalness: 1, roughness: 1, opacity: 1, emissive: '#ffffff', textureId: 'lava-metal' },
  Slate: { color: '#ffffff', metalness: 0, roughness: 0.87, opacity: 1, emissive: '#000000', textureId: 'slate' },
  'Rough Granite': { color: '#ffffff', metalness: 0, roughness: 0.94, opacity: 1, emissive: '#000000', textureId: 'rough-granite' },
} satisfies Record<string, Omit<ModelGeneratorRecipe['materials'][number], 'region'>>
function materialRegions(recipe: ModelGeneratorRecipe) {
  const front = recipe.materials.find(m => m.region === 'front') ?? recipe.materials[0]
  const side = recipe.materials.find(m => m.region === 'side') ?? front
  return { front, side }
}

export function createModelMaterials(recipe: ModelGeneratorRecipe): [MeshPhysicalMaterial, MeshPhysicalMaterial] {
  const { front, side } = materialRegions(recipe)
  return [front, side].map(region => {
    const material = new MeshPhysicalMaterial({ color: region.color, metalness: region.metalness, roughness: region.roughness,
      opacity: region.opacity, transparent: region.opacity < 1, emissive: region.emissive, emissiveIntensity: region.emissiveIntensity ?? 1, clearcoat: region.clearcoat ?? 0, clearcoatRoughness: region.clearcoatRoughness ?? 0.1 })
    material.name = region.region
    return material
  }) as [MeshPhysicalMaterial, MeshPhysicalMaterial]
}

/** Both generated material regions use the extrusion's existing UVs. The model owns any attached textures. */
export async function applyModelMaterialTextures(group: Group, recipe: ModelGeneratorRecipe, signal?: AbortSignal) {
  const { front, side } = materialRegions(recipe)
  const textureIds = new Set([front.textureId, side.textureId].filter((id): id is ModelTextureId => id !== undefined))
  const libraryIds = new Set([front.materialLibraryId, side.materialLibraryId].filter((id): id is string => !!id))
  if (!textureIds.size && !libraryIds.size) return
  const imported = new Map<string, MeshPhysicalMaterial>()
  const textures = new Map<ModelTextureId, ModelTextureSet>()
  const results = await Promise.allSettled([
    ...[...textureIds].map(async id => { textures.set(id, await loadModelTextureSet(id)) }),
    ...[...libraryIds].map(async id => { imported.set(id, await loadModelLibraryMaterial(id)) }),
  ])
  try {
    checkAbort(signal)
    for (const result of results) if (result.status === 'rejected') throw result.reason
    group.traverse(object => {
      if (!(object instanceof Mesh) || !Array.isArray(object.material)) return
      for (const [index, material] of object.material.entries()) {
        const region = index === 0 ? front : side
        const authored = region.materialLibraryId && imported.get(region.materialLibraryId)
        if (authored && material instanceof MeshPhysicalMaterial) {
          for (const value of Object.values(authored)) if (value && (value as import('three').Texture).isTexture) {
            const channel = (value as import('three').Texture).channel
            if (channel > 0 && !object.geometry.hasAttribute(`uv${channel}`)) throw new Error(`This material requires UV channel ${channel + 1}, which the generated model does not have.`)
          }
          const name = material.name
          material.copy(authored); material.name = name
          material.flatShading = !object.geometry.hasAttribute('normal')
          material.vertexColors = object.geometry.hasAttribute('color')
          if (!object.geometry.hasAttribute('tangent')) { material.normalScale.y *= -1; material.clearcoatNormalScale.y *= -1 }
          material.needsUpdate = true
          material.color.set(region.color); material.metalness = region.metalness; material.roughness = region.roughness
          material.opacity = region.opacity; material.transparent = authored.transparent || region.opacity < 1; material.emissive.set(region.emissive); material.emissiveIntensity = region.emissiveIntensity ?? 1
          material.clearcoat = region.clearcoat ?? authored.clearcoat; material.clearcoatRoughness = region.clearcoatRoughness ?? authored.clearcoatRoughness
          continue
        }
        const id = region.textureId
        const texture = id && textures.get(id)
        if (!(material instanceof MeshPhysicalMaterial) || !texture || material.map === texture.map) continue
        applyModelTextureSet(material, texture)
      }
    })
  } catch (error) {
    textures.forEach(disposeModelTextureSet)
    imported.forEach(material => disposeOwnedModelMaterial(material))
    throw error
  }
  imported.forEach(material => material.dispose())
}
