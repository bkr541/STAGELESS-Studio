import type * as Three from 'three'
import type { Cinema2RenderQualityLevel } from '../contracts/Cinema2NativePresetManifest'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'
import type { Cinema2PreparedUserModel } from './Cinema2UserModelPreparation'
import { CINEMA2_DUST_MOTION_GLSL, cinema2DustSurfaceRank, cinema2GrainSeed, cinema2ProgressiveSample, type Cinema2DustUniforms } from './Cinema2UserModelFormDust'

export const CINEMA2_DUST_ARC_COUNTS = { low: 4, medium: 8, high: 16 } as const
const SEGMENTS = 24
const VERTEX = `${CINEMA2_DUST_MOTION_GLSL}
attribute vec3 arcStart, arcEnd;
attribute vec2 arcGrains, arcRanks, ribbon;
attribute float arcSeed;
uniform float arcCharge;
varying float vEdge, vAlong, vPower;
vec3 arcPoint(float f) {
  vec3 a = cinema2DustGrainPosition(arcStart, arcRanks.x, arcGrains.x);
  vec3 b = cinema2DustGrainPosition(arcEnd, arcRanks.y, arcGrains.y);
  float t = c2Time * 1.7 + arcSeed * 17.;
  vec3 noise = vec3(sin(f*37.+t), sin(f*53.-t*1.3), cos(f*43.+t*.8));
  noise += vec3(sin(f*89.-t*2.), cos(f*97.+t), sin(f*83.+t*1.2)) * .35;
  return mix(a, b, f) + noise * sin(3.14159265*f) * c2Extent * (.018 + .025*c2Spread);
}
void main() {
  float f = ribbon.x;
  vec4 view = modelViewMatrix * vec4(arcPoint(f), 1.);
  vec4 before = modelViewMatrix * vec4(arcPoint(max(0., f-.01)), 1.);
  vec4 after = modelViewMatrix * vec4(arcPoint(min(1., f+.01)), 1.);
  vec2 tangent = after.xy - before.xy;
  vec2 side = vec2(-tangent.y, tangent.x) / max(length(tangent), .00001);
  float pulse = .7 + .3 * sin(c2Time * 4. + arcSeed * 31.);
  view.xy += side * ribbon.y * c2Extent * .0045 * (1. + arcCharge * .6);
  gl_Position = projectionMatrix * view;
  vEdge = ribbon.y; vAlong = f;
  vPower = pulse * (.55 + .45*arcSeed);
}`
const FRAGMENT = `
uniform vec3 arcPrimary, arcAccent;
uniform float arcCharge;
varying float vEdge, vAlong, vPower;
void main() {
  float edge = pow(max(0., 1.-abs(vEdge)), 1.5);
  float endFade = smoothstep(0., .04, vAlong) * (1.-smoothstep(.96, 1., vAlong));
  float power = edge * endFade * vPower * arcCharge;
  if (power < .002) discard;
  vec3 color = mix(arcPrimary, arcAccent, vAlong);
  gl_FragColor = vec4(color * (1. + edge*1.5) * power, 1.);
}`

/** One depth-tested ribbon batch. Endpoints reuse real grains and their exact GPU motion, including reassembly. */
export class Cinema2DustArcs {
  readonly mesh: Three.Mesh<Three.BufferGeometry, Three.ShaderMaterial>
  private disposed = false

  constructor(library: Cinema2ThreeLibrary, prepared: Cinema2PreparedUserModel, uniforms: Cinema2DustUniforms) {
    const T = library.THREE, count = CINEMA2_DUST_ARC_COUNTS.high * SEGMENTS * 6
    const geometry = new T.BufferGeometry()
    const arrays = { position: new Float32Array(count*3), arcStart: new Float32Array(count*3), arcEnd: new Float32Array(count*3), arcGrains: new Float32Array(count*2), arcRanks: new Float32Array(count*2), ribbon: new Float32Array(count*2), arcSeed: new Float32Array(count) }
    const samples = prepared.samplePositions, half = samples.length / 6
    const start = new T.Vector3(), end = new T.Vector3()
    let vertex = 0
    for (let arc = 0; arc < CINEMA2_DUST_ARC_COUNTS.high; arc++) {
      // Prefix samples also exist at Low quality and minimum dust density in both grain populations.
      const a = cinema2ProgressiveSample(arc * 7, half) * 2
      const b = cinema2ProgressiveSample(arc * 7 + 3, half) * 2 + 1
      start.fromArray(samples, a*3); end.fromArray(samples, b*3)
      const rankA = cinema2DustSurfaceRank(start.x/prepared.extent, start.y/prepared.extent, start.z/prepared.extent)
      const rankB = cinema2DustSurfaceRank(end.x/prepared.extent, end.y/prepared.extent, end.z/prepared.extent)
      for (let segment = 0; segment < SEGMENTS; segment++) {
        for (const [step, side] of [[0,-1],[1,-1],[0,1],[0,1],[1,-1],[1,1]]) {
          start.toArray(arrays.arcStart, vertex*3); end.toArray(arrays.arcEnd, vertex*3)
          arrays.arcGrains.set([cinema2GrainSeed(a), cinema2GrainSeed(b)], vertex*2)
          arrays.arcRanks.set([rankA, rankB], vertex*2)
          arrays.ribbon.set([(segment+step)/SEGMENTS, side], vertex*2)
          arrays.arcSeed[vertex] = cinema2GrainSeed(arc)
          vertex++
        }
      }
    }
    for (const [name, array] of Object.entries(arrays)) geometry.setAttribute(name, new T.BufferAttribute(array, name === 'arcSeed' ? 1 : name === 'position' || name === 'arcStart' || name === 'arcEnd' ? 3 : 2))
    geometry.setDrawRange(0, 0)
    const material = new T.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...uniforms, arcCharge: { value: 0 }, arcPrimary: { value: new T.Color() }, arcAccent: { value: new T.Color() } }, transparent: true, depthTest: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide })
    this.mesh = new T.Mesh(geometry, material); this.mesh.name = 'DustLightningArcs'; this.mesh.frustumCulled = false; this.mesh.visible = false
  }

  update(quality: Cinema2RenderQualityLevel, charge: number, primary: readonly number[], accent: readonly number[], colorSpace: typeof Three.SRGBColorSpace): void {
    if (this.disposed) return
    const u = this.mesh.material.uniforms
    u.arcCharge.value = Math.max(0, Math.min(2, charge))
    ;(u.arcPrimary.value as Three.Color).setRGB(primary[0], primary[1], primary[2], colorSpace)
    ;(u.arcAccent.value as Three.Color).setRGB(accent[0], accent[1], accent[2], colorSpace)
    this.mesh.geometry.setDrawRange(0, CINEMA2_DUST_ARC_COUNTS[quality]*SEGMENTS*6)
    this.mesh.visible = charge > .002
  }

  dispose(): void { if (this.disposed) return; this.disposed = true; this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose() }
}
