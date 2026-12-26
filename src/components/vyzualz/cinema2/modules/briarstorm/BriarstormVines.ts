import type * as Three from 'three'
import { hollowkingClamp, hollowkingHash, hollowkingNoise } from '../hollowking/HollowkingDomain'
import {
  hollowkingBarkColor, hollowkingBarkRelief, hollowkingCurve, hollowkingKnot, hollowkingMerge, hollowkingSpike, hollowkingTriangles, hollowkingTube,
} from '../hollowking/HollowkingGeometry'
import type { HollowkingTextures } from '../hollowking/HollowkingScene'
import { RootmawSweep } from '../rootmaw/RootmawSweep'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import {
  BRIARSTORM_BURSTS, BRIARSTORM_GROUPS, BRIARSTORM_LANES, BRIARSTORM_SPLINTERS, BRIARSTORM_VINES, BRIARSTORM_WAVES, briarstormGroundHeight,
} from './BriarstormDomain'
import type { BriarstormPose } from './BriarstormPerformance'

type Point = readonly [number, number, number]

/** A vine: its group, the thickness of its foot and seven control points from anchor to tip. The tangle is deliberately lopsided. */
export const BRIARSTORM_VINE_PATHS: readonly { group: number; radius: number; points: readonly Point[] }[] = [
  // Left front: the great slash, rising to the upper right.
  { group: 0, radius: 0.92, points: [[-8.6, -1, 2.6], [-6.9, 1.3, 3], [-4.6, 2.9, 3.4], [-2, 4.1, 3.8], [0.8, 5, 4.2], [3.2, 5.7, 5.2], [5.5, 6.9, 6.8]] },
  { group: 0, radius: 0.66, points: [[-9, -1, 4.6], [-7.2, 0.7, 4.9], [-5, 1.9, 5.2], [-2.6, 2.6, 5.4], [-0.3, 2.9, 5.6], [1.6, 2.7, 5.8], [3.3, 1.9, 6]] },
  // Right front: over the top and down to the lower left.
  { group: 1, radius: 0.95, points: [[9, -1, 2], [7.6, 1.8, 2.6], [5.4, 3.6, 3.2], [2.6, 4.1, 4], [0.2, 3.4, 4.8], [-1.9, 2.2, 5.4], [-3.9, 0.9, 6]] },
  { group: 1, radius: 0.66, points: [[8.4, -1, 4.4], [7, 1, 4.6], [5.2, 2.4, 4.9], [3, 3, 5.1], [1, 2.5, 5.4], [-0.6, 1.5, 5.7], [-2, 0.45, 6.1]] },
  // Middle.
  { group: 2, radius: 0.84, points: [[-8.2, -1, 0.2], [-7.2, 2.4, 0.4], [-5.2, 4.8, 0.6], [-2.4, 6, 0.8], [0.4, 6.1, 1], [2.8, 5.2, 1.3], [4.7, 3.7, 1.6]] },
  { group: 2, radius: 0.68, points: [[-9.4, -1, -0.8], [-7.6, 1.6, -0.4], [-5, 3.3, 0], [-2.2, 3.9, 0.2], [0.6, 3.8, 0.5], [3.1, 4.2, 0.9], [5.3, 5.3, 1.2]] },
  { group: 3, radius: 0.86, points: [[8.6, -1, -0.2], [7.4, 2.8, 0], [5.2, 5.6, 0.2], [2.4, 6.9, 0.4], [-0.3, 6.6, 0.7], [-2.4, 5.4, 1.1], [-4, 3.8, 1.5]] },
  { group: 3, radius: 0.66, points: [[9.5, -1, 0.9], [8, 1.2, 1.2], [5.8, 2.2, 1.6], [3.3, 2.4, 2], [0.9, 2.9, 2.3], [-1.4, 4, 2.6], [-3.3, 5.6, 2.8]] },
  // Rear: the high arcs.
  { group: 4, radius: 0.8, points: [[-7.8, -1, -3], [-6.8, 3.2, -2.8], [-4.6, 6, -2.6], [-1.8, 7.6, -2.4], [1, 7.8, -2.2], [3.2, 7, -2], [4.9, 5.7, -1.8]] },
  { group: 4, radius: 0.66, points: [[-9.2, -1, -3.8], [-7.2, 2, -3.4], [-4.4, 4, -3], [-1.2, 4.9, -2.8], [1.8, 4.6, -2.6], [4.2, 3.6, -2.4], [6, 2.3, -2.2]] },
  { group: 5, radius: 0.8, points: [[8, -1, -3.2], [6.8, 3.6, -3], [4.4, 6.6, -2.9], [1.6, 8, -2.8], [-1, 7.7, -2.6], [-3, 6.6, -2.4], [-4.5, 5.1, -2.1]] },
  { group: 5, radius: 0.64, points: [[9.6, -1, -4.2], [7.8, 2.2, -3.8], [5, 4.2, -3.6], [2, 5.3, -3.4], [-0.8, 5.8, -3.2], [-3.2, 6.8, -3], [-5.1, 8.1, -2.8]] },
]
/** How much of a movement each control point takes: the anchor none, the tip all. */
const SHARE = [0, 0, 0.07, 0.21, 0.45, 0.72, 1]
/** Nothing reaches nearer the cameras than this. */
export const BRIARSTORM_FRONT_LIMIT = 8.2
const RINGS = 44
const HOOKS = 14
const LANE_SPOTS = 9
const SPORES = 190
export const BRIARSTORM_LANE_REST = 0.07

