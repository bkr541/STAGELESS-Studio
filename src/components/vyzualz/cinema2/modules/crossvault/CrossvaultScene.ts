import type * as T from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { CrossvaultBuilder, type CrossvaultMerge, type CrossvaultVec } from './CrossvaultBuilder'
import { CrossvaultEtching } from './CrossvaultEtching'
import {
  CV_APOTHEM, CV_CORE_RADIUS, CV_DOCK_Z, CV_FACES, CV_GATES, CV_RINGS, CV_RING_FIRST, CV_RING_PITCH, CV_ZONES, crossvaultPose, crossvaultRingZ, crossvaultZone,
  type CrossvaultColor, type CrossvaultInput, clamp01,
} from './CrossvaultGeometry'
import { createCrossvaultSurface, type CrossvaultSurfaceKind, type CrossvaultSurfaceMaps } from './CrossvaultMaterials'

/** What the scene reads each frame (implemented by CrossvaultPerformance). */
export interface CrossvaultRead {
  n(key: string, fallback: number, min?: number, max?: number): number
  on(key: string): boolean
  color(key: CrossvaultColor): readonly number[]
  /** Level (0..1) the arrangement score asks of a named target, already scaled by engagement. */
  level(id: string): number
  /** Strength (0..1) of the note currently held on a strut, from loaded-file melodic data. */
  held(index: number): number
}

const TAU = Math.PI * 2
const A = CV_APOTHEM
/** Width of one tunnel face. */
const FACE_W = 2 * A * Math.tan(Math.PI / 8)
const BAYS = CV_RINGS - 1
const CORE_Z = 0
/** The surface of the dock plate the logo is welded to. */
const DOCK_FACE_Z = CV_DOCK_Z - 0.01
/** Where ring fixtures mount (the trim ring's inner face, as an inset from the wall) and how far they stand off it: about 7 inches. */
const RING_FACE = 0.62
const RING_FIXTURE_DEPTH = 0.18
/** Sideways position of the two fixtures on each ring face, clear of the carriage rails in the middle. */
const RING_FIXTURE_U = 1.25
const hash = (a: number, b: number) => {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}
const smooth = (v: number) => { const x = clamp01(v); return x * x * (3 - 2 * x) }
const tri = (x: number, w: number) => Math.max(0, 1 - Math.abs(x) / w)

interface Fixture { mesh: T.InstancedMesh; index: number; family: 'hex' | 'ring' | 'deck' | 'lamp'; face: number; zone: number; z: number; depth: number; amber: boolean; phase: number }
interface Link { group: T.Group; sleeve: T.Mesh; glass: T.Mesh; rod: T.Mesh; collars: T.Mesh[]; ends: T.Mesh[] }
interface Strut { links: [Link, Link]; elbow: T.Mesh; carriage: T.Group; lamp: T.MeshBasicMaterial; face: number; core: T.Vector3; wall: T.Vector3 }
interface Plate { centroid: T.Vector3; normal: T.Vector3; sector: number; basis: T.Quaternion; size: number }
interface Gate { group: T.Group; lamp: T.MeshBasicMaterial; base: number }

/**
 * CROSSVAULT's world: an octagonal tunnel of layered, grained steel panels with hex LED banks, a faceted core whose dock carries the
 * user's etched model, and eight articulated glass-and-steel struts that join the core to sliding carriages on the tunnel walls.
 * Static architecture is merged per material with physically scaled surface coordinates; every moving or lit family is individually
 * addressable, so lighting can travel the whole depth of the tunnel.
 */
export class CrossvaultScene {
  readonly etching: CrossvaultEtching
  private readonly geometries = new Set<T.BufferGeometry>()
  private readonly materials = new Set<T.Material>()
  private readonly textures: T.Texture[] = []
  private readonly instanced: T.InstancedMesh[] = []
  private readonly fixtures: Fixture[] = []
  private readonly struts: Strut[] = []
  private readonly gates: Gate[] = []
  private readonly clamps: { mesh: T.Mesh; direction: T.Vector3 }[] = []
  private readonly plates: Plate[] = []
  private readonly plateMesh: T.InstancedMesh
  private readonly stations: T.PointLight[] = []
  private readonly zoneLevel = new Float32Array(CV_ZONES)
  private readonly zoneCount = new Float32Array(CV_ZONES)
  private coreLight!: T.PointLight
  private heroLight!: T.PointLight
  private readonly steel: T.MeshStandardMaterial
  private readonly panel: T.MeshStandardMaterial
  private readonly trim: T.MeshStandardMaterial
  private readonly hull: T.MeshStandardMaterial
  private readonly dark: T.MeshStandardMaterial
  private readonly glass: T.MeshStandardMaterial
  private readonly hexLamp: T.MeshBasicMaterial
  private readonly stripLamp: T.MeshBasicMaterial
  private readonly unitCylinder: T.BufferGeometry
  private readonly unitBox: T.BufferGeometry
  private readonly dummy: T.Object3D
  private readonly matrix: T.Matrix4
  private readonly quat: T.Quaternion
  private readonly turn: T.Quaternion
  private readonly a: T.Vector3
  private readonly b: T.Vector3
  private readonly c: T.Vector3
  private readonly d: T.Vector3
  private readonly up: T.Vector3
  private readonly color: T.Color
  private readonly amber: T.Color
  private readonly cool: T.Color
  private readonly deck: T.Color
  private disposed = false

  constructor(private readonly library: Cinema2ThreeLibrary, private readonly merge: CrossvaultMerge, readonly root: T.Object3D) {
    const { THREE } = library
    root.name = 'crossvault-procedural-tunnel'
    this.dummy = new THREE.Object3D(); this.matrix = new THREE.Matrix4(); this.quat = new THREE.Quaternion(); this.turn = new THREE.Quaternion()
    this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.c = new THREE.Vector3(); this.d = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0)
    this.color = new THREE.Color(); this.amber = new THREE.Color(); this.cool = new THREE.Color(); this.deck = new THREE.Color()

