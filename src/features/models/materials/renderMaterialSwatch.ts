import { Group, Mesh, MeshPhysicalMaterial, SphereGeometry, type Texture } from 'three'
import { stoneMaterialDefaults, type ModelTextureId } from '../domain/modelTextures'
import { renderModelThumbnail } from '../export/renderModelThumbnail'
import { applyModelTextureSet, loadModelTextureSet } from './loadModelTexture'
import { disposeOwnedModelMaterial } from './modelMaterialLibrary'
import { loadModelMaterialPreset } from './modelMaterialPresets'

/** A surface texture on its own, over a plain white non-metal (the stones bring their own finish). */
async function texturedMaterial(id: ModelTextureId) {
  const material = new MeshPhysicalMaterial({ color: '#ffffff', metalness: 0, roughness: 0.7 })
  const finish = stoneMaterialDefaults(id)
  if (finish) {
    material.color.set(finish.color); material.metalness = finish.metalness; material.roughness = finish.roughness
    if (finish.emissive) material.emissive.set(finish.emissive)
  }
  applyModelTextureSet(material, await loadModelTextureSet(id))
  return material
}

/** Draws one material (built-in or imported) or surface texture on a sphere, under the Media Manager viewport lighting. */
export async function renderMaterialSwatch(surface: { material: string } | { texture: ModelTextureId }, edge = 256, signal?: AbortSignal): Promise<Blob> {
  const material = 'material' in surface ? await loadModelMaterialPreset(surface.material) : await texturedMaterial(surface.texture)
  const geometry = new SphereGeometry(1, 96, 64)
  try {
    // The app's maps follow the glTF convention (V runs downward); Three's sphere runs it upward.
    const uv = geometry.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i))
    // Imported materials may read a second or later UV channel.
    for (const channel of [1, 2, 3]) geometry.setAttribute(`uv${channel}`, geometry.getAttribute('uv'))
    for (const value of Object.values(material)) {
      const texture = value as Texture | null
      // Twice around the sphere keeps the pattern square.
      if (texture?.isTexture) { texture.repeat.x *= 2; texture.needsUpdate = true }
    }
    const group = new Group().add(new Mesh(geometry, material))
    return await renderModelThumbnail(group, edge, signal)
  } finally {
    geometry.dispose(); disposeOwnedModelMaterial(material)
  }
}
