/**
 * The briers round the lens: a cage of thorned canes that closes the edges of the picture from whichever view is live, so the watcher is
 * inside the thicket. It is built in the camera's own space for a 16:9 frame and refitted every draw to the real lens and aspect.
 * Its strands writhe, shiver when the vines strike and draw tighter as the forest closes.
 */
import type * as Three from 'three'
import { hollowkingClamp, hollowkingHash } from '../hollowking/HollowkingDomain'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { BRIARSTORM_VIEW_KEYS, BRIARSTORM_VIEWS } from './BriarstormDomain'
import { BriarstormMesher, type BriarstormCane } from './BriarstormMesher'
import type { BriarstormPose } from './BriarstormPerformance'

/** The frame the cage is built for. */
const TAN = 0.364
const ASPECT = 16 / 9
const SECTORS = 16
/** The middle of the picture, as a share of the way to its edges, that no strand grows into. */
export const BRIARSTORM_WRAP_OPENING = 0.56
const SWAY_RANGE = 2.5

/** A point `r` of the way from the middle of the picture to its edge (1 is the edge), `depth` metres ahead. The frame is squared off. */
function framed(angle: number, r: number, depth: number): [number, number, number] {
  const c = Math.cos(angle), s = Math.sin(angle)
  return [Math.sign(c) * Math.abs(c) ** 0.6 * r * depth * TAN * ASPECT, Math.sign(s) * Math.abs(s) ** 0.6 * r * depth * TAN, -depth]
}

export class BriarstormWrap {
  readonly mesh: Three.Mesh<Three.BufferGeometry, Three.MeshStandardMaterial>
  private readonly uniforms: { uTime: { value: number }; uSqueeze: { value: number }; uShiver: { value: number }; uRim: { value: Three.Color } }
  private readonly delta: Three.Vector3
  private readonly ahead: Three.Vector3

