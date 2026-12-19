import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
// The block shares Thunder God's generic merged-geometry builder and deterministic surface maps.
import { ThunderGodBuilder, type ThunderGodMerge } from '../thunderGod/ThunderGodBuilder'
import { createThunderGodSurface, type ThunderGodSurfaceKind, type ThunderGodSurfaceMaps } from '../thunderGod/ThunderGodMaterials'
import {
  AFTERSTREET_PANELS, AFTERSTREET_WINDOWS, AS_COLUMNS, AS_COLUMN_SPACING, AS_FACADE_X, AS_FIRST_COLUMN_Z, AS_FIRST_FLOOR_Y, AS_FLOORS, AS_FLOOR_HEIGHT,
  AS_PANELS, AS_PANEL_Z, AS_ROAD_SEGMENTS, AS_SLATS, AS_STRIPS, AS_WINDOWS,
} from './AfterstreetDomain'
import type { AfterstreetPerformance } from './AfterstreetPerformance'
import { AfterstreetLettering } from './AfterstreetText'

/** Width of the sculpture across the street, and where it hangs. */
export const AS_SCULPTURE_WIDTH = 9.2
const SCULPTURE_HOME: readonly [number, number, number] = [0, 3.62, 0.3]
const SLAT_BOTTOM = 2.1, SLAT_PITCH = 0.245, SLAT_STOW = 4.45, TRUSS_Y = 7.15

