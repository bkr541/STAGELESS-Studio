import { existsSync } from 'node:fs'
import { afterEach, expect, it, vi } from 'vitest'
import { BoxGeometry, Group, ImageLoader, Mesh, MeshPhysicalMaterial, NoColorSpace, SRGBColorSpace, Texture } from 'three'
import { createDefaultModelRecipe } from '../generator/createModelArtifact'
import { createBuiltinModelEdit } from '../geometry/builtinModelEdits'
import { parseModelRecipe } from '../domain/modelAssetTypes'
import { SURFACE_TEXTURE_IDS } from '../domain/modelTextures'
import { MODEL_MATERIAL_PRESETS } from './modelMaterials'
import { loadModelTextureSet } from './loadModelTexture'

afterEach(() => vi.restoreAllMocks())
const image = { width: 1024, height: 1024 } as HTMLImageElement

it('offers Lava Metal as a complete material with shipped maps and a packed metalness channel', async () => {
  vi.spyOn(ImageLoader.prototype, 'loadAsync').mockResolvedValue(image)
  for (const channel of ['', '-normal', '-roughness', '-emissive']) expect(existsSync(`public/model-textures/lava-metal${channel}.webp`)).toBe(true)
  expect(SURFACE_TEXTURE_IDS).not.toContain('lava-metal')
  const textures = await loadModelTextureSet('lava-metal')
  expect(textures.metalnessMap).toBe(textures.roughnessMap)
  expect(textures.metalnessMap!.colorSpace).toBe(NoColorSpace)
  expect(textures.emissiveMap!.colorSpace).toBe(SRGBColorSpace)
  const recipe = createDefaultModelRecipe()
  recipe.materials[0] = { ...recipe.materials[0], ...MODEL_MATERIAL_PRESETS['Lava Metal'] }
  expect(parseModelRecipe(recipe).materials[0].textureId).toBe('lava-metal')
})

it('puts the imported metalness map back when Lava Metal is removed', async () => {
  vi.spyOn(ImageLoader.prototype, 'loadAsync').mockResolvedValue(image)
  const authored = new Texture(), material = new MeshPhysicalMaterial({ metalnessMap: authored }), geometry = new BoxGeometry()
  const group = new Group(); group.add(new Mesh(geometry, material))
  const edit = createBuiltinModelEdit(group, { triangles: 12, vertices: 24, meshes: 1, bounds: { min: [0, 0, 0], max: [1, 1, 1] } })
  const surface = await loadModelTextureSet('lava-metal')
  edit.apply({ ...edit.original, materials: [{ ...edit.original.materials[0], textureId: 'lava-metal' }] }, { index: 0, texture: surface })
  expect(material.metalnessMap).toBe(surface.metalnessMap)
  edit.apply(edit.original)
  expect(material.metalnessMap).toBe(authored)
  geometry.dispose(); material.dispose(); authored.dispose()
})