  constructor(private readonly library: Cinema2ThreeLibrary, parent: Three.Object3D) {
    const T = library.THREE
    this.delta = new T.Vector3(); this.ahead = new T.Vector3()
    this.uniforms = { uTime: { value: 0 }, uSqueeze: { value: 0 }, uShiver: { value: 0 }, uRim: { value: new T.Color() } }
    const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 })
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this.uniforms)
      shader.vertexShader = 'attribute float aFree; attribute vec2 aPull; uniform float uTime; uniform float uSqueeze; uniform float uShiver;\n'
        + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float loose = aFree * aFree;
        transformed.xy += aPull * uSqueeze;
        transformed.x += (sin(uTime * 0.83 + position.y * 2.3 + position.z * 3.1) * 0.05 + sin(uTime * 23.0 + position.y * 9.0) * 0.025 * uShiver) * loose;
        transformed.y += (cos(uTime * 0.67 + position.x * 1.9 + position.z * 2.7) * 0.045 + cos(uTime * 29.0 + position.x * 7.0) * 0.02 * uShiver) * loose;`)
      // A thin cold edge, so the black canes still draw themselves against the dark.
      shader.fragmentShader = 'uniform vec3 uRim;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += uRim * pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.4);`)
    }
    material.customProgramCacheKey = () => 'briarstorm-wrap'
    this.mesh = new T.Mesh(this.build(), material)
    this.mesh.name = 'briarstorm-wrap'; this.mesh.frustumCulled = false; this.mesh.visible = false
    parent.add(this.mesh)
  }

  private build() {
    const made = new BriarstormMesher(this.library)
    // Pulled toward the middle of the picture, further toward the free end.
    const inward = (angle: number, depth: number, free: (t: number) => number): BriarstormCane['motion'] => t => {
      const [x, y] = framed(angle, 1, depth), length = Math.hypot(x, y) || 1, reach = free(t) * depth * TAN
      return { free: free(t), pull: [-x / length * reach, -y / length * reach] }
    }
    for (let sector = 0; sector < SECTORS; sector++) {
      const angle = sector / SECTORS * Math.PI * 2 + 0.19
      const roll = (k: number) => hollowkingHash(sector * 47 + k, 1001)
      // Two great canes running round the frame, one near and one deeper.
      for (let layer = 0; layer < 2; layer++) {
        const depth = 2.3 + layer * 1.7 + roll(layer) * 0.8, turn = (layer ? -1 : 1) * (0.85 + roll(layer + 3) * 0.55)
        made.cane([0, 1, 2, 3, 4, 5, 6].map(i => framed(angle - turn / 2 + turn * i / 6, 1.2 - 0.3 * Math.sin(Math.PI * i / 6) + (roll(layer * 9 + i + 10) - 0.5) * 0.34, depth + (roll(layer * 9 + i + 30) - 0.5) * 0.9)), {
          radius: depth * TAN * (0.04 + roll(layer + 5) * 0.045), segments: 24, sides: 6, thorns: 18, thorn: depth * TAN * 0.14, seed: sector * 61 + layer, tone: [0.3, 0.26, 0.36],
          motion: inward(angle, depth, t => 0.25 * Math.sin(Math.PI * t)),
        })
      }
      // Tendrils reaching in from the edge toward the middle.
      for (let n = 0; n < 4; n++) {
        const depth = 2 + roll(n + 40) * 3, bend = (roll(n + 44) - 0.5) * 1.5, end = BRIARSTORM_WRAP_OPENING + 0.02 + roll(n + 48) ** 2 * 0.34
        const from = angle + (roll(n + 52) - 0.5) * 0.7
        made.cane([0, 1, 2, 3].map(i => {
          const k = i / 3
          return framed(from + bend * k * k, 1.32 + (end - 1.32) * k + (i && i < 3 ? (roll(n * 5 + i + 56) - 0.5) * 0.24 : 0), depth + (i ? (roll(n * 5 + i + 70) - 0.5) * 0.6 : 0))
        }), { radius: depth * TAN * (0.028 + roll(n + 80) * 0.022), segments: 18, sides: 5, thorns: 14, thorn: depth * TAN * 0.085, seed: sector * 67 + n + 7, tone: [0.34, 0.28, 0.4], motion: inward(from, depth, t => t) })
      }
      // A mat of twigs that fills the rim and the corners.
      for (let n = 0; n < 11; n++) {
        const depth = 2.2 + roll(n + 90) * 3.6, from = angle + (roll(n + 101) - 0.5) * 0.6, r = 1.04 + roll(n + 112) * 0.3, turn = (roll(n + 123) - 0.5) * 1.2
        made.cane([framed(from, r + 0.12, depth), framed(from + turn * 0.4, r - 0.08, depth - 0.15), framed(from + turn, r - 0.16 - roll(n + 134) * 0.16, depth + 0.2)], {
          radius: depth * TAN * 0.02, segments: 7, sides: 3, thorns: 5, thorn: depth * TAN * 0.065, seed: sector * 71 + n + 13, tone: [0.3, 0.26, 0.36],
          motion: inward(from, depth, t => 0.6 * t),
        })
      }
    }
    return made.geometry()
  }

  pose(pose: BriarstormPose, violet: Three.Color, magenta: Three.Color) {
    const strike = hollowkingClamp(Math.max(0, ...pose.strike))
    const close = pose.close.reduce((sum, value) => sum + value, 0) / pose.close.length
    this.uniforms.uTime.value = pose.time
    this.uniforms.uShiver.value = strike
    this.uniforms.uSqueeze.value = Math.min(0.24, close * 0.16 + strike * 0.035)
    this.uniforms.uRim.value.copy(violet).lerp(magenta, 0.3).multiplyScalar(0.026 + pose.sap * 0.04 + pose.glow * 0.07)
  }

  color(bark: Three.Color, forest: Three.Color) {
    this.mesh.material.color.copy(bark).lerp(forest, 0.5).multiplyScalar(1.6)
  }

  /** Puts the cage round this draw's camera. A little of the camera's own drift shows as parallax against it. */
  frame(camera: Three.Camera) {
    const projection = camera.projectionMatrix.elements
    const tan = 1 / projection[5]!, aspect = projection[5]! / projection[0]!
    camera.matrixWorld.decompose(this.mesh.position, this.mesh.quaternion, this.mesh.scale)
    this.mesh.scale.set(tan / TAN * aspect / ASPECT, tan / TAN, 1)
    this.ahead.set(0, 0, -1).applyQuaternion(this.mesh.quaternion)
    for (const key of BRIARSTORM_VIEW_KEYS) {
      this.delta.fromArray(BRIARSTORM_VIEWS[key].position).sub(this.mesh.position)
      const away = this.delta.length()
      if (away >= SWAY_RANGE) continue
      this.delta.addScaledVector(this.ahead, -this.delta.dot(this.ahead))
      this.mesh.position.addScaledVector(this.delta, 0.22 * (1 - away / SWAY_RANGE))
    }
    this.mesh.visible = true
  }

  triangles() { return this.mesh.geometry.index!.count / 3 }

  dispose() {
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
    this.mesh.removeFromParent()
  }
}
