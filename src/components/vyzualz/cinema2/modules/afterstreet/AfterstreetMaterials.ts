import type * as Three from 'three'
import type { Cinema2RenderQualityLevel } from '../../contracts/Cinema2NativePresetManifest'
import { cinema2TextureAssetRegistry } from '../../assets/Cinema2TextureAssetManifest'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'

/**
 * The scene's surfaces (see `assets/cinema2/cinema2-afterstreet-*`): concrete and steel are CC0 photographs from ambientCG; brick and asphalt
 * come from BlendKit materials. The brick covers the side buildings and the graffiti wall; the asphalt is drawn by `AfterstreetRoad`, its
 * tile being the baked square's side.
 */
export const AFTERSTREET_SURFACES = ['brick', 'concrete', 'asphalt', 'steel'] as const
export type AfterstreetSurface = (typeof AFTERSTREET_SURFACES)[number]
export const AFTERSTREET_MAPS = ['color', 'normal', 'roughness'] as const
export type AfterstreetMapName = (typeof AFTERSTREET_MAPS)[number]
export type AfterstreetTextures = Record<AfterstreetSurface, Record<AfterstreetMapName, Three.Texture>>

export const afterstreetTextureId = (surface: AfterstreetSurface, map: AfterstreetMapName) => `cinema2-afterstreet-${surface}-${map}`
/** How many metres one repeat of each surface covers. */
export const AFTERSTREET_TILE: Readonly<Record<AfterstreetSurface, number>> = { brick: 2, concrete: 2.2, asphalt: 11.6, steel: 1.5 }

/** Loads every map for a quality tier. The textures belong to the caller, who disposes them. */
export async function loadAfterstreetTextures(library: Cinema2ThreeLibrary, quality: Cinema2RenderQualityLevel): Promise<AfterstreetTextures> {
  const T = library.THREE, loader = new T.TextureLoader(), made: Three.Texture[] = []
  const load = async (surface: AfterstreetSurface, map: AfterstreetMapName) => {
    const id = afterstreetTextureId(surface, map), record = cinema2TextureAssetRegistry.resolve(id, quality)
    if (!record) throw new Error(`AFTERSTREET texture ${id} is not registered.`)
    const texture = await loader.loadAsync(record.url)
    texture.wrapS = texture.wrapT = T.RepeatWrapping; texture.anisotropy = 8
    if (map === 'color') texture.colorSpace = T.SRGBColorSpace
    made.push(texture)
    return texture
  }
  try {
    const sets = await Promise.all(AFTERSTREET_SURFACES.map(async surface => {
      const [color, normal, roughness] = await Promise.all(AFTERSTREET_MAPS.map(map => load(surface, map)))
      return [surface, { color: color!, normal: normal!, roughness: roughness! }] as const
    }))
    return Object.fromEntries(sets) as AfterstreetTextures
  } catch (error) { made.forEach(texture => texture.dispose()); throw error }
}

export function disposeAfterstreetTextures(textures: AfterstreetTextures) {
  for (const surface of AFTERSTREET_SURFACES) for (const map of AFTERSTREET_MAPS) textures[surface][map].dispose()
}

/** Every material of the standing structure. `userData.uv` is repeats per metre, read by the geometry builder. */
export function createAfterstreetMaterials(library: Cinema2ThreeLibrary, textures: AfterstreetTextures, keep: Set<Three.Material>) {
  const T = library.THREE
  const surface = (name: string, from: AfterstreetSurface, color: number, metalness: number, roughness: number, normal = 1) => {
    const maps = textures[from]
    const material = new T.MeshStandardMaterial({ color, metalness, roughness, map: maps.color, normalMap: maps.normal, roughnessMap: maps.roughness })
    material.name = name; material.userData.uv = 1 / AFTERSTREET_TILE[from]; material.normalScale.set(normal, normal)
    keep.add(material)
    return material
  }
  const plain = (name: string, color: number, metalness: number, roughness: number) => {
    const material = new T.MeshStandardMaterial({ color, metalness, roughness })
    material.name = name; keep.add(material)
    return material
  }
  return {
    brickLeft: surface('brick left', 'brick', 0xc2c7da, 0, 0.95, 1.8), brickRight: surface('brick right', 'brick', 0xdecbc7, 0, 0.95, 1.8),
    concrete: surface('concrete', 'concrete', 0x767a86, 0, 0.9), stone: surface('lintel stone', 'concrete', 0xa3a2a6, 0, 0.82, 0.8),
    cladding: surface('corrugated cladding', 'steel', 0x8b93a3, 0.65, 0.75),
    bin: surface('bin steel', 'steel', 0x40705f, 0.45, 0.75, 0.8), unit: surface('air unit', 'steel', 0xaeb4bd, 0.5, 0.8, 0.5),
    iron: plain('black iron', 0x1b1e26, 0.7, 0.45), steel: plain('lamp steel', 0x414a60, 0.75, 0.38), pipe: plain('drain pipe', 0x5c3a30, 0.55, 0.5),
    inner: plain('behind the glass', 0x0c0e14, 0, 1), bag: plain('refuse bag', 0x181a20, 0.05, 0.52), wood: plain('crate wood', 0x5a4330, 0, 0.85),
    cable: plain('cable', 0x07080b, 0.2, 0.6),
    paper: surface('poster paper', 'concrete', 0xc7b695, 0, 0.95, 0.6), faded: surface('poster faded red', 'concrete', 0x9a5048, 0, 0.95, 0.6),
    teal: surface('poster faded teal', 'concrete', 0x447076, 0, 0.95, 0.6), ink: plain('poster ink', 0x15161c, 0, 0.9),
  }
}
export type AfterstreetMaterials = ReturnType<typeof createAfterstreetMaterials>
