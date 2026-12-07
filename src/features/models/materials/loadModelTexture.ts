import { ImageLoader, RepeatWrapping, SRGBColorSpace, Texture, type MeshStandardMaterial } from 'three'
import { MODEL_TEXTURES, isModelTextureId, modelTextureUrl, stoneMaterialDefaults, type ModelTextureId } from '../domain/modelTextures'

export interface ModelTextureSet { map: Texture; normalMap: Texture | null; roughnessMap: Texture | null; emissiveMap?: Texture | null; metalnessMap?: Texture; ior?: number; heightMap?: Texture; height?: { scale: number; midlevel: number } }

export function disposeModelTextureSet(textures: ModelTextureSet) {
  new Set([textures.map, textures.normalMap, textures.roughnessMap, textures.emissiveMap, textures.metalnessMap, textures.heightMap]).forEach(texture => texture?.dispose())
}

export function applyModelTextureSet(material: MeshStandardMaterial, textures: ModelTextureSet) {
  material.map = textures.map
  material.normalMap = textures.normalMap
  material.roughnessMap = textures.roughnessMap
  if (textures.metalnessMap) material.metalnessMap = textures.metalnessMap
  if (textures.emissiveMap !== undefined) {
    material.emissiveMap = textures.emissiveMap
  }
  if (textures.ior !== undefined && 'ior' in material) material.ior = textures.ior
  if (textures.heightMap && textures.height) {
    material.displacementMap = textures.heightMap
    material.displacementScale = 0; material.displacementBias = 0
    material.userData.modelHeight = textures.height
  }
  material.normalScale.set(1, 1)
  material.needsUpdate = true
}

const TEXTURE_NAME_PREFIX = 'DRMVYZ starter texture: '

export function savedModelTextureLabel(texture: Texture | null): string | undefined {
  if (!texture?.name.startsWith(TEXTURE_NAME_PREFIX)) return
  const id = texture.name.slice(TEXTURE_NAME_PREFIX.length)
  if (isModelTextureId(id)) return MODEL_TEXTURES[id]
}

export async function loadModelTexture(id: ModelTextureId): Promise<Texture> {
  let image: HTMLImageElement
  try {
    image = await new ImageLoader().loadAsync(modelTextureUrl(id))
  } catch {
    throw new Error(`The ${MODEL_TEXTURES[id]} texture could not be loaded.`)
  }
  const texture = new Texture(image)
  texture.name = `${TEXTURE_NAME_PREFIX}${id}`
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.flipY = false
  texture.needsUpdate = true
  return texture
}

/** Color/glow use sRGB; normal/roughness use linear data. GLTFExporter embeds every attached channel. */
export async function loadModelTextureSet(id: ModelTextureId): Promise<ModelTextureSet> {
  const loaded: Texture[] = []
  const loadDataMap = async (channel: string, color = false) => {
    const image = await new ImageLoader().loadAsync(modelTextureUrl(id).replace('.webp', `-${channel}.webp`))
    const texture = new Texture(image)
    texture.name = `${TEXTURE_NAME_PREFIX}${id} ${channel}`
    if (color) texture.colorSpace = SRGBColorSpace
    texture.wrapS = texture.wrapT = RepeatWrapping
    texture.flipY = false
    texture.needsUpdate = true
    loaded.push(texture)
    return texture
  }
  const results = await Promise.allSettled([
    loadModelTexture(id).then(texture => { loaded.push(texture); return texture }),
    stoneMaterialDefaults(id) ? loadDataMap('normal') : Promise.resolve(null),
    stoneMaterialDefaults(id) ? loadDataMap('roughness') : Promise.resolve(null),
    id === 'alien-stone' || id === 'lava-metal' ? loadDataMap('emissive', true) : Promise.resolve(undefined),
    id === 'gray-diagonal-ribbed-rock' ? loadDataMap('height') : Promise.resolve(undefined),
  ])
  for (const result of results) if (result.status === 'rejected') {
    loaded.forEach(texture => texture.dispose())
    throw new Error(`The ${MODEL_TEXTURES[id]} surface could not be loaded.`)
  }
  return { map: (results[0] as PromiseFulfilledResult<Texture>).value,
    normalMap: (results[1] as PromiseFulfilledResult<Texture | null>).value,
    roughnessMap: (results[2] as PromiseFulfilledResult<Texture | null>).value,
    ...(id === 'alien-stone' || id === 'lava-metal' ? { emissiveMap: (results[3] as PromiseFulfilledResult<Texture>).value, ior: 1.45 } : {}),
    // glTF packing: the roughness image carries metalness in its blue channel.
    ...(id === 'lava-metal' ? { metalnessMap: (results[2] as PromiseFulfilledResult<Texture>).value } : {}),
    ...(id === 'gray-diagonal-ribbed-rock' ? { heightMap: (results[4] as PromiseFulfilledResult<Texture>).value, height: { scale: 0.16000977158546448, midlevel: 0.499969482421875 }, ior: 1.5 } : {}) }
}
