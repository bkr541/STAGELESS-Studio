import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import {
  NA_ARC_TOWERS, NA_ARCS, NA_BANKS, NA_BODY_Y, NA_CHARGE_RINGS, NA_HINGE, NA_SEED, NA_SHOCK_RINGS, NA_TOWERS, NA_TOWER_FAR, NEEDLE_ARRAY_TOWERS, naSeeded,
  type NeedleArrayVec,
} from './NeedleArrayDomain'
import { NA_TILE_METRES, createNeedleArraySurface, type NeedleArraySurfaceKind, type NeedleArraySurfaceMaps } from './NeedleArrayMaterials'
import type { NeedleArrayPerformance } from './NeedleArrayPerformance'
import { NeedleArraySpider } from './NeedleArraySpider'

export type NeedleArrayMerge = typeof import('three/examples/jsm/utils/BufferGeometryUtils.js')['mergeGeometries']

const TAU = Math.PI * 2
const ARC_VARIANTS = 4
/** Largest hinge deflections (radians) a full-scale bend or sway asks for. */
const BEND_MAX = 0.5, SWAY_MAX = 0.3
const hash = (a: number, b: number) => {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

/**
 * A tapered square-section prism. `w`, `d` are the section's width and depth and `zc` the depth-axis centre at the bottom (0) and top (`h`).
 * Flat shaded, so a tower reads as faceted metal rather than a smooth cone.
 */
function frustum(T: Cinema2ThreeLibrary['THREE'], w0: number, d0: number, zc0: number, w1: number, d1: number, zc1: number, h: number) {
  const corners: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]], v: [number, number, number][] = []
  for (const [w, d, zc, y] of [[w0, d0, zc0, 0], [w1, d1, zc1, h]] as const) for (const [sx, sz] of corners) v.push([sx * w / 2, y, zc + sz * d / 2])
  const quads = [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]] as const
  const positions: number[] = []
  for (const [a, b, c, d] of quads) for (const index of [a, b, c, a, c, d]) positions.push(...v[index]!)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3)); geometry.computeVertexNormals()
  return geometry
}

/** A forked path along +Y from the origin to (0, 1, 0), by repeated midpoint displacement across the direction of travel. */
function forkPath(a: NeedleArrayVec, b: NeedleArrayVec, amplitude: number, depth: number, random: () => number): NeedleArrayVec[] {
  let points: NeedleArrayVec[] = [a, b]
  for (let level = 0; level < depth; level++) {
    const next: NeedleArrayVec[] = []
    for (let i = 0; i + 1 < points.length; i++) {
      const p = points[i]!, q = points[i + 1]!, d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]] as const, length = Math.hypot(...d) || 1
      const off = [random() * 2 - 1, random() * 2 - 1, random() * 2 - 1] as const
      const along = (off[0] * d[0] + off[1] * d[1] + off[2] * d[2]) / (length * length), scale = amplitude / 1.85 ** level
      next.push(p, [(p[0] + q[0]) / 2 + (off[0] - d[0] * along) * scale, (p[1] + q[1]) / 2 + (off[1] - d[1] * along) * scale, (p[2] + q[2]) / 2 + (off[2] - d[2] * along) * scale])
    }
    next.push(points[points.length - 1]!)
    points = next
  }
  return points
}

