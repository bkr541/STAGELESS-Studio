import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'

/** Opt-in metadata belongs only to the independently imported evaluation asset. */
export const CINEMA2_FAKE_DIAMOND_PROFILE = 'procedural-fake-diamond-v1'
const installed = new WeakSet<Three.Material>()
const LUT = /* glsl */`
vec3 c2DiamondSlice(vec3 q, float z) {
  vec2 tile = vec2(mod(z, 8.0), floor(z / 8.0));
  vec2 uv = (tile + (q.xy * 63.0 + 0.5) / 64.0) / 8.0;
  uv.y = 1.0 - uv.y;
  return texture2D(sheenColorMap, uv).rgb * 2.0;
}
vec3 c2DiamondNoise(vec3 coordinate) {
  vec3 q = clamp(coordinate * 0.5 + 0.5, 0.0, 1.0);
  float z = q.z * 63.0;
  return mix(c2DiamondSlice(q, floor(z)), c2DiamondSlice(q, min(floor(z) + 1.0, 63.0)), fract(z));
}
float c2DiamondFresnel(float cosine) {
  float eta = gl_FrontFacing ? (1.0 / 2.4100000858) : 2.4100000858;
  float c = abs(cosine);
  float sin2 = eta * eta * (1.0 - c * c);
  if (sin2 >= 1.0) return 1.0;
  float transmitted = sqrt(1.0 - sin2);
  float rs = (eta * c - transmitted) / (eta * c + transmitted);
  float rp = (c - eta * transmitted) / (c + eta * transmitted);
  return 0.5 * (rs * rs + rp * rp);
}
`

/** Reinstall after Material.clone(), which deliberately drops Three's compile callbacks. */
export function applyCinema2FakeDiamondMaterial(T: Cinema2ThreeLibrary['THREE'], candidate: Three.Material): void {
  const material = candidate as Three.MeshPhysicalMaterial
  if (installed.has(material) || !material.isMeshPhysicalMaterial || material.userData.cinema2MaterialProfile !== CINEMA2_FAKE_DIAMOND_PROFILE || !material.sheenColorMap) return
  installed.add(material)
  material.sheenColorMap.colorSpace = T.NoColorSpace
  material.sheenColorMap.generateMipmaps = false
  material.sheenColorMap.minFilter = T.LinearFilter
  material.sheenColorMap.magFilter = T.LinearFilter
  material.sheenColorMap.needsUpdate = true
  const previous = material.onBeforeCompile, previousKey = material.customProgramCacheKey.bind(material)
  const key = previousKey()
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer)
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `${LUT}\nvoid main() {`)
      .replace('#include <lights_physical_fragment>', T.ShaderChunk.lights_physical_fragment.replace(
        'material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;',
        `vec3 c2View = normalize(vViewPosition);
        vec3 c2Reflection = inverseTransformDirection(reflect(-c2View, nonPerturbedNormal), viewMatrix);
        vec3 c2Normal = inverseTransformDirection(normal, viewMatrix);
        vec3 c2Cross = cross(c2Normal, c2Reflection);
        material.sheenColor *= mix(vec3(1.0), c2DiamondNoise(vec3(c2Cross.x, -c2Cross.z, c2Cross.y)),
          c2DiamondFresnel(dot(normal, c2View)) * 0.8000000715);`
      ))
  }
  material.customProgramCacheKey = () => `${key}:${CINEMA2_FAKE_DIAMOND_PROFILE}`
  material.needsUpdate = true
}
