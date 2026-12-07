import type * as T from 'three'
import type { Cinema2ThreeLoadedAsset } from '../three/Cinema2ThreeAssetCache'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { FaultlineMetric } from './Cinema2FaultlineTypography'

export const FAULTLINE_ROCK_ASSET_ID = 'cinema2-faultline-rock'
export const FAULTLINE_ROCK_SOURCE_SHA256 = '15dfa99a0b2f9dfb253ab0ade618206bd9aeff271de5579753fa8320671e2f2d'

/** Keep the authored GLB material and all four embedded maps as the source of truth.
 * The transparent presentation plane is not part of the stone material. */
export function faultlineRockMaterial(asset: Readonly<Cinema2ThreeLoadedAsset>): T.MeshStandardMaterial {
  let source: T.MeshStandardMaterial | null = null
  asset.scene.traverse(object => {
    const mesh = object as T.Mesh
    if (!mesh.isMesh) return
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    for (const material of materials) {
      const candidate = material as T.MeshStandardMaterial
      if (candidate.name === 'Stone_low_1' && candidate.isMeshStandardMaterial) source = candidate
    }
  })
  if (!source) throw new Error('FAULTLINE rock artifact is missing its Stone_low_1 PBR material.')
  const material = source as T.MeshStandardMaterial
  if (!material.map || !material.normalMap || !material.roughnessMap || !material.metalnessMap || !material.aoMap || !material.emissiveMap) {
    throw new Error('FAULTLINE rock artifact must provide albedo, normal, ORM and emissive maps.')
  }
  return material
}

/** A continuous chart inside the rock's authored UV island, avoiding its padded
 * atlas borders. Use glyph rest coordinates, not piece coordinates: partitions
 * never restart/stretch the mineral texture when fragment count or pose changes.
 * Dominant-axis mapping gives the exposed thickness the same authored material. */
export function mapFaultlineRockUV(
  THREE: Cinema2ThreeLibrary['THREE'], geometry: T.BufferGeometry, metric: FaultlineMetric,
  center: readonly [number, number],
): void {
  const p = geometry.getAttribute('position'), n = geometry.getAttribute('normal')
  if (!geometry.boundingBox) geometry.computeBoundingBox()
  const bounds = geometry.boundingBox!
  const span = Math.max(.08, metric.maxX - metric.minX, metric.maxY - metric.minY, bounds.max.z - bounds.min.z)
  const uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + center[0], y = p.getY(i) + center[1], z = p.getZ(i)
    let u = x, v = y
    if (Math.abs(n.getX(i)) > .72) u = z * Math.sign(n.getX(i))
    else if (Math.abs(n.getY(i)) > .72) v = z * Math.sign(n.getY(i))
    uv[i * 2] = .44 + u / span * .56
    uv[i * 2 + 1] = .51 - v / span * .56
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
}
