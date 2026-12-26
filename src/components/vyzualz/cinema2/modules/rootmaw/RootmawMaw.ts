import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { hollowkingClamp, hollowkingHash, hollowkingNoise } from '../hollowking/HollowkingDomain'
import {
  hollowkingBarkColor, hollowkingBarkRelief, hollowkingCurve, hollowkingKnot, hollowkingMerge, hollowkingSpike, hollowkingTriangles, hollowkingTube,
} from '../hollowking/HollowkingGeometry'
import type { HollowkingTextures } from '../hollowking/HollowkingScene'
import {
  ROOTMAW_DEBRIS_BURSTS, ROOTMAW_DEBRIS_PIECES, ROOTMAW_JAWS, ROOTMAW_PIT, ROOTMAW_TENDRILS, ROOTMAW_WAVES,
  rootmawGroundHeight,
} from './RootmawDomain'
import type { RootmawPose } from './RootmawPerformance'
import { RootmawSweep } from './RootmawSweep'
import { rootmawCrackTexture } from './RootmawTextures'

type Point = readonly [number, number, number]

/** Control points from the anchor to the tip, open and bitten shut, for the right-hand jaws. The anchor never moves. */
const UPPER_OPEN: readonly Point[] = [[6.5, -0.8, -0.7], [6.2, 2.2, -0.5], [5.3, 4.9, -0.2], [3.8, 6.7, 0.1], [2, 7.35, 0.25], [0.75, 6.75, 0.3], [0.42, 5.75, 0.3]]
const UPPER_SHUT: readonly Point[] = [[6.5, -0.8, -0.7], [6.1, 2.1, -0.5], [5, 4.35, -0.1], [3.5, 5.35, 0.2], [1.9, 5.2, 0.35], [0.75, 4.3, 0.4], [0.42, 3.35, 0.4]]
const LOWER_OPEN: readonly Point[] = [[5.9, -0.9, 0.6], [5.5, 1.9, 0.8], [4.7, 3.15, 0.9], [3.3, 1.95, 0.95], [1.9, 1, 1], [0.7, 0.75, 1], [-0.2, 0.8, 1]]
const LOWER_SHUT: readonly Point[] = [[5.9, -0.9, 0.6], [5.45, 2.05, 0.8], [4.6, 3.55, 0.9], [3.2, 3.1, 0.95], [1.85, 2.55, 1], [0.7, 2.35, 1], [-0.2, 2.4, 1]]
/** The middle of the mouth: what the fangs point at. */
const MOUTH_Y = 3.7
const PRINCIPAL = 7
const SECONDARY = 6
const RINGS = 56
const STRANDS = 3
const BANK_SPOTS = 11
/** How much of its height a bank shows while it is down. */
export const ROOTMAW_BANK_REST = 0.45
const EMBERS = 90

interface Jaw {
  side: 1 | -1
  upper: boolean
  curve: Three.CatmullRomCurve3
  body: RootmawSweep
  strands: RootmawSweep[]
  gum: RootmawSweep
  sap: RootmawSweep
  last: number
}
interface Fang { jaw: number; u: number; length: number; principal: boolean }
interface Spot { x: number; z: number; y: number; size: number; turn: number; bank: number }

export interface RootmawMawMaterials {
  readonly bark: Three.MeshStandardMaterial
  readonly fang: Three.MeshStandardMaterial
  /** Ground thorns and splinters: darker, weathered wood. */
  readonly thorn: Three.MeshStandardMaterial
  readonly char: Three.MeshStandardMaterial
  readonly soil: Three.MeshStandardMaterial
}

/** The mouth and everything that belongs to it: root jaws, fangs, sap, anchors, flanking roots, the pit, ground thorns and splinters. */
export class RootmawMaw {
  readonly root: Three.Group
  /** Jaws, fangs and sap: what sinks into the pit. */
  readonly mouth: Three.Group
  readonly jaws: Jaw[] = []
  private readonly fangs: Fang[] = []
  private readonly fangMesh: Three.InstancedMesh
  private readonly thorns: Three.InstancedMesh
  private readonly spots: Spot[] = []
  private readonly debris: Three.InstancedMesh
  private readonly embers: Three.Points
  private readonly emberDust: Three.PointsMaterial
  private readonly tendrils: { sweep: RootmawSweep; side: 1 | -1; x: number; z: number; height: number; k: number }[] = []
  private readonly geometries: Three.BufferGeometry[] = []
  private readonly materials: Three.Material[] = []
  private readonly textures: Three.Texture[] = []
  private readonly jaw: Three.MeshStandardMaterial
  private readonly sap: Three.MeshStandardMaterial
  private readonly pit: Three.MeshStandardMaterial
  private readonly ember: Three.MeshBasicMaterial
  private readonly flow: { uWave: { value: Three.Vector2[] }; uFlow: { value: number } }
  private readonly m: { matrix: Three.Matrix4; q: Three.Quaternion; euler: Three.Euler; a: Three.Vector3; b: Three.Vector3; c: Three.Vector3; d: Three.Vector3; scale: Three.Vector3 }