/** Tube rings along a polyline, tapering from `radius` to `radius * taper`. */
function appendTube(positions: number[], indices: number[], path: readonly NeedleArrayVec[], radius: number, taper: number, sides: number) {
  const base = positions.length / 3
  for (let i = 0; i < path.length; i++) {
    const before = path[Math.max(0, i - 1)]!, after = path[Math.min(path.length - 1, i + 1)]!
    let tx = after[0] - before[0], ty = after[1] - before[1], tz = after[2] - before[2]
    const tl = Math.hypot(tx, ty, tz) || 1
    tx /= tl; ty /= tl; tz /= tl
    const up: NeedleArrayVec = Math.abs(ty) < 0.9 ? [0, 1, 0] : [1, 0, 0]
    let ux = ty * up[2] - tz * up[1], uy = tz * up[0] - tx * up[2], uz = tx * up[1] - ty * up[0]
    const ul = Math.hypot(ux, uy, uz) || 1
    ux /= ul; uy /= ul; uz /= ul
    const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux
    const r = radius * (1 + (taper - 1) * i / Math.max(1, path.length - 1))
    for (let s = 0; s < sides; s++) {
      const angle = s / sides * TAU, c = Math.cos(angle) * r, k = Math.sin(angle) * r, p = path[i]!
      positions.push(p[0] + ux * c + vx * k, p[1] + uy * c + vy * k, p[2] + uz * c + vz * k)
    }
  }
  for (let i = 0; i + 1 < path.length; i++) for (let s = 0; s < sides; s++) {
    const a = base + i * sides + s, b = base + i * sides + (s + 1) % sides
    indices.push(a, b, b + sides, a, b + sides, a + sides)
  }
}

/** Collects static parts per material and merges each set into one mesh. */
class StaticParts {
  private readonly buckets = new Map<Three.Material, Three.BufferGeometry[]>()
  constructor(private readonly T: Cinema2ThreeLibrary['THREE'], private readonly merge: NeedleArrayMerge, private readonly geometries: Set<Three.BufferGeometry>) {}

  add(material: Three.Material, source: Three.BufferGeometry, matrix: Three.Matrix4) {
    const geometry = source.index ? source.toNonIndexed() : source.clone()
    source.dispose()
    for (const key of Object.keys(geometry.attributes)) if (key !== 'position' && key !== 'normal') geometry.deleteAttribute(key)
    geometry.clearGroups(); geometry.applyMatrix4(matrix)
    const list = this.buckets.get(material)
    if (list) list.push(geometry); else this.buckets.set(material, [geometry])
  }

  build(parent: Three.Object3D, shadows: boolean) {
    for (const [material, list] of this.buckets) {
      const geometry = this.merge(list); list.forEach(g => g.dispose())
      if (!geometry) throw new Error(`NEEDLE ARRAY geometry merge failed: ${material.name}`)
      this.geometries.add(geometry)
      const mesh = new this.T.Mesh(geometry, material)
      mesh.name = material.name; mesh.receiveShadow = shadows
      parent.add(mesh)
    }
    this.buckets.clear()
  }
}

/**
 * NEEDLE ARRAY's world: a spider in a clearing of hinged needle towers on an industrial floor. Every moving family (towers, emitters,
 * arcs, rings) is instanced and only rewrites transforms and colors per frame; arcs are pre-forked, so nothing is generated while playing.
 */
