import { afterEach, expect, it, vi } from 'vitest'
import { BoxGeometry, Group, ImageLoader, Mesh, MeshPhysicalMaterial, NoColorSpace, SRGBColorSpace, Texture } from 'three'
import { createBuiltinModelEdit } from '../geometry/builtinModelEdits'
import { createDefaultModelRecipe } from '../generator/createModelArtifact'
import { parseModelRecipe } from '../domain/modelAssetTypes'
import { MODEL_MATERIAL_PRESETS, applyModelMaterialTextures, createModelMaterials } from './modelMaterials'
import { disposeModelTextureSet, loadModelTextureSet } from './loadModelTexture'

afterEach(() => vi.restoreAllMocks())
const stats = { triangles: 12, vertices: 24, meshes: 1, bounds: { min: [0, 0, 0] as [number, number, number], max: [1, 1, 1] as [number, number, number] } }
const image = { width: 2048, height: 2048 } as HTMLImageElement

it('loads Alien Stone color/glow in sRGB and surface data in linear space, and accepts its saved recipe', async () => {
  const loader = vi.spyOn(ImageLoader.prototype, 'loadAsync').mockResolvedValue(image)
  const texture = await loadModelTextureSet('alien-stone')
  expect(loader.mock.calls.map(call => call[0])).toEqual(['alien-stone.webp', 'alien-stone-normal.webp', 'alien-stone-roughness.webp', 'alien-stone-emissive.webp'].map(name => expect.stringContaining(name)))
  expect(texture.map.colorSpace).toBe(SRGBColorSpace)
  expect(texture.emissiveMap!.colorSpace).toBe(SRGBColorSpace)
  expect(texture.normalMap!.colorSpace).toBe(NoColorSpace)
  expect(texture.roughnessMap!.colorSpace).toBe(NoColorSpace)
  const recipe = createDefaultModelRecipe()
  recipe.materials[0] = { ...recipe.materials[0], ...MODEL_MATERIAL_PRESETS['Alien Stone'] }
  expect(parseModelRecipe(recipe).materials[0].textureId).toBe('alien-stone')
  disposeModelTextureSet(texture)
})

it('preserves authored builder glow controls while attaching the complete Alien Stone surface', async () => {
  vi.spyOn(ImageLoader.prototype, 'loadAsync').mockResolvedValue(image)
  const recipe = createDefaultModelRecipe()
  recipe.materials = ['front', 'side'].map(region => ({ ...MODEL_MATERIAL_PRESETS['Alien Stone'], region, emissive: '#80ff80', emissiveIntensity: .25 }))
  const materials = createModelMaterials(recipe), group = new Group(), geometry = new BoxGeometry()
  group.add(new Mesh(geometry, materials))
  await applyModelMaterialTextures(group, recipe)
  for (const m of materials) {
    expect(m.emissiveMap).toBeInstanceOf(Texture)
    expect(m.emissive.getHexString()).toBe('80ff80')
    expect(m.emissiveIntensity).toBe(.25)
    expect(m.ior).toBe(1.45)
    expect(m.metalness).toBe(0)
  }
  expect(materials[0].emissiveMap).toBe(materials[1].emissiveMap)
  geometry.dispose(); materials.forEach(m => m.dispose())
})

it('restores imported emission, IOR and geometry after replacement/revert without disposing source maps', async () => {
  vi.spyOn(ImageLoader.prototype, 'loadAsync').mockResolvedValue(image)
  const sourceEmission = new Texture(), keep = vi.spyOn(sourceEmission, 'dispose')
  const material = new MeshPhysicalMaterial({ emissive: '#123456', emissiveIntensity: .3, emissiveMap: sourceEmission, ior: 1.8 })
  const geometry = new BoxGeometry(); geometry.deleteAttribute('uv')
  const positions = [...geometry.attributes.position.array], indices = [...geometry.index!.array]
  const group = new Group(); group.add(new Mesh(geometry, material))
  const edit = createBuiltinModelEdit(group, stats), surface = await loadModelTextureSet('alien-stone')
  const release = vi.spyOn(surface.emissiveMap!, 'dispose')
  edit.apply({ ...edit.original, materials: [{ ...edit.original.materials[0], textureId: 'alien-stone' }] }, { index: 0, texture: surface })
  expect(material.emissive.getHexString()).toBe('ffffff'); expect(material.emissiveMap).toBe(surface.emissiveMap); expect(material.ior).toBe(1.45)
  edit.apply(edit.original)
  expect(material.emissiveMap).toBe(sourceEmission); expect(material.emissive.getHexString()).toBe('123456'); expect(material.emissiveIntensity).toBe(.3); expect(material.ior).toBe(1.8)
  expect(release).toHaveBeenCalledOnce(); expect(keep).not.toHaveBeenCalled()
  expect([...geometry.attributes.position.array]).toEqual(positions); expect([...geometry.index!.array]).toEqual(indices); expect(geometry.hasAttribute('uv')).toBe(false)
  geometry.dispose(); material.dispose(); sourceEmission.dispose()
})

it('releases all loaded channels when the glow texture fails', async () => {
  vi.spyOn(ImageLoader.prototype, 'loadAsync').mockImplementation(async url => { if (url.includes('-emissive')) throw new Error('missing'); return image })
  const release = vi.spyOn(Texture.prototype, 'dispose')
  await expect(loadModelTextureSet('alien-stone')).rejects.toThrow('Alien Stone surface could not be loaded')
  expect(release).toHaveBeenCalledTimes(3)
})
