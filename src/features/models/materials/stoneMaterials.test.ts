import { afterEach, expect, it, vi } from 'vitest'
import { BoxGeometry, Group, ImageLoader, Mesh, MeshStandardMaterial, NoColorSpace, SRGBColorSpace, Texture } from 'three'
import { createBuiltinModelEdit } from '../geometry/builtinModelEdits'
import { createDefaultModelRecipe } from '../generator/createModelArtifact'
import { parseModelRecipe } from '../domain/modelAssetTypes'
import type { ModelGeometryStats } from '../domain/modelAssetTypes'
import { stoneMaterialDefaults } from '../domain/modelTextures'
import { applyModelMaterialTextures, createModelMaterials } from './modelMaterials'
import { disposeModelTextureSet, loadModelTextureSet } from './loadModelTexture'

afterEach(() => vi.restoreAllMocks())
const image = { width: 1024, height: 1024 } as HTMLImageElement

it.each(['slate', 'rough-granite'] as const)('loads %s as color plus linear normal and roughness maps', async id => {
  const load = vi.spyOn(ImageLoader.prototype, 'loadAsync').mockResolvedValue(image)
  const surface = await loadModelTextureSet(id)
  expect(load.mock.calls.map(call => call[0])).toEqual([
    expect.stringContaining(`${id}.webp`), expect.stringContaining(`${id}-normal.webp`), expect.stringContaining(`${id}-roughness.webp`),
  ])
  expect(surface.map.colorSpace).toBe(SRGBColorSpace)
  expect(surface.normalMap!.colorSpace).toBe(NoColorSpace)
  expect(surface.roughnessMap!.colorSpace).toBe(NoColorSpace)
  expect(surface.normalMap!.flipY).toBe(false)
  const recipe = createDefaultModelRecipe()
  recipe.materials[0] = { ...recipe.materials[0], ...stoneMaterialDefaults(id), textureId: id }
  expect(parseModelRecipe(recipe).materials[0].textureId).toBe(id)
  disposeModelTextureSet(surface)
})

it('releases loaded channels if a companion map fails', async () => {
  vi.spyOn(ImageLoader.prototype, 'loadAsync').mockImplementation(async url => {
    if (url.includes('-normal')) throw new Error('Missing normal')
    return image
  })
  const dispose = vi.spyOn(Texture.prototype, 'dispose')
  await expect(loadModelTextureSet('slate')).rejects.toThrow('Slate surface could not be loaded')
  expect(dispose).toHaveBeenCalledTimes(2)
})

it('attaches full PBR detail to both builder regions', async () => {
  vi.spyOn(ImageLoader.prototype, 'loadAsync').mockResolvedValue(image)
  const recipe = createDefaultModelRecipe()
  recipe.materials = ['front', 'side'].map(region => ({ ...recipe.materials[0], ...stoneMaterialDefaults('slate'), region, textureId: 'slate' }))
  const materials = createModelMaterials(recipe), group = new Group(), geometry = new BoxGeometry()
  group.add(new Mesh(geometry, materials))
  await applyModelMaterialTextures(group, recipe)
  for (const material of materials) {
    expect(material.map).toBeInstanceOf(Texture)
    expect(material.normalMap).toBeInstanceOf(Texture)
    expect(material.roughnessMap).toBeInstanceOf(Texture)
    expect(material.metalness).toBe(0)
  }
  expect(materials[0].normalMap).toBe(materials[1].normalMap)
  geometry.dispose(); materials.forEach(material => material.dispose())
})

it('replaces stone maps and restores imported maps and normal strength', async () => {
  vi.spyOn(ImageLoader.prototype, 'loadAsync').mockResolvedValue(image)
  const originals = [new Texture(), new Texture(), new Texture()]
  const disposeOriginals = originals.map(texture => vi.spyOn(texture, 'dispose'))
  const material = new MeshStandardMaterial({ map: originals[0], normalMap: originals[1], roughnessMap: originals[2] })
  material.normalScale.set(0.2, 0.4)
  const geometry = new BoxGeometry(); geometry.deleteAttribute('uv')
  const group = new Group(); group.add(new Mesh(geometry, material))
  const stats: ModelGeometryStats = { triangles: 12, vertices: 24, meshes: 1, bounds: { min: [0, 0, 0], max: [1, 1, 1] } }
  const edit = createBuiltinModelEdit(group, stats), slate = await loadModelTextureSet('slate')
  const disposed = [slate.map, slate.normalMap!, slate.roughnessMap!].map(texture => vi.spyOn(texture, 'dispose'))
  const values = { ...edit.original, materials: [{ ...edit.original.materials[0], ...stoneMaterialDefaults('slate'), textureId: 'slate' as const }] }
  edit.apply(values, { index: 0, texture: slate })
  expect(material.normalMap).toBe(slate.normalMap)
  expect(geometry.hasAttribute('uv')).toBe(true)
  const granite = await loadModelTextureSet('rough-granite')
  edit.apply({ ...values, materials: [{ ...values.materials[0], textureId: 'rough-granite' }] }, { index: 0, texture: granite })
  disposed.forEach(dispose => expect(dispose).toHaveBeenCalledOnce())
  edit.apply(edit.original)
  expect([material.map, material.normalMap, material.roughnessMap]).toEqual(originals)
  expect(material.normalScale.toArray()).toEqual([0.2, 0.4])
  expect(geometry.hasAttribute('uv')).toBe(false)
  disposeOriginals.forEach(dispose => expect(dispose).not.toHaveBeenCalled())
  geometry.dispose(); material.dispose(); originals.forEach(texture => texture.dispose())
})