export class NeedleArrayScene {
  readonly root: Three.Group
  private readonly materials = new Set<Three.Material>()
  private readonly geometries = new Set<Three.BufferGeometry>()
  private readonly textures: Three.Texture[] = []
  private readonly instanced: Three.InstancedMesh[] = []
  private readonly spider: NeedleArraySpider
  private readonly armor: Three.MeshStandardMaterial
  private readonly dark: Three.MeshStandardMaterial
  private readonly trim: Three.MeshStandardMaterial
  private readonly cage: Three.MeshStandardMaterial
  private readonly needle: Three.MeshStandardMaterial
  private readonly needleDark: Three.MeshStandardMaterial
  private readonly floor: Three.MeshStandardMaterial
  private readonly eye: Three.MeshBasicMaterial
  private readonly core: Three.MeshBasicMaterial
  private readonly lamp: Three.MeshBasicMaterial
  private readonly arcCore: Three.MeshBasicMaterial
  private readonly arcSheath: Three.MeshBasicMaterial
  private readonly upper: Three.InstancedMesh
  private readonly collar: Three.InstancedMesh
  private readonly emitUpper: Three.InstancedMesh
  private readonly emitLower: Three.InstancedMesh
  private readonly coreArcs: Three.InstancedMesh[] = []
  private readonly sheathArcs: Three.InstancedMesh[] = []
  private readonly shock: Three.InstancedMesh
  private readonly charging: Three.InstancedMesh
  private readonly baseQuat: Three.Quaternion[] = []
  private readonly hinge: Three.Vector3[] = []
  private readonly fills: { light: Three.Light; base: number }[] = []
  private readonly key: Three.DirectionalLight
  private readonly coreLight: Three.PointLight
  private readonly eyeLight: Three.PointLight
  private readonly bankLights: Three.PointLight[] = []
  private readonly shockLight: Three.PointLight
  private readonly dome: Three.MeshBasicMaterial
  private readonly fog: Three.FogExp2
  private fogScene: Three.Scene | null = null
  private previousFog: Three.Scene['fog'] = null
  private readonly dummy: Three.Object3D
  private readonly matrix: Three.Matrix4
  private readonly zero: Three.Matrix4
  private readonly quat: Three.Quaternion
  private readonly turn: Three.Quaternion
  private readonly euler: Three.Euler
  private readonly scale: Three.Vector3
  private readonly position: Three.Vector3
  private readonly start: Three.Vector3
  private readonly end: Three.Vector3
  private readonly bearing: Three.Vector3
  private readonly yAxis: Three.Vector3
  private readonly color: Three.Color
  private readonly dim: Three.Color
  private readonly energy: Three.Color
  private readonly white: Three.Color
  private disposed = false

  constructor(private readonly library: Cinema2ThreeLibrary, merge: NeedleArrayMerge, parent: Three.Object3D) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'needle-array-world'; parent.add(this.root)
    this.dummy = new T.Object3D(); this.matrix = new T.Matrix4(); this.zero = new T.Matrix4().makeScale(0, 0, 0)
    this.quat = new T.Quaternion(); this.turn = new T.Quaternion(); this.euler = new T.Euler(); this.scale = new T.Vector3(); this.position = new T.Vector3()
    this.start = new T.Vector3(); this.end = new T.Vector3(); this.bearing = new T.Vector3(); this.yAxis = new T.Vector3(0, 1, 0)
    this.color = new T.Color(); this.dim = new T.Color(); this.energy = new T.Color(); this.white = new T.Color(1, 1, 1)
    this.fog = new T.FogExp2(0x111a26, 0.02)

    // ── Surfaces ────────────────────────────────────────────────────────────
    const maps = Object.fromEntries((['metal', 'tile'] as NeedleArraySurfaceKind[]).map(kind => {
      const made = createNeedleArraySurface(library, kind)
      this.textures.push(made.map, made.normalMap, made.roughnessMap); if (made.emissiveMap) this.textures.push(made.emissiveMap)
      return [kind, made]
    })) as Record<NeedleArraySurfaceKind, NeedleArraySurfaceMaps>
    const standard = (name: string, metalness: number, roughness: number, kind?: NeedleArraySurfaceKind) => {
      const m = new T.MeshStandardMaterial({ metalness, roughness, ...(kind ? { map: maps[kind].map, normalMap: maps[kind].normalMap, roughnessMap: maps[kind].roughnessMap } : {}) })
      m.name = name; this.materials.add(m); return m
    }
    this.armor = standard('hero armor', 0.72, 0.5, 'metal'); this.dark = standard('dark armor', 0.6, 0.62, 'metal')
    this.trim = standard('metal trim', 0.85, 0.4, 'metal'); this.cage = standard('cage steel', 0.55, 0.56, 'metal')
    this.needle = standard('needle structure', 0.45, 0.6); this.needleDark = standard('distant needles', 0.2, 0.8)
    this.floor = standard('industrial floor', 0.2, 0.78, 'tile')
    this.floor.map!.repeat.set(320 / NA_TILE_METRES, 320 / NA_TILE_METRES); this.floor.normalMap!.repeat.copy(this.floor.map!.repeat); this.floor.roughnessMap!.repeat.copy(this.floor.map!.repeat)
    this.floor.emissiveMap = maps.tile.emissiveMap; this.floor.emissiveMap!.repeat.copy(this.floor.map!.repeat); this.floor.emissive = new T.Color(0xffffff)
    const basic = (name: string, extra: Three.MeshBasicMaterialParameters = {}) => { const m = new T.MeshBasicMaterial({ color: 0xffffff, ...extra }); m.name = name; this.materials.add(m); return m }
    this.eye = basic('eyes'); this.core = basic('body core'); this.lamp = basic('energy lamp')
    this.arcCore = basic('arc core', { fog: false })
    this.arcSheath = basic('arc sheath', { fog: false, transparent: true, depthWrite: false, blending: T.AdditiveBlending })

