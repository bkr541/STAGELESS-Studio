import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { ThunderGodBuilder, type ThunderGodMerge } from './ThunderGodBuilder'
import {
  TG_HAMMER_HOME, TG_PILLARS, TG_PILLAR_LAYOUT, TG_RING_SEGMENTS, type ThunderGodVec,
} from './ThunderGodDomain'
import { buildThunderGodHammer } from './ThunderGodHammer'
import { ThunderGodBolt, type ThunderGodBoltSpec } from './ThunderGodLightning'
import { createThunderGodSurface, type ThunderGodSurfaceKind, type ThunderGodSurfaceMaps } from './ThunderGodMaterials'
import type { ThunderGodPerformance } from './ThunderGodPerformance'

const TAU = Math.PI * 2
const HAMMER_ROLL = -0.105, HAMMER_YAW = 0.1, HAMMER_PITCH = 0.025

const seeded = (seed: number) => () => {
  let t = (seed = (seed + 0x6d2b79f5) | 0)
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const hash = (a: number, b: number) => seeded(a * 7919 + b * 104729 + 3)()

/** Colors of each stone relative to the Stone palette color. */
const STONES = { basalt: 0.8, slate: 1, obsidian: 0.58, floor: 0.74, cliff: 0.46, skyrock: 0.34 } as const
type StoneName = keyof typeof STONES

/**
 * The storm sanctuary in native Y-up: a paved court in a basin of crags, a three-step altar, six monoliths with energy channels and the
 * floating hammer. Permanent structure is merged by material; light families are instances or their own materials, and every lightning
 * channel is pre-forked, so a frame only changes transforms, colors and visibility.
 */
export class ThunderGodScene {
  readonly root: Three.Group
  private readonly materials = new Set<Three.Material>()
  private readonly geometries = new Set<Three.BufferGeometry>()
  private readonly textures: Three.Texture[] = []
  private readonly instanced: Three.InstancedMesh[] = []
  private readonly stones: Record<StoneName, Three.MeshStandardMaterial>
  private readonly metals: Record<'steel' | 'edge' | 'dark' | 'black' | 'trim' | 'steeltrim' | 'bronze' | 'wrap' | 'leather' | 'groove', Three.MeshStandardMaterial>
  private readonly lobes: { glow: Three.MeshBasicMaterial; core: Three.MeshBasicMaterial }[]
  private readonly circuit: Three.MeshBasicMaterial
  private readonly channels: Three.InstancedMesh
  private readonly channelSpots: { pillar: number; position: Three.Vector3; turn: Three.Quaternion; height: number }[] = []
  private readonly ring: Three.InstancedMesh
  private readonly hammer: Three.Group
  private readonly arcs: ThunderGodBolt[] = []
  private readonly arcStarts: Three.Vector3[] = []
  private readonly skyArcs: ThunderGodBolt[] = []
  private readonly skyStarts: Three.Vector3[] = []
  private readonly altarArcs: ThunderGodBolt[] = []
  private readonly altarStarts: Three.Vector3[] = []
  private readonly headArcs: ThunderGodBolt[] = []
  private readonly fills: { light: Three.Light; base: number }[] = []
  private readonly key: Three.DirectionalLight
  private readonly flashLight: Three.DirectionalLight
  private readonly pillarLights: Three.PointLight[] = []
  private readonly altarLight: Three.PointLight
  private readonly hammerLight: Three.PointLight
  private readonly dome: Three.MeshBasicMaterial
  private readonly flashes: Three.SpriteMaterial[] = []
  private readonly fog: Three.FogExp2
  private fogScene: Three.Scene | null = null
  private previousFog: Three.Scene['fog'] = null
  private readonly dummy: Three.Object3D
  private readonly color: Three.Color
  private readonly white: Three.Color
  private readonly dim: Three.Color
  private readonly energy: Three.Color
  private readonly lightning: Three.Color
  private readonly shift: Three.Vector3
  private readonly point: Three.Vector3
  private readonly up: Three.Vector3
  private disposed = false

  constructor(private readonly library: Cinema2ThreeLibrary, merge: ThunderGodMerge, parent: Three.Object3D) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'thunder-god-world'; parent.add(this.root)
    this.dummy = new T.Object3D()
    this.color = new T.Color(); this.white = new T.Color(1, 1, 1); this.dim = new T.Color(); this.energy = new T.Color(); this.lightning = new T.Color()
    this.shift = new T.Vector3(); this.point = new T.Vector3(); this.up = new T.Vector3(0, 1, 0)
    this.fog = new T.FogExp2(0x0a1220, 0.018)

    // ── Surfaces ────────────────────────────────────────────────────────────
    const maps = Object.fromEntries((['stone', 'metal', 'leather'] as ThunderGodSurfaceKind[]).map(kind => {
      const made = createThunderGodSurface(library, kind); this.textures.push(made.map, made.normalMap, made.roughnessMap); return [kind, made]
    })) as Record<ThunderGodSurfaceKind, ThunderGodSurfaceMaps>
    const surface = (name: string, kind: ThunderGodSurfaceKind, metalness: number, roughness: number, uv: number, normal = 1) => {
      const m = new T.MeshStandardMaterial({
        metalness, roughness, map: maps[kind].map, normalMap: maps[kind].normalMap, roughnessMap: maps[kind].roughnessMap,
      })
      m.name = name; m.userData.uv = uv; m.normalScale.set(normal, normal)
      this.materials.add(m); return m
    }
    this.stones = {
      basalt: surface('basalt', 'stone', 0, 0.9, 0.42), slate: surface('slate', 'stone', 0, 0.84, 0.46),
      obsidian: surface('obsidian', 'stone', 0.06, 0.7, 0.42, 0.8), floor: surface('court paving', 'stone', 0, 0.82, 0.38),
      cliff: surface('near crag', 'stone', 0, 0.95, 0.3, 0.9), skyrock: surface('distant crag', 'stone', 0, 0.98, 0.16, 0.8),
    }
    this.metals = {
      steel: surface('hammer steel', 'metal', 0.9, 0.5, 0.55), edge: surface('polished edge', 'metal', 0.95, 0.34, 0.8),
      dark: surface('dark inlay', 'metal', 0.85, 0.6, 0.7), black: surface('blackened iron', 'metal', 0.45, 0.68, 1),
      trim: surface('bronze trim', 'metal', 0.78, 0.5, 1.1), steeltrim: surface('pillar steel', 'metal', 0.85, 0.42, 1),
      bronze: surface('bronze stitching', 'metal', 0.8, 0.52, 1.4), wrap: surface('grip cord', 'leather', 0.12, 0.62, 2.4),
      leather: surface('grip leather', 'leather', 0, 0.78, 1.8),
      groove: surface('channel groove', 'metal', 0.3, 0.45, 1),
    }
    const lamp = (name: string) => { const m = new T.MeshBasicMaterial({ color: 0xffffff }); m.name = name; m.userData.uv = 1; this.materials.add(m); return m }
    this.lobes = [0, 1, 2].map(i => ({ glow: lamp(`knot lobe ${i}`), core: lamp(`knot filament ${i}`) }))
    this.circuit = lamp('face circuit')
    const s = this.stones, m = this.metals
    const uvScale = (material: Three.Material) => (material.userData.uv as number | undefined) ?? 1
    const court = new ThunderGodBuilder(library, merge, this.geometries, uvScale)
    const wild = new ThunderGodBuilder(library, merge, this.geometries, uvScale)

    // ── Basin and crags ─────────────────────────────────────────────────────
    const random = seeded(9123)
    const between = (a: number, b: number) => a + (b - a) * random()
    const ground = (() => {
      const n = 81, positions: number[] = [], indices: number[] = []
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const x = -62 + 124 * i / (n - 1), z = -62 + 124 * j / (n - 1), r = Math.hypot(x, z), fade = Math.min(1, Math.max(0, (r - 8) / 5))
        positions.push(x, -0.52 + fade * (0.48 * Math.sin(x * 0.43) * Math.cos(z * 0.27) + 0.24 * Math.sin(x * 0.82 + z * 0.46) + 0.12 * between(-1, 1)), z)
      }
      for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; indices.push(a, a + n, a + 1, a + 1, a + n, a + n + 1) }
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(positions, 3)); g.setIndex(indices)
      const flat = g.toNonIndexed(); g.dispose(); flat.computeVertexNormals()
      return flat
    })()
    wild.add(s.basalt, ground)

    /** A layered, fractured column of rock with weathered ledges. */
    const crag = (size: ThunderGodVec, seed: number, around: number, rings: number) => {
      const r = seeded(seed), gauss = () => (r() + r() + r() - 1.5) * 1.15
      const phase = [r() * TAU, r() * TAU, r() * TAU, r() * TAU], bend = [(r() - 0.5) * 0.5, (r() - 0.5) * 0.5]
      const positions: number[] = [], indices: number[] = []
      for (let k = 0; k < rings; k++) {
        const t = k / (rings - 1), ledge = 1 + 0.12 * Math.sin(t * 36.8) + 0.05 * gauss()
        const radius = Math.max(0.05, (1 - 0.96 * t) ** 0.79 * ledge)
        for (let j = 0; j < around; j++) {
          const a = j / around * TAU
          const q = radius * (1 + 0.16 * Math.sin(3 * a + phase[0]!) + 0.12 * Math.sin(5 * a + phase[1]!) + 0.075 * Math.sin(11 * a + phase[3]! + t * 7) + 0.055 * gauss())
          const rise = k === 0 || k === rings - 1 ? 0 : 0.038 * Math.sin(a * 3 + phase[2]! + t * 7.2) + 0.014 * gauss()
          positions.push((q * Math.cos(a) + bend[0]! * t) * size[0], (t + rise) * size[1], (q * Math.sin(a) + bend[1]! * t) * size[2])
        }
      }
      for (let k = 0; k < rings - 1; k++) for (let j = 0; j < around; j++) {
        const a = k * around + j, b = k * around + (j + 1) % around
        indices.push(a, b + around, b, a, a + around, b + around)
      }
      const top = (rings - 1) * around
      for (let j = 1; j + 1 < around; j++) indices.push(top, top + j + 1, top + j)
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(positions, 3)); g.setIndex(indices)
      const flat = g.toNonIndexed(); g.dispose(); flat.computeVertexNormals()
      return flat
    }
    for (let i = 0; i < 34; i++) {
      const a = TAU * i / 34 + between(-0.07, 0.07), r = between(22, 34), h = between(8, 17)
      wild.add(s.skyrock, crag([between(4, 7), h, between(4, 7)], i + 100, 30, 22), [r * Math.cos(a), -0.8, r * Math.sin(a)])
    }
    for (let i = 0; i < 39; i++) {
      const a = TAU * i / 39 + between(-0.045, 0.045), r = between(15.8, 21), h = between(2.8, 7.8)
      wild.add(i % 3 ? s.cliff : s.skyrock, crag([between(1.6, 3.6), h, between(1.6, 3.7)], i + 200, 34, 24), [r * Math.cos(a), -0.8, r * Math.sin(a)])
    }
    for (let i = 0; i < 54; i++) {
      const a = between(0, TAU), r = between(9.7, 15.5), h = between(0.25, 1.3), wide = h * between(0.7, 1.4)
      const rock = new T.IcosahedronGeometry(1, 2), p = rock.getAttribute('position')
      for (let v = 0; v < p.count; v++) {
        const x = p.getX(v), y = p.getY(v), z = p.getZ(v)
        // Shared corners hash alike, so the displaced rock stays closed.
        const bump = 0.72 + 0.56 * hash(Math.round(x * 97) + Math.round(z * 31) * 211, Math.round(y * 89) + i * 977)
        p.setXYZ(v, x * bump * wide, y * bump * h * 0.7, z * bump * h)
      }
      rock.computeVertexNormals()
      wild.add(i % 2 ? s.basalt : s.slate, rock, [r * Math.cos(a), -0.28, r * Math.sin(a)], new T.Quaternion().setFromAxisAngle(this.up, between(0, TAU)))
    }

    // ── Court and altar ─────────────────────────────────────────────────────
    const lathe = (profile: readonly (readonly [number, number])[], segments = 128) => {
      const g = new T.LatheGeometry(profile.map(([r, y]) => new T.Vector2(r, y)), segments)
      const flat = g.toNonIndexed(); g.dispose(); flat.computeVertexNormals()
      return flat
    }
    /** An annular paving slab between two radii and two bearings (x = cos, z = sin). */
    const wedge = (material: Three.Material, r0: number, r1: number, a0: number, a1: number, top: number, height: number) => {
      const shape = new T.Shape()
      shape.absarc(0, 0, r1, -a1, -a0, false)
      shape.absarc(0, 0, r0, -a0, -a1, true)
      shape.closePath()
      const g = new T.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 8 }).rotateX(-Math.PI / 2)
      court.add(material, g, [0, top - height, 0])
    }
    court.add(s.obsidian, lathe([[8.5, -0.48], [8.5, -0.18], [8.38, -0.06], [0.002, -0.06]]))
    const slab = TAU / 32
    for (let j = 0; j < 32; j++) {
      const a = j * slab
      wedge(j % 4 ? s.floor : s.slate, 5.85, 8.3, a + 0.009, a + slab - 0.009, -0.015, 0.13)
      wedge(m.trim, 5.83, 5.91, a + 0.012, a + slab - 0.012, 0.005, 0.032)
      wedge(m.trim, 8.18, 8.24, a + 0.008, a + slab - 0.008, 0.008, 0.025)
    }
    for (const [index, [r, y, h]] of ([[5.65, 0.39, 0.43], [4.75, 0.93, 0.54], [3.55, 1.44, 0.51]] as const).entries()) {
      const bottom = y - h
      court.add(s.obsidian, lathe([[r - 0.04, bottom], [r, bottom + 0.055], [r, y - 0.095], [r - 0.105, y - 0.015], [r - 0.17, y], [0.002, y]]))
      court.ring(m.trim, [0, y - 0.085, 0], r - 0.018, 0.028)
      court.ring(m.steeltrim, [0, bottom + 0.075, 0], r - 0.015, 0.016)
      for (let j = 0; j < 32; j++) {
        const a = j * slab, inner = [4.78, 3.59, 0.05][index]!
        wedge(j % 5 ? s.slate : s.floor, inner, r - 0.17, a + 0.006, a + slab - 0.006, y + 0.012, 0.025)
        if (index < 2) {
          const turn = new T.Quaternion().setFromAxisAngle(this.up, -a)
          const x = Math.cos(a) * (r - 0.43), z = Math.sin(a) * (r - 0.43)
          court.box(m.trim, 0.34, 0.095, 0.15, [x, y + 0.055, z], 0.025, turn)
          court.box(m.black, 0.18, 0.012, 0.06, [x, y + 0.105, z], 0.004, turn)
        }
      }
    }
    court.ring(m.black, [0, 1.475, 0], 3.24, 0.078)
    court.ring(m.trim, [0, 1.486, 0], 3.1, 0.024)
    court.ring(m.trim, [0, 1.486, 0], 3.38, 0.019)
    /** The three interlaced ellipses of the sanctuary glyph, in a horizontal or upright plane. */
    const glyph = (radius: number, place: (x: number, y: number) => ThunderGodVec) => [0, 1, 2].map(lobe => {
      const a = lobe * TAU / 3 + Math.PI / 2
      return Array.from({ length: 48 }, (_, i) => {
        const t = i / 48 * TAU, u = radius * (0.38 + 0.66 * Math.cos(t)), v = radius * 0.4 * Math.sin(t)
        return place(u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a))
      })
    })
    for (const [radius, material, y] of [[2, m.trim, 1.49], [1.82, m.dark, 1.535]] as const) {
      // The upper stroke reads toward the reference camera.
      for (const path of glyph(radius, (x, z) => [x, y, -z])) court.add(material, court.tubeGeometry(path, radius * 0.045, 8, true))
    }

    // ── Monoliths ───────────────────────────────────────────────────────────
    for (const pillar of TG_PILLAR_LAYOUT) {
      const turn = new T.Quaternion().setFromAxisAngle(this.up, Math.PI / 2 - pillar.angle), h = pillar.height
      const at = (x: number, y: number, z: number): [number, number, number] => {
        this.point.set(x, y, z).applyQuaternion(turn)
        return [this.point.x + pillar.x, this.point.y, this.point.z + pillar.z]
      }
      const box = (material: Three.Material, w: number, height: number, d: number, x: number, y: number, z: number, bevel: number) =>
        court.box(material, w, height, d, at(x, y, z), bevel, turn)
      box(s.obsidian, 1.67, 0.39, 1.6, 0, 0.2, 0, 0.16)
      box(m.trim, 1.44, 0.19, 1.38, 0, 0.46, 0, 0.065)
      box(s.slate, 1.3, 0.34, 1.3, 0, 0.7, 0, 0.1)
      box(s.basalt, 1.04, h - 0.8, 1.05, 0, (h + 0.8) / 2, 0, 0.1)
      for (const face of [-1, 1]) {
        const z = 0.535 * face
        box(m.black, 0.73, h - 1.6, 0.06, 0, h * 0.53, z, 0.025)
        for (const x of [-0.43, 0.43]) box(m.steeltrim, 0.075, h - 1.23, 0.075, x, h * 0.52, z, 0.02)
        box(m.steeltrim, 0.19, h * 0.54, 0.075, 0, h * 0.48, z + face * 0.045, 0.028)
        box(m.groove, 0.11, h * 0.53, 0.03, 0, h * 0.48, z + face * 0.084, 0.01)
        for (const path of glyph(0.24, (x, y) => at(x, h - 0.93 + y, z + face * 0.05))) court.add(m.trim, court.tubeGeometry(path, 0.013, 6, true))
        for (const y of [0.91, 1.1, h - 0.54]) box(m.trim, 0.64, 0.055, 0.08, 0, y, z + face * 0.05, 0.012)
        const bottom = at(0, h * 0.22, z + face * 0.102)
        this.channelSpots.push({ pillar: pillar.index, position: new T.Vector3(...bottom), turn: turn.clone(), height: h * 0.52 })
      }
      for (const [y, side, height, material] of [
        [h - 0.23, 1.2, 0.27, s.slate], [h, 1.5, 0.26, s.obsidian], [h + 0.17, 1.32, 0.08, m.trim], [h + 0.39, 1.18, 0.38, s.slate], [h + 0.62, 0.83, 0.13, m.steeltrim],
      ] as const) box(material, side, height, side, 0, y, 0, 0.06)
    }
    court.build(this.root, true)
    wild.build(this.root, false)

    // ── Lit families ────────────────────────────────────────────────────────
    const lit = lamp('energy lamp')
    const instances = (geometry: Three.BufferGeometry, count: number) => {
      this.geometries.add(geometry)
      const mesh = new T.InstancedMesh(geometry, lit, count)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.frustumCulled = false
      for (let i = 0; i < count; i++) mesh.setColorAt(i, this.white)
      this.instanced.push(mesh); this.root.add(mesh)
      return mesh
    }
    this.channels = instances(new T.BoxGeometry(0.085, 1, 0.035).translate(0, 0.5, 0), this.channelSpots.length)
    const segment = TAU / TG_RING_SEGMENTS
    this.ring = instances(new T.TorusGeometry(3.24, 0.06, 8, 8, segment + 0.001).rotateX(Math.PI / 2), TG_RING_SEGMENTS)
    for (let i = 0; i < TG_RING_SEGMENTS; i++) {
      this.dummy.position.set(0, 1.53, 0); this.dummy.rotation.set(0, -(Math.PI / 2 + i * segment - segment / 2), 0); this.dummy.updateMatrix()
      this.ring.setMatrixAt(i, this.dummy.matrix)
    }

    // ── Hammer ──────────────────────────────────────────────────────────────
    const forge = new ThunderGodBuilder(library, merge, this.geometries, uvScale)
    this.hammer = buildThunderGodHammer(library, forge, {
      steel: m.steel, edge: m.edge, dark: m.dark, black: m.black, leather: m.leather, wrap: m.wrap, bronze: m.bronze,
      lobes: this.lobes, circuit: this.circuit,
    })
    this.root.add(this.hammer)

    // ── Lightning ───────────────────────────────────────────────────────────
    const bolt = (spec: ThunderGodBoltSpec, holder: Three.Object3D = this.root) => {
      const made = new ThunderGodBolt(library, spec, this.materials, this.geometries)
      holder.add(made.group)
      return made
    }
    for (const pillar of TG_PILLAR_LAYOUT) {
      const front = pillar.index === 0 || pillar.index === 3, back = pillar.z < 0
      const from: ThunderGodVec = [pillar.side * (front ? 2.04 : 1.95), front ? 3.65 : back ? 3.24 : 2.75, front ? 0.3 : back ? -0.55 : 0.7]
      this.arcs.push(bolt({ from, to: pillar.capTop, amplitude: front ? 0.55 : 0.46, radius: 0.015, depth: 6, seed: 11 + pillar.index }))
      this.arcStarts.push(new T.Vector3(...from))
    }
    for (const [to, amplitude, seed] of [[[2.8, 10.4, -3.8], 0.74, 31], [[-3.4, 8.8, -2.8], 0.55, 32]] as const) {
      const from: ThunderGodVec = [0.3, 6.75, 0]
      this.skyArcs.push(bolt({ from, to, amplitude, radius: 0.015, depth: 6, seed })); this.skyStarts.push(new T.Vector3(...from))
    }
    for (const [from, to, seed] of [[[-0.78, 2.0, 0.55], [-1.72, 1.52, 1.25], 41], [[0.95, 1.95, -0.5], [1.9, 1.52, -1.1], 42]] as const) {
      this.altarArcs.push(bolt({ from, to, amplitude: 0.24, radius: 0.012, depth: 5, seed })); this.altarStarts.push(new T.Vector3(...from))
    }
    for (const [from, to, amplitude, seed] of [
      [[-1.82, 0.25, 0.58], [-0.05, 1.55, 0.26], 0.2, 51], [[1.76, -0.42, -0.26], [0.12, 1.0, -0.65], 0.25, 52],
      [[-1.72, -0.63, 0.4], [-0.6, -1.17, 0.3], 0.16, 53], [[0.1, 1.17, -0.3], [0.45, 2.8, 0.1], 0.21, 54],
    ] as const) this.headArcs.push(bolt({ from, to, amplitude, radius: 0.007, depth: 5, seed }, this.hammer))

    // ── Sky ─────────────────────────────────────────────────────────────────
    const domeGeometry = new T.SphereGeometry(78, 40, 24), domePosition = domeGeometry.getAttribute('position')
    const shades = new Float32Array(domePosition.count * 3)
    for (let i = 0; i < domePosition.count; i++) {
      const t = Math.max(0, Math.min(1, domePosition.getY(i) / 40)), shade = 1.75 - 1.4 * t
      shades.set([shade, shade, shade], i * 3)
    }
    domeGeometry.setAttribute('color', new T.BufferAttribute(shades, 3))
    this.dome = new T.MeshBasicMaterial({ side: T.BackSide, vertexColors: true, fog: false, depthWrite: false })
    this.materials.add(this.dome); this.geometries.add(domeGeometry)
    this.root.add(new T.Mesh(domeGeometry, this.dome))
    const glowSize = 64, glowData = new Uint8Array(glowSize * glowSize * 4)
    for (let y = 0; y < glowSize; y++) for (let x = 0; x < glowSize; x++) {
      const d = Math.hypot(x / (glowSize - 1) - 0.5, y / (glowSize - 1) - 0.5) * 2, level = Math.max(0, 1 - d) ** 2
      glowData.set([255, 255, 255, Math.round(level * 255)], (y * glowSize + x) * 4)
    }
    const glow = new T.DataTexture(glowData, glowSize, glowSize, T.RGBAFormat)
    glow.magFilter = glow.minFilter = T.LinearFilter; glow.needsUpdate = true
    this.textures.push(glow)
    for (const [x, y, z, width] of [[-22, 15, -42, 34], [26, 19, -36, 28], [4, 21, 46, 36]] as const) {
      const material = new T.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, opacity: 0 })
      this.materials.add(material); this.flashes.push(material)
      const sprite = new T.Sprite(material); sprite.position.set(x, y, z); sprite.scale.set(width, width * 0.55, 1); this.root.add(sprite)
    }

    // ── Lighting ────────────────────────────────────────────────────────────
    const fill = (light: Three.Light) => { this.root.add(light); this.fills.push({ light, base: light.intensity }) }
    fill(new T.HemisphereLight(0x8fb0e0, 0x0d1119, 0.5))
    const sun = (color: number, intensity: number, at: ThunderGodVec) => {
      const light = new T.DirectionalLight(color, intensity); light.position.set(...at); light.target.position.set(0, 2, 0)
      this.root.add(light.target); fill(light); return light
    }
    this.key = sun(0xc6dcff, 1.6, [-7.5, 10.8, 6.8])
    this.key.shadow.mapSize.set(1024, 1024)
    Object.assign(this.key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 32 })
    this.key.shadow.bias = -0.0005; this.key.shadow.normalBias = 0.03
    sun(0x91b8ff, 1.2, [8.6, 12, -8.6]); sun(0xffd1a0, 0.45, [10, 7, 13]); sun(0x7399d1, 1.2, [-7, 8, -11])
    this.flashLight = new T.DirectionalLight(0xbcd4ff, 0); this.flashLight.position.set(-8, 14, -30); this.root.add(this.flashLight, this.flashLight.target)
    const lantern = (at: ThunderGodVec, range: number) => {
      const light = new T.PointLight(0x639cff, 0, range, 2); light.position.set(...at); this.root.add(light); return light
    }
    for (const pillar of TG_PILLAR_LAYOUT) this.pillarLights.push(lantern([pillar.x * 0.88, 2.4, pillar.z * 0.88], 9))
    this.altarLight = lantern([0, 1.85, 0], 10)
    this.hammerLight = lantern([-0.35, 3.4, 1.85], 7)
  }

  get ready() { return !this.disposed }

  prepareRender(renderer: Three.WebGLRenderer, scene: Three.Scene) {
    if (this.fogScene !== scene) { this.fogScene = scene; this.previousFog = scene.fog }
    scene.fog = this.fog
    // The bridge only enables shadows for its own light rig; the key light here casts its own.
    renderer.shadowMap.enabled = this.key.castShadow
  }

  apply(look: ThunderGodPerformance, quality: string) {
    if (this.disposed) return
    const T = this.library.THREE, palette = look.palette, storm = look.storm, m = this.metals
    const tint = (color: Three.Color, c: readonly number[], scale = 1) => color.setRGB(c[0]!, c[1]!, c[2]!, T.SRGBColorSpace).multiplyScalar(scale)
    for (const [name, scale] of Object.entries(STONES) as [StoneName, number][]) {
      tint(this.stones[name].color, palette.stone, scale * 1.02)
      if (name === 'skyrock' || name === 'cliff') this.stones[name].color.lerp(tint(this.color, palette.sky, 1.6), 0.25)
    }
    tint(m.trim.color, palette.bronze, 1.05); tint(m.bronze.color, palette.bronze, 0.8)
    m.steel.color.setHex(0x757c87); m.edge.color.setHex(0x99a0a8); m.dark.color.setHex(0x59606a); m.black.color.setHex(0x343a42)
    m.steeltrim.color.setHex(0x899aa8); m.leather.color.setHex(0x5e4535); m.wrap.color.setHex(0x6e6359)
    tint(m.groove.color, palette.energy, 0.32)

    // Unchanged from the default upward; below it Master Intensity fades every emitter to its unlit color.
    const dimmer = Math.min(1, look.intensity / 0.6), gain = 0.25 + look.intensity
    tint(this.energy, palette.energy); tint(this.lightning, palette.lightning)
    tint(this.dim, palette.energy, 0.14)
    /** Writes a lamp color for `level` into the scratch color. */
    const lamp = (level: number, hot: number, whiten: number) => {
      const l = Math.max(0, Math.min(1, level)) * dimmer
      return this.color.copy(this.dim).lerp(this.energy, Math.min(1, l * 1.4)).lerp(this.lightning, l * l * whiten).multiplyScalar(1 + l * l * hot * gain)
    }

    // Channels fill from the floor up.
    this.channelSpots.forEach((spot, i) => {
      const fill = Math.max(0.02, Math.min(1, storm.fill[spot.pillar]!))
      this.dummy.position.copy(spot.position); this.dummy.quaternion.copy(spot.turn); this.dummy.scale.set(1, spot.height * fill, 1); this.dummy.updateMatrix()
      this.channels.setMatrixAt(i, this.dummy.matrix)
      this.channels.setColorAt(i, lamp(storm.pillar[spot.pillar]! * look.channels, 0.9, 0.22))
    })
    let ringSum = 0
    for (let i = 0; i < TG_RING_SEGMENTS; i++) { ringSum += storm.ring[i]!; this.ring.setColorAt(i, lamp(storm.ring[i]! * look.channels, 0.75, 0.18)) }
    for (let lobe = 0; lobe < 3; lobe++) {
      const level = storm.lobes[lobe]!
      this.lobes[lobe]!.glow.color.copy(lamp(level, 1.1, 0.15))
      this.lobes[lobe]!.core.color.copy(lamp(0.25 + level * 0.75, 1.9, 0.75))
    }
    this.circuit.color.copy(lamp(storm.circuit, 1, 0.2))

    // Hammer pose.
    const turn = look.turn, lift = storm.hammerLift
    this.hammer.position.set(TG_HAMMER_HOME[0], TG_HAMMER_HOME[1] + lift, TG_HAMMER_HOME[2])
    this.hammer.rotation.set(HAMMER_PITCH, HAMMER_YAW + turn, HAMMER_ROLL)
    /** How far a point fixed to the hammer has moved from its home pose. */
    const carried = (start: Three.Vector3) => {
      this.shift.set(start.x - TG_HAMMER_HOME[0], start.y - TG_HAMMER_HOME[1], start.z - TG_HAMMER_HOME[2]).applyAxisAngle(this.up, turn)
      this.shift.x += TG_HAMMER_HOME[0] - start.x; this.shift.y += TG_HAMMER_HOME[1] + lift - start.y; this.shift.z += TG_HAMMER_HOME[2] - start.z
      return this.shift
    }

    // Lightning: each strike step picks a fork and a slightly different brightness per channel.
    const power = look.lightning * dimmer
    const strike = (bolt: ThunderGodBolt, level: number, channel: number, start: Three.Vector3 | null) => {
      const flicker = 0.72 + 0.28 * hash(look.strike, channel)
      bolt.set(level * power * flicker, (look.strike * 5 + channel * 3) % 6, start ? carried(start) : null, this.lightning, this.energy, look.intensity * look.lightning)
    }
    this.arcs.forEach((bolt, i) => strike(bolt, storm.arc[i]!, i, this.arcStarts[i]!))
    this.skyArcs.forEach((bolt, i) => strike(bolt, storm.skyArc * (i ? 0.85 : 1), 6 + i, this.skyStarts[i]!))
    this.altarArcs.forEach((bolt, i) => strike(bolt, storm.altarArc * (i ? 0.7 : 1), 8 + i, this.altarStarts[i]!))
    this.headArcs.forEach((bolt, i) => strike(bolt, storm.headArc * (hash(look.strike + 17, i) > 0.3 ? 0.8 : 0), 10 + i, null))

    // Light spill. A struck monolith is lit from its crown, a charged one from its channel.
    for (let i = 0; i < TG_PILLARS; i++) {
      const pillar = TG_PILLAR_LAYOUT[i]!, light = this.pillarLights[i]!, arc = storm.arc[i]! * power
      const crown = Math.min(1, arc)
      light.position.set(pillar.x * (0.88 - 0.12 * crown), 2.4 + (pillar.height + 0.3 - 2.4) * crown, pillar.z * (0.88 - 0.12 * crown))
      light.color.copy(this.energy).lerp(this.lightning, crown * 0.6)
      light.intensity = (storm.pillar[i]! * look.channels * 4 + arc * 16) * dimmer * gain
    }
    this.altarLight.color.copy(this.energy)
    this.altarLight.intensity = (ringSum / TG_RING_SEGMENTS * look.channels * 9 + storm.altarArc * power * 10) * dimmer * gain
    this.hammerLight.color.copy(this.energy).lerp(this.lightning, 0.3)
    this.hammerLight.position.y = 3.4 + lift
    this.hammerLight.intensity = (storm.lobes[0]! * 3 + storm.headArc * power * 4) * dimmer * gain

    for (const { light, base } of this.fills) light.intensity = base * (0.55 + 0.45 * look.engage) * (0.7 + 0.4 * look.intensity)
    const flash = Math.min(1, storm.skyFlash) * look.skyFlashes * dimmer
    this.flashLight.intensity = flash * 3.4
    this.flashes.forEach((material, i) => { tint(material.color, palette.energy); material.opacity = flash * [0.55, 0.45, 0.4][i]! })
    tint(this.dome.color, palette.sky, 0.72).multiplyScalar(1 + flash * 1.6)
    tint(this.fog.color, palette.sky, 1.45).multiplyScalar(1 + flash * 1.1)
    this.fog.density = 0.008 + look.haze * 0.058
    // The low tier drops the shadow map.
    this.key.castShadow = quality !== 'low'

    for (const mesh of this.instanced) { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true }
  }

  /** Triangles in the permanent structure and every lightning fork. */
  triangles() {
    let count = 0
    this.geometries.forEach(geometry => { count += (geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3 })
    return Math.round(count)
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    if (this.fogScene?.fog === this.fog) this.fogScene.fog = this.previousFog
    this.fogScene = null
    this.key.shadow.map?.dispose()
    this.instanced.forEach(mesh => mesh.dispose())
    this.geometries.forEach(geometry => geometry.dispose())
    this.materials.forEach(material => material.dispose())
    this.textures.forEach(texture => texture.dispose())
    this.root.removeFromParent()
  }
}