    // ── Surfaces: a material inventory, not one generic metal ───────────────
    const maps = Object.fromEntries((['steel', 'plate'] as CrossvaultSurfaceKind[]).map(kind => {
      const made = createCrossvaultSurface(library, kind); this.textures.push(made.map, made.normalMap, made.ormMap); return [kind, made]
    })) as Record<CrossvaultSurfaceKind, CrossvaultSurfaceMaps>
    const surface = (name: string, kind: CrossvaultSurfaceKind, uv: number, normal: number, metalness = 1, roughness = 1) => {
      const m = new THREE.MeshStandardMaterial({ metalness, roughness, map: maps[kind].map, normalMap: maps[kind].normalMap, roughnessMap: maps[kind].ormMap, metalnessMap: maps[kind].ormMap })
      m.name = name; m.userData.uv = uv; m.normalScale.set(normal, normal); this.materials.add(m); return m
    }
    this.steel = surface('wall-steel', 'steel', 0.85, 0.65); this.panel = surface('service-plate', 'plate', 0.5, 0.9)
    this.trim = surface('machined-trim', 'steel', 1.6, 0.5, 1, 0.8); this.hull = surface('core-hull', 'steel', 0.9, 0.6, 1, 0.85)
    this.dark = surface('blackened-hardware', 'plate', 0.9, 0.7, 0.85, 1)
    this.glass = new THREE.MeshStandardMaterial({ color: 0xaec8ff, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.3, depthWrite: false, envMapIntensity: 2.2 })
    this.glass.name = 'strut-glass'; this.materials.add(this.glass)
    const basic = (name: string) => { const m = new THREE.MeshBasicMaterial({ color: 0xffffff }); m.name = name; this.materials.add(m); return m }
    this.hexLamp = basic('hex-led'); this.stripLamp = basic('strip-led')
    this.unitCylinder = this.geometry(new THREE.CylinderGeometry(1, 1, 1, 20).translate(0, 0.5, 0))
    this.unitBox = this.geometry(new THREE.BoxGeometry(1, 1, 1))
    const uvScale = (material: T.Material) => (material.userData.uv as number | undefined) ?? 1
    const shell = new CrossvaultBuilder(library, this.merge, this.geometries, uvScale)
    const core = new CrossvaultBuilder(library, this.merge, this.geometries, uvScale)

    this.buildTunnel(shell)
    this.buildRingFixtures(shell)
    this.buildCore(core)
    shell.build(root, false); core.build(root, true)