interface Vine { group: number; side: 1 | -1; curve: Three.CatmullRomCurve3; body: RootmawSweep; sap: RootmawSweep; rest: readonly Point[] }
interface Spot { x: number; z: number; y: number; size: number; turn: number; lane: number }

export interface BriarstormVineMaterials {
  readonly bark: Three.MeshStandardMaterial
  readonly thorn: Three.MeshStandardMaterial
}

/** The tangle: twelve vines with their hooks and sap, the roots that hold them, the thorns in the floor, splinters and spores. */
export class BriarstormVines {
  readonly root: Three.Group
  readonly vines: Vine[] = []
  private readonly hooks: Three.InstancedMesh
  private readonly lanes: Three.InstancedMesh
  private readonly splinters: Three.InstancedMesh
  private readonly spores: Three.Points
  private readonly spots: Spot[] = []
  private readonly geometries: Three.BufferGeometry[] = []
  private readonly textures: Three.Texture[] = []
  private readonly bark: Three.MeshStandardMaterial
  private readonly sap: Three.MeshStandardMaterial
  private readonly dust: Three.PointsMaterial
  private readonly flow: { uWave: { value: Three.Vector2[] }; uFlow: { value: number }; uGroup: { value: number[] }; uPale: { value: Three.Color } }
  private readonly m: { matrix: Three.Matrix4; q: Three.Quaternion; euler: Three.Euler; a: Three.Vector3; b: Three.Vector3; c: Three.Vector3; d: Three.Vector3; scale: Three.Vector3 }

  constructor(private readonly library: Cinema2ThreeLibrary, parent: Three.Object3D, private readonly surfaces: BriarstormVineMaterials, cracks: Three.Texture, textures: HollowkingTextures | null = null) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'briarstorm-vines'
    parent.add(this.root)
    this.m = { matrix: new T.Matrix4(), q: new T.Quaternion(), euler: new T.Euler(), a: new T.Vector3(), b: new T.Vector3(), c: new T.Vector3(), d: new T.Vector3(), scale: new T.Vector3() }

