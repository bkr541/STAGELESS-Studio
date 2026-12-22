import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import {
  FIVE_AM_ELEMENTS, FIVE_AM_CELL_COUNT, FIVE_AM_ROOM, FIVE_AM_ZONES, fiveAmCellBrightness,
  type FiveAmElement, type FiveAmRole, type FiveAmType,
} from './FiveAmDomain'
import type { FiveAmPerformance } from './FiveAmPerformance'

/**
 * Calibration. `AMBIENT_GAIN` turns Room Visibility into the ambient light that makes the unlit hall read at the owner's "10 percent"
 * reference (mean display luma about 0.048); `POOL_GAIN` is how much real light each lit element sends into the room, set so a drop with
 * every type at full brightness lands near 70 percent of a fully lit hall (about 0.34). Both were measured with the browser review script.
 */
export const FIVE_AM_AMBIENT_GAIN = 1.3
export const FIVE_AM_POOL_GAIN = 14
/** HDR boost of an emitting cell so bloom picks it up. */
const CELL_GAIN = 3.2
const PANEL_GAIN = 1.4
const OFF_GLOW = 0.03
/** How strongly each type lights the room around it (point-light pool and floor/wall glow). */
const SPILL: Readonly<Record<FiveAmType, number>> = { column: 0.55, leaner: 0.45, pendant: 0.7, truss: 0.6, window: 1, floor: 0.35, door: 0.5 }

const F = FIVE_AM_ROOM.floorY

interface Glow { readonly slot: number; readonly gain: number }

/**
 * Everything 5AM adds to the shared Three scene: the 56 lighting elements as instanced emissive cells and window panels, the soft light
 * pools they throw on the floor and walls, a fixed pool of eight point lights (one per slice of the nave) that really illuminates the
 * hall, a dim ambient fill, and haze. The model itself is only re-surfaced (the floor is made glossy); it is never lit by anything but
 * these. Created once per activation; nothing is allocated per frame.
 */
export class FiveAmScene {
  private readonly T: Cinema2ThreeLibrary['THREE']
  private readonly group: Three.Group
  private readonly cells: Three.InstancedMesh
  private readonly cellSlot: Uint16Array
  private readonly cellU: Float32Array
  private readonly panels: { mesh: Three.Mesh; slot: number }[] = []
  private readonly floorPools: Three.InstancedMesh
  private readonly floorGlow: Glow[] = []
  private readonly wallWashes: Three.InstancedMesh
  private readonly washGlow: Glow[] = []
  private readonly ambient: Three.AmbientLight
  private readonly lights: Three.PointLight[] = []
  private readonly zoneWeight = new Float32Array(FIVE_AM_ZONES)
  private readonly zoneColor: Three.Color[]
  private readonly geometries = new Set<Three.BufferGeometry>()
  private readonly materials = new Set<Three.Material>()
  private readonly textures = new Set<Three.Texture>()
  private readonly color: Three.Color
  private readonly tint: Three.Color
  private readonly fog: Three.FogExp2
  private fogScene: Three.Scene | null = null
  private previousFog: Three.Scene['fog'] = null
  private disposed = false

  constructor(library: Cinema2ThreeLibrary, private readonly model: Three.Object3D) {
    const T = this.T = library.THREE
    this.color = new T.Color(); this.tint = new T.Color()
    this.zoneColor = Array.from({ length: FIVE_AM_ZONES }, () => new T.Color())
    this.group = new T.Group(); this.group.name = 'five-am-lighting'
    this.fog = new T.FogExp2(0x05070b, 0.014)

    // The warehouse floor was authored fully rough; a wet-concrete finish lets the pools and lights read on it.
    model.traverse(object => {
      const mesh = object as Three.Mesh
      if (!mesh.isMesh) return
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        const standard = material as Three.MeshStandardMaterial
        if (standard.name === 'material' && standard.isMeshStandardMaterial) { standard.roughness = 0.38; standard.metalness = 0.08 }
      }
    })

