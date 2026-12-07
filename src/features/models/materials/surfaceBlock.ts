import { Group, Mesh, MeshPhysicalMaterial } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { stoneMaterialDefaults, type ModelTextureId } from '../domain/modelTextures'
import { applyModelTextureSet, loadModelTextureSet } from './loadModelTexture'
import { disposeOwnedModelMaterial } from './modelMaterialLibrary'
import { loadModelMaterialPreset } from './modelMaterialPresets'

/** One thing the Media Library can preview: a material (built-in or imported) or a surface texture. */
export type ModelSurface = { material: string } | { texture: ModelTextureId }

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

/** The rounded-edge block a surface is shown on, in both its thumbnail and the Media Manager preview. The caller disposes it. */
export async function buildSurfaceBlock(surface: ModelSurface): Promise<{ group: Group; dispose(): void }> {
  const material = 'material' in surface ? await loadModelMaterialPreset(surface.material) : await texturedMaterial(surface.texture)
  const geometry = new RoundedBoxGeometry(1.5, 1.5, 1.5, 8, 0.22)
  // The app's maps follow the glTF convention (V runs downward); Three's box runs it upward.
  const uv = geometry.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i))
  // Imported materials may read a second or later UV channel.
  for (const channel of [1, 2, 3]) geometry.setAttribute(`uv${channel}`, uv)
  return { group: new Group().add(new Mesh(geometry, material)), dispose: () => { geometry.dispose(); disposeOwnedModelMaterial(material) } }
}

/** Camera distance for the block, as a multiple of the framing distance a sphere or model uses, so its corners stay in view. */
export const SURFACE_BLOCK_FRAMING = 2.1
