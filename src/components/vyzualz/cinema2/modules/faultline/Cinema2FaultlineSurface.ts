import type * as T from 'three'
import type { Cinema2ThreeLoadedAsset } from '../three/Cinema2ThreeAssetCache'
export const FAULTLINE_SURFACE_ASSET_ID = 'cinema2-faultline-rock-big'
export const FAULTLINE_SURFACE_SHA256 = '787830afa33699e733941325c9a9a346e2a8742c72a3ce4e4edf2f917f85ea17'

export function faultlineSurfaceMaterial(asset: Readonly<Cinema2ThreeLoadedAsset>): T.MeshStandardMaterial {
  let source: T.MeshStandardMaterial | undefined
  asset.scene.traverse(object => {
    const mesh = object as T.Mesh
    if (!mesh.isMesh) return
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      const candidate = material as T.MeshStandardMaterial
      if (candidate.isMeshStandardMaterial && candidate.name === 'Default') source = candidate
    }
  })
  if (!source || !source.map || !source.normalMap || !source.aoMap || !source.roughnessMap || !source.metalnessMap) {
    throw new Error('FAULTLINE Rock_big must provide its Default albedo, normal and occlusion/roughness/metalness material.')
  }
  return source
}

/** Project the original maps through an interior chart of the rock's UV atlas.
 * Mirrored rest-space coordinates avoid padded atlas borders and tile discontinuities.
 * All PBR samplers use the same coordinates, including the tangent-frame derivatives.
 * The authored normal scale, roughness, metalness and colors remain unchanged. */
export function projectFaultlineSurface(material: T.MeshStandardMaterial, plane: 'floor' | 'wall', chunks: typeof import('three').ShaderChunk) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = `attribute vec3 faultRest; varying vec2 vFaultRockRest;\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvFaultRockRest=faultRest.${plane === 'floor' ? 'xz' : 'xy'};`)
    shader.fragmentShader = `varying vec2 vFaultRockRest;\n${shader.fragmentShader}`
      .replace('void main() {', `void main() {
        vec2 rockTile=1.0-abs(mod(vFaultRockRest/vec2(4.5,3.545)+vec2(0.37,0.19),2.0)-1.0);
        vec2 faultRockUv=vec2(0.10,0.64)+rockTile*vec2(0.33,0.26);`)
    // Expand these includes before replacing sampler coordinates (Three normally
    // expands them after onBeforeCompile). Keep the shared shader library intact.
    for (const chunk of ['map_fragment','normal_fragment_begin','normal_fragment_maps','roughnessmap_fragment','metalnessmap_fragment','aomap_fragment']) {
      const key = `#include <${chunk}>`
      shader.fragmentShader = shader.fragmentShader.replace(key, chunks[chunk as keyof typeof chunks])
    }
    shader.fragmentShader = shader.fragmentShader.replace(/\bv(?:Map|NormalMap|AoMap|RoughnessMap|MetalnessMap)Uv\b/g, 'faultRockUv')
  }
  material.customProgramCacheKey = () => `faultline-rock-big-${plane}-v1`
}