    this.etching = new CrossvaultEtching(library, DOCK_FACE_Z)
    this.buildDock()
    this.buildStruts()
    this.buildGates()
    this.plateMesh = this.buildPlates()
    this.buildLights()
  }

  private geometry<G extends T.BufferGeometry>(g: G): G { this.geometries.add(g); return g }

  // ── Frames and helpers ────────────────────────────────────────────────────
  private faceAngle(k: number) { return k * Math.PI / 4 }
  private faceTurn(k: number) { return new this.library.THREE.Quaternion().setFromAxisAngle(new this.library.THREE.Vector3(0, 0, 1), this.faceAngle(k) - Math.PI / 2) }
  /** A point on face `k`: `u` along the face, `inset` metres in from the wall surface, `z` along the tunnel. */
  private facePoint(k: number, u: number, inset: number, z: number): CrossvaultVec {
    const a = this.faceAngle(k), r = A - inset, c = Math.cos(a), s = Math.sin(a)
    return [c * r + u * s, s * r - u * c, z]
  }
  private octagon(apothem: number) {
    const { THREE } = this.library, shape = new THREE.Shape(), r = apothem / Math.cos(Math.PI / 8)
    for (let k = 0; k < 8; k++) { const t = (k + 0.5) * Math.PI / 4; k ? shape.lineTo(Math.cos(t) * r, Math.sin(t) * r) : shape.moveTo(Math.cos(t) * r, Math.sin(t) * r) }
    shape.closePath(); return shape
  }
  private octagonRing(outer: number, inner: number, depth: number, bevel: number) {
    const { THREE } = this.library, shape = this.octagon(outer), hole = new THREE.Path(), r = inner / Math.cos(Math.PI / 8)
    for (let k = 7; k >= 0; k--) { const t = (k + 0.5) * Math.PI / 4; k === 7 ? hole.moveTo(Math.cos(t) * r, Math.sin(t) * r) : hole.lineTo(Math.cos(t) * r, Math.sin(t) * r) }
    hole.closePath(); shape.holes.push(hole)
    return new THREE.ExtrudeGeometry(shape, { depth: depth - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, -depth / 2 + bevel)
  }

  // ── The tunnel ────────────────────────────────────────────────────────────
  private buildTunnel(shell: CrossvaultBuilder) {
    const { THREE } = this.library
    const hexGeometry = this.geometry(new THREE.CylinderGeometry(0.19, 0.19, 0.05, 6))
    const hexCount = BAYS * CV_FACES * 3
    const hexes = new THREE.InstancedMesh(hexGeometry, this.hexLamp, hexCount)
    const stripCount = CV_RINGS * CV_FACES + BAYS * 8
    const strips = new THREE.InstancedMesh(this.unitBox, this.stripLamp, stripCount)
    for (const mesh of [hexes, strips]) { mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; this.instanced.push(mesh); this.root.add(mesh) }
    hexes.name = 'crossvault-hex-leds'; strips.name = 'crossvault-strip-leds'
    let hexIndex = 0, stripIndex = 0
    const hexAt = (k: number, bay: number, z: number, u: number, along: number, amber: boolean, phase: number) => {
      const p = this.facePoint(k, u, 0.12, z + along), at = this.faceTurn(k)
      this.matrix.compose(this.a.set(...p), at, this.b.set(1, 1, 1)); hexes.setMatrixAt(hexIndex, this.matrix); hexes.setColorAt(hexIndex, this.color.setRGB(1, 1, 1))
      this.fixtures.push({ mesh: hexes, index: hexIndex, family: 'hex', face: k, zone: crossvaultZone(z), z, depth: bay, amber, phase })
      hexIndex++
      // A dark bezel ring around every LED.
      shell.add(this.dark, new THREE.CylinderGeometry(0.25, 0.25, 0.06, 6), this.facePoint(k, u, 0.07, z + along), at)
    }
    const stripAt = (k: number, z: number, u: number, length: number, inset: number, thick: number, depth: number, family: 'ring' | 'deck', phase: number) => {
      this.matrix.compose(this.a.set(...this.facePoint(k, u, inset, z)), this.faceTurn(k), this.b.set(length, thick, depth)); strips.setMatrixAt(stripIndex, this.matrix); strips.setColorAt(stripIndex, this.color.setRGB(1, 1, 1))
      this.fixtures.push({ mesh: strips, index: stripIndex, family, face: k, zone: crossvaultZone(z), z, depth: phase * 0, amber: false, phase })
      stripIndex++
    }

    // Rings: heavy octagonal frames with a lit inner edge and a bracket on every face.
    for (let i = 0; i < CV_RINGS; i++) {
      const z = crossvaultRingZ(i), phase = i / (CV_RINGS - 1)
      shell.add(this.steel, this.octagonRing(A + 0.75, A - 0.5, 0.5, 0.06), [0, 0, z])
      shell.add(this.trim, this.octagonRing(A - 0.5, A - 0.62, 0.62, 0.025), [0, 0, z])
      for (let k = 0; k < CV_FACES; k++) {
        shell.box(this.trim, 1.5, 0.12, 0.14, this.facePoint(k, 0, 0.62, z + 0.28), 0.03, this.faceTurn(k))
        shell.box(this.dark, 0.5, 0.35, 0.58, this.facePoint(k, FACE_W * 0.36, 0.34, z), 0.04, this.faceTurn(k))
        shell.box(this.dark, 0.5, 0.35, 0.58, this.facePoint(k, -FACE_W * 0.36, 0.34, z), 0.04, this.faceTurn(k))
        stripAt(k, z + 0.31, 0, FACE_W * 0.7, 0.58, 0.05, 0.05, 'ring', phase)
      }
    }
    // Bays: layered wall panels, rails, vents, decks, conduits and LED banks between each pair of rings.
    for (let i = 0; i < BAYS; i++) {
      const z = (crossvaultRingZ(i) + crossvaultRingZ(i + 1)) / 2, length = CV_RING_PITCH - 0.55, near = i < 14, phase = (i + 0.5) / (CV_RINGS - 1)
      for (let k = 0; k < CV_FACES; k++) {
        const turn = this.faceTurn(k), horizontal = k === 2 || k === 6, salt = i * 8 + k
        shell.box(this.steel, FACE_W * 0.98, 0.4, length + 0.1, this.facePoint(k, 0, -0.2, z), 0.05, turn)
        shell.box(this.panel, FACE_W * 0.8, 0.07, length - 0.15, this.facePoint(k, 0, 0.035, z), 0.02, turn)
        for (const u of [-1, 1]) {
          shell.box(this.steel, 0.34, 0.2, length, this.facePoint(k, u * FACE_W * 0.45, 0.1, z), 0.05, turn)
          if (near) shell.box(this.trim, 0.06, 0.07, length - 0.1, this.facePoint(k, u * FACE_W * 0.45 - u * 0.2, 0.2, z), 0.015, turn)
          shell.box(this.steel, 0.2, 0.13, length - 0.2, this.facePoint(k, u * FACE_W * 0.22, 0.07, z), 0.03, turn)
        }
        if (near) {
          if (horizontal) {
            // Grated service deck and ceiling baffle: a row of slats over a dark well.
            shell.box(this.dark, FACE_W * 0.6, 0.05, length - 0.3, this.facePoint(k, 0, 0.1, z), 0.01, turn)
            for (let s = -5; s <= 5; s++) if (Math.abs(s) >= 3) shell.box(this.trim, 0.075, 0.1, length - 0.34, this.facePoint(k, s * 0.38, 0.16, z), 0.012, turn)
            for (const side of [-1, 1]) for (const lamp of [0, 1]) stripAt(k, z, side * (0.35 + lamp * 0.12) * FACE_W / 1.4 + side * 0.7, 0.07, 0.17, 0.045, length * 0.82, 'deck', phase)
          } else {
            // Louvered vents with angled blades, and a cable conduit with clamps.
            for (let s = 0; s < 6; s++) {
              const blade = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.5).premultiply(turn)
              shell.box(this.trim, FACE_W * 0.2, 0.05, 0.32, this.facePoint(k, -FACE_W * 0.31, 0.13, z - 0.8 + s * 0.3), 0.01, blade)
            }
            shell.rod(this.dark, this.facePoint(k, FACE_W * 0.33, 0.2, z - length / 2 + 0.1), this.facePoint(k, FACE_W * 0.33, 0.2, z + length / 2 - 0.1), 0.055, 10)
            for (const dz of [-0.7, 0.7]) shell.box(this.trim, 0.2, 0.09, 0.11, this.facePoint(k, FACE_W * 0.33, 0.2, z + dz), 0.015, turn)
          }
        }
        // LED bank: three hexes in a triangle, white or amber by a fixed hash so the tunnel reads as many small groups.
        const amber = hash(salt, 3) < 0.34, u0 = (hash(salt, 5) - 0.5) * FACE_W * 0.16
        hexAt(k, i, z, u0 - 0.27, -0.2, amber, phase); hexAt(k, i, z, u0 + 0.27, -0.2, amber, phase); hexAt(k, i, z, u0, 0.2, hash(salt, 9) < 0.5 ? amber : !amber, phase)
      }
    }
    hexes.count = hexIndex; strips.count = stripIndex
    // Closing wall at the far end, the near wall behind the camera and the sealing rails of the carriages.
    shell.add(this.dark, this.octagonRing(A + 0.75, 0.01, 0.6, 0.04), [0, 0, crossvaultRingZ(CV_RINGS - 1) - 1.6])
    for (let k = 0; k < CV_FACES; k++) {
      const turn = this.faceTurn(k)
      for (const u of [-0.5, 0.5]) shell.box(this.trim, 0.1, 0.12, CV_RING_FIRST * 1.3, this.facePoint(k, u, 0.2, CORE_Z + 0.5), 0.02, turn)
    }
  }

  // ── Ring fixtures ─────────────────────────────────────────────────────────
  /**
   * Four kinds of LED fitting standing off the inner face of every ring: a tube bar on standoffs, a caged beacon, a tilted projector on a
   * yoke and a blade with a lit leading edge. Neighbouring faces carry different kinds and the mix shifts from ring to ring.
   */
  private buildRingFixtures(shell: CrossvaultBuilder) {
    const { THREE } = this.library
    const across = () => new THREE.CylinderGeometry(1, 1, 1, 10).rotateZ(Math.PI / 2)
    // The projector points down off its face and back up the tunnel, so its lens is seen from the camera's end.
    const aim = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 2.27)
    const aimed = new THREE.Vector3(0, 1, 0).applyQuaternion(aim)
    const lenses = [
      across().scale(0.66, 0.048, 0.048),
      new THREE.CylinderGeometry(0.082, 0.082, 0.095, 12),
      new THREE.CylinderGeometry(0.064, 0.064, 0.03, 12),
      new THREE.BoxGeometry(0.07, 0.15, 0.04),
    ]
    const per = CV_RINGS * CV_FACES / 2
    const meshes = lenses.map((geometry, type) => {
      const mesh = new THREE.InstancedMesh(this.geometry(geometry), this.stripLamp, per)
      mesh.name = `crossvault-ring-lamps-${['tube', 'beacon', 'projector', 'blade'][type]}`
      mesh.frustumCulled = false; this.instanced.push(mesh); this.root.add(mesh)
      return mesh
    })
    const used = [0, 0, 0, 0]
    for (let i = 0; i < CV_RINGS; i++) {
      const z = crossvaultRingZ(i), phase = i / (CV_RINGS - 1)
      for (let k = 0; k < CV_FACES; k++) {
        const turn = this.faceTurn(k), type = (i + (k % 2) * 2) % 4
        for (const side of [-1, 1]) {
          const u = side * RING_FIXTURE_U
          /** A point `out` metres off the ring face, `du` along it and `dz` along the tunnel. */
          const at = (out: number, du = 0, dz = 0) => this.facePoint(k, u + du, RING_FACE + out, z + dz)
          let lens: CrossvaultVec, lensTurn = turn
          if (type === 0) {
            for (const end of [-1, 1]) {
              shell.box(this.dark, 0.06, 0.11, 0.07, at(0.055, end * 0.27), 0.012, turn)
              shell.add(this.trim, across().scale(0.07, 0.055, 0.055), at(0.125, end * 0.365), turn)
            }
            lens = at(0.125)
          } else if (type === 1) {
            shell.cylinder(this.dark, 0.125, 0.04, at(0.02), 6, turn)
            shell.cylinder(this.trim, 0.1, 0.032, at(RING_FIXTURE_DEPTH - 0.028), 12, turn)
            shell.cylinder(this.dark, 0.035, 0.024, at(RING_FIXTURE_DEPTH - 0.004), 8, turn)
            for (const [du, dz] of [[0.095, 0], [-0.095, 0], [0, 0.095], [0, -0.095]] as const) shell.box(this.trim, 0.013, 0.11, 0.013, at(0.085, du, dz), 0, turn)
            lens = at(0.085)
          } else if (type === 2) {
            const tilt = turn.clone().multiply(aim)
            shell.box(this.dark, 0.22, 0.03, 0.12, at(0.015), 0.008, turn)
            for (const arm of [-1, 1]) shell.box(this.trim, 0.024, 0.11, 0.05, at(0.075, arm * 0.098), 0.006, turn)
            // Offsets along the barrel's aim: local -Y is off the face, +Z back up the tunnel.
            const along = (d: number) => at(0.082 - aimed.y * d, 0, aimed.z * d)
            shell.cylinder(this.dark, 0.078, 0.15, along(0), 12, tilt)
            shell.cylinder(this.trim, 0.084, 0.022, along(0.066), 12, tilt)
            lens = along(0.084); lensTurn = tilt
          } else {
            shell.box(this.trim, 0.045, RING_FIXTURE_DEPTH, 0.24, at(RING_FIXTURE_DEPTH / 2), 0.01, turn)
            shell.box(this.dark, 0.12, 0.028, 0.3, at(0.014), 0.008, turn)
            lens = at(0.098, 0, 0.13)
          }
          const mesh = meshes[type]!, index = used[type]!++
          this.matrix.compose(this.a.set(...lens), lensTurn, this.b.set(1, 1, 1)); mesh.setMatrixAt(index, this.matrix); mesh.setColorAt(index, this.color.setRGB(1, 1, 1))
          this.fixtures.push({ mesh, index, family: 'lamp', face: k, zone: crossvaultZone(z), z, depth: 0, amber: type === 1 || type === 3, phase })
        }
      }
    }
    meshes.forEach((mesh, type) => { mesh.count = used[type]! })
  }

  // ── The core ──────────────────────────────────────────────────────────────
  private buildCore(core: CrossvaultBuilder) {
    const { THREE } = this.library, R = CV_CORE_RADIUS
    // Faceted hull; each facet then carries a raised, individually movable plate.
    const flat = new THREE.IcosahedronGeometry(R, 1); flat.computeVertexNormals()
    const position = flat.getAttribute('position'), v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
    const collars = Array.from({ length: CV_FACES }, (_, k) => new THREE.Vector3(Math.cos(this.faceAngle(k)), Math.sin(this.faceAngle(k)), 0).multiplyScalar(R))
    for (let f = 0; f < position.count; f += 3) {
      for (let j = 0; j < 3; j++) v[j]!.fromBufferAttribute(position, f + j)
      const centroid = new THREE.Vector3().add(v[0]!).add(v[1]!).add(v[2]!).multiplyScalar(1 / 3), normal = centroid.clone().normalize()
      const edge = (v[0]!.distanceTo(v[1]!) + v[1]!.distanceTo(v[2]!) + v[2]!.distanceTo(v[0]!)) / 3
      // The dock and the strut collars own their patches of hull.
      if (normal.z > 0.8 || collars.some(c => c.distanceTo(centroid) < 0.85)) continue
      const x = v[0]!.clone().sub(centroid).normalize(), basis = new THREE.Matrix4().makeBasis(x, normal.clone().cross(x), normal)
      this.plates.push({ centroid, normal, sector: ((Math.round(Math.atan2(normal.y, normal.x) / (Math.PI / 4)) % 8) + 8) % 8, basis: new THREE.Quaternion().setFromRotationMatrix(basis), size: edge / Math.sqrt(3) * 0.8 })
    }
    core.add(this.hull, flat)
    // Equatorial and polar structure: a trim band, rear plate and a conduit ring tying the facets together.
    core.add(this.trim, new THREE.TorusGeometry(R * 0.99, 0.045, 8, 64).rotateX(Math.PI / 2).rotateY(0), [0, 0, 0], new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2))
    core.add(this.dark, new THREE.CylinderGeometry(0.9, 1.1, 0.5, 8).rotateX(Math.PI / 2), [0, 0, -R * 0.95])
    for (let k = 0; k < CV_FACES; k++) {
      // Strut collar: a mounting block seated into the hull, with a trim ring and bolts.
      const dir = collars[k]!.clone().normalize(), turn = this.faceTurn(k)
      core.box(this.dark, 0.9, 0.7, 0.9, [dir.x * (R + 0.02), dir.y * (R + 0.02), CORE_Z], 0.08, turn)
      core.add(this.trim, new THREE.CylinderGeometry(0.34, 0.34, 0.16, 20), [dir.x * (R + 0.4), dir.y * (R + 0.4), CORE_Z], turn)
      for (const s of [-1, 1]) core.add(this.trim, new THREE.CylinderGeometry(0.06, 0.06, 0.1, 8), [dir.x * (R + 0.36) + dir.y * 0.34 * s, dir.y * (R + 0.36) - dir.x * 0.34 * s, CORE_Z + 0.34], turn)
      // Stabilizer: a slim rod from the hull, between the struts, to the nearest ring.
      const a = (k + 0.5) * Math.PI / 4, from: CrossvaultVec = [Math.cos(a) * (R - 0.05), Math.sin(a) * (R - 0.05), -0.55], to: CrossvaultVec = [Math.cos(a) * (A - 0.65), Math.sin(a) * (A - 0.65), crossvaultRingZ(7) + 0.1]
      core.rod(this.trim, from, to, 0.05, 8)
      core.rod(this.dark, [from[0] * 0.94, from[1] * 0.94, from[2]], [to[0] * 0.97, to[1] * 0.97, to[2] - 0.15], 0.085, 8)
      core.box(this.dark, 0.34, 0.3, 0.3, [to[0], to[1], to[2]], 0.04, this.faceTurn(Math.round(a / (Math.PI / 4)) % 8))
    }
    // The dock boss: an octagonal drum that carries the etched plate and its bezel.
    core.add(this.hull, new THREE.ExtrudeGeometry(this.octagon(1.78), { depth: 0.55, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2, curveSegments: 1 }), [0, 0, CV_DOCK_Z - 0.7])
    core.add(this.trim, this.octagonRing(1.84, 1.5, 0.16, 0.03), [0, 0, CV_DOCK_Z - 0.04])
    core.add(this.dark, this.octagonRing(1.62, 1.44, 0.07, 0.015), [0, 0, CV_DOCK_Z - 0.09])
  }

  private buildDock() {
    const { THREE } = this.library
    const face = new THREE.Mesh(this.geometry(new THREE.PlaneGeometry(2.6, 2.6)), this.etching.material)
    face.name = 'crossvault-stationary-etched-plate'; face.position.z = DOCK_FACE_Z; face.receiveShadow = true; this.root.add(face)
    this.root.add(this.etching.relief)
    // Four retaining pins on the bezel corners and eight clamp blocks that slide with the dock aperture.
    const pin = this.geometry(new THREE.CylinderGeometry(0.1, 0.1, 0.14, 14).rotateX(Math.PI / 2)), pinCap = this.geometry(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 10).rotateX(Math.PI / 2))
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const m = new THREE.Mesh(pin, this.trim); m.position.set(x * 1.52, y * 1.2, CV_DOCK_Z + 0.1); m.castShadow = true; this.root.add(m)
      const cap = new THREE.Mesh(pinCap, this.dark); cap.position.set(x * 1.52, y * 1.2, CV_DOCK_Z + 0.2); this.root.add(cap)
    }
    const clamp = this.geometry(new THREE.BoxGeometry(0.46, 0.24, 0.18))
    for (let k = 0; k < CV_FACES; k++) {
      const m = new THREE.Mesh(clamp, this.dark); m.rotation.z = this.faceAngle(k) + Math.PI / 2; m.castShadow = true
      const direction = new THREE.Vector3(Math.cos(this.faceAngle(k)), Math.sin(this.faceAngle(k)), 0)
      m.position.set(direction.x * 1.7, direction.y * 1.7, CV_DOCK_Z + 0.09); this.root.add(m); this.clamps.push({ mesh: m, direction })
    }
  }

  private makeLink(rod: T.MeshBasicMaterial): Link {
    const { THREE } = this.library, group = new THREE.Group()
    const part = (geometry: T.BufferGeometry, material: T.Material, shadow = true) => { const m = new THREE.Mesh(geometry, material); m.castShadow = shadow; group.add(m); return m }
    const sleeve = part(this.unitCylinder, this.trim), glass = part(this.unitCylinder, this.glass, false), glow = part(this.unitCylinder, rod, false)
    const collars = [0, 1, 2, 3].map(() => part(this.unitCylinder, this.trim)), ends = [0, 1].map(() => part(this.unitBox, this.dark))
    this.root.add(group)
    return { group, sleeve, glass, rod: glow, collars, ends }
  }
  private placeLink(link: Link, from: T.Vector3, to: T.Vector3) {
    const length = Math.max(0.5, from.distanceTo(to)), sleeve = Math.max(0.55, Math.min(1.7, length * 0.42))
    this.d.subVectors(to, from).normalize()
    link.group.position.copy(from); link.group.quaternion.setFromUnitVectors(this.up, this.d)
    link.sleeve.scale.set(0.27, sleeve, 0.27)
    link.glass.position.y = sleeve; link.glass.scale.set(0.2, Math.max(0.05, length - sleeve - 0.12), 0.2)
    link.rod.position.y = sleeve * 0.5; link.rod.scale.set(0.075, Math.max(0.05, length - sleeve * 0.5 - 0.2), 0.075)
    const ys = [0.03, sleeve - 0.04, sleeve + (length - sleeve) * 0.5, length - 0.14]
    link.collars.forEach((m, i) => { m.position.y = ys[i]!; m.scale.set(0.34, 0.13, 0.34) })
    link.ends[0]!.position.y = 0; link.ends[0]!.scale.set(0.4, 0.32, 0.4)
    link.ends[1]!.position.y = length - 0.05; link.ends[1]!.scale.set(0.4, 0.3, 0.4)
  }

  private buildStruts() {
    const { THREE } = this.library
    const elbowGeometry = this.geometry(new THREE.SphereGeometry(0.29, 18, 14)), carriageGeometry = this.geometry(this.bevel(0.9, 0.5, 0.8, 0.06))
    for (let k = 0; k < CV_FACES; k++) {
      const lamp = new THREE.MeshBasicMaterial({ color: 0xffffff }); lamp.name = `strut-glow-${k}`; this.materials.add(lamp)
      const elbow = new THREE.Mesh(elbowGeometry, this.trim); elbow.castShadow = true; this.root.add(elbow)
      const carriage = new THREE.Group(); carriage.name = `crossvault-carriage-${k}`
      const block = new THREE.Mesh(carriageGeometry, this.dark); block.castShadow = true; block.receiveShadow = true; carriage.add(block)
      const plate = new THREE.Mesh(this.unitBox, this.trim); plate.scale.set(0.7, 0.1, 0.6); plate.position.y = -0.3; plate.castShadow = true; carriage.add(plate)
      const turn = this.faceTurn(k); carriage.quaternion.copy(turn); this.root.add(carriage)
      const dir = new THREE.Vector3(Math.cos(this.faceAngle(k)), Math.sin(this.faceAngle(k)), 0)
      this.struts.push({ links: [this.makeLink(lamp), this.makeLink(lamp)], elbow, carriage, lamp, face: k, core: dir.clone().multiplyScalar(CV_CORE_RADIUS + 0.45).setZ(CORE_Z), wall: dir.clone().multiplyScalar(A - 0.5) })
      this.struts[k]!.links[0].group.name = `crossvault-strut-${k}`
    }
  }
  private bevel(w: number, h: number, d: number, b: number) {
    return new CrossvaultBuilder(this.library, this.merge, this.geometries, () => 1).bevelBox(w, h, d, b)
  }

  private buildGates() {
    const { THREE } = this.library
    for (let g = 0; g < CV_GATES; g++) {
      const group = new THREE.Group(); group.name = `crossvault-gate-${g}`; this.root.add(group)
      const lamp = new THREE.MeshBasicMaterial({ color: 0xffffff }); lamp.name = `gate-glow-${g}`; this.materials.add(lamp)
      const outer = A - 1.3 - g * 0.22
      const ring = new THREE.Mesh(this.geometry(this.octagonRing(outer, outer - 0.3, 0.3, 0.04)), this.steel); ring.castShadow = true; group.add(ring)
      const edge = new THREE.Mesh(this.geometry(this.octagonRing(outer - 0.3, outer - 0.36, 0.06, 0.01).translate(0, 0, 0.17)), lamp); group.add(edge)
      this.gates.push({ group, lamp, base: -6.5 - g * 4.4 })
      group.position.z = this.gates[g]!.base
    }
  }

  private buildPlates() {
    const { THREE } = this.library
    const shape = new THREE.Shape(); for (let j = 0; j < 3; j++) { const t = j * TAU / 3; j ? shape.lineTo(Math.cos(t), Math.sin(t)) : shape.moveTo(Math.cos(t), Math.sin(t)) }
    shape.closePath()
    const geometry = this.geometry(new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.025, bevelSegments: 1, curveSegments: 1 }))
    const mesh = new THREE.InstancedMesh(geometry, this.trim, Math.max(1, this.plates.length))
    mesh.name = 'crossvault-core-plates'; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true
    this.instanced.push(mesh); this.root.add(mesh)
    return mesh
  }

  private buildLights() {
    const { THREE } = this.library
    // Six stations along the tunnel plus the core and the dock keep every depth lit by its own fixtures.
    const stations: [number, number, number][] = [[12, 4.6, 0.6], [5, -4.4, 2.4], [-2, 4.2, 3.7], [-9, -4.0, 5.3], [-18, 3.9, 0.7], [-30, -3.6, 2.5]]
    stations.forEach(([z, x, y]) => {
      const light = new THREE.PointLight(0xffffff, 0, 17, 2); light.position.set(x, y, z); this.root.add(light); this.stations.push(light)
    })
    this.coreLight = new THREE.PointLight(0xffb060, 0, 11, 2); this.coreLight.position.set(0, 0, CORE_Z + 0.2); this.root.add(this.coreLight)
    this.heroLight = new THREE.PointLight(0xe9f1ff, 8, 11, 2); this.heroLight.position.set(-0.9, 1.9, 6.4); this.root.add(this.heroLight)
  }

  attachModel(root: T.Object3D) { this.etching.attach(root) }
  detachModel(root: T.Object3D) { this.etching.detach(root) }
  prepare(renderer: T.WebGLRenderer) { this.etching.prepare(renderer) }

  // ── Per-frame state ───────────────────────────────────────────────────────
  apply(p: CrossvaultRead, input: CrossvaultInput) {
    if (this.disposed) return
    const { THREE } = this.library
    const tint = (color: T.Color, c: readonly number[], scale = 1) => color.setRGB(c[0]!, c[1]!, c[2]!, THREE.SRGBColorSpace).multiplyScalar(scale)
    const reflection = p.n('reflection', 0.5)
    tint(this.steel.color, p.color('armor'), 1.25); tint(this.panel.color, p.color('armor'), 0.82); tint(this.trim.color, p.color('trim'), 0.95)
    tint(this.hull.color, p.color('trim'), 0.72); tint(this.dark.color, p.color('background'), 2.2); tint(this.glass.color, p.color('service'), 1)
    for (const m of [this.steel, this.panel, this.trim, this.hull, this.dark]) m.envMapIntensity = reflection * 1.7
    this.glass.envMapIntensity = reflection * 3.2
    tint(this.etching.material.color, p.color('trim'), 0.5); this.etching.material.envMapIntensity = reflection * 1.9
    tint(this.etching.reliefMaterial.color, p.color('trim'), 0.34); this.etching.reliefMaterial.envMapIntensity = reflection * 2.4
    this.etching.apply(p.n('model-scale', 1, 0.5, 1), p.n('model-x', 0, -0.12, 0.12), p.n('model-y', 0, -0.12, 0.12), p.n('etch-depth', 0.045, 0, 0.09) * 3, p.on('model-visible'))
    tint(this.amber, p.color('secondary')); tint(this.cool, p.color('primary')); tint(this.deck, p.color('service'))

    const intensity = p.n('intensity', 0.75), coverage = p.n('coverage', 0.8), reach = p.n('tunnel-depth', 0.85)
    const bass = p.n('bass', 0), mid = p.n('mid', 0), high = p.n('high', 0), kick = p.n('kick', 0), snare = p.n('snare', 0), downbeat = p.n('downbeat', 0), phrase = p.n('phrase', 0)

    // Struts: wall carriages slide on rails, elbows fold, glass sections telescope.
    for (const strut of this.struts) {
      const k = strut.face, pose = crossvaultPose(k, input), sign = k % 2 ? -1 : 1
      const slide = (pose.travel - 0.35) * 2.2, side = (0.55 + 0.9 * pose.elbow) * sign
      this.c.set(strut.wall.x, strut.wall.y, sign * 2.4 + slide)
      strut.carriage.position.copy(this.c); strut.carriage.position.multiplyScalar(1); this.placeCarriage(strut)
      this.a.copy(strut.core); this.b.copy(this.c).multiplyScalar(1)
      // The elbow bows sideways (along the wall) and back in depth, so the pair reads as a knee rather than a straight rod.
      const mid = this.a.clone().lerp(this.b, 0.5)
      mid.x += -Math.sin(this.faceAngle(k)) * side; mid.y += Math.cos(this.faceAngle(k)) * side; mid.z += -sign * (0.35 + 0.45 * pose.elbow)
      strut.elbow.position.copy(mid)
      this.placeLink(strut.links[0], this.a.copy(strut.core), mid); this.placeLink(strut.links[1], mid, this.b.copy(this.c).addScaledVector(this.dirIn(k), 0.28))
      const glow = clamp01(0.12 + 0.55 * pose.light + 0.6 * p.level(`piston:${k}`) + 0.7 * p.held(k) + 0.2 * bass)
      strut.lamp.color.copy(k % 2 ? this.amber : this.cool).lerp(this.cool, k % 2 ? 0.25 : 0).multiplyScalar(0.25 + glow * 4.2 * intensity)
    }

    // Core: facet plates lift with the armor articulation and the drop; the dock clamps open with the jaw setting.
    const lift = new Float32Array(CV_FACES)
    for (let k = 0; k < CV_FACES; k++) lift[k] = 0.02 + crossvaultPose(k, input).hinge * 0.5 + 0.1 * input.drop
    this.plates.forEach((plate, i) => {
      this.a.copy(plate.centroid).addScaledVector(plate.normal, 0.02 + lift[plate.sector]!)
      this.matrix.compose(this.a, plate.basis, this.b.set(plate.size, plate.size, 1)); this.plateMesh.setMatrixAt(i, this.matrix)
    })
    this.plateMesh.count = this.plates.length
    const jaw = crossvaultPose(0, input).jaw
    for (const { mesh, direction } of this.clamps) { const d = 1.7 + jaw * 0.3; mesh.position.set(direction.x * d, direction.y * d, mesh.position.z) }
    this.gates.forEach((gate, g) => {
      gate.group.position.z = gate.base + crossvaultPose(g * 2, input).rear * 2.2
      const level = clamp01(0.15 + 0.5 * p.level(`gate:${g}`) + 0.4 * Math.max(0, Math.sin(TAU * (input.routePhase - g * 0.2))) * (0.4 + high))
      gate.lamp.color.copy(g % 2 ? this.amber : this.cool).multiplyScalar(0.2 + level * 3.4 * intensity)
    })

    // LED families: a base level, a pattern-specific program that travels the full depth, then the arrangement score and held notes.
    this.zoneLevel.fill(0); this.zoneCount.fill(0)
    for (const f of this.fixtures) {
      const depth = f.phase, gate = depth <= reach ? 1 : Math.max(0, 1 - (depth - reach) * 6)
      const occupied = ((f.index * 0.6180339 + f.face * 0.13) % 1) < coverage
      let wave = 0
      switch (input.pattern) {
        case 'docked': wave = 0.22 + 0.12 * Math.sin(TAU * input.routePhase - depth * 3); break
        case 'crossfire': wave = 0.15 + 0.8 * (f.face % 2 ? snare : kick) + 0.25 * Math.max(0, Math.sin(TAU * input.routePhase * 2 + f.face)); break
        case 'relay': wave = Math.pow(0.5 + 0.5 * Math.cos(TAU * (input.routePhase - depth)), 5); break
        case 'compression': wave = smooth(input.build * 1.4 - depth * 0.9) + 0.3 * bass * (1 - depth); break
        case 'breakout': wave = Math.max(tri(depth - (1 - input.drop) * 1.1, 0.18) * input.drop * 1.5, 0.18 * (1 - depth)); break
        case 'counterphase': wave = (f.face % 4 < 2) === (Math.sin(TAU * input.routePhase * 2) > 0) ? 0.75 : 0.15; break
        case 'throat': wave = depth * depth * (0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.sin(TAU * input.routePhase * 2 - depth * 9), 3)); break
        case 'service': wave = Math.floor(input.routePhase * CV_FACES) % CV_FACES === f.face ? 1 : 0.12; break
      }
      const continuous = f.family === 'hex' ? 0.25 * mid + 0.25 * high : f.family === 'ring' ? 0.55 * kick + 0.4 * downbeat + 0.2 * phrase
        : f.family === 'lamp' ? 0.35 * kick + 0.45 * snare + 0.25 * high : 0.5 * bass + 0.2 * mid
      let level = 0.22 + wave * 0.85 + continuous
      level = Math.max(level, 0.9 * p.level(`zone:${f.zone}`), 0.85 * p.level(`face:${f.face}`), 0.9 * p.held(f.face))
      level = clamp01(level * (occupied ? 1 : 0.18)) * gate
      const mesh = f.mesh, gain = (f.family === 'hex' ? 0.05 + level * 5.2 : 0.04 + level * 4.4) * intensity
      const base = f.family === 'deck' ? this.deck : f.amber ? this.amber : this.cool
      mesh.setColorAt(f.index, this.color.copy(base).multiplyScalar(gain))
      this.zoneLevel[f.zone] = this.zoneLevel[f.zone]! + level; this.zoneCount[f.zone] = this.zoneCount[f.zone]! + 1
    }
    this.stations.forEach((light, i) => {
      const level = this.zoneCount[i]! ? this.zoneLevel[i]! / this.zoneCount[i]! : 0
      light.color.copy(i % 2 ? this.amber : this.cool); light.intensity = p.n('spill', 0.65) * intensity * (6 + level * 120)
    })
    this.coreLight.color.copy(this.amber)
    this.coreLight.intensity = p.n('spill', 0.65) * intensity * (6 + 60 * (0.3 * p.level('core') + 0.4 * bass + 0.25 * input.drop))
    this.heroLight.intensity = p.n('hero-emission', 0.65) * 16
    for (const mesh of this.instanced) { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true }
  }

  private dirIn(k: number) { return this.a.clone().set(-Math.cos(this.faceAngle(k)), -Math.sin(this.faceAngle(k)), 0) }
  /** The carriage sits on the wall rail and turns with the face. */
  private placeCarriage(strut: Strut) { strut.carriage.quaternion.copy(this.faceTurn(strut.face)) }

  /** Emissive families use instanced colors on unlit materials; this also reports the bridge's GPU additions. */
  estimateAdditionalGpuBytes() {
    let bytes = this.etching.estimateGpuBytes()
    for (const g of this.geometries) { for (const a of Object.values(g.attributes)) bytes += a.array.byteLength; bytes += g.index?.array.byteLength ?? 0 }
    for (const m of this.instanced) bytes += m.instanceMatrix.array.byteLength + (m.instanceColor?.array.byteLength ?? 0)
    return bytes + 2 * 256 * 256 * 4 * 3 * 1.4
  }

  /** Triangles in the permanent structure plus every instance of the moving families. */
  triangles() {
    const per = (g: T.BufferGeometry) => (g.index ? g.index.count : g.getAttribute('position').count) / 3
    let count = 0
    this.geometries.forEach(g => { count += per(g) })
    for (const m of this.instanced) count += per(m.geometry) * Math.max(0, m.count - 1)
    return Math.round(count)
  }

  inspect() {
    return { fixtures: this.fixtures.length, struts: this.struts.length, plates: this.plates.length, gates: this.gates.length, triangles: this.triangles(), etching: this.etching.inspect() }
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true; this.etching.dispose()
    this.instanced.forEach(m => m.dispose())
    this.geometries.forEach(g => g.dispose()); this.materials.forEach(m => m.dispose()); this.textures.forEach(t => t.dispose())
    this.fixtures.length = 0
  }
}