const seeded = (seed: number) => () => {
  let t = (seed = (seed + 0x6d2b79f5) | 0)
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

interface Panel { group: Three.Group; strips: Three.InstancedMesh; bracket: Three.Mesh; home: (typeof AFTERSTREET_PANELS)[number] }

/**
 * The night block in native Y-up: a wet-dark street between two apartment facades, a graffiti barrier carrying the typed lettering, the
 * supplied sculpture in front of a rolling shutter, and seven display panels hung from a truss. Permanent structure is merged by material;
 * every window, strip and segment is an instance, so a frame only changes transforms and colors.
 */
export class AfterstreetScene {
  readonly root: Three.Group
  private readonly materials = new Set<Three.Material>()
  private readonly geometries = new Set<Three.BufferGeometry>()
  private readonly textures: Three.Texture[] = []
  private readonly instanced: Three.InstancedMesh[] = []
  private readonly windows: Three.InstancedMesh
  private readonly ledges: Three.InstancedMesh
  private readonly road: Three.InstancedMesh
  private readonly slats: Three.InstancedMesh
  private readonly slatLines: Three.InstancedMesh
  private readonly plinth: Three.InstancedMesh
  private readonly lampHeads: Three.InstancedMesh
  private readonly panels: Panel[] = []
  private readonly reveal: Three.MeshBasicMaterial
  private readonly sculpture: Three.Group
  private readonly lettering: AfterstreetLettering
  private readonly blueLights: Three.PointLight[] = []
  private readonly pinkLights: Three.PointLight[] = []
  private readonly lampLights: Three.PointLight[] = []
  private readonly revealLight: Three.PointLight
  private readonly fills: { light: Three.Light; base: number }[] = []
  private readonly key: Three.DirectionalLight
  private readonly sky: Three.MeshBasicMaterial
  private readonly farWindows: Three.MeshBasicMaterial
  private readonly fog: Three.FogExp2
  private fogScene: Three.Scene | null = null
  private previousFog: Three.Scene['fog'] = null
  private readonly dummy: Three.Object3D
  private readonly color: Three.Color
  private readonly blue: Three.Color
  private readonly pink: Three.Color
  private readonly warm: Three.Color
  private readonly paint: Three.Color
  private readonly glass: Three.Color
  private readonly white: Three.Color
  private disposed = false

  constructor(private readonly library: Cinema2ThreeLibrary, merge: ThunderGodMerge, parent: Three.Object3D, model: Three.Object3D) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'afterstreet-world'; parent.add(this.root)
    this.dummy = new T.Object3D()
    this.color = new T.Color(); this.blue = new T.Color(); this.pink = new T.Color(); this.warm = new T.Color(); this.paint = new T.Color()
    this.glass = new T.Color(); this.white = new T.Color(1, 1, 1)
    this.fog = new T.FogExp2(0x141a2c, 0.008)

    // ── Surfaces ────────────────────────────────────────────────────────────
    const maps = Object.fromEntries((['stone', 'metal'] as ThunderGodSurfaceKind[]).map(kind => {
      const made = createThunderGodSurface(library, kind); this.textures.push(made.map, made.normalMap, made.roughnessMap); return [kind, made]
    })) as Record<'stone' | 'metal', ThunderGodSurfaceMaps>
    const surface = (name: string, kind: 'stone' | 'metal', color: number, metalness: number, roughness: number, uv: number, normal: number) => {
      const m = new T.MeshStandardMaterial({ color, metalness, roughness, map: maps[kind].map, normalMap: maps[kind].normalMap, roughnessMap: maps[kind].roughnessMap })
      m.name = name; m.userData.uv = uv; m.normalScale.set(normal, normal)
      this.materials.add(m); return m
    }
    const s = {
      wall: surface('facade render', 'stone', 0xc3c6d4, 0, 0.86, 0.3, 0.25), trim: surface('facade trim', 'stone', 0x6a7188, 0, 0.8, 0.5, 0.3),
      frame: surface('window frame', 'metal', 0x39415c, 0.35, 0.6, 1, 0.3), asphalt: surface('street slab', 'stone', 0x5a617a, 0.05, 0.52, 0.42, 0.45),
      curb: surface('curb', 'stone', 0x6c7288, 0, 0.82, 0.5, 0.4), barrier: surface('tag barrier', 'metal', 0x2b3148, 0.3, 0.55, 0.45, 0.35),
      steel: surface('truss steel', 'metal', 0x565f7c, 0.6, 0.5, 1, 0.4), panel: surface('panel cabinet', 'metal', 0x2e3346, 0.45, 0.52, 0.9, 0.3),
      shutter: surface('shutter slat', 'metal', 0xb56a4e, 0.15, 0.6, 0.6, 0.35), far: surface('far block', 'stone', 0x262c41, 0, 0.95, 0.15, 0.2),
      paintLine: surface('lane paint', 'stone', 0xc9cede, 0, 0.7, 1, 0.2),
    }
    const lamp = (name: string, color = 0xffffff) => { const m = new T.MeshBasicMaterial({ color }); m.name = name; this.materials.add(m); return m }
    const uvScale = (material: Three.Material) => (material.userData.uv as number | undefined) ?? 1
    const near = new ThunderGodBuilder(library, merge, this.geometries, uvScale)
    const far = new ThunderGodBuilder(library, merge, this.geometries, uvScale)

    // ── Street ──────────────────────────────────────────────────────────────
    near.box(s.barrier, 18, 0.2, 40, [0, -0.16, 8], 0)
    for (let i = -3; i <= 2; i++) for (let j = 0; j < 15; j++) near.box(s.asphalt, 2.38, 0.08, 2.38, [i * 2.4 + 1.2, -0.04, 24.6 - j * 2.4], 0.012)
    for (const side of [-1, 1]) {
      near.box(s.curb, 1.5, 0.26, 36, [side * 7.95, 0.1, 8], 0.04)
      near.box(s.trim, 0.18, 0.3, 36, [side * 7.2, 0.1, 8], 0.03)
      for (let j = 0; j < 8; j++) near.box(s.paintLine, 0.11, 0.012, 1.3, [side * 2.2, 0.006, 20 - j * 3.1], 0)
    }

    // ── Apartment facades ───────────────────────────────────────────────────
    const zStart = AS_FIRST_COLUMN_Z + AS_COLUMN_SPACING / 2, zEnd = AS_FIRST_COLUMN_Z - (AS_COLUMNS - 0.5) * AS_COLUMN_SPACING
    const length = zStart - zEnd, middle = (zStart + zEnd) / 2, top = AS_FIRST_FLOOR_Y + (AS_FLOORS - 0.45) * AS_FLOOR_HEIGHT
    for (const side of [-1, 1]) {
      const face = side * AS_FACADE_X
      near.box(s.wall, 0.5, top + 0.4, length, [face + side * 0.3, (top + 0.4) / 2, middle], 0)
      near.box(s.trim, 0.32, 0.5, length, [face, 0.5, middle], 0.04)
      near.box(s.trim, 0.5, 0.34, length, [face - side * 0.04, top + 0.4, middle], 0.06)
      for (let floor = 0; floor < AS_FLOORS; floor++) near.box(s.trim, 0.3, 0.09, length, [face - side * 0.04, AS_FIRST_FLOOR_Y + floor * AS_FLOOR_HEIGHT - 0.66, middle], 0.02)
      for (let column = 0; column <= AS_COLUMNS; column += 3) {
        const z = zStart - column * AS_COLUMN_SPACING
        near.box(s.trim, 0.28, top + 0.2, 0.16, [face - side * 0.02, (top + 0.2) / 2, z], 0.04)
      }
      near.rod(s.shutter, [face - side * 0.24, 0.2, zEnd + 2.9], [face - side * 0.24, top + 0.3, zEnd + 2.9], 0.05)
    }
    for (const w of AFTERSTREET_WINDOWS) {
      const [x, y, z] = w.position, out = x - w.side * 0.02
      // Frame proud of the glass, with one mullion and one transom.
      for (const dy of [-0.5, 0.5]) near.box(s.frame, 0.16, 0.08, 1.02, [out, y + dy, z], 0.015)
      for (const dz of [-0.47, 0.47]) near.box(s.frame, 0.16, 1.0, 0.08, [out, y, z + dz], 0.015)
      near.box(s.frame, 0.07, 0.95, 0.045, [out, y, z], 0)
      near.box(s.frame, 0.07, 0.045, 0.9, [out, y + 0.1, z], 0)
      near.box(s.trim, 0.28, 0.07, 1.12, [x - w.side * 0.07, y - 0.57, z], 0.015)
    }

    // ── Barrier, shutter frame and truss ────────────────────────────────────
    near.box(s.barrier, 11.4, 1.95, 0.55, [0, 0.975, 0.22], 0.06)
    near.box(s.steel, 11.55, 0.1, 0.68, [0, 2.0, 0.22], 0.025)
    for (const side of [-1, 1]) {
      near.box(s.panel, 0.42, 1.86, 0.14, [side * 5.22, 0.96, 0.52], 0.03)
      near.box(s.steel, 0.34, 4.9, 0.42, [side * 5.6, 2.45, -0.55], 0.05)
      near.box(s.steel, 0.3, TRUSS_Y + 0.7, 0.3, [side * 7.35, (TRUSS_Y + 0.7) / 2, AS_PANEL_Z - 0.35], 0.04)
      near.rod(s.steel, [side * 5.6, 4.7, -0.7], [side * 7.3, TRUSS_Y - 0.45, AS_PANEL_Z - 0.35], 0.07)
    }
    near.box(s.steel, 11.6, 0.34, 0.46, [0, 4.55, -0.55], 0.05)
    for (const y of [TRUSS_Y - 0.45, TRUSS_Y + 0.25]) near.box(s.steel, 14.9, 0.13, 0.16, [0, y, AS_PANEL_Z - 0.35], 0.025)
    for (let i = 0; i < 12; i++) {
      const x = -7.35 + i * 14.7 / 12, next = x + 14.7 / 12
      near.rod(s.steel, [x, TRUSS_Y - 0.45, AS_PANEL_Z - 0.35], [next, TRUSS_Y + 0.25, AS_PANEL_Z - 0.35], 0.035)
      near.rod(s.steel, [next, TRUSS_Y - 0.45, AS_PANEL_Z - 0.35], [next, TRUSS_Y + 0.25, AS_PANEL_Z - 0.35], 0.028)
    }

    // ── Street lamps ────────────────────────────────────────────────────────
    for (const side of [-1, 1]) {
      near.box(s.steel, 0.16, 4.15, 0.16, [side * 7.75, 2.3, 3.2], 0.03)
      near.box(s.steel, 1.5, 0.11, 0.11, [side * 7.05, 4.34, 3.2], 0.025)
      near.box(s.trim, 0.34, 0.14, 0.34, [side * 7.75, 0.28, 3.2], 0.04)
      near.box(s.steel, 0.86, 0.09, 0.4, [side * 6.3, 4.34, 3.2], 0.03)
    }

    // ── The blocks behind ───────────────────────────────────────────────────
    const random = seeded(4711), farSpots: [number, number, number][] = []
    for (let i = 0; i < 16; i++) {
      const x = -26 + i * 3.5 + (random() - 0.5) * 1.4, height = 5 + random() * (Math.abs(x) < 7 ? 3.6 : 9), width = 2.4 + random() * 1.4, z = -10 - random() * 9
      far.box(s.far, width, height, 2.4, [x, height / 2, z], 0.06)
      for (let floor = 1; floor < height - 0.8; floor += 0.95) for (let k = -width / 2 + 0.45; k < width / 2 - 0.3; k += 0.7) {
        if (random() < 0.14) farSpots.push([x + k, floor, z + 1.22])
      }
    }
    near.build(this.root, true)
    far.build(this.root, false)

    // ── Windows and other lit families ──────────────────────────────────────
    const lit = lamp('street lamp glass')
    const instances = (geometry: Three.BufferGeometry, material: Three.Material, count: number, holder: Three.Object3D = this.root) => {
      this.geometries.add(geometry)
      const mesh = new T.InstancedMesh(geometry, material, count)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.frustumCulled = false
      for (let i = 0; i < count; i++) mesh.setColorAt(i, this.white)
      this.instanced.push(mesh); holder.add(mesh)
      return mesh
    }
    const put = (mesh: Three.InstancedMesh, i: number, x: number, y: number, z: number, scaleY = 1) => {
      this.dummy.position.set(x, y, z); this.dummy.rotation.set(0, 0, 0); this.dummy.scale.set(1, scaleY, 1); this.dummy.updateMatrix()
      mesh.setMatrixAt(i, this.dummy.matrix)
    }
    const pane = new T.BoxGeometry(0.05, 0.96, 0.9), panePosition = pane.getAttribute('position')
    const shade = new Float32Array(panePosition.count * 3)
    // Glass is a little brighter toward the top, where it would catch the sky.
    for (let i = 0; i < panePosition.count; i++) shade.fill(panePosition.getY(i) > 0 ? 1.18 : 0.78, i * 3, i * 3 + 3)
    pane.setAttribute('color', new T.BufferAttribute(shade, 3))
    const glassLamp = lamp('window glass'); glassLamp.vertexColors = true
    this.windows = instances(pane, glassLamp, AS_WINDOWS)
    for (const w of AFTERSTREET_WINDOWS) put(this.windows, w.index, w.position[0] + w.side * 0.02, w.position[1], w.position[2])
    this.ledges = instances(new T.BoxGeometry(0.05, 0.045, length - 0.3), lit, AS_FLOORS * 2)
    for (let f = 0; f < AS_FLOORS * 2; f++) {
      const side = f < AS_FLOORS ? -1 : 1, floor = f % AS_FLOORS
      put(this.ledges, f, side * (AS_FACADE_X - 0.2), AS_FIRST_FLOOR_Y + floor * AS_FLOOR_HEIGHT - 0.73, middle)
    }
    this.road = instances(new T.BoxGeometry(0.09, 0.03, 1.5), lit, AS_ROAD_SEGMENTS * 2)
    for (let i = 0; i < AS_ROAD_SEGMENTS * 2; i++) put(this.road, i, (i < AS_ROAD_SEGMENTS ? -1 : 1) * 5.75, 0.02, 20.4 - (i % AS_ROAD_SEGMENTS) * 1.72)
    this.plinth = instances(new T.BoxGeometry(0.1, 1.36, 0.06), lit, 2)
    for (const [i, side] of [-1, 1].entries()) put(this.plinth, i, side * 5.22, 0.98, 0.62)
    this.lampHeads = instances(new T.BoxGeometry(0.8, 0.07, 0.34), lit, 2)
    for (const [i, side] of [-1, 1].entries()) put(this.lampHeads, i, side * 6.3, 4.27, 3.2)
    this.slats = instances(new T.BoxGeometry(10.5, 0.21, 0.09), s.shutter, AS_SLATS)
    this.slatLines = instances(new T.BoxGeometry(10.4, 0.022, 0.02), lit, AS_SLATS)

    // Behind the shutter: a glow that only shows as it rolls up.
    this.reveal = lamp('shutter reveal', 0x000000)
    const revealGeometry = new T.PlaneGeometry(10.8, 2.35); this.geometries.add(revealGeometry)
    const glow = new T.Mesh(revealGeometry, this.reveal); glow.position.set(0, 3.2, -1.05); this.root.add(glow)

    // ── Display panels ──────────────────────────────────────────────────────
    for (const home of AFTERSTREET_PANELS) {
      const group = new T.Group(); group.name = 'afterstreet-panel'; this.root.add(group)
      const cabinet = new ThunderGodBuilder(library, merge, this.geometries, uvScale)
      cabinet.box(s.panel, home.width, home.height, 0.22, [0, 0, 0], 0.035)
      for (const y of [-1, 1]) cabinet.box(s.steel, home.width + 0.08, 0.055, 0.27, [0, y * (home.height / 2 - 0.01), 0], 0.012)
      for (const x of [-1, 1]) cabinet.box(s.steel, 0.055, home.height, 0.27, [x * (home.width / 2 - 0.01), 0, 0], 0.012)
      cabinet.build(group, true)
      const strips = instances(new T.BoxGeometry(home.width * 0.66, 0.05, 0.03), lit, AS_STRIPS, group)
      for (let i = 0; i < AS_STRIPS; i++) put(strips, i, 0, (i - 1.5) * home.height * 0.19, 0.13)
      const bracketGeometry = new T.BoxGeometry(0.08, 1, 0.08); this.geometries.add(bracketGeometry)
      const bracket = new T.Mesh(bracketGeometry, s.steel); this.root.add(bracket)
      this.panels.push({ group, strips, bracket, home })
    }

    // ── Far windows and sky ─────────────────────────────────────────────────
    this.farWindows = lamp('far windows')
    const farGeometry = new T.PlaneGeometry(0.34, 0.42); this.geometries.add(farGeometry)
    const distant = new T.InstancedMesh(farGeometry, this.farWindows, farSpots.length)
    farSpots.forEach((spot, i) => { put(distant, i, ...spot); distant.setColorAt(i, this.color.setRGB(1, i % 3 ? 0.82 : 0.95, i % 3 ? 0.55 : 1)) })
    this.instanced.push(distant); this.root.add(distant)
    this.sky = lamp('night sky'); this.sky.fog = false; this.sky.side = T.BackSide
    const skyGeometry = new T.SphereGeometry(90, 24, 12); this.geometries.add(skyGeometry)
    this.root.add(new T.Mesh(skyGeometry, this.sky))

    // ── The sculpture ───────────────────────────────────────────────────────
    this.sculpture = new T.Group(); this.sculpture.name = 'afterstreet-sculpture'; this.root.add(this.sculpture)
    const turned = new T.Group(); turned.rotation.y = Math.PI / 2; turned.add(model); this.sculpture.add(turned)
    turned.updateMatrixWorld(true)
    const bounds = new T.Box3().setFromObject(turned, true), size = bounds.getSize(new T.Vector3()), center = bounds.getCenter(new T.Vector3())
    const scale = size.x > 0 ? AS_SCULPTURE_WIDTH / size.x : 1
    turned.scale.setScalar(scale)
    turned.position.copy(center).multiplyScalar(-scale)
    model.traverse(object => { const mesh = object as Three.Mesh; if (mesh.isMesh) { mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false } })

    this.lettering = new AfterstreetLettering(library)
    this.root.add(this.lettering.group)

    // ── Lighting ────────────────────────────────────────────────────────────
    const fill = (light: Three.Light) => { this.root.add(light); this.fills.push({ light, base: light.intensity }) }
    fill(new T.HemisphereLight(0x9aaede, 0x1c1620, 0.62))
    this.key = new T.DirectionalLight(0xdfe6ff, 0.75); this.key.position.set(3, 11, 15); this.key.target.position.set(0, 2, 0)
    this.key.shadow.mapSize.set(1024, 1024)
    Object.assign(this.key.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 2, far: 40 })
    this.key.shadow.bias = -0.0005; this.key.shadow.normalBias = 0.03
    this.root.add(this.key.target); fill(this.key)
    const point = (at: [number, number, number], range: number, list: Three.PointLight[]) => {
      const light = new T.PointLight(0xffffff, 0, range, 2); light.position.set(...at); this.root.add(light); list.push(light); return light
    }
    for (const [x, y, z] of [[-4.6, 5.2, 3.6], [-3.6, 4.2, 12]] as const) { point([x, y, z], 22, this.blueLights); point([-x, y, z], 22, this.pinkLights) }
    for (const side of [-1, 1]) point([side * 6.3, 4.05, 3.2], 9, this.lampLights)
    this.revealLight = new T.PointLight(0xffffff, 0, 7, 2); this.revealLight.position.set(0, 3.1, -0.9); this.root.add(this.revealLight)
  }

  get ready() { return !this.disposed }

  prepareRender(renderer: Three.WebGLRenderer, scene: Three.Scene) {
    if (this.fogScene !== scene) { this.fogScene = scene; this.previousFog = scene.fog }
    scene.fog = this.fog
    // The bridge only enables shadows for its own light rig; the key light here casts its own.
    renderer.shadowMap.enabled = this.key.castShadow
  }

  apply(look: AfterstreetPerformance, quality: string) {
    if (this.disposed) return
    const T = this.library.THREE, palette = look.palette, field = look.field
    const tint = (color: Three.Color, c: readonly number[], scale = 1) => color.setRGB(c[0]!, c[1]!, c[2]!, T.SRGBColorSpace).multiplyScalar(scale)
    tint(this.blue, palette.blue); tint(this.pink, palette.pink); tint(this.warm, palette.warm); tint(this.paint, palette.paint)
    tint(this.glass, palette.sky, 1.5)
    // Unchanged from the default upward; below it Master Intensity fades every emitter toward unlit glass.
    const dimmer = Math.min(1, look.intensity / 0.6), gain = 0.25 + look.intensity
    const lamp = (base: Three.Color, level: number, hot: number, rest: number) =>
      this.color.copy(base).multiplyScalar(rest + Math.max(0, Math.min(1, level)) * hot * gain).multiplyScalar(dimmer)

    for (const w of AFTERSTREET_WINDOWS) {
      const level = Math.min(1, field.windows[w.index]! * look.windowLight)
      this.color.copy(this.glass)
      if (w.warm) this.color.lerp(this.warm, Math.min(1, look.warmWindows * 1.6) * dimmer)
      if (level > 0.001) {
        const side = w.side < 0 ? this.blue : this.pink
        this.color.lerp(side, Math.min(1, level * 1.25) * dimmer).multiplyScalar(1 + level * level * gain * 1.5 * dimmer)
      }
      this.windows.setColorAt(w.index, this.color)
    }
    for (let f = 0; f < AS_FLOORS * 2; f++) this.ledges.setColorAt(f, lamp(f < AS_FLOORS ? this.blue : this.pink, field.ledges[f]! * look.neon, 1.7, 0.05))
    for (let i = 0; i < AS_ROAD_SEGMENTS * 2; i++) this.road.setColorAt(i, lamp(i < AS_ROAD_SEGMENTS ? this.blue : this.pink, field.road[i]! * look.neon, 1.8, 0.08))
    for (let i = 0; i < 2; i++) this.plinth.setColorAt(i, lamp(i ? this.pink : this.blue, field.plinth[i]! * look.neon, 1.9, 0.08))
    for (let i = 0; i < 2; i++) this.lampHeads.setColorAt(i, this.color.setRGB(1, 0.93, 0.8).multiplyScalar(0.35 + field.lamps * 1.5 * dimmer))

    // Shutter slats roll up behind the header.
    const lift = field.shutter * look.shutterLift * (SLAT_STOW - SLAT_BOTTOM)
    let slatSum = 0
    for (let i = 0; i < AS_SLATS; i++) {
      const y = Math.min(SLAT_STOW, SLAT_BOTTOM + i * SLAT_PITCH + lift)
      this.dummy.position.set(0, y, -0.82); this.dummy.rotation.set(0, 0, 0); this.dummy.scale.set(1, 1, 1); this.dummy.updateMatrix()
      this.slats.setMatrixAt(i, this.dummy.matrix)
      this.dummy.position.set(0, y - 0.1, -0.76); this.dummy.updateMatrix(); this.slatLines.setMatrixAt(i, this.dummy.matrix)
      this.color.copy(this.white)
      this.slats.setColorAt(i, this.color)
      slatSum += field.slats[i]!
      this.slatLines.setColorAt(i, lamp(this.pink, field.slats[i]! * look.neon, 1.4, 0.03).lerp(this.warm, 0.25 * dimmer))
    }
    const open = field.shutter * look.shutterLift
    this.reveal.color.copy(this.pink).lerp(this.blue, 0.35).multiplyScalar(open * gain * 1.6 * dimmer)
    this.revealLight.color.copy(this.pink)
    this.revealLight.intensity = (open * 20 + slatSum / AS_SLATS * 3) * dimmer

    // Display panels: each hangs and tilts on its own.
    for (let p = 0; p < AS_PANELS; p++) {
      const panel = this.panels[p]!, home = panel.home
      const y = home.y + (field.panelY[p]! - home.y) * look.panelTravel
      panel.group.position.set(home.x, y, AS_PANEL_Z + (p === 3 ? -0.05 : 0))
      panel.group.rotation.x = field.panelTilt[p]! * look.panelTravel
      const drop = TRUSS_Y - y
      panel.bracket.position.set(home.x, y + drop / 2, AS_PANEL_Z - 0.2)
      panel.bracket.scale.set(1, Math.max(0.05, Math.abs(drop)), 1)
      for (let i = 0; i < AS_STRIPS; i++) {
        panel.strips.setColorAt(i, lamp(home.pink ? this.pink : this.blue, field.strips[p * AS_STRIPS + i]! * look.panelLight, 2, 0.1))
      }
    }

    // The sculpture floats, and breathes on the hits.
    const motion = look.sculptureMotion * field.letters * look.engage, beat = look.beat
    this.sculpture.position.set(SCULPTURE_HOME[0], SCULPTURE_HOME[1] + Math.sin(beat * Math.PI / 4) * 0.09 * look.sculptureMotion * look.engage, SCULPTURE_HOME[2])
    this.sculpture.rotation.y = Math.sin(beat * Math.PI / 8) * 0.07 * look.sculptureMotion * look.engage
    this.sculpture.scale.setScalar(1 + (field.left + field.right) * 0.018 * motion)

    this.lettering.set(look.lines, look.textSize, look.textClockSec, look.textTransitions)
    this.lettering.apply(Math.min(1, field.letters * look.textGlow) * dimmer, beat, look.signals.kick * look.engage, look.textClockSec, this.paint, this.blue, this.pink)

    // Blue from the left, pink from the right: they light the facades and the two halves of the sculpture.
    this.blueLights.forEach((light, i) => { light.color.copy(this.blue); light.intensity = (26 + field.left * (i ? 30 : 46) * look.neon) * gain * dimmer })
    this.pinkLights.forEach((light, i) => { light.color.copy(this.pink); light.intensity = (26 + field.right * (i ? 30 : 46) * look.neon) * gain * dimmer })
    this.lampLights.forEach(light => { light.color.setRGB(1, 0.86, 0.66); light.intensity = 14 * field.lamps * dimmer })
    for (const { light, base } of this.fills) light.intensity = base * (0.65 + 0.35 * look.engage) * (0.7 + 0.4 * look.intensity)

    this.farWindows.color.setScalar(0.45 + 0.35 * look.engage * look.signals.energy)
    tint(this.sky.color, palette.sky, 0.92)
    tint(this.fog.color, palette.sky, 0.92)
    this.fog.density = 0.003 + look.haze * 0.022
    // The low tier drops the shadow map.
    this.key.castShadow = quality !== 'low'

    for (const mesh of this.instanced) { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true }
  }

  get letterCount() { return this.lettering.count }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    if (this.fogScene?.fog === this.fog) this.fogScene.fog = this.previousFog
    this.fogScene = null
    this.lettering.dispose()
    this.key.shadow.map?.dispose()
    this.instanced.forEach(mesh => mesh.dispose())
    this.geometries.forEach(geometry => geometry.dispose())
    this.materials.forEach(material => material.dispose())
    this.textures.forEach(texture => texture.dispose())
    // The sculpture's geometry and textures belong to the asset lease; only detach it here.
    this.sculpture.clear()
    this.root.removeFromParent()
  }
}
