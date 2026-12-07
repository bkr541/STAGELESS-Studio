import type * as T from 'three'
import { loadCinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { Cinema2ThreeAssetCache } from '../three/Cinema2ThreeAssetCache'
import { cinema2ThreeAssetRegistry } from '../three/Cinema2ThreeAssetManifest'

/** Three source variants per look keep full source fidelity without making all 42 textures resident. */
export const CINEMA2_CONSTELLATION_CRYSTALS = [
  ['amber', 'cyan', 'purple'], ['blue', 'citrine', 'pink'], ['black', 'turquoise', 'fire'],
  ['red', 'green-1', 'iridescent'], ['rainbow-1', 'rainbow-2', 'iridescent'], ['black', 'amber', 'cyan'],
  ['green-1', 'magical', 'pink'], ['black', 'citrine', 'shimmering'], ['orange', 'fluorescent', 'blue'],
  ['purple', 'green-2', 'meat'], ['fire', 'turquoise', 'red'], ['rainbow-1', 'green-blue', 'citrine'],
] as const
export interface Cinema2ConstellationCrystal {
  readonly name: string
  /** Position, normal, UV, tangent (12 floats per vertex), preserving the supplied facet normals and normal-map tangent basis. */
  readonly vertices: Float32Array
  readonly indices: Uint16Array
  readonly colorImage: TexImageSource
  readonly normalImage: TexImageSource
  readonly textureBytes: number
}
export interface Cinema2ConstellationCrystalPack { readonly crystals: readonly Cinema2ConstellationCrystal[]; release(): void }
const assets = new Cinema2ThreeAssetCache(cinema2ThreeAssetRegistry, { idleLimit: 0 })
export async function loadCinema2ConstellationCrystals(look: number): Promise<Cinema2ConstellationCrystalPack> {
  const library = await loadCinema2ThreeLibrary(), names = CINEMA2_CONSTELLATION_CRYSTALS[look] ?? CINEMA2_CONSTELLATION_CRYSTALS[0]
  const results = await Promise.allSettled(names.map(name => assets.acquire(library, `cinema2-constellation-crystal-${name}`, 'high')))
  const loaded = results.flatMap(result => result.status === 'fulfilled' ? [result.value] : [])
  const release = () => { for (const asset of loaded) assets.release(asset) }
  const failure = results.find(result => result.status === 'rejected')
  if (failure?.status === 'rejected') { release(); throw failure.reason }
  try {
    const crystals = loaded.map((asset, index) => {
      let source: T.Mesh | null = null
      asset.scene.traverse(object => { if ((object as T.Mesh).isMesh && !source) source = object as T.Mesh })
      if (!source) throw Error(`Constellation crystal ${names[index]} has no mesh.`)
      const mesh = source as T.Mesh, geometry = mesh.geometry, material = mesh.material as T.MeshStandardMaterial
      const position = geometry.getAttribute('position'), normal = geometry.getAttribute('normal'), uv = geometry.getAttribute('uv'), tangent = geometry.getAttribute('tangent'), indices = geometry.getIndex()
      if (!position || !normal || !uv || !tangent || !indices || position.count > 65535 || !material.map?.image || !material.normalMap?.image) throw Error(`Constellation crystal ${names[index]} is missing its prepared geometry or textures.`)
      const vertices = new Float32Array(position.count * 12)
      for (let i = 0; i < position.count; i++) vertices.set([position.getX(i), position.getY(i), position.getZ(i), normal.getX(i), normal.getY(i), normal.getZ(i), uv.getX(i), uv.getY(i), tangent.getX(i), tangent.getY(i), tangent.getZ(i), tangent.getW(i)], i * 12)
      const colorImage = material.map.image as TexImageSource, normalImage = material.normalMap.image as TexImageSource
      const imageBytes = (image: TexImageSource) => { const size = image as { width: number; height: number }; return Math.ceil(size.width * size.height * 4 * 4 / 3) }
      return { name: names[index], vertices, indices: Uint16Array.from(indices.array), colorImage, normalImage, textureBytes: imageBytes(colorImage) + imageBytes(normalImage) }
    })
    return { crystals, release }
  } catch (error) { release(); throw error }
}