  constructor(private readonly library: Cinema2ThreeLibrary, parent: Three.Object3D, private readonly surfaces: RootmawMawMaterials, textures: HollowkingTextures | null = null) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'rootmaw-maw'
    this.mouth = new T.Group(); this.mouth.name = 'rootmaw-mouth'
    parent.add(this.root); this.root.add(this.mouth)
    this.m = { matrix: new T.Matrix4(), q: new T.Quaternion(), euler: new T.Euler(), a: new T.Vector3(), b: new T.Vector3(), c: new T.Vector3(), d: new T.Vector3(), scale: new T.Vector3() }

    const cracks = rootmawCrackTexture(T); this.textures.push(cracks)
    this.flow = { uWave: { value: Array.from({ length: ROOTMAW_WAVES }, () => new T.Vector2(-1, 0)) }, uFlow: { value: 1 } }
    this.jaw = new T.MeshStandardMaterial({ vertexColors: true, map: textures?.barkColor ?? null, normalMap: textures?.barkNormal ?? null, emissiveMap: cracks, roughness: 0.8, metalness: 0 })
    this.jaw.normalScale.set(1.8, 1.8)
    this.sap = new T.MeshStandardMaterial({ color: 0x1a0306, emissiveMap: null, roughness: 0.4, metalness: 0 })
    this.sap.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this.flow)
      shader.vertexShader = 'varying float vAlong;\n' + shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvAlong = uv.y;')
      shader.fragmentShader = `varying float vAlong; uniform float uFlow; uniform vec2 uWave[${ROOTMAW_WAVES}];\n` + shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float run = uFlow;
        for (int i = 0; i < ${ROOTMAW_WAVES}; i++) run += uWave[i].y * exp(-pow((vAlong - uWave[i].x) * 9.0, 2.0));
        float molten = 0.62 + 0.5 * sin(vAlong * 53.0) * sin(vAlong * 17.0 + 1.7);
        totalEmissiveRadiance *= run * molten;`)
    }
    this.sap.customProgramCacheKey = () => 'rootmaw-sap'
    this.pit = new T.MeshStandardMaterial({ vertexColors: true, map: textures?.soilColor ?? null, normalMap: textures?.soilNormal ?? null, emissiveMap: cracks, roughness: 0.9, metalness: 0, side: T.DoubleSide })
    this.ember = new T.MeshBasicMaterial({ toneMapped: false })
    this.materials.push(this.jaw, this.sap, this.pit, this.ember)

    this.buildJaws()
    this.buildAnchors()
    this.buildPit()
    this.buildTendrils()

    const fang = this.own(hollowkingSpike(T, 1, 0.19, [0, 1, 0], [0, 0, 0.17], [0.42, 0.24, 0.14], [1.45, 1.3, 1.05], 7, 10))
    // A thorn clump: one tall spine with two smaller ones leaning away from it.
    const thorn = this.own(hollowkingMerge(T, ([[1, 0.13, 0, 0, 0.14, 0.05], [0.62, 0.09, 0.19, 0.07, 0.42, 0.14], [0.46, 0.075, -0.15, -0.12, -0.36, -0.22]] as const).map(([length, radius, x, z, leanX, leanZ], i) => {
      const spine = hollowkingSpike(T, length, radius, [leanX, 1, leanZ], [leanX * 0.5, 0, leanZ * 0.5], [0.24, 0.17, 0.12], [1.25, 1, 0.75], 11 + i, 7)
      spine.translate(x, 0, z)
      return spine
    })))
    for (const geometry of [fang, thorn]) this.grain(geometry)
    this.fangMesh = new T.InstancedMesh(fang, surfaces.fang, this.fangs.length)
    this.fangMesh.name = 'rootmaw-fangs'
    this.mouth.add(this.fangMesh)
    this.buildSpots()
    this.thorns = new T.InstancedMesh(thorn, surfaces.thorn, this.spots.length)
    this.thorns.name = 'rootmaw-thorns'
    const sliver = this.own(new T.ConeGeometry(0.09, 0.5, 4))
    sliver.setAttribute('color', new T.Float32BufferAttribute(new Array(sliver.getAttribute('position').count * 3).fill(0.6), 3))
    this.debris = new T.InstancedMesh(sliver, surfaces.thorn, ROOTMAW_DEBRIS_BURSTS * ROOTMAW_DEBRIS_PIECES)
    this.debris.name = 'rootmaw-debris'
    for (const mesh of [this.fangMesh, this.thorns, this.debris]) { mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false }
    this.root.add(this.thorns, this.debris)

    // Embers lifting out of the pit and through the open mouth.
    const dot = new Uint8Array(32 * 32 * 4)
    for (let i = 0; i < 32 * 32; i++) {
      const d = Math.hypot((i % 32) - 15.5, Math.floor(i / 32) - 15.5) / 15.5
      dot.set([255, 255, 255, Math.round(255 * hollowkingClamp(1 - d) ** 1.4)], i * 4)
    }
    const spot = new T.DataTexture(dot, 32, 32); spot.needsUpdate = true; this.textures.push(spot)
    this.emberDust = new T.PointsMaterial({ map: spot, size: 0.17, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })
    this.materials.push(this.emberDust)
    const dust = this.own(new T.BufferGeometry())
    dust.setAttribute('position', new T.BufferAttribute(new Float32Array(EMBERS * 3), 3))
    this.embers = new T.Points(dust, this.emberDust)
    this.embers.name = 'rootmaw-embers'; this.embers.frustumCulled = false
    this.root.add(this.embers)
  }

  /** Streaks along a spike, so it reads as weathered wood rather than a smooth cone. */
  private grain(geometry: Three.BufferGeometry) {
    const position = geometry.getAttribute('position') as Three.BufferAttribute, color = geometry.getAttribute('color') as Three.BufferAttribute
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
      const k = 0.62 + 0.55 * hollowkingNoise(x * 46 + z * 31, y * 4.5) + 0.3 * (hollowkingNoise(x * 9, y * 17, z * 9) - 0.5)
      color.setXYZ(i, color.getX(i) * k, color.getY(i) * k, color.getZ(i) * k)
    }
  }

  private layEmbers(pose: RootmawPose, time: number) {
    const position = this.embers.geometry.getAttribute('position') as Three.BufferAttribute
    for (let i = 0; i < EMBERS; i++) {
      const life = (hollowkingHash(i, 721) + time * (0.035 + hollowkingHash(i, 722) * 0.06)) % 1
      const a = hollowkingHash(i, 723) * Math.PI * 2, r = Math.sqrt(hollowkingHash(i, 724)) * (1.2 + life * 2.2)
      position.setXYZ(i,
        Math.sin(a) * r + Math.sin(time * 0.9 + i) * 0.2,
        -1.6 + life * 8.2,
        ROOTMAW_PIT.z + Math.cos(a) * r * 0.55 + Math.cos(time * 0.7 + i * 2) * 0.15)
    }
    position.needsUpdate = true
    this.embers.geometry.setDrawRange(0, Math.round(EMBERS * hollowkingClamp(0.25 + pose.glow * 0.7)))
  }

  private own<G extends Three.BufferGeometry>(geometry: G): G { this.geometries.push(geometry); return geometry }

  private mesh(geometry: Three.BufferGeometry, material: Three.Material, name: string, parent: Three.Object3D) {
    const made = new this.library.THREE.Mesh(geometry, material)
    made.name = name; made.castShadow = true; made.receiveShadow = true; made.frustumCulled = false
    parent.add(made)
    return made
  }

  private buildJaws() {
    const T = this.library.THREE
    const names = ['upper-right', 'upper-left', 'lower-right', 'lower-left'] as const
    for (let index = 0; index < ROOTMAW_JAWS; index++) {
      const upper = index < 2, side = index % 2 ? -1 : 1
      const open = upper ? UPPER_OPEN : LOWER_OPEN
      const thick = (t: number) => (upper ? 1.02 : 0.84) * Math.pow(Math.max(0, 1 - t), 0.65) + 0.19
      const seed = 61 + index * 7
      const body = new RootmawSweep(T, {
        rings: RINGS, sides: 26, length: 11, tile: 2.4,
        radius: (t, a) => thick(t) * (1 + 0.42 * hollowkingBarkRelief(a + t * 4, t * 11, thick(t), seed) + 0.34 * (hollowkingNoise(t * 9 + seed, a * 1.3) - 0.5)),
        color: (t, a) => hollowkingBarkColor(hollowkingBarkRelief(a + t * 4, t * 11, thick(t), seed), new T.Vector3(Math.cos(a) * 3 + seed, t * 11, Math.sin(a) * 3), 0.45, seed),
      })
      // How much of each point faces into the mouth: where the sap shows through the cracks.
      body.geometry.setAttribute('aInner', new T.BufferAttribute(new Float32Array(body.geometry.getAttribute('position').count), 1))
      const strands = Array.from({ length: STRANDS }, (_, k) => new RootmawSweep(T, {
        rings: 48, sides: 8, length: 11, tile: 1.4,
        radius: (t, a) => (0.21 * Math.pow(1 - t, 0.5) + 0.02) * (upper ? 1.15 : 1) * (1 + 0.35 * hollowkingBarkRelief(a, t * 14, 0.4, seed + k + 3)),
        color: (t, a) => { const s = 0.75 + 0.5 * (hollowkingBarkRelief(a, t * 14, 0.4, seed + k + 3) + 0.5); return [s, s * 0.95, s * 0.85] },
      }))
      const gum = new RootmawSweep(T, {
        rings: 40, sides: 10, length: 6, tile: 1,
        radius: (t, a) => (0.34 - 0.22 * t) * (1 + 0.3 * Math.sin(t * 70 + index) * Math.abs(Math.sin(t * 70)) + 0.3 * (hollowkingNoise(t * 30, a * 2) - 0.5)),
      })
      // The sap's own length is one repeat, so its texture coordinate runs 0..1 along it.
      const sap = new RootmawSweep(T, { rings: 40, sides: 6, length: 1.8, tile: 1.8, radius: t => 0.05 * (1 - 0.55 * t) * (0.4 + 1.2 * hollowkingNoise(t * 24, index)) })
      for (const sweep of [body, gum, sap, ...strands]) this.own(sweep.geometry)
      this.mesh(body.geometry, this.jaw, `rootmaw-jaw-${names[index]}`, this.mouth)
      strands.forEach(s => this.mesh(s.geometry, this.surfaces.bark, `rootmaw-strand-${names[index]}`, this.mouth))
      this.mesh(gum.geometry, this.surfaces.char, `rootmaw-gum-${names[index]}`, this.mouth)
      this.mesh(sap.geometry, this.sap, `rootmaw-sap-${names[index]}`, this.mouth).castShadow = false
      const curve = new T.CatmullRomCurve3(open.map(p => new T.Vector3(p[0] * side, p[1], p[2])), false, 'catmullrom', 0.5)
      this.jaws.push({ side: side as 1 | -1, upper, curve, body, strands, gum, sap, last: Number.NaN })

      for (let k = 0; k < PRINCIPAL; k++) {
        const bell = 0.72 + 0.42 * Math.sin(Math.PI * (k + 0.6) / (PRINCIPAL + 0.4))
        this.fangs.push({ jaw: index, u: 0.37 + k * 0.08, length: (upper ? 1.22 : 1.1) * bell * (0.86 + hollowkingHash(index * 13 + k, 661) * 0.3), principal: true })
      }
      for (let k = 0; k < SECONDARY; k++) this.fangs.push({ jaw: index, u: 0.41 + k * 0.08, length: 0.42 + hollowkingHash(index * 17 + k, 662) * 0.22, principal: false })
    }
  }

  /** Point, radius and inward direction of jaw `j` at u. */
  private on(j: number, u: number, point: Three.Vector3, inward: Three.Vector3) {
    const body = this.jaws[j]!.body, row = hollowkingClamp(u) * RINGS, i = Math.min(RINGS - 1, Math.floor(row)), f = row - i
    point.copy(body.points[i]!).lerp(body.points[i + 1]!, f)
    const tangent = body.tangents[i]!
    inward.set(-point.x, MOUTH_Y - point.y, 0)
    inward.addScaledVector(tangent, -inward.dot(tangent))
    if (inward.lengthSq() < 1e-4) inward.set(0, this.jaws[j]!.upper ? -1 : 1, 0)
    inward.normalize()
    return body.radiusAt(u)
  }

  private layJaw(j: number, closure: number) {
    const jaw = this.jaws[j]!, key = Math.round(closure * 1000)
    if (jaw.last === key) return false
    jaw.last = key
    const open = jaw.upper ? UPPER_OPEN : LOWER_OPEN, shut = jaw.upper ? UPPER_SHUT : LOWER_SHUT
    // The left-hand lower jaw passes just behind the right one where they cross.
    const behind = !jaw.upper && jaw.side < 0 ? -0.24 : 0
    jaw.curve.points.forEach((point, k) => {
      const a = open[k]!, b = shut[k]!
      point.set((a[0] + (b[0] - a[0]) * closure) * jaw.side, a[1] + (b[1] - a[1]) * closure, a[2] + (b[2] - a[2]) * closure + behind)
    })
    jaw.body.lay((t, out) => { jaw.curve.getPoint(t, out) })

    const { body } = jaw, { a: p, b: inward } = this.m
    const sample = (u: number, out: Three.Vector3, offset: (i: number, radius: number) => void) => {
      const row = hollowkingClamp(u) * RINGS, i = Math.min(RINGS - 1, Math.floor(row)), f = row - i
      out.copy(body.points[i]!).lerp(body.points[i + 1]!, f)
      offset(i, body.radiusAt(u))
    }
    jaw.strands.forEach((strand, k) => strand.lay((t, out) => sample(t * 0.96, out, (i, radius) => {
      const angle = k * Math.PI * 2 / STRANDS + t * 7.5 * (k % 2 ? 1 : -1) + j
      out.addScaledVector(body.normals[i]!, Math.cos(angle) * radius).addScaledVector(body.binormals[i]!, Math.sin(angle) * radius)
    })))
    jaw.gum.lay((t, out) => {
      const radius = this.on(j, 0.3 + t * 0.69, out, inward)
      out.addScaledVector(inward, radius * 0.72)
    })
    jaw.sap.lay((t, out) => {
      const u = 0.2 + t * 0.73, radius = this.on(j, u, out, inward)
      const jag = Math.sin(t * 31 + j) * 0.055 + Math.sin(t * 67 + j * 3) * 0.028
      out.addScaledVector(inward, radius * 0.6 + jag)
      out.z += radius * 0.92 + 0.02
    })
    // Which way each point of the jaw faces, for the sap in its cracks.
    const position = body.geometry.getAttribute('position') as Three.BufferAttribute, facing = body.geometry.getAttribute('aInner') as Three.BufferAttribute
    const row = body.spec.sides + 1
    for (let i = 0; i <= RINGS; i++) {
      this.on(j, i / RINGS, p, inward)
      for (let k = 0; k < row; k++) {
        const n = i * row + k, dx = position.getX(n) - p.x, dy = position.getY(n) - p.y, dz = position.getZ(n) - p.z
        const toward = (dx * inward.x + dy * inward.y + dz * inward.z) / (Math.hypot(dx, dy, dz) || 1)
        facing.setX(n, hollowkingClamp(toward * 1.2 + 0.1))
      }
    }
    facing.needsUpdate = true
    return true
  }

  /** Sets instance n at `at`, pointing along `direction`. */
  private place(mesh: Three.InstancedMesh, n: number, at: Three.Vector3, direction: Three.Vector3, length: number, width: number) {
    const { q, matrix, scale } = this.m
    q.setFromUnitVectors(this.m.d.set(0, 1, 0), direction)
    matrix.compose(at, q, scale.set(width, length, width))
    mesh.setMatrixAt(n, matrix)
  }

  private layFangs(pose: RootmawPose) {
    const { a: at, b: inward, c: direction } = this.m
    this.fangs.forEach((fang, n) => {
      const jaw = this.jaws[fang.jaw]!, radius = this.on(fang.jaw, fang.u, at, inward)
      const out = pose.fang[fang.jaw]!
      at.addScaledVector(inward, radius * 0.7 + out * 0.55)
      // Upper and lower rows sit at different depths, so they pass each other as the mouth shuts.
      at.z += (jaw.upper ? -0.14 : 0.2) + (fang.principal ? 0 : (jaw.upper ? -0.06 : 0.06))
      const row = Math.min(RINGS, Math.round(fang.u * RINGS))
      direction.copy(inward).addScaledVector(jaw.body.tangents[row]!, 0.14 + (hollowkingHash(n, 663) - 0.5) * 0.2).normalize()
      const length = fang.length * (1 + out * 0.7)
      this.place(this.fangMesh, n, at, direction, length, fang.length * (0.86 + hollowkingHash(n, 664) * 0.28))
    })
    this.fangMesh.instanceMatrix.needsUpdate = true
  }

  /** The fang's root and tip, for checking that the rows never pass through each other. */
  fangSegment(n: number, base: Three.Vector3, tip: Three.Vector3) {
    this.fangMesh.getMatrixAt(n, this.m.matrix)
    base.set(0, 0, 0).applyMatrix4(this.m.matrix)
    tip.set(0, 1, 0).applyMatrix4(this.m.matrix)
    return { upper: this.jaws[this.fangs[n]!.jaw]!.upper, principal: this.fangs[n]!.principal }
  }
  get fangCount() { return this.fangs.length }

  private buildAnchors() {
    const T = this.library.THREE
    const parts: Three.BufferGeometry[] = []
    for (const side of [1, -1]) {
      for (const [x, y, z, radius, seed] of [[6.45, 0.35, -0.65, 1.45, 71], [5.95, 0.15, 0.75, 1.1, 73], [6.9, 0.1, 0.4, 0.9, 79]] as const) {
        const knot = hollowkingKnot(T, radius, seed + side, 4, 0.6, 2.2)
        knot.scale(1, 1.05, 0.95); knot.translate(x * side, y, z)
        parts.push(knot)
      }
      // Great roots gripping the ground, outward from each anchor.
      for (let i = 0; i < 6; i++) {
        // Fanned across the outer side, away from the pit.
        const heading = side * Math.PI / 2 + (i - 2.5) * 0.55, length = 2.8 + hollowkingHash(i, 671 + side) * 3
        const at = (k: number, turn: number, lift: number): [number, number, number] => {
          const x = 6.3 * side + Math.sin(heading + turn) * length * k, z = Math.cos(heading + turn) * length * k
          return [x, rootmawGroundHeight(x, z) + lift, z]
        }
        const path = hollowkingCurve(T, [[6.3 * side, 1.5, 0], at(0.25, 0.12, 0.6), at(0.55, -0.16, 0.15), at(0.8, 0.1, 0.28), at(1, -0.06, -0.15)])
        const thick = (t: number) => 0.6 * Math.pow(1 - t, 0.9) + 0.03
        parts.push(hollowkingTube(T, {
          path, segments: 30, sides: 12, front: [0, 1, 0], capEnd: true, tile: 1.6,
          radius: (t, angle) => thick(t) * (1 + 0.34 * hollowkingBarkRelief(angle, t * 8, thick(t), 75 + i)),
          color: (t, angle, p) => hollowkingBarkColor(hollowkingBarkRelief(angle, t * 8, thick(t), 75 + i), p, 0.8, 75 + i),
        }))
      }
    }
    this.mesh(this.own(hollowkingMerge(T, parts)), this.surfaces.bark, 'rootmaw-anchors', this.root)
  }

  private buildPit() {
    const T = this.library.THREE
    // The basin: a lip, then walls falling into the dark.
    const profile: readonly [number, number][] = [[4.75, 0.02], [4.25, 0.16], [3.85, -0.05], [3.45, -0.6], [3, -1.5], [2.3, -2.4], [1.3, -3], [0.02, -3.15]]
    const sides = 72, row = sides + 1
    const position: number[] = [], uv: number[] = [], color: number[] = [], index: number[] = []
    profile.forEach(([r, y], i) => {
      for (let j = 0; j <= sides; j++) {
        const a = (j % sides) / sides * Math.PI * 2
        const jag = 1 + (hollowkingNoise(Math.cos(a) * 3 + 31, Math.sin(a) * 3, i * 0.7) - 0.5) * 0.2
        const x = Math.sin(a) * r * jag, z = ROOTMAW_PIT.z + Math.cos(a) * r * jag
        position.push(x, y + (hollowkingNoise(x * 1.4, z * 1.4) - 0.5) * 0.24, z)
        uv.push(j / sides * 8, r / 1.9 - y / 1.9)
        const k = hollowkingClamp(1 + y * 0.34, 0.06, 1)
        color.push(k, k * 0.72, k * 0.62)
      }
    })
    for (let i = 0; i < profile.length - 1; i++) for (let j = 0; j < sides; j++) {
      const a = i * row + j
      index.push(a, a + 1, a + row, a + 1, a + row + 1, a + row)
    }
    const basin = new T.BufferGeometry()
    basin.setAttribute('position', new T.Float32BufferAttribute(position, 3))
    basin.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    basin.setAttribute('color', new T.Float32BufferAttribute(color, 3))
    basin.setIndex(index)
    basin.computeVertexNormals()
    this.mesh(this.own(basin), this.pit, 'rootmaw-pit', this.root).castShadow = false

    // Broken earth and small thorns round the lip, and roots hanging into the drop.
    const rim: Three.BufferGeometry[] = []
    for (let i = 0; i < 30; i++) {
      const a = i / 30 * Math.PI * 2 + hollowkingHash(i, 681) * 0.2, r = 4.15 + hollowkingHash(i, 682) * 0.6
      const x = Math.sin(a) * r, z = ROOTMAW_PIT.z + Math.cos(a) * r, size = 0.16 + hollowkingHash(i, 683) * 0.3
      const stone = hollowkingKnot(T, size, 83 + i, 2, 0.5, 1.2)
      stone.scale(1.4, 0.65, 1); stone.translate(x, 0.04, z)
      rim.push(stone)
      if (i % 2) {
        const spike = hollowkingSpike(T, 0.35 + hollowkingHash(i, 684) * 0.6, 0.085, [-Math.sin(a) * 0.45, 1, -Math.cos(a) * 0.45], [-Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2], [0.5, 0.35, 0.25], [1.4, 1, 0.7], i, 7)
        spike.translate(x * 0.97, 0.02, z)
        rim.push(spike)
      }
      if (i % 3 === 0) {
        const path = hollowkingCurve(T, [[x * 1.1, 0.05, ROOTMAW_PIT.z + Math.cos(a) * r * 1.1], [x * 0.85, 0.18, ROOTMAW_PIT.z + Math.cos(a) * r * 0.85], [x * 0.68, -1.1, ROOTMAW_PIT.z + Math.cos(a) * r * 0.66], [x * 0.55, -2.4, ROOTMAW_PIT.z + Math.cos(a) * r * 0.5]])
        rim.push(hollowkingTube(T, { path, segments: 20, sides: 8, capEnd: true, tile: 1.2, radius: t => 0.2 * (1 - t) + 0.03, color: () => [0.75, 0.62, 0.5] }))
      }
    }
    this.mesh(this.own(hollowkingMerge(T, rim)), this.surfaces.bark, 'rootmaw-rim', this.root)

    // Coals at the bottom.
    const coals = hollowkingMerge(T, Array.from({ length: 60 }, (_, i) => {
      const a = hollowkingHash(i, 691) * Math.PI * 2, r = Math.sqrt(hollowkingHash(i, 692)) * 2.3
      const coal = new T.IcosahedronGeometry(0.03 + hollowkingHash(i, 693) * 0.09, 0)
      coal.translate(Math.sin(a) * r, -3.02 + r * r * 0.11, ROOTMAW_PIT.z + Math.cos(a) * r)
      return coal
    }))
    this.mesh(this.own(coals), this.ember, 'rootmaw-coals', this.root).castShadow = false
  }

  private buildTendrils() {
    const T = this.library.THREE
    for (let n = 0; n < ROOTMAW_TENDRILS; n++) {
      const side = (n % 2 ? -1 : 1) as 1 | -1, k = Math.floor(n / 2)
      const radius = 0.25 - k * 0.018
      const sweep = new RootmawSweep(T, {
        rings: 26, sides: 9, length: 6, tile: 1.4,
        radius: (t, a) => (radius * Math.pow(1 - t, 0.8) + 0.015) * (1 + 0.4 * hollowkingBarkRelief(a, t * 9, 0.4, 97 + n) + 0.18 * Math.sin(t * 23 + n)),
        color: (t, a) => { const s = 0.7 + 0.55 * (hollowkingBarkRelief(a, t * 9, 0.4, 97 + n) + 0.5); return [s, s * 0.95, s * 0.86] },
      })
      this.mesh(this.own(sweep.geometry), this.surfaces.bark, `rootmaw-tendril-${n}`, this.root)
      this.tendrils.push({ sweep, side, x: 6.9 + k * 0.62, z: -3.4 + k * 1.25, height: 2.6 + hollowkingHash(n, 695) * 3.6, k })
    }
  }

  private layTendrils(pose: RootmawPose, time: number) {
    for (const tendril of this.tendrils) {
      const { side, x, z, height, k, sweep } = tendril
      const bend = pose.bend[side > 0 ? 0 : 1]!, ground = rootmawGroundHeight(x * side, z)
      sweep.lay((t, out) => {
        const sway = Math.sin(time * (0.55 + k * 0.06) + k * 1.9 + side) * 0.18 * t
        out.set(
          x * side + side * (Math.sin(t * 2.7 + k) * 0.55 * t - bend * t * t * 3.4 + sway),
          ground - 0.3 + height * Math.sin(t * 1.95) * (1 - Math.abs(bend) * 0.18 * t),
          z + Math.sin(t * 3.4 + k * 2) * 0.45 * t + t * 0.5 + sway * 0.6,
        )
      })
    }
  }

  private buildSpots() {
    // Banks of thorns, listed from the back toward the camera: that is the order they rise in.
    const banks: readonly [number, number, number, number, number][] = [
      // x from, x to, z, depth, both sides only
      [4.9, 9.2, -4.6, 1.6, 1], [7, 10, 1.2, 1.8, 1], [2.1, 6.6, 4.9, 1.1, 1], [0, 7, 7.7, 1.3, 0],
    ]
    banks.forEach(([from, to, z, depth, sides], bank) => {
      for (let i = 0; i < BANK_SPOTS; i++) {
        const n = bank * BANK_SPOTS + i
        const x = sides ? (i % 2 ? -1 : 1) * (from + (to - from) * (Math.floor(i / 2) + hollowkingHash(n, 701)) / Math.ceil(BANK_SPOTS / 2)) : -to + (to * 2) * (i + hollowkingHash(n, 701) * 0.8) / BANK_SPOTS
        const at = z + (hollowkingHash(n, 702) - 0.5) * depth
        this.spots.push({ x, z: at, y: rootmawGroundHeight(x, at), size: 0.6 + hollowkingHash(n, 703) * 0.55, turn: hollowkingHash(n, 704) * Math.PI * 2, bank })
      }
    })
  }

  private layThorns(pose: RootmawPose) {
    const { euler, q, matrix, scale, a: at } = this.m
    this.spots.forEach((spot, n) => {
      const up = ROOTMAW_BANK_REST + (1 - ROOTMAW_BANK_REST) * pose.banks[spot.bank]!
      const length = pose.thornHeight * spot.size
      // A thorn slides up out of the soil; it never stretches.
      at.set(spot.x, spot.y - length * (1 - up) - 0.05, spot.z)
      euler.set((hollowkingHash(n, 705) - 0.5) * 0.45, spot.turn, (hollowkingHash(n, 706) - 0.5) * 0.45)
      matrix.compose(at, q.setFromEuler(euler), scale.set(spot.size * 1.15, length, spot.size * 1.15))
      this.thorns.setMatrixAt(n, matrix)
    })
    this.thorns.instanceMatrix.needsUpdate = true
  }

  private layDebris(pose: RootmawPose) {
    const { euler, q, matrix, scale, a: at } = this.m
    for (let b = 0; b < ROOTMAW_DEBRIS_BURSTS; b++) {
      const burst = pose.debris[b]
      for (let i = 0; i < ROOTMAW_DEBRIS_PIECES; i++) {
        const n = b * ROOTMAW_DEBRIS_PIECES + i
        if (!burst || i >= burst.count || burst.age >= 1.2) {
          matrix.compose(at.set(0, -8, 0), q.identity(), scale.setScalar(0)); this.debris.setMatrixAt(n, matrix); continue
        }
        const seed = n + burst.seed * 97, a = hollowkingHash(seed, 711) * Math.PI * 2, speed = 1 + hollowkingHash(seed, 712) * 3.2, t = burst.age
        const x = burst.x + Math.sin(a) * speed * t, z = burst.z + Math.abs(Math.cos(a)) * speed * t * 0.7
        const y = Math.max(rootmawGroundHeight(x, z) + 0.05, burst.y + (1 + hollowkingHash(seed, 713) * 3) * t - 7 * t * t)
        euler.set(t * (3 + hollowkingHash(seed, 714) * 9), a, t * (2 + hollowkingHash(seed, 715) * 7))
        matrix.compose(at.set(x, y, z), q.setFromEuler(euler), scale.setScalar((0.4 + hollowkingHash(seed, 716) * 1.1) * (1 - hollowkingClamp((t - 0.8) / 0.4))))
        this.debris.setMatrixAt(n, matrix)
      }
    }
    this.debris.instanceMatrix.needsUpdate = true
  }

  pose(pose: RootmawPose, time: number, colors: { sap: Three.Color; wood: Three.Color; bark: Three.Color; char: Three.Color }) {
    let moved = false
    for (let j = 0; j < ROOTMAW_JAWS; j++) moved = this.layJaw(j, pose.closure[j]!) || moved
    this.layFangs(pose)
    this.mouth.position.set(0, -pose.sink, 0)
    this.layTendrils(pose, time)
    this.layThorns(pose)
    this.layDebris(pose)
    this.layEmbers(pose, time)
    this.emberDust.color.copy(colors.sap).multiplyScalar(1.6 + pose.glow * 2)

    this.jaw.color.copy(colors.bark).multiplyScalar(this.jaw.map ? 30 : 4)
    this.jaw.emissive.copy(colors.sap).multiplyScalar(pose.sap * 0.34)
    this.sap.emissive.copy(colors.sap)
    this.flow.uFlow.value = pose.sap * 1.15
    this.flow.uWave.value.forEach((wave, i) => wave.set(pose.waves[i * 2]!, pose.waves[i * 2 + 1]!))
    this.pit.color.copy(colors.char).multiplyScalar(this.pit.map ? 14 : 4)
    this.pit.emissive.copy(colors.sap).multiplyScalar(0.04 + pose.glow * 0.22)
    this.ember.color.copy(colors.sap).multiplyScalar(0.35 + pose.glow * 2.6)
    return moved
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
    this.fangMesh.dispose(); this.thorns.dispose(); this.debris.dispose()
    this.geometries.forEach(g => g.dispose())
    this.materials.forEach(m => m.dispose())
    this.textures.forEach(t => t.dispose())
    this.root.removeFromParent()
  }
}
