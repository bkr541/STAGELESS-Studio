import type * as Three from 'three'
import { hollowkingClamp, hollowkingHash, hollowkingNoise } from '../hollowking/HollowkingDomain'
import {
  hollowkingBarkColor, hollowkingBarkRelief, hollowkingCurve, hollowkingKnot, hollowkingMerge, hollowkingSpike, hollowkingTriangles, hollowkingTube,
} from '../hollowking/HollowkingGeometry'
import type { HollowkingTextures } from '../hollowking/HollowkingScene'
import { RootmawSweep } from '../rootmaw/RootmawSweep'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import {
  THORNWAKE_LANES, THORNWAKE_ROOTS, THORNWAKE_ROOTS_PER_SIDE, THORNWAKE_SEED, THORNWAKE_WAVES, thornwakeGroundHeight, thornwakeSeedSpace,
} from './ThornwakeDomain'
import type { ThornwakePose } from './ThornwakePerformance'

type Point = readonly [number, number, number]

/**
 * Control points for root k of the right-hand claw, anchor to tip, back to front. The four share a thick foot and separate into talons:
 * each crowns a little lower than the one behind, so all four read from the front.
 */
const rest = (k: number): Point[] => {
  const z = [-2.1, -0.9, 0.35, 1.5][k]!
  return [
    [7.9 + k * 0.28, -1.1, z * 1.2 - 0.2], [7.6 + k * 0.2, 1.6 - k * 0.2, z], [6.6 + k * 0.14, 4.6 - k * 0.45, z * 0.82],
    [5.1, 7.1 - k * 0.66, z * 0.68], [3.15 + k * 0.05, 8.35 - k * 0.8, z * 0.56], [1.3 + k * 0.28, 6.75 - k * 0.78, z * 0.48],
  ]
}
const RINGS = 52
const BARK_THORNS = 12
const LANE_SPOTS = 8
const STONES = 20
/** How much of a lane's thorns shows while it is down. */
export const THORNWAKE_LANE_REST = 0.18

interface Root { side: 1 | -1; k: number; curve: Three.CatmullRomCurve3; body: RootmawSweep; crown: RootmawSweep; vein: RootmawSweep; last: number }
interface Spot { x: number; z: number; y: number; size: number; turn: number; lane: number }

export interface ThornwakeRootMaterials {
  readonly bark: Three.MeshStandardMaterial
  readonly thorn: Three.MeshStandardMaterial
  readonly stone: Three.MeshStandardMaterial
}

/** The living wood: eight claws with their sap and thorns, the roots that hold them, the thorns in the floor and the mossed stones. */
export class ThornwakeRoots {
  readonly root: Three.Group
  readonly claws: Root[] = []
  private readonly barkThorns: Three.InstancedMesh
  private readonly groundThorns: Three.InstancedMesh
  private readonly spots: Spot[] = []
  private readonly geometries: Three.BufferGeometry[] = []
  private readonly bark: Three.MeshStandardMaterial
  private readonly sap: Three.MeshStandardMaterial
  private readonly flow: { uWave: { value: Three.Vector2[] }; uFlow: { value: number }; uPale: { value: Three.Color } }
  private readonly m: { matrix: Three.Matrix4; q: Three.Quaternion; euler: Three.Euler; a: Three.Vector3; b: Three.Vector3; c: Three.Vector3; d: Three.Vector3; scale: Three.Vector3 }

  constructor(private readonly library: Cinema2ThreeLibrary, parent: Three.Object3D, private readonly surfaces: ThornwakeRootMaterials, cracks: Three.Texture, textures: HollowkingTextures | null = null) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'thornwake-roots'
    parent.add(this.root)
    this.m = { matrix: new T.Matrix4(), q: new T.Quaternion(), euler: new T.Euler(), a: new T.Vector3(), b: new T.Vector3(), c: new T.Vector3(), d: new T.Vector3(), scale: new T.Vector3() }