    // ── Spider ──────────────────────────────────────────────────────────────
    this.spider = new NeedleArraySpider(library, { armor: this.armor, dark: this.dark, trim: this.trim, cage: this.cage, eye: this.eye, core: this.core, lamp: this.lamp }, this.geometries)
    this.root.add(this.spider.group)

    // ── Floor and static parts ──────────────────────────────────────────────
    const floorGeometry = new T.PlaneGeometry(320, 320).rotateX(-Math.PI / 2)
    this.geometries.add(floorGeometry)
    const ground = new T.Mesh(floorGeometry, this.floor); ground.name = 'floor'; ground.receiveShadow = true; this.root.add(ground)

    const parts = new StaticParts(T, merge, this.geometries)
    const place = (x: number, y: number, z: number, qx: Three.Quaternion, sx: number, sy: number, sz: number) =>
      new T.Matrix4().compose(new T.Vector3(x, y, z), qx, new T.Vector3(sx, sy, sz))
    const noTurn = new T.Quaternion()
    for (const tower of NEEDLE_ARRAY_TOWERS) {
      const q = new T.Quaternion().setFromEuler(new T.Euler(tower.cantX, tower.yaw, tower.cantZ, 'YXZ')), hy = tower.height * NA_HINGE
      this.baseQuat.push(q); this.hinge.push(new T.Vector3(0, hy, 0).applyQuaternion(q).add(new T.Vector3(tower.x, 0, tower.z)))
      const yawOnly = new T.Quaternion().setFromAxisAngle(this.yAxis, tower.yaw)
      parts.add(this.needleDark, new T.BoxGeometry(1, 1, 1), place(tower.x, 0.3, tower.z, yawOnly, tower.width * 1.7, 0.6, tower.width * 1.7))
      if (tower.layer === 0) for (const side of [-1, 1]) {
        // Two struts from the footing up the lower segment.
        const a = new T.Vector3(side * tower.width * 1.1, 0.4, -tower.width * 0.2).applyQuaternion(yawOnly).add(new T.Vector3(tower.x, 0, tower.z))
        const b = new T.Vector3(side * tower.width * 0.32, hy * 0.42, 0).applyQuaternion(q).add(new T.Vector3(tower.x, 0, tower.z))
        const along = new T.Vector3().subVectors(b, a), aim = new T.Quaternion().setFromUnitVectors(this.yAxis, along.clone().normalize())
        parts.add(this.needleDark, new T.CylinderGeometry(0.06, 0.09, along.length(), 5), new T.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), aim, new T.Vector3(1, 1, 1)))
      }
    }
    // The far horizon: silhouettes that never move.
    const far = naSeeded(NA_SEED + 1)
    for (let i = 0; i < 90; i++) {
      const azimuth = far() * TAU, distance = 100 + far() * 70, h = 60 + far() * 35, w = 3 + far() * 3
      const q = new T.Quaternion().setFromEuler(new T.Euler((far() - 0.4) * 0.14, far() * TAU, (far() - 0.5) * 0.14, 'YXZ'))
      parts.add(this.needleDark, frustum(T, 1, 1, 0, 0.04, 0.04, 0, 1), place(Math.sin(azimuth) * distance, 0, Math.cos(azimuth) * distance, q, w, h, w))
    }
    parts.build(this.root, false)

    // ── Towers: static lower segments, hinged upper segments, lit emitters ───
    const lowerGeometry = frustum(T, 1, 1, 0, 0.62, 0.62, 0, 1), upperGeometry = frustum(T, 1, 1, 0, 0.05, 0.05, 0, 1)
    const emitUpperGeometry = frustum(T, 0.16, 0.06, 0.5, 0.012, 0.02, 0.025, 1), emitLowerGeometry = frustum(T, 0.14, 0.06, 0.5, 0.09, 0.06, 0.31, 1)
    const collarGeometry = new T.BoxGeometry(1, 1, 1)
    const instances = (geometry: Three.BufferGeometry, material: Three.Material, count: number, colored: boolean, shadow = false) => {
      this.geometries.add(geometry)
      const mesh = new T.InstancedMesh(geometry, material, count)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.frustumCulled = false; mesh.castShadow = shadow
      if (colored) for (let i = 0; i < count; i++) mesh.setColorAt(i, this.white)
      this.instanced.push(mesh); this.root.add(mesh)
      return mesh
    }
    const lower = instances(lowerGeometry, this.needle, NA_TOWERS, false)
    this.upper = instances(upperGeometry, this.needle, NA_TOWERS, false)
    this.collar = instances(collarGeometry, this.trim, NA_TOWERS, false)
    this.emitUpper = instances(emitUpperGeometry, this.lamp, NA_TOWERS, true)
    this.emitLower = instances(emitLowerGeometry, this.lamp, NA_TOWERS, true)
    NEEDLE_ARRAY_TOWERS.forEach((tower, i) => {
      const hy = tower.height * NA_HINGE
      this.matrix.compose(this.position.set(tower.x, 0, tower.z), this.baseQuat[i]!, this.scale.set(tower.width, hy, tower.width))
      lower.setMatrixAt(i, this.matrix); this.emitLower.setMatrixAt(i, this.matrix)
    })

    // ── Arcs: pre-forked variants along +Y, stretched between two points ─────
    for (let v = 0; v < ARC_VARIANTS; v++) {
      const random = naSeeded(NA_SEED + 40 + v * 13)
      const main = forkPath([0, 0, 0], [0, 1, 0], 0.07, 6, random)
      const paths: { path: NeedleArrayVec[]; radius: number; taper: number }[] = [{ path: main, radius: 1, taper: 0.7 }]
      for (const at of [0.3, 0.55, 0.75]) {
        const from = main[Math.floor(at * (main.length - 1))]!, reach = 0.1
        const to: NeedleArrayVec = [from[0] + (random() * 2 - 1) * reach, from[1] + 0.1, from[2] + (random() * 2 - 1) * reach]
        paths.push({ path: forkPath(from, to, 0.025, 3, random), radius: 0.6, taper: 0.15 })
      }
      for (const [material, radius, sides, list] of [[this.arcCore, 0.0012, 4, this.coreArcs], [this.arcSheath, 0.0055, 5, this.sheathArcs]] as const) {
        const positions: number[] = [], indices: number[] = []
        for (const p of paths) appendTube(positions, indices, p.path, radius * p.radius, p.taper, sides)
        const geometry = new T.BufferGeometry()
        geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3)); geometry.setIndex(indices)
        const mesh = instances(geometry, material, NA_ARCS, true)
        for (let i = 0; i < NA_ARCS; i++) mesh.setMatrixAt(i, this.zero)
        list.push(mesh)
      }
    }

    // ── Rings: ground shock echoes and the charge rings around the body ──────
    const ringMaterial = basic('ring light', { fog: false, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide })
    this.shock = instances(new T.RingGeometry(0.965, 1, 120).rotateX(-Math.PI / 2), ringMaterial, NA_SHOCK_RINGS, true)
    this.charging = instances(new T.TorusGeometry(1, 0.016, 6, 72).rotateX(Math.PI / 2), ringMaterial, NA_CHARGE_RINGS, true)
    for (let i = 0; i < NA_SHOCK_RINGS; i++) this.shock.setMatrixAt(i, this.zero)
    for (let i = 0; i < NA_CHARGE_RINGS; i++) this.charging.setMatrixAt(i, this.zero)

    // ── Sky ─────────────────────────────────────────────────────────────────
    const radius = 450, domeGeometry = new T.SphereGeometry(radius, 36, 20), domePosition = domeGeometry.getAttribute('position')
    const shades = new Float32Array(domePosition.count * 3)
    for (let i = 0; i < domePosition.count; i++) {
      const t = Math.max(0, Math.min(1, domePosition.getY(i) / (radius * 0.6))), shade = 1.9 - 1.3 * t
      shades.set([shade, shade, shade], i * 3)
    }
    domeGeometry.setAttribute('color', new T.BufferAttribute(shades, 3))
    this.dome = new T.MeshBasicMaterial({ side: T.BackSide, vertexColors: true, fog: false, depthWrite: false })
    this.materials.add(this.dome); this.geometries.add(domeGeometry)
    this.root.add(new T.Mesh(domeGeometry, this.dome))

    // ── Lighting ────────────────────────────────────────────────────────────
    const fill = (light: Three.Light) => { this.root.add(light); this.fills.push({ light, base: light.intensity }) }
    fill(new T.HemisphereLight(0x9fb4c8, 0x161c14, 0.5))
    this.key = new T.DirectionalLight(0xd2e0ee, 1.5); this.key.position.set(-6, 14, 10); this.key.target.position.set(0, 1.5, 0)
    this.root.add(this.key.target); fill(this.key)
    this.key.shadow.mapSize.set(1024, 1024)
    Object.assign(this.key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 36 })
    this.key.shadow.bias = -0.0005; this.key.shadow.normalBias = 0.03
    for (const [color, intensity, at] of [[0x9fd08a, 0.8, [0, 7, -13] as const], [0x7fa0c0, 0.5, [12, 5, 4] as const]] as const) {
      const rim = new T.DirectionalLight(color, intensity); rim.position.set(at[0], at[1], at[2]); rim.target.position.set(0, 2, 0); this.root.add(rim.target); fill(rim)
    }
    const lantern = (range: number) => { const light = new T.PointLight(0xb3e65b, 0, range, 2); this.root.add(light); return light }
    this.coreLight = lantern(11); this.eyeLight = lantern(8); this.shockLight = lantern(44)
    for (let q = 0; q < 4; q++) {
      const light = lantern(15), angle = (q * 90 + 45) * Math.PI / 180
      light.position.set(Math.sin(angle) * 7.5, 1.6, Math.cos(angle) * 7.5); this.bankLights.push(light)
    }
    this.shockLight.position.set(0, 0.5, 0)
  }

  get ready() { return !this.disposed }

  prepareRender(renderer: Three.WebGLRenderer, scene: Three.Scene) {
    if (this.fogScene !== scene) { this.fogScene = scene; this.previousFog = scene.fog }
    scene.fog = this.fog
    // The bridge only enables shadows for its own light rig; the key light here casts its own.
    renderer.shadowMap.enabled = this.key.castShadow
  }

  apply(look: NeedleArrayPerformance, quality: string) {
    if (this.disposed) return
    const T = this.library.THREE, palette = look.palette, f = look.field
    const tint = (color: Three.Color, c: readonly number[], scale = 1) => color.setRGB(c[0]!, c[1]!, c[2]!, T.SRGBColorSpace).multiplyScalar(scale)
    tint(this.armor.color, palette.armor); tint(this.dark.color, palette.armor, 0.55); tint(this.trim.color, palette.trim); tint(this.cage.color, palette.armor, 0.75)
    tint(this.needle.color, palette.needle); tint(this.needleDark.color, palette.needle, 0.55); tint(this.floor.color, palette.ground)

    // Unchanged from the default upward; below it Master Intensity fades every emitter to its unlit color.
    const dimmer = Math.min(1, look.intensity / 0.6), gain = 0.25 + look.intensity
    tint(this.energy, palette.energy); tint(this.dim, palette.energy, 0.1)
    /** Writes a lamp color for `level` into the scratch color. */
    const lamp = (level: number, hot: number) => {
      const l = Math.max(0, Math.min(1, level)) * dimmer
      return this.color.copy(this.dim).lerp(this.energy, Math.min(1, l * 1.4)).multiplyScalar(1 + l * l * hot * gain)
    }

    // Spider.
    this.spider.pose(f, look.legMotion, look.finSpread)
    this.root.updateWorldMatrix(true, true)
    this.core.color.copy(lamp(f.core, 1.6)); this.eye.color.copy(lamp(f.eyes, 2.4)); this.lamp.color.copy(lamp(0.2 + f.eyes * 0.8, 1.4))

    // Towers: hinge deflection and emitter color per tower.
    for (let i = 0; i < NA_TOWERS; i++) {
      const tower = NEEDLE_ARRAY_TOWERS[i]!, hy = tower.height * NA_HINGE, up = tower.height - hy
      this.turn.setFromEuler(this.euler.set(f.bend[i]! * look.sway * BEND_MAX, 0, f.sway[i]! * look.sway * SWAY_MAX))
      this.quat.copy(this.baseQuat[i]!).multiply(this.turn)
      this.matrix.compose(this.hinge[i]!, this.quat, this.scale.set(tower.width * 0.62, up, tower.width * 0.62))
      this.upper.setMatrixAt(i, this.matrix); this.emitUpper.setMatrixAt(i, this.matrix)
      this.matrix.compose(this.hinge[i]!, this.quat, this.scale.set(tower.width * 0.68, 0.5, tower.width * 0.68))
      this.collar.setMatrixAt(i, this.matrix)
      const color = lamp(f.charge[i]!, 1.8)
      this.emitUpper.setColorAt(i, color); this.emitLower.setColorAt(i, color)
    }

    // Arcs: each strike step picks a fork and a slightly different brightness per arc.
    const power = look.arcPower * dimmer
    for (const mesh of [...this.coreArcs, ...this.sheathArcs]) for (let i = 0; i < NA_ARCS; i++) mesh.setMatrixAt(i, this.zero)
    for (let j = 0; j < NA_ARCS; j++) {
      const level = f.arc[j]! * power
      if (level < 0.04) continue
      const index = NA_ARC_TOWERS[j]!, tower = NEEDLE_ARRAY_TOWERS[index]!, up = tower.height - tower.height * NA_HINGE
      this.turn.setFromEuler(this.euler.set(f.bend[index]! * look.sway * BEND_MAX, 0, f.sway[index]! * look.sway * SWAY_MAX))
      this.quat.copy(this.baseQuat[index]!).multiply(this.turn)
      this.start.set(0, up * 0.72, 0).applyQuaternion(this.quat).add(this.hinge[index]!)
      this.spider.anchors[tower.x < 0 ? 0 : 1]!.getWorldPosition(this.end)
      this.bearing.subVectors(this.end, this.start)
      const length = this.bearing.length()
      if (length < 0.5) continue
      this.quat.setFromUnitVectors(this.yAxis, this.bearing.divideScalar(length))
      const roll = hash(look.strike, j) * TAU
      this.turn.setFromAxisAngle(this.yAxis, roll); this.quat.multiply(this.turn)
      const variant = (look.strike + j * 3) % ARC_VARIANTS, flicker = 0.72 + 0.28 * hash(look.strike, j + 31)
      this.matrix.compose(this.start, this.quat, this.scale.setScalar(length))
      this.coreArcs[variant]!.setMatrixAt(j, this.matrix); this.sheathArcs[variant]!.setMatrixAt(j, this.matrix)
      this.coreArcs[variant]!.setColorAt(j, this.color.setRGB(1, 1, 1).lerp(this.energy, 0.25).multiplyScalar(0.5 + level * flicker * gain * 2.2))
      this.sheathArcs[variant]!.setColorAt(j, this.color.copy(this.energy).multiplyScalar(level * 0.22 * (0.7 + gain)))
    }

    // Shock rings on the floor and charge rings around the body.
    let shockSum = 0
    for (let k = 0; k < NA_SHOCK_RINGS; k++) {
      const radius = f.ring[k]!, level = f.ringLevel[k]! * look.shockPower * dimmer
      if (radius < 0.4 || level < 0.01) { this.shock.setMatrixAt(k, this.zero); continue }
      this.matrix.compose(this.position.set(0, 0.07, 0), this.quat.identity(), this.scale.set(radius, 1, radius))
      this.shock.setMatrixAt(k, this.matrix); this.shock.setColorAt(k, this.color.copy(this.energy).multiplyScalar(level * (1.2 + gain)))
      shockSum = Math.max(shockSum, level)
    }
    for (let k = 0; k < NA_CHARGE_RINGS; k++) {
      const level = f.charging[k]! * dimmer
      if (level < 0.02) { this.charging.setMatrixAt(k, this.zero); continue }
      const angle = f.spin * TAU * (k % 2 ? 1 : -1) + k * 2.1, size = 2.5 - 0.35 * k + 0.25 * Math.sin(f.spin * 20 + k)
      this.euler.set(0.5 * Math.sin(angle), angle, 0.5 * Math.cos(angle))
      this.quat.setFromEuler(this.euler)
      this.matrix.compose(this.position.set(0, NA_BODY_Y + f.bodyLift + (k - 1) * 0.9, f.bodyForward), this.quat, this.scale.setScalar(size))
      this.charging.setMatrixAt(k, this.matrix); this.charging.setColorAt(k, this.color.copy(this.energy).multiplyScalar(level * (1.1 + gain)))
    }

    // Floor channels.
    const floorLevel = Math.min(1.6, 0.14 + f.floor * 0.6 + shockSum * 0.7) * look.floorGlow * dimmer
    this.floor.emissive.copy(this.energy).multiplyScalar(floorLevel * (0.5 + 0.5 * gain))

    // Light spill. Each quadrant's lamp follows the towers of its two banks.
    this.coreLight.position.set(0, NA_BODY_Y + f.bodyLift, f.bodyForward); this.coreLight.color.copy(this.energy)
    this.coreLight.intensity = f.core * 16 * dimmer * gain
    this.spider.eyePoint.getWorldPosition(this.position); this.eyeLight.position.copy(this.position); this.eyeLight.color.copy(this.energy)
    this.eyeLight.intensity = f.eyes * 6 * dimmer * gain
    for (let q = 0; q < 4; q++) {
      const level = (f.bank[q * 2]! + f.bank[q * 2 + 1]!) / 2
      this.bankLights[q]!.color.copy(this.energy); this.bankLights[q]!.intensity = level * 14 * dimmer * gain
    }
    this.shockLight.color.copy(this.energy); this.shockLight.intensity = (shockSum * 26 + f.flash * 20) * dimmer * gain
    for (const { light, base } of this.fills) light.intensity = base * (0.55 + 0.45 * look.engage) * (0.7 + 0.4 * look.intensity)

    tint(this.dome.color, palette.background, 1.1).multiplyScalar(1 + f.flash * 0.6)
    tint(this.fog.color, palette.background, 1.25).multiplyScalar(1 + f.flash * 0.4)
    this.fog.density = 0.006 + look.haze * 0.026
    // The low tier drops the shadow map.
    this.key.castShadow = quality !== 'low'

    for (const mesh of this.instanced) { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true }
  }

  /** Triangles in the permanent structure plus every instance of the moving families. */
  triangles() {
    const per = (geometry: Three.BufferGeometry) => (geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3
    let count = 0
    this.geometries.forEach(geometry => { count += per(geometry) })
    for (const mesh of this.instanced) count += per(mesh.geometry) * (mesh.count - 1)
    return Math.round(count)
  }

  /** Bank count, for tests and diagnostics. */
  get banks() { return NA_BANKS }
  get farRadius() { return NA_TOWER_FAR }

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