    this.bark = new T.MeshStandardMaterial({ vertexColors: true, map: textures?.barkColor ?? null, normalMap: textures?.barkNormal ?? null, emissiveMap: cracks, roughness: 0.72, metalness: 0 })
    this.bark.normalScale.set(1.7, 1.7)
    this.flow = {
      uWave: { value: Array.from({ length: BRIARSTORM_WAVES }, () => new T.Vector2(-1, 0)) }, uFlow: { value: 1 },
      uGroup: { value: new Array<number>(BRIARSTORM_GROUPS).fill(0) }, uPale: { value: new T.Color() },
    }
    this.sap = new T.MeshStandardMaterial({ color: 0x140a24, roughness: 0.45, metalness: 0 })
    this.sap.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this.flow)
      shader.vertexShader = 'attribute float aGroup; varying float vAlong; varying float vGroup;\n' + shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvAlong = uv.y; vGroup = aGroup;')
      shader.fragmentShader = `varying float vAlong; varying float vGroup; uniform float uFlow; uniform float uGroup[${BRIARSTORM_GROUPS}]; uniform vec3 uPale; uniform vec2 uWave[${BRIARSTORM_WAVES}];\n`
        + shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float surge = uGroup[int(vGroup + 0.5)];
        for (int i = 0; i < ${BRIARSTORM_WAVES}; i++) surge += uWave[i].y * exp(-pow((vAlong - uWave[i].x) * 8.0, 2.0));
        // Sap shows where the bark has split, so the line comes and goes.
        float split = smoothstep(-0.1, 0.25, sin(vAlong * 31.0 + vGroup * 2.1) * sin(vAlong * 13.0 + vGroup) + 0.14);
        totalEmissiveRadiance = mix(totalEmissiveRadiance, uPale, clamp(0.18 + surge * 0.35, 0.0, 0.85)) * (uFlow + surge) * (0.02 + 0.98 * split);`)
    }
    this.sap.customProgramCacheKey = () => 'briarstorm-sap'

    this.buildVines()
    this.buildFeet()
    this.buildFloorSpines()

    const hook = this.own(hollowkingSpike(T, 1, 0.19, [0, 1, 0], [0, 0, 0.36], [0.4, 0.34, 0.42], [2.2, 1.7, 2.3], 41, 7))
    this.hooks = new T.InstancedMesh(hook, surfaces.thorn, BRIARSTORM_VINES * HOOKS)
    this.hooks.name = 'briarstorm-hooks'
    this.buildSpots()
    const spine = this.own(hollowkingSpike(T, 1, 0.12, [0.05, 1, 0], [0.1, 0, 0.06], [0.3, 0.27, 0.32], [1.2, 0.95, 1.3], 43, 7))
    this.lanes = new T.InstancedMesh(spine, surfaces.thorn, this.spots.length)
    this.lanes.name = 'briarstorm-lanes'
    const sliver = this.own(new T.ConeGeometry(0.1, 0.62, 4))
    sliver.setAttribute('color', new T.Float32BufferAttribute(new Array(sliver.getAttribute('position').count * 3).fill(0.8), 3))
    this.splinters = new T.InstancedMesh(sliver, surfaces.thorn, BRIARSTORM_BURSTS * BRIARSTORM_SPLINTERS)
    this.splinters.name = 'briarstorm-splinters'
    for (const mesh of [this.hooks, this.lanes, this.splinters]) { mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false }
    this.root.add(this.hooks, this.lanes, this.splinters)

    // Pale spores hanging between the strands.
    const dot = new Uint8Array(32 * 32 * 4)
    for (let i = 0; i < 32 * 32; i++) {
      const x = (i % 32) - 15.5, y = Math.floor(i / 32) - 15.5
      // A four-pointed glint.
      const d = (Math.abs(x) + Math.abs(y)) / 15.5
      dot.set([255, 255, 255, Math.round(255 * hollowkingClamp(1 - d) ** 1.2)], i * 4)
    }
    const glint = new T.DataTexture(dot, 32, 32); glint.needsUpdate = true; this.textures.push(glint)
    this.dust = new T.PointsMaterial({ map: glint, size: 0.2, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })
    const cloud = this.own(new T.BufferGeometry())
    cloud.setAttribute('position', new T.BufferAttribute(new Float32Array(SPORES * 3), 3))
    this.spores = new T.Points(cloud, this.dust)
    this.spores.name = 'briarstorm-spores'; this.spores.frustumCulled = false
    this.root.add(this.spores)
  }

  private own<G extends Three.BufferGeometry>(geometry: G): G { this.geometries.push(geometry); return geometry }

  private mesh(geometry: Three.BufferGeometry, material: Three.Material, name: string) {
    const made = new this.library.THREE.Mesh(geometry, material)
    made.name = name; made.castShadow = true; made.receiveShadow = true; made.frustumCulled = false
    this.root.add(made)
    return made
  }

  private buildVines() {
    const T = this.library.THREE
    BRIARSTORM_VINE_PATHS.forEach((path, n) => {
      const seed = 181 + n * 7
      const thick = (t: number) => path.radius * Math.pow(Math.max(0, 1 - t), 0.78) + 0.025
      const body = new RootmawSweep(T, {
        rings: RINGS, sides: 15, length: 16, tile: 2.6,
        radius: (t, a) => thick(t) * (1 + 0.34 * hollowkingBarkRelief(a + t * 5, t * 13, thick(t), seed) + 0.36 * (hollowkingNoise(t * 9 + seed, a * 1.2) - 0.5) + Math.max(0, 0.1 - t) * 3.5),
        color: (t, a) => hollowkingBarkColor(hollowkingBarkRelief(a + t * 5, t * 13, thick(t), seed), new T.Vector3(Math.cos(a) * 3 + seed, t * 15, Math.sin(a) * 3), 0.4, seed),
      })
      const sap = new RootmawSweep(T, { rings: 36, sides: 5, length: 1.8, tile: 1.8, radius: t => 0.052 * (1 - 0.65 * t) * (0.35 + 1.3 * hollowkingNoise(t * 16, n)) })
      sap.geometry.setAttribute('aGroup', new T.BufferAttribute(new Float32Array(sap.geometry.getAttribute('position').count).fill(path.group), 1))
      for (const sweep of [body, sap]) this.own(sweep.geometry)
      this.mesh(body.geometry, this.bark, `briarstorm-vine-${n}`)
      this.mesh(sap.geometry, this.sap, `briarstorm-sap-${n}`).castShadow = false
      const curve = new T.CatmullRomCurve3(path.points.map(p => new T.Vector3(...p)), false, 'catmullrom', 0.5)
      this.vines.push({ group: path.group, side: (path.group % 2 ? -1 : 1) as 1 | -1, curve, body, sap, rest: path.points })
    })
  }

  /** Where the vines come out of the ground: knotted stools and surface roots. */
  private buildFeet() {
    const T = this.library.THREE
    const parts: Three.BufferGeometry[] = []
    BRIARSTORM_VINE_PATHS.forEach((path, n) => {
      const [x, , z] = path.points[0]!
      const knot = hollowkingKnot(T, path.radius * 1.25, 191 + n, 3, 0.6, 2)
      knot.scale(1.1, 0.7, 1.1); knot.translate(x, 0.05, z)
      parts.push(knot)
      const out = x < 0 ? -Math.PI / 2 : Math.PI / 2
      for (let i = 0; i < 3; i++) {
        const heading = out + (i - 1) * 1.15 + (hollowkingHash(n * 3 + i, 771) - 0.5) * 0.6, length = 1.6 + hollowkingHash(n * 3 + i, 772) * 2.6
        const at = (k: number, turn: number, lift: number): [number, number, number] => {
          const px = x + Math.sin(heading + turn) * length * k, pz = z + Math.cos(heading + turn) * length * k
          return [px, briarstormGroundHeight(px, pz) + lift, pz]
        }
        const route = hollowkingCurve(T, [[x, 0.7, z], at(0.35, 0.2, 0.32), at(0.7, -0.2, 0.08), at(1, 0.1, -0.12)])
        const thick = (t: number) => path.radius * 0.45 * Math.pow(1 - t, 0.9) + 0.02
        parts.push(hollowkingTube(T, {
          path: route, segments: 18, sides: 9, front: [0, 1, 0], capEnd: true, tile: 1.6,
          radius: (t, angle) => thick(t) * (1 + 0.32 * hollowkingBarkRelief(angle, t * 8, thick(t), 195 + i)),
          color: (t, angle, p) => hollowkingBarkColor(hollowkingBarkRelief(angle, t * 8, thick(t), 195 + i), p, 0.8, 195 + i),
        }))
      }
    })
    this.mesh(this.own(hollowkingMerge(T, parts)), this.surfaces.bark, 'briarstorm-feet')
  }

  /** The tall blunt spines standing in the foreground of the reference. */
  private buildFloorSpines() {
    const T = this.library.THREE
    const placed: readonly (readonly [number, number, number, number, number])[] = [
      // x, z, length, lean x, lean z
      [-3.4, 8.4, 2.1, 0.24, 0], [-1.9, 9.1, 1.6, 0.1, 0.08], [-4.8, 7.2, 1.4, 0.36, -0.1], [1.4, 7.6, 1.7, -0.16, 0],
      [4.3, 8.6, 2.3, -0.2, 0.06], [5.6, 7.4, 1.5, -0.34, 0], [-6.6, 9.6, 1.3, 0.2, 0], [0.2, 3.2, 1.2, 0.08, -0.14],
      [-5.6, -1.6, 1.8, 0.2, 0.1], [5.2, -2.2, 2, -0.22, 0.1], [2.4, -4.6, 1.5, -0.1, 0], [-2.6, -5.2, 1.3, 0.14, 0],
    ]
    const spines = placed.map(([x, z, length, leanX, leanZ], i) => {
      const spine = hollowkingSpike(T, length, length * 0.13, [leanX, 1, leanZ], [leanX * 0.22, 0, leanZ * 0.22], [0.36, 0.32, 0.38], [1.1, 0.85, 1.2], 47 + i, 8)
      spine.translate(x, briarstormGroundHeight(x, z) - 0.08, z)
      return spine
    })
    this.mesh(this.own(hollowkingMerge(T, spines)), this.surfaces.thorn, 'briarstorm-spines')
  }

  private buildSpots() {
    for (let lane = 0; lane < BRIARSTORM_LANES; lane++) {
      for (let i = 0; i < LANE_SPOTS; i++) {
        const n = lane * LANE_SPOTS + i
        // Staggered: each lane sits between the spines of the one behind.
        const x = -6.4 + (i + (lane % 2) * 0.5 + (hollowkingHash(n, 781) - 0.5) * 0.5) * 1.5
        const z = -2.4 + lane * 2.5 + (hollowkingHash(n, 782) - 0.5) * 1.1
        this.spots.push({ x, z, y: briarstormGroundHeight(x, z), size: 0.55 + hollowkingHash(n, 783) * 0.65, turn: hollowkingHash(n, 784) * 6.28, lane })
      }
    }
  }

  /** The control points of vine n for this frame. */
  private shape(n: number, pose: BriarstormPose) {
    const vine = this.vines[n]!, rest = vine.rest, side = vine.side, g = vine.group
    const strike = pose.strike[g]! * pose.reach, close = pose.close[g]! * pose.reach, lift = pose.lift[g]!
    const rear = g >= 4 ? 1.7 : g >= 2 ? 1.2 : 1
    const { a: chord, b: off, c: along } = this.m
    const anchor = rest[0]!, end = rest[6]!
    chord.set(end[0] - anchor[0], end[1] - anchor[1], end[2] - anchor[2]).normalize()
    vine.curve.points.forEach((point, i) => {
      const p = rest[i]!, w = SHARE[i]!
      // The bow of the vine: how far this point stands off the straight line from anchor to tip.
      along.set(anchor[0] + (end[0] - anchor[0]) * i / 6, anchor[1] + (end[1] - anchor[1]) * i / 6, anchor[2] + (end[2] - anchor[2]) * i / 6)
      off.set(p[0], p[1], p[2]).sub(along)
      if (i > 0 && i < 6) off.multiplyScalar(pose.flex).applyAxisAngle(chord, pose.twist * (n % 2 ? -1 : 1) * w)
      point.copy(along).add(off)
      const sway = Math.sin(pose.time * 0.8 + n * 1.7 + i * 0.5) * 0.14 * w
      // A strike slashes across, down and forward; a closure reaches in toward the lens; a curl draws back up to its own side.
      point.x += (side * (strike * 1.7 + close * 1.3 - pose.curl * 1.9) + sway) * w
      point.y += (-strike * 2.3 - close * 0.6 + pose.curl * 0.7 + lift * 2.4 + sway) * w
      point.z += (strike * 1.1 * rear + close * 2.4 * rear - pose.curl * 0.7) * w
      if (i > 2) point.y = Math.max(point.y, briarstormGroundHeight(point.x, point.z) + 0.3)
      point.z = Math.min(point.z, BRIARSTORM_FRONT_LIMIT)
    })
    return vine
  }

  private layVine(n: number, pose: BriarstormPose) {
    const vine = this.shape(n, pose)
    vine.body.lay((t, out) => {
      vine.curve.getPoint(t, out)
      // Gnarled growth: a fixed wander along each vine, none at the anchor or the very tip.
      const w = Math.sin(Math.PI * t)
      out.x += (hollowkingNoise(t * 4 + n * 3.1, n * 1.7) - 0.5) * 1.3 * w
      out.y += (hollowkingNoise(t * 4.5 + n * 5.3, 11) - 0.5) * 1.8 * w
      out.z += (hollowkingNoise(t * 3.5 + n * 2.9, 23) - 0.5) * 1.2 * w
      if (t > 0.5) out.y = Math.max(out.y, briarstormGroundHeight(out.x, out.z) + 0.3)
      out.z = Math.min(out.z, BRIARSTORM_FRONT_LIMIT)
    })
    vine.sap.lay((t, out) => {
      const u = 0.18 + t * 0.76, row = u * RINGS, i = Math.min(RINGS - 1, Math.floor(row)), f = row - i
      const radius = vine.body.radiusAt(u)
      out.copy(vine.body.points[i]!).lerp(vine.body.points[i + 1]!, f)
      // Along the upper, forward ridge.
      const tangent = vine.body.tangents[i]!, ridge = this.m.d.set((hollowkingNoise(t * 9 + n, 3) - 0.5) * 1.6, 0.62 + (hollowkingNoise(t * 13, n * 2) - 0.5) * 0.9, 0.78)
      ridge.addScaledVector(tangent, -ridge.dot(tangent)).normalize()
      out.addScaledVector(ridge, radius * 0.98 + 0.03)
      out.x += (hollowkingNoise(t * 24, n + 9) - 0.5) * 0.16 * (1 - t)
    })
  }

  private layHooks(pose: BriarstormPose) {
    const { q, matrix, scale, a: at, b: direction, d: up } = this.m
    this.vines.forEach((vine, n) => {
      const body = vine.body
      for (let i = 0; i < HOOKS; i++) {
        const index = n * HOOKS + i
        const u = 0.09 + (i + hollowkingHash(index, 791) * 0.7) * 0.059
        const row = u * RINGS, r = Math.min(RINGS - 1, Math.floor(row)), f = row - r
        at.copy(body.points[r]!).lerp(body.points[r + 1]!, f)
        const around = hollowkingHash(index, 792) * Math.PI * 2
        direction.copy(body.normals[r]!).multiplyScalar(Math.cos(around)).addScaledVector(body.binormals[r]!, Math.sin(around))
        direction.y += 0.45; direction.z += 0.2; direction.normalize()
        at.addScaledVector(direction, body.radiusAt(u) * 0.74)
        // Hooks rake toward the tip, further on a snare.
        direction.addScaledVector(body.tangents[r]!, 0.35 + Math.tan(pose.thornTilt)).normalize()
        const size = (1.35 - u * 0.95) * (0.6 + hollowkingHash(index, 793) * 0.75)
        q.setFromUnitVectors(up.set(0, 1, 0), direction)
        matrix.compose(at, q, scale.set(size, size, size))
        this.hooks.setMatrixAt(index, matrix)
      }
    })
    this.hooks.instanceMatrix.needsUpdate = true
  }

  private layLanes(pose: BriarstormPose) {
    const { euler, q, matrix, scale, a: at } = this.m
    this.spots.forEach((spot, n) => {
      const up = BRIARSTORM_LANE_REST + (1 - BRIARSTORM_LANE_REST) * pose.thorns[spot.lane]!
      const length = 1.7 * spot.size
      // A thorn slides up out of the soil; it never stretches.
      at.set(spot.x, spot.y - length * (1 - up) - 0.05, spot.z)
      euler.set((hollowkingHash(n, 785) - 0.5) * 1.1, spot.turn, (hollowkingHash(n, 786) - 0.5) * 1.1)
      matrix.compose(at, q.setFromEuler(euler), scale.set(spot.size * 1.2, length, spot.size * 1.2))
      this.lanes.setMatrixAt(n, matrix)
    })
    this.lanes.instanceMatrix.needsUpdate = true
  }

  private laySplinters(pose: BriarstormPose) {
    const { euler, q, matrix, scale, a: at } = this.m
    for (let b = 0; b < BRIARSTORM_BURSTS; b++) {
      const burst = pose.splinters[b]
      for (let i = 0; i < BRIARSTORM_SPLINTERS; i++) {
        const n = b * BRIARSTORM_SPLINTERS + i
        if (!burst || i >= burst.count || burst.age >= 1.2) {
          matrix.compose(at.set(0, -8, 0), q.identity(), scale.setScalar(0)); this.splinters.setMatrixAt(n, matrix); continue
        }
        const seed = n + burst.seed * 89, t = burst.age
        const speed = 2 + hollowkingHash(seed, 787) * 5
        const x = burst.x + (burst.dx + (hollowkingHash(seed, 788) - 0.5) * 1.3) * speed * t
        const z = burst.z + (burst.dz + (hollowkingHash(seed, 789) - 0.5) * 1.3) * speed * t
        const y = Math.max(briarstormGroundHeight(x, z) + 0.05, burst.y + (burst.dy + hollowkingHash(seed, 790)) * speed * t - 6 * t * t)
        euler.set(t * (3 + hollowkingHash(seed, 794) * 9), hollowkingHash(seed, 795) * 6.28, t * (2 + hollowkingHash(seed, 796) * 7))
        matrix.compose(at.set(x, y, Math.min(z, BRIARSTORM_FRONT_LIMIT)), q.setFromEuler(euler), scale.setScalar((0.35 + hollowkingHash(seed, 797)) * (1 - hollowkingClamp((t - 0.8) / 0.4))))
        this.splinters.setMatrixAt(n, matrix)
      }
    }
    this.splinters.instanceMatrix.needsUpdate = true
  }

  private laySpores(pose: BriarstormPose) {
    const position = this.spores.geometry.getAttribute('position') as Three.BufferAttribute
    for (let i = 0; i < SPORES; i++) {
      const life = (hollowkingHash(i, 798) + pose.sporeTime * (0.012 + hollowkingHash(i, 799) * 0.022)) % 1
      position.setXYZ(i,
        (hollowkingHash(i, 800) - 0.5) * 17 + Math.sin(pose.time * 0.7 + i) * 0.35,
        // Settling: they fall from the canopy.
        0.2 + (1 - life) * 9.5,
        -4 + hollowkingHash(i, 801) * 11.5 + Math.cos(pose.time * 0.5 + i * 2) * 0.3)
    }
    position.needsUpdate = true
    this.spores.geometry.setDrawRange(0, Math.round(SPORES * hollowkingClamp(pose.sporeAmount)))
  }

  pose(pose: BriarstormPose, colors: { violet: Three.Color; spore: Three.Color; bark: Three.Color; forest: Three.Color }) {
    for (let n = 0; n < BRIARSTORM_VINES; n++) this.layVine(n, pose)
    this.layHooks(pose)
    this.layLanes(pose)
    this.laySplinters(pose)
    this.laySpores(pose)
    this.bark.color.copy(colors.bark).lerp(colors.forest, 0.55).multiplyScalar(this.bark.map ? 17 : 3)
    this.bark.emissive.copy(colors.violet).multiplyScalar(pose.sap * 0.1)
    this.sap.emissive.copy(colors.violet)
    this.flow.uPale.value.copy(colors.spore)
    this.flow.uFlow.value = pose.sap * 1.45
    this.flow.uGroup.value.forEach((_, g) => { this.flow.uGroup.value[g] = pose.flare[g]! })
    this.flow.uWave.value.forEach((wave, i) => wave.set(pose.waves[i * 2]!, pose.waves[i * 2 + 1]!))
    this.dust.color.copy(colors.spore).multiplyScalar(1.1 + pose.sap * 0.8)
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
    this.hooks.dispose(); this.lanes.dispose(); this.splinters.dispose()
    this.geometries.forEach(g => g.dispose())
    this.textures.forEach(t => t.dispose())
    this.bark.dispose(); this.sap.dispose(); this.dust.dispose()
    this.root.removeFromParent()
  }
}