    // The claws have their own copy of the bark, with sap showing in its cracks.
    this.bark = new T.MeshStandardMaterial({ vertexColors: true, map: textures?.barkColor ?? null, normalMap: textures?.barkNormal ?? null, emissiveMap: cracks, roughness: 0.82, metalness: 0 })
    this.bark.normalScale.set(1.8, 1.8)
    this.flow = { uWave: { value: Array.from({ length: THORNWAKE_WAVES }, () => new T.Vector2(-1, 0)) }, uFlow: { value: 1 }, uPale: { value: new T.Color() } }
    this.sap = new T.MeshStandardMaterial({ color: 0x1c040b, roughness: 0.45, metalness: 0 })
    this.sap.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this.flow)
      shader.vertexShader = 'varying float vAlong;\n' + shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvAlong = uv.y;')
      shader.fragmentShader = `varying float vAlong; uniform float uFlow; uniform vec3 uPale; uniform vec2 uWave[${THORNWAKE_WAVES}];\n` + shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float surge = 0.0;
        for (int i = 0; i < ${THORNWAKE_WAVES}; i++) surge += uWave[i].y * exp(-pow((vAlong - uWave[i].x) * 8.0, 2.0));
        float molten = 0.55 + 0.65 * sin(vAlong * 41.0) * sin(vAlong * 13.0 + 1.7);
        totalEmissiveRadiance = mix(totalEmissiveRadiance, uPale, clamp(surge * 0.45, 0.0, 0.85)) * (uFlow + surge) * max(molten, 0.06);`)
    }
    this.sap.customProgramCacheKey = () => 'thornwake-sap'

    this.buildClaws()
    this.buildFeet()
    this.buildStones()
    this.buildForeground()

    const spur = this.own(hollowkingSpike(T, 1, 0.16, [0, 1, 0], [0, 0, 0.3], [0.32, 0.23, 0.17], [1.5, 1.15, 0.95], 17, 7))
    this.barkThorns = new T.InstancedMesh(spur, surfaces.thorn, THORNWAKE_ROOTS * BARK_THORNS)
    this.barkThorns.name = 'thornwake-bark-thorns'
    this.buildSpots()
    const spine = this.own(hollowkingSpike(T, 1, 0.11, [0.06, 1, 0], [0.12, 0, 0.05], [0.3, 0.2, 0.14], [1.4, 1.05, 0.8], 23, 7))
    this.groundThorns = new T.InstancedMesh(spine, surfaces.thorn, this.spots.length)
    this.groundThorns.name = 'thornwake-ground-thorns'
    for (const mesh of [this.barkThorns, this.groundThorns]) { mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false }
    this.root.add(this.barkThorns, this.groundThorns)
  }

  private own<G extends Three.BufferGeometry>(geometry: G): G { this.geometries.push(geometry); return geometry }

  private mesh(geometry: Three.BufferGeometry, material: Three.Material, name: string) {
    const made = new this.library.THREE.Mesh(geometry, material)
    made.name = name; made.castShadow = true; made.receiveShadow = true; made.frustumCulled = false
    this.root.add(made)
    return made
  }

  private buildClaws() {
    const T = this.library.THREE
    for (let n = 0; n < THORNWAKE_ROOTS; n++) {
      const side = (n < THORNWAKE_ROOTS_PER_SIDE ? 1 : -1) as 1 | -1, k = n % THORNWAKE_ROOTS_PER_SIDE
      const base = [1.02, 0.92, 0.82, 0.72][k]!, seed = 141 + n * 5
      const thick = (t: number) => base * Math.pow(Math.max(0, 1 - t), 0.72) + 0.035
      const body = new RootmawSweep(T, {
        rings: RINGS, sides: 22, length: 13, tile: 2.4,
        radius: (t, a) => thick(t) * (1 + 0.36 * hollowkingBarkRelief(a + t * 3.4, t * 12, thick(t), seed) + 0.3 * (hollowkingNoise(t * 8 + seed, a * 1.4) - 0.5) + Math.max(0, 0.12 - t) * 3),
        color: (t, a) => hollowkingBarkColor(hollowkingBarkRelief(a + t * 3.4, t * 12, thick(t), seed), new T.Vector3(Math.cos(a) * 3 + seed, t * 13, Math.sin(a) * 3), 0.45, seed),
      })
      // The sap's texture coordinate runs 0..1 from anchor side to tip.
      const crown = new RootmawSweep(T, { rings: 44, sides: 6, length: 1.8, tile: 1.8, radius: t => 0.056 * (1 - 0.7 * t) * (0.15 + 1.7 * hollowkingNoise(t * 17, n)) })
      const vein = new RootmawSweep(T, { rings: 30, sides: 5, length: 1.8, tile: 1.8, radius: t => 0.03 * (0.5 + hollowkingNoise(t * 26, n + 9)) })
      for (const sweep of [body, crown, vein]) this.own(sweep.geometry)
      this.mesh(body.geometry, this.bark, `thornwake-claw-${n}`)
      this.mesh(crown.geometry, this.sap, `thornwake-sap-${n}`).castShadow = false
      this.mesh(vein.geometry, this.sap, `thornwake-vein-${n}`).castShadow = false
      const curve = new T.CatmullRomCurve3(rest(k).map(p => new T.Vector3(...p)), false, 'catmullrom', 0.5)
      this.claws.push({ side, k, curve, body, crown, vein, last: Number.NaN })
    }
  }

  /** Where the roots go into the ground: knots, and gripping roots fanned away from the clearing. */
  private buildFeet() {
    const T = this.library.THREE
    const parts: Three.BufferGeometry[] = []
    for (const side of [1, -1]) {
      for (const [x, y, z, radius, seed] of [[8.2, 0.3, -1.2, 1.5, 151], [8.1, 0.15, 1.1, 1.15, 153]] as const) {
        const knot = hollowkingKnot(T, radius, seed + side, 4, 0.6, 2.2)
        knot.scale(1, 0.9, 1); knot.translate(x * side, y, z)
        parts.push(knot)
      }
      for (let i = 0; i < 7; i++) {
        const heading = side * Math.PI / 2 + (i - 3) * 0.62, length = 2.4 + hollowkingHash(i, 731 + side) * 3.4
        const at = (k: number, turn: number, lift: number): [number, number, number] => {
          const x = 8 * side + Math.sin(heading + turn) * length * k, z = Math.cos(heading + turn) * length * k
          return [x, thornwakeGroundHeight(x, z) + lift, z]
        }
        const path = hollowkingCurve(T, [[8 * side, 1.4, 0], at(0.25, 0.14, 0.55), at(0.55, -0.18, 0.12), at(0.8, 0.12, 0.3), at(1, -0.08, -0.15)])
        const thick = (t: number) => 0.55 * Math.pow(1 - t, 0.9) + 0.025
        parts.push(hollowkingTube(T, {
          path, segments: 28, sides: 11, front: [0, 1, 0], capEnd: true, tile: 1.6,
          radius: (t, angle) => thick(t) * (1 + 0.34 * hollowkingBarkRelief(angle, t * 8, thick(t), 155 + i)),
          color: (t, angle, p) => hollowkingBarkColor(hollowkingBarkRelief(angle, t * 8, thick(t), 155 + i), p, 0.8, 155 + i),
        }))
      }
    }
    this.mesh(this.own(hollowkingMerge(T, parts)), this.surfaces.bark, 'thornwake-feet')
  }

  private buildStones() {
    const T = this.library.THREE
    const stones: Three.BufferGeometry[] = []
    for (let i = 0; i < STONES; i++) {
      // Scattered down the clearing, thinning under the seed, bigger toward the camera.
      const z = -3 + hollowkingHash(i, 741) * 12, x = (i % 2 ? -1 : 1) * (1 + hollowkingHash(i, 742) * 5.4)
      const size = 0.16 + hollowkingHash(i, 743) ** 2 * 0.5 + Math.max(0, z) * 0.012
      const stone = hollowkingKnot(T, size, 161 + i, 3, 0.55, 1.5)
      stone.scale(1.35, 0.62, 1)
      // Broken faces rather than a smooth pebble.
      const rough = stone.getAttribute('position') as Three.BufferAttribute
      for (let v = 0; v < rough.count; v++) {
        const px = rough.getX(v), py = rough.getY(v), pz = rough.getZ(v)
        const k = 1 + (hollowkingNoise(px * 5 + i, py * 5, pz * 5) - 0.5) * 0.55 + (hollowkingNoise(px * 14, py * 14 + i, pz * 14) - 0.5) * 0.2
        rough.setXYZ(v, px * k, py * k, pz * k)
      }
      stone.rotateY(hollowkingHash(i, 744) * 6.28)
      stone.computeVertexNormals()
      const normal = stone.getAttribute('normal'), position = stone.getAttribute('position')
      const color = new Float32Array(position.count * 3)
      for (let v = 0; v < position.count; v++) {
        // Moss lies on whatever faces the sky.
        const moss = hollowkingClamp((normal.getY(v) - 0.2) * 1.5 + (hollowkingNoise(position.getX(v) * 7, position.getZ(v) * 7) - 0.5) * 2.2)
        const grain = 0.4 + hollowkingNoise(position.getX(v) * 13, position.getY(v) * 13, position.getZ(v) * 13) * 0.9
        color.set([(0.42 - 0.2 * moss) * grain, (0.35 + 0.34 * moss) * grain, (0.28 - 0.1 * moss) * grain], v * 3)
      }
      stone.setAttribute('color', new T.BufferAttribute(color, 3))
      stone.translate(x, thornwakeGroundHeight(x, z) + size * 0.24, z)
      stones.push(stone)
    }
    this.mesh(this.own(hollowkingMerge(T, stones)), this.surfaces.stone, 'thornwake-stones')
  }

  /** The long leaning spines in the foreground of the reference. */
  private buildForeground() {
    const T = this.library.THREE
    const placed: readonly (readonly [number, number, number, number, number])[] = [
      // x, z, length, lean x, lean z
      [-2.3, 6.2, 1.9, 0.34, -0.1], [-3.3, 4.6, 1.5, 0.22, 0.12], [2.2, 5.8, 1.35, -0.45, 0.05], [3.5, 3.6, 1.8, -0.24, -0.12],
      [-5.2, 8.6, 1.5, 0.3, 0], [4.9, 8.2, 1.7, -0.34, 0.08], [6.2, 5.4, 1.2, -0.18, 0], [-6.4, 6, 1.1, 0.16, 0.1],
    ]
    const spines = placed.map(([x, z, length, leanX, leanZ], i) => {
      const spine = hollowkingSpike(T, length, length * 0.085, [leanX, 1, leanZ], [leanX * 0.18, 0, leanZ * 0.18], [0.28, 0.17, 0.12], [1.3, 0.85, 0.65], 31 + i, 8)
      spine.translate(x, thornwakeGroundHeight(x, z) - 0.06, z)
      return spine
    })
    this.mesh(this.own(hollowkingMerge(T, spines)), this.surfaces.thorn, 'thornwake-spines')
  }

  private buildSpots() {
    for (let lane = 0; lane < THORNWAKE_LANES; lane++) {
      for (let i = 0; i < LANE_SPOTS; i++) {
        const n = lane * LANE_SPOTS + i
        const x = (i % 2 ? -1 : 1) * (0.5 + (Math.floor(i / 2) + hollowkingHash(n, 751)) * 1.45)
        const z = -3.2 + lane * 2.7 + (hollowkingHash(n, 752) - 0.5) * 1.2
        this.spots.push({ x, z, y: thornwakeGroundHeight(x, z), size: 0.65 + hollowkingHash(n, 753) * 0.55, turn: hollowkingHash(n, 754) * 6.28, lane })
      }
    }
  }

  /** Point, radius and direction away from the seed at u along root n. */
  private on(n: number, u: number, point: Three.Vector3, outward: Three.Vector3, lift: number) {
    const body = this.claws[n]!.body, row = hollowkingClamp(u) * RINGS, i = Math.min(RINGS - 1, Math.floor(row)), f = row - i
    point.copy(body.points[i]!).lerp(body.points[i + 1]!, f)
    const tangent = body.tangents[i]!
    outward.set(point.x, point.y - THORNWAKE_SEED.y - lift, point.z)
    outward.addScaledVector(tangent, -outward.dot(tangent))
    if (outward.lengthSq() < 1e-4) outward.set(0, 1, 0)
    outward.normalize()
    return body.radiusAt(u)
  }

  private layClaw(n: number, pose: ThornwakePose, open: number) {
    const claw = this.claws[n]!
    const strike = pose.strike[n]!, curl = pose.curl[claw.side > 0 ? 0 : 1]!
    const key = Math.round(strike * 500) + Math.round(curl * 500) * 4001 + Math.round(open * 200) * 16_000_001 + Math.round(pose.reach * 100) * 4_000_000_001 + Math.round(pose.lift * 100) * 0.001
    if (claw.last === key) return
    claw.last = key
    const points = rest(claw.k)
    const tip = points[5]!
    // A strike goes from the rest tip toward the shoulder of the seed; a spread throws the talons up and out.
    const toward: Point = [1.7 - tip[0], THORNWAKE_SEED.y + 0.25 - tip[1], -tip[2] * 0.6]
    const length = Math.hypot(...toward) || 1
    const reach = Math.max(0, strike) * pose.reach, spread = Math.max(0, -strike)
    const share = [0, 0, 0.08, 0.34, 0.7, 1]
    // The left claw is not a mirror copy: it hangs a touch differently.
    const skew = claw.side < 0 ? 0.16 : 0
    claw.curve.points.forEach((point, i) => {
      const p = points[i]!, w = share[i]!
      const c = i === 5 ? curl : i === 4 ? curl * 0.34 : 0
      point.set(
        (p[0] + toward[0] / length * reach * w + spread * 2.4 * w - c * 0.25) * claw.side,
        p[1] + toward[1] / length * reach * w + spread * 0.7 * w - c * 0.95 - reach * 0.22 * (i === 4 ? 1 : 0) + (i > 1 ? skew * (claw.k % 2 ? -1 : 1) : 0),
        p[2] + toward[2] / length * reach * w + spread * (claw.k - 1.5) * 0.5 * w + skew * 0.6,
      )
    })
    const [sx, sy, sz] = thornwakeSeedSpace(open)
    const centre = THORNWAKE_SEED.y + pose.lift
    claw.body.lay((t, out) => {
      claw.curve.getPoint(t, out)
      // Nothing of a root ever enters the seed's space.
      const inside = Math.hypot(out.x / sx, (out.y - centre) / sy, out.z / sz)
      if (inside < 1) out.set(out.x / inside, centre + (out.y - centre) / inside, out.z / inside)
    })
    const { a: at, b: outward } = this.m
    claw.crown.lay((t, out) => {
      const u = 0.5 + t * 0.485, radius = this.on(n, u, out, outward, pose.lift)
      // On the outer, forward ridge, where the establishing camera sees it.
      out.addScaledVector(outward, radius * 0.6)
      out.z += radius * 0.9 + 0.035
      const jag = (Math.sin(t * 27 + n) * 0.06 + Math.sin(t * 71 + n * 3) * 0.03) * (1 - t)
      out.y += jag
      out.x += jag * 0.6 * claw.side
    })
    claw.vein.lay((t, out) => {
      const u = 0.1 + t * 0.44, radius = this.on(n, u, out, at, pose.lift)
      out.x -= claw.side * radius * (0.35 + 0.3 * Math.sin(t * 13 + n))
      out.z += radius * 0.94 + 0.02
    })
  }

  private place(mesh: Three.InstancedMesh, index: number, at: Three.Vector3, direction: Three.Vector3, length: number, width: number) {
    const { q, matrix, scale } = this.m
    q.setFromUnitVectors(this.m.d.set(0, 1, 0), direction)
    matrix.compose(at, q, scale.set(width, length, width))
    mesh.setMatrixAt(index, matrix)
  }

  private layBarkThorns(pose: ThornwakePose) {
    const { a: at, b: outward, c: direction } = this.m
    for (let n = 0; n < THORNWAKE_ROOTS; n++) {
      const body = this.claws[n]!.body
      for (let i = 0; i < BARK_THORNS; i++) {
        const index = n * BARK_THORNS + i
        const u = 0.22 + (i + hollowkingHash(index, 761) * 0.6) * 0.061
        const radius = this.on(n, u, at, outward, pose.lift)
        const row = Math.min(RINGS, Math.round(u * RINGS))
        direction.copy(outward)
        direction.z += (hollowkingHash(index, 762) - 0.45) * 1.3
        direction.addScaledVector(body.tangents[row]!, 0.35 + hollowkingHash(index, 763) * 0.3).normalize()
        at.addScaledVector(outward, radius * 0.72)
        const size = (0.22 + hollowkingHash(index, 764) * 0.34) * (1 - u * 0.45)
        this.place(this.barkThorns, index, at, direction, size, size)
      }
    }
    this.barkThorns.instanceMatrix.needsUpdate = true
  }

  private layGroundThorns(pose: ThornwakePose) {
    const { euler, q, matrix, scale, a: at } = this.m
    this.spots.forEach((spot, n) => {
      const up = THORNWAKE_LANE_REST + (1 - THORNWAKE_LANE_REST) * pose.thorns[spot.lane]!
      const length = Math.max(0.001, pose.thornHeight * spot.size * 1.35)
      // A thorn slides up out of the soil; it never stretches.
      at.set(spot.x, spot.y - length * (1 - up) - 0.04, spot.z)
      euler.set((hollowkingHash(n, 755) - 0.5) * 0.7, spot.turn, (hollowkingHash(n, 756) - 0.5) * 0.7)
      const width = pose.thornHeight > 0.01 ? spot.size * 1.25 : 0
      matrix.compose(at, q.setFromEuler(euler), scale.set(width, length, width))
      this.groundThorns.setMatrixAt(n, matrix)
    })
    this.groundThorns.instanceMatrix.needsUpdate = true
  }

  pose(pose: ThornwakePose, open: number, colors: { sap: Three.Color; pale: Three.Color; bark: Three.Color }) {
    for (let n = 0; n < THORNWAKE_ROOTS; n++) this.layClaw(n, pose, open)
    this.layBarkThorns(pose)
    this.layGroundThorns(pose)
    this.bark.color.copy(colors.bark).multiplyScalar(this.bark.map ? 15 : 3)
    this.bark.emissive.copy(colors.sap).multiplyScalar(pose.sap * 0.16)
    this.sap.emissive.copy(colors.sap).lerp(colors.pale, 0.12)
    this.flow.uPale.value.copy(colors.pale)
    this.flow.uFlow.value = pose.sap * 1.15
    this.flow.uWave.value.forEach((wave, i) => wave.set(pose.waves[i * 2]!, pose.waves[i * 2 + 1]!))
  }

  triangles() {
    let total = 0
    this.root.traverse(o => {
      const mesh = o as Three.InstancedMesh
      if (mesh.isMesh) total += hollowkingTriangles(mesh.geometry) * (mesh.isInstancedMesh ? mesh.count : 1)
    })
    return total
  }

  dispose() {
    this.barkThorns.dispose(); this.groundThorns.dispose()
    this.geometries.forEach(g => g.dispose())
    this.bark.dispose(); this.sap.dispose()
    this.root.removeFromParent()
  }
}
