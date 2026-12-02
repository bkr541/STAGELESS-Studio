import { ImageLoader, RepeatWrapping, SRGBColorSpace, Texture, type MeshStandardMaterial } from 'three'
import { MODEL_TEXTURES, isModelTextureId, modelTextureUrl, stoneMaterialDefaults, type ModelTextureId } from '../domain/modelTextures'

export interface ModelTextureSet { map: Texture; normalMap: Texture | null; roughnessMap: Texture | null }

export function disposeModelTextureSet(textures: ModelTextureSet) {
  new Set([textures.map, textures.normalMap, textures.roughnessMap]).forEach(texture => texture?.dispose())
}

export function applyModelTextureSet(material: MeshStandardMaterial, textures: ModelTextureSet) {
  material.map = textures.map
  material.normalMap = textures.normalMap
  material.roughnessMap = textures.roughnessMap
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

/** Linear data maps accompany the color image; all three are embedded by GLTFExporter. */
export async function loadModelTextureSet(id: ModelTextureId): Promise<ModelTextureSet> {
  const loaded: Texture[] = []
  const loadDataMap = async (channel: string) => {
    const image = await new ImageLoader().loadAsync(modelTextureUrl(id).replace('.webp', `-${channel}.webp`))
    const texture = new Texture(image)
    texture.name = `${TEXTURE_NAME_PREFIX}${id} ${channel}`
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
  ])
  for (const result of results) if (result.status === 'rejected') {
    loaded.forEach(texture => texture.dispose())
    throw new Error(`The ${MODEL_TEXTURES[id]} surface could not be loaded.`)
  }
  return { map: (results[0] as PromiseFulfilledResult<Texture>).value,
    normalMap: (results[1] as PromiseFulfilledResult<Texture | null>).value,
    roughnessMap: (results[2] as PromiseFulfilledResult<Texture | null>).value }
}