    // Emissive cells: one draw call for every tube, pixel and strip in the hall.
    const cellGeometry = new T.CylinderGeometry(1, 1, 1, 6, 1); this.geometries.add(cellGeometry)
    const cellMaterial = new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false }); this.materials.add(cellMaterial)
    this.cells = new T.InstancedMesh(cellGeometry, cellMaterial, FIVE_AM_CELL_COUNT)
    this.cells.frustumCulled = false
    this.cellSlot = new Uint16Array(FIVE_AM_CELL_COUNT); this.cellU = new Float32Array(FIVE_AM_CELL_COUNT)
    const matrix = new T.Matrix4(), quaternion = new T.Quaternion(), up = new T.Vector3(0, 1, 0), axis = new T.Vector3(), position = new T.Vector3(), scale = new T.Vector3()
    let c = 0
    for (const e of FIVE_AM_ELEMENTS) {
      for (const cell of e.cells) {
        axis.set(cell.axis[0], cell.axis[1], cell.axis[2]); quaternion.setFromUnitVectors(up, axis)
        position.set(cell.position[0], cell.position[1], cell.position[2]); scale.set(cell.radius, cell.length, cell.radius)
        matrix.compose(position, quaternion, scale)
        this.cells.setMatrixAt(c, matrix); this.cells.setColorAt(c, this.color.setRGB(OFF_GLOW, OFF_GLOW, OFF_GLOW))
        this.cellSlot[c] = e.slot; this.cellU[c] = cell.u; c++
      }
    }
    this.group.add(this.cells)

    // Window backlights: a glowing pane set just inside each glazed opening.
    const panelMaterials = new Map<number, Three.MeshBasicMaterial>()
    for (const e of FIVE_AM_ELEMENTS) {
      if (!e.panel) continue
      const material = new T.MeshBasicMaterial({ color: 0x000000, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: T.DoubleSide })
      panelMaterials.set(e.slot, material); this.materials.add(material)
      const geometry = new T.PlaneGeometry(e.panel.size[0], e.panel.size[1]); this.geometries.add(geometry)
      const mesh = new T.Mesh(geometry, material)
      mesh.position.set(e.center[0], e.center[1], e.center[2]); mesh.rotation.y = e.panel.normal[2] < 0 ? Math.PI : 0
      mesh.frustumCulled = false
      this.group.add(mesh); this.panels.push({ mesh, slot: e.slot })
    }

    // Soft light pools: radial-gradient planes lying on the floor and standing against the walls, one per element.
    const pool = this.makePoolTexture()
    const poolMaterial = new T.MeshBasicMaterial({ map: pool, color: 0xffffff, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: T.DoubleSide }); this.materials.add(poolMaterial)
    const flat = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.geometries.add(flat)
    const upright = new T.PlaneGeometry(1, 1); this.geometries.add(upright)
    const floorEntries: { e: FiveAmElement; w: number; d: number; x: number; z: number }[] = []
    const wallEntries: { e: FiveAmElement; w: number; h: number; x: number; y: number; z: number; flip: boolean }[] = []
    for (const e of FIVE_AM_ELEMENTS) {
      const [x, , z] = e.center, front = z > FIVE_AM_ROOM.zMid
      switch (e.type) {
        // Column tubes and leaners also wash the wall or column face they sit on.
        case 'column': floorEntries.push({ e, w: 3.4, d: 1.1, x, z: z + (front ? -0.9 : 0.9) }); wallEntries.push({ e, w: 1.2, h: 3.4, x, y: F + 1.7, z: front ? FIVE_AM_ROOM.frontFaceZ - 0.04 : FIVE_AM_ROOM.backFaceZ + 0.04, flip: front }); break
        case 'leaner': floorEntries.push({ e, w: 2.6, d: 1.6, x, z }); wallEntries.push({ e, w: 1.0, h: 2.6, x, y: F + 1.2, z: front ? -0.22 : -10.0, flip: front }); break
        case 'pendant': floorEntries.push({ e, w: 4.2, d: 4.2, x, z }); break
        case 'truss': floorEntries.push({ e, w: 3.6, d: 4.4, x, z }); break
        case 'window': floorEntries.push({ e, w: Math.max(3, e.panel!.size[0] * 0.8), d: 2.6, x, z: z + e.side * 2 }); break
        case 'floor': floorEntries.push({ e, w: 26, d: 1.2, x: 1.8, z }); break
        case 'door': floorEntries.push({ e, w: 2.2, d: 3.6, x: 15.6, z }); break
      }
    }
    this.floorPools = new T.InstancedMesh(flat, poolMaterial, floorEntries.length); this.floorPools.frustumCulled = false
    floorEntries.forEach((p, i) => {
      matrix.compose(position.set(p.x, F + 0.03, p.z), quaternion.identity(), scale.set(p.w, 1, p.d))
      this.floorPools.setMatrixAt(i, matrix); this.floorPools.setColorAt(i, this.color.setRGB(0, 0, 0)); this.floorGlow.push({ slot: p.e.slot, gain: SPILL[p.e.type] })
    })
    this.wallWashes = new T.InstancedMesh(upright, poolMaterial, wallEntries.length); this.wallWashes.frustumCulled = false
    wallEntries.forEach((p, i) => {
      matrix.compose(position.set(p.x, p.y, p.z), quaternion.setFromAxisAngle(up, p.flip ? Math.PI : 0), scale.set(p.w, p.h, 1))
      this.wallWashes.setMatrixAt(i, matrix); this.wallWashes.setColorAt(i, this.color.setRGB(0, 0, 0)); this.washGlow.push({ slot: p.e.slot, gain: SPILL[p.e.type] })
    })
    this.group.add(this.floorPools, this.wallWashes)

    // Real light: ambient fill plus one point light per slice of the nave. The count never changes, so no shader recompiles.
    this.ambient = new T.AmbientLight(0xb8c6e6, 0.1)
    this.group.add(this.ambient)
    const span = FIVE_AM_ROOM.xMax - FIVE_AM_ROOM.xMin
    for (let z = 0; z < FIVE_AM_ZONES; z++) {
      const light = new T.PointLight(0xffffff, 0, 8, 2)
      light.position.set(FIVE_AM_ROOM.xMin + (z + 0.5) * span / FIVE_AM_ZONES, F + 3.4, FIVE_AM_ROOM.zMid)
      this.group.add(light); this.lights.push(light)
    }
    model.add(this.group)
  }

  private makePoolTexture() {
    const T = this.T, size = 64
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = size
    const g = canvas.getContext('2d')!, grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.35, 'rgba(255,255,255,0.45)'); grad.addColorStop(0.7, 'rgba(255,255,255,0.1)'); grad.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grad; g.fillRect(0, 0, size, size)
    const texture = new T.CanvasTexture(canvas); texture.colorSpace = T.SRGBColorSpace
    this.textures.add(texture)
    return texture
  }

  get ready() { return !this.disposed }

  triangles() { return FIVE_AM_CELL_COUNT * 12 + this.panels.length * 2 }

  /** The bridge's shared Three scene: haze belongs to it, and is put back on dispose. */
  prepareRender(_renderer: Three.WebGLRenderer, scene: Three.Scene) {
    if (this.fogScene !== scene) { this.fogScene = scene; this.previousFog = scene.fog }
    scene.fog = this.fog
  }

  private role(perf: FiveAmPerformance, role: FiveAmRole, out: Three.Color) {
    const value = perf.colors[role]
    return out.setRGB(value[0], value[1], value[2], this.T.SRGBColorSpace)
  }

  apply(perf: FiveAmPerformance, _quality: string) {
    if (this.disposed) return
    const field = perf.field, master = perf.intensity
    const tick = Math.floor(perf.beat * 4)
    // Cells.
    const cells = this.cells, colorArray = cells.instanceColor!.array as Float32Array
    for (let i = 0; i < FIVE_AM_CELL_COUNT; i++) {
      const slot = this.cellSlot[i]!, e = FIVE_AM_ELEMENTS[slot]!
      const b = fiveAmCellBrightness(field.level[slot]!, field.head[slot]!, field.spark[slot]!, this.cellU[i]!, i, tick)
      this.role(perf, e.role, this.color).multiplyScalar(OFF_GLOW + b * master * CELL_GAIN)
      colorArray[i * 3] = this.color.r; colorArray[i * 3 + 1] = this.color.g; colorArray[i * 3 + 2] = this.color.b
    }
    cells.instanceColor!.needsUpdate = true
    // Window panels.
    for (const { mesh, slot } of this.panels) {
      const e = FIVE_AM_ELEMENTS[slot]!
      const material = mesh.material as Three.MeshBasicMaterial
      this.role(perf, e.role, material.color).multiplyScalar(field.level[slot]! * master * PANEL_GAIN)
    }
    // Floor pools and wall washes.
    this.writeGlow(this.floorPools, this.floorGlow, perf, 0.5)
    this.writeGlow(this.wallWashes, this.washGlow, perf, 0.35)
    // Real light.
    this.zoneWeight.fill(0)
    for (const c of this.zoneColor) c.setRGB(0, 0, 0)
    for (const e of FIVE_AM_ELEMENTS) {
      const w = field.level[e.slot]! * SPILL[e.type]
      if (w <= 0) continue
      this.zoneWeight[e.zone] += w
      this.zoneColor[e.zone]!.add(this.role(perf, e.role, this.tint).multiplyScalar(w))
    }
    for (let z = 0; z < FIVE_AM_ZONES; z++) {
      const light = this.lights[z]!, w = this.zoneWeight[z]!
      // A neighbouring slice's lit elements spill a little into this one, so a chase reads as a moving pool rather than eight steps.
      const spill = ((this.zoneWeight[z - 1] ?? 0) + (this.zoneWeight[z + 1] ?? 0)) * 0.18
      if (w + spill <= 0) { light.intensity = 0; continue }
      light.color.copy(this.zoneColor[z]!).multiplyScalar(1 / Math.max(w, 1e-4))
      light.intensity = FIVE_AM_POOL_GAIN * perf.spill * master * (w + spill) * (1 + field.flash * 0.35)
    }
    this.ambient.intensity = FIVE_AM_AMBIENT_GAIN * perf.visibility
    // Haze.
    const bg = perf.palette.background
    this.fog.color.setRGB(bg[0], bg[1], bg[2], this.T.SRGBColorSpace).multiplyScalar(1 + field.flash * 0.6)
    this.fog.density = 0.006 + perf.haze * 0.02
  }

  private writeGlow(mesh: Three.InstancedMesh, entries: readonly Glow[], perf: FiveAmPerformance, gain: number) {
    const array = mesh.instanceColor!.array as Float32Array
    for (let i = 0; i < entries.length; i++) {
      const { slot, gain: g } = entries[i]!, e = FIVE_AM_ELEMENTS[slot]!
      this.role(perf, e.role, this.color).multiplyScalar(perf.field.level[slot]! * perf.intensity * perf.spill * g * gain)
      array[i * 3] = this.color.r; array[i * 3 + 1] = this.color.g; array[i * 3 + 2] = this.color.b
    }
    mesh.instanceColor!.needsUpdate = true
  }

  dispose() {
    this.disposed = true
    if (this.fogScene && this.fogScene.fog === this.fog) this.fogScene.fog = this.previousFog
    this.model.remove(this.group)
    for (const geometry of this.geometries) geometry.dispose()
    for (const material of this.materials) material.dispose()
    for (const texture of this.textures) texture.dispose()
    this.cells.dispose(); this.floorPools.dispose(); this.wallWashes.dispose()
  }
}
