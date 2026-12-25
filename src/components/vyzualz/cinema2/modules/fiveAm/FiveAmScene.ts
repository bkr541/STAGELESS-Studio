import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import {
  FIVE_AM_ELEMENTS, FIVE_AM_CELL_COUNT, FIVE_AM_ROOM, FIVE_AM_ZONES,
  type FiveAmElement, type FiveAmRole, type FiveAmType,
} from './FiveAmDomain'
import type { FiveAmPerformance } from './FiveAmPerformance'
import { FiveAmHall } from './FiveAmHall'

/** How much real light each lit element sends into the hall. */
export const FIVE_AM_POOL_GAIN = 6
/** HDR boost of an emitting cell so bloom picks it up. */
const CELL_GAIN = 3.2
const PANEL_GAIN = 0.8
/** A gate square is far larger than a tube, so it is driven less hard to keep its edges through the bloom. */
const SQUARE_GAIN = 1.5
/** An unlit square shows this much of a tube's glass glow: it has many times the area, and the hall should stay dark. */
const SQUARE_OFF = 0.3
/** The overhead bars are the main source, so they burn brighter than the rest. */
const OVERHEAD_GAIN = 1.35
/** Where the two blinders sit over the aisle, and how wide they open: one near the camera, one far down the tunnel. */
const BLINDERS: readonly (readonly [number, number, number])[] = [[17, 7.6, 11], [72, 5.6, 17]]
/** An unlit tube's pale glass, at the default Room Visibility. */
const OFF_GLOW = 0.015
/** How strongly each type lights the room around it (point-light pool and floor/wall glow). */
const SPILL: Readonly<Record<FiveAmType, number>> = { column: 0.4, leaner: 0.4, aframe: 0.45, portal: 0.6, truss: 0.55, bundle: 0.35, pendant: 0.4, edge: 0.2, window: 1, floor: 0.35, door: 0.5 }

const F = FIVE_AM_ROOM.floorY

interface Glow { readonly slot: number; readonly gain: number }

/**
 * Everything 5AM puts in the shared Three scene: the warehouse (`FiveAmHall`), the 158 lighting elements as instanced emissive cells and
 * window panels, the soft light pools they throw on the floor and columns, eight point lights (one per slice of the hall) that really
 * illuminate it, and haze. Created once per activation; nothing is allocated per frame.
 */
export class FiveAmScene {
  private readonly T: Cinema2ThreeLibrary['THREE']
  private readonly group: Three.Group
  private readonly cells: Three.InstancedMesh
  private readonly squares: Three.InstancedMesh
  /** Where each cell is drawn: its instance among the tubes, or among the squares. */
  private readonly cellAt: Uint16Array
  private readonly cellSquare: Uint8Array
  private readonly cellSlot: Uint16Array
  private readonly cellGain: Float32Array
  /** Glows hanging in the haze: one per slice of the hall, following its light, and the blinders. */
  private readonly hazeGlow: Three.Sprite[] = []
  private readonly blinders: Three.Sprite[] = []
  private readonly air: Three.Color
  private readonly roleColor: Record<FiveAmRole, Three.Color>
  private readonly panels: { mesh: Three.Mesh; slot: number }[] = []
  private readonly floorPools: Three.InstancedMesh
  private readonly floorGlow: Glow[] = []
  private readonly wallWashes: Three.InstancedMesh
  private readonly washGlow: Glow[] = []
  private readonly hall: FiveAmHall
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

  constructor(library: Cinema2ThreeLibrary, private readonly root: Three.Object3D) {
    const T = this.T = library.THREE
    this.color = new T.Color(); this.tint = new T.Color(); this.air = new T.Color()
    this.roleColor = { primary: new T.Color(), secondary: new T.Color(), accent: new T.Color() }
    this.zoneColor = Array.from({ length: FIVE_AM_ZONES }, () => new T.Color())
    this.group = new T.Group(); this.group.name = 'five-am-lighting'
    this.fog = new T.FogExp2(0x05070b, 0.014)
    this.hall = new FiveAmHall(library)
    this.group.add(this.hall.group)

    // Emissive cells: one draw call for every tube and strip in the hall, and one for the gates' squares.
    const cellGeometry = new T.CylinderGeometry(1, 1, 1, 6, 1); this.geometries.add(cellGeometry)
    const cellMaterial = new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false }); this.materials.add(cellMaterial)
    const squareGeometry = new T.BoxGeometry(1, 1, 1); this.geometries.add(squareGeometry)
    const squareCount = FIVE_AM_ELEMENTS.reduce((sum, e) => sum + e.cells.filter(cell => cell.square).length, 0)
    this.cells = new T.InstancedMesh(cellGeometry, cellMaterial, FIVE_AM_CELL_COUNT - squareCount)
    this.squares = new T.InstancedMesh(squareGeometry, cellMaterial, squareCount)
    this.cells.frustumCulled = this.squares.frustumCulled = false
    this.cellAt = new Uint16Array(FIVE_AM_CELL_COUNT); this.cellSquare = new Uint8Array(FIVE_AM_CELL_COUNT)
    this.cellSlot = new Uint16Array(FIVE_AM_CELL_COUNT); this.cellGain = new Float32Array(FIVE_AM_CELL_COUNT)
    const matrix = new T.Matrix4(), quaternion = new T.Quaternion(), up = new T.Vector3(0, 1, 0), axis = new T.Vector3(), position = new T.Vector3(), scale = new T.Vector3()
    let c = 0, tube = 0, square = 0
    for (const e of FIVE_AM_ELEMENTS) {
      for (const cell of e.cells) {
        position.set(cell.position[0], cell.position[1], cell.position[2])
        if (cell.square) { quaternion.identity(); scale.set(cell.length, cell.square, cell.square) }
        else { axis.set(cell.axis[0], cell.axis[1], cell.axis[2]); quaternion.setFromUnitVectors(up, axis); scale.set(cell.radius, cell.length, cell.radius) }
        matrix.compose(position, quaternion, scale)
        const mesh = cell.square ? this.squares : this.cells, at = cell.square ? square++ : tube++
        mesh.setMatrixAt(at, matrix); mesh.setColorAt(at, this.color.setRGB(0, 0, 0))
        this.cellAt[c] = at; this.cellSquare[c] = cell.square ? 1 : 0
        this.cellSlot[c] = e.slot; this.cellGain[c] = cell.square ? SQUARE_GAIN : e.type === 'truss' || e.type === 'bundle' ? CELL_GAIN * OVERHEAD_GAIN : CELL_GAIN; c++
      }
    }
    this.group.add(this.cells, this.squares)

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
    const floorEntries: { e: FiveAmElement; w: number; d: number; x: number; y: number; z: number }[] = []
    const wallEntries: { e: FiveAmElement; w: number; h: number; x: number; y: number; z: number; flip: boolean }[] = []
    for (const e of FIVE_AM_ELEMENTS) {
      const [x, , z] = e.center, aisle = z < 0 ? 1 : -1
      switch (e.type) {
        // Column tubes also wash the face of the column they are fixed to.
        case 'column': floorEntries.push({ e, w: 3.6, d: 3.2, x, y: F, z: z + aisle * 0.6 }); wallEntries.push({ e, w: 1.1, h: 4.6, x, y: 3.6, z: z - aisle * 0.11, flip: aisle < 0 }); break
        case 'leaner': floorEntries.push({ e, w: 3, d: 3, x, y: F, z }); break
        case 'aframe': floorEntries.push({ e, w: 3.4, d: 4.4, x, y: F, z }); break
        case 'portal': floorEntries.push({ e, w: 3.6, d: 11, x, y: F, z: 0 }); break
        case 'bundle': floorEntries.push({ e, w: 7.5, d: 3, x, y: F, z: z + aisle * 0.6 }); break
        case 'edge': floorEntries.push({ e, w: 8, d: 2.4, x, y: F, z: z + aisle * 0.4 }); break
        case 'pendant': floorEntries.push({ e, w: 3.6, d: 3.6, x, y: F, z }); break
        case 'truss': floorEntries.push({ e, w: 8.4, d: 4.6, x, y: F, z }); break
        case 'window': floorEntries.push({ e, w: 10, d: 4, x, y: FIVE_AM_ROOM.mezzanineY, z: z + aisle * 2 }); break
        case 'floor': floorEntries.push({ e, w: 100, d: 1.3, x: 48, y: F, z }); break
        case 'door': floorEntries.push({ e, w: 6, d: 3, x: 93.6, y: F, z }); break
      }
    }
    this.floorPools = new T.InstancedMesh(flat, poolMaterial, floorEntries.length); this.floorPools.frustumCulled = false
    floorEntries.forEach((p, i) => {
      matrix.compose(position.set(p.x, p.y + 0.025, p.z), quaternion.identity(), scale.set(p.w, 1, p.d))
      this.floorPools.setMatrixAt(i, matrix); this.floorPools.setColorAt(i, this.color.setRGB(0, 0, 0)); this.floorGlow.push({ slot: p.e.slot, gain: SPILL[p.e.type] })
    })
    this.wallWashes = new T.InstancedMesh(upright, poolMaterial, wallEntries.length); this.wallWashes.frustumCulled = false
    wallEntries.forEach((p, i) => {
      matrix.compose(position.set(p.x, p.y, p.z), quaternion.setFromAxisAngle(up, p.flip ? Math.PI : 0), scale.set(p.w, p.h, 1))
      this.wallWashes.setMatrixAt(i, matrix); this.wallWashes.setColorAt(i, this.color.setRGB(0, 0, 0)); this.washGlow.push({ slot: p.e.slot, gain: SPILL[p.e.type] })
    })
    this.group.add(this.floorPools, this.wallWashes)

    // Real light: one point light per slice of the hall. The count never changes, so no shader recompiles.
    const span = FIVE_AM_ROOM.xMax - FIVE_AM_ROOM.xMin
    for (let z = 0; z < FIVE_AM_ZONES; z++) {
      const light = new T.PointLight(0xffffff, 0, 22, 1.8)
      light.position.set(FIVE_AM_ROOM.xMin + (z + 0.5) * span / FIVE_AM_ZONES, 6.2, FIVE_AM_ROOM.zMid)
      this.group.add(light); this.lights.push(light)
    }
    const glow = (x: number, y: number, size: number) => {
      const material = new T.SpriteMaterial({ map: pool, color: 0x000000, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }); this.materials.add(material)
      const sprite = new T.Sprite(material); sprite.position.set(x, y, FIVE_AM_ROOM.zMid); sprite.scale.set(size, size, 1); sprite.visible = false
      this.group.add(sprite)
      return sprite
    }
    for (const light of this.lights) this.hazeGlow.push(glow(light.position.x, 7, 10))
    for (const [x, y, size] of BLINDERS) this.blinders.push(glow(x, y, size))
    root.add(this.group)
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

  triangles() { return this.cells.count * 24 + this.squares.count * 12 + (this.panels.length + this.hazeGlow.length + this.blinders.length) * 2 + this.hall.triangles() }

  /** The bridge's shared Three scene: haze belongs to it, and is put back on dispose. Called just before the draw. */
  prepareRender(renderer: Three.WebGLRenderer, scene: Three.Scene) {
    // The bridge only turns shadows on for rig lights; the hall has its own static moonlight shadow.
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = this.T.PCFShadowMap
    this.hall.prepare(renderer)
    if (this.fogScene !== scene) { this.fogScene = scene; this.previousFog = scene.fog; this.hall.refreshShadow() }
    scene.fog = this.fog
  }

  private role(perf: FiveAmPerformance, role: FiveAmRole, out: Three.Color) {
    const value = perf.colors[role]
    return out.setRGB(value[0], value[1], value[2], this.T.SRGBColorSpace)
  }

  apply(perf: FiveAmPerformance, _quality: string) {
    if (this.disposed) return
    const field = perf.field, master = perf.intensity
    // Cells.
    const tubes = this.cells.instanceColor!.array as Float32Array, squares = this.squares.instanceColor!.array as Float32Array
    const off = OFF_GLOW * perf.visibility / 0.1
    for (const role of ['primary', 'secondary', 'accent'] as const) this.role(perf, role, this.roleColor[role])
    for (let i = 0; i < FIVE_AM_CELL_COUNT; i++) {
      const e = FIVE_AM_ELEMENTS[this.cellSlot[i]!]!, b = field.cell[i]!
      // A tube looks bright long before it is at full power, so the level is squared to keep the head of a run apart from its tail.
      // The very top of the range burns toward white.
      this.color.copy(this.roleColor[e.role]).lerp(this.roleColor.accent, Math.max(0, b - 0.8) * 2.2).multiplyScalar(b * b * master * this.cellGain[i]!)
      // Unlit glass picks up a touch of the night's blue, so it does not read as tan against the steel.
      const square = this.cellSquare[i], array = square ? squares : tubes, at = this.cellAt[i]! * 3, glass = square ? off * SQUARE_OFF : off
      array[at] = glass * 0.85 + this.color.r; array[at + 1] = glass + this.color.g; array[at + 2] = glass * 1.25 + this.color.b
    }
    this.cells.instanceColor!.needsUpdate = true; this.squares.instanceColor!.needsUpdate = true
    // Window panels.
    for (const { mesh, slot } of this.panels) {
      const e = FIVE_AM_ELEMENTS[slot]!
      const material = mesh.material as Three.MeshBasicMaterial
      this.role(perf, e.role, material.color).multiplyScalar(field.level[slot]! * master * PANEL_GAIN)
    }
    // Floor pools and wall washes.
    this.writeGlow(this.floorPools, this.floorGlow, perf, 0.24)
    this.writeGlow(this.wallWashes, this.washGlow, perf, 0.22)
    // Real light.
    let total = 0
    this.air.setRGB(0, 0, 0)
    this.zoneWeight.fill(0)
    for (const c of this.zoneColor) c.setRGB(0, 0, 0)
    for (const e of FIVE_AM_ELEMENTS) {
      const w = field.level[e.slot]! * SPILL[e.type]
      if (w <= 0) continue
      this.zoneWeight[e.zone] += w
      this.zoneColor[e.zone]!.add(this.role(perf, e.role, this.tint).multiplyScalar(w))
      this.air.add(this.tint); total += w
    }
    for (let z = 0; z < FIVE_AM_ZONES; z++) {
      const light = this.lights[z]!, w = this.zoneWeight[z]!
      // A neighbouring slice's lit elements spill a little into this one, so a chase reads as a moving pool rather than eight steps.
      const spill = ((this.zoneWeight[z - 1] ?? 0) + (this.zoneWeight[z + 1] ?? 0)) * 0.18
      const hanging = this.hazeGlow[z]!
      hanging.visible = w > 0 && perf.haze > 0
      if (w + spill <= 0) { light.intensity = 0; continue }
      // Lit haze: a soft glow in the air that travels down the tunnel with the run.
      if (hanging.visible) hanging.material.color.copy(this.zoneColor[z]!).multiplyScalar(Math.min(1, w / 4) * perf.haze * master * 0.09 / w)
      light.color.copy(this.zoneColor[z]!).multiplyScalar(1 / Math.max(w, 1e-4))
      light.intensity = FIVE_AM_POOL_GAIN * perf.spill * master * (w + spill) * (1 + field.flash * 0.35)
    }
    const lit = Math.min(1, total / 40) * master
    if (total > 0) this.air.multiplyScalar(1 / total)
    this.hall.setVisibility(perf.visibility, lit, this.air)
    // Blinders: a white-hot bloom in the haze, strongest on a drop.
    for (let i = 0; i < this.blinders.length; i++) {
      const sprite = this.blinders[i]!
      sprite.visible = field.blinder > 0.01
      this.role(perf, 'accent', sprite.material.color).multiplyScalar(field.blinder * field.blinder * master * (0.35 + perf.haze))
    }
    // Haze: it takes on the colour of whatever is lit, and whitens with a drop.
    const bg = perf.palette.background
    this.fog.color.setRGB(bg[0], bg[1], bg[2], this.T.SRGBColorSpace)
    if (total > 0) this.fog.color.add(this.air.multiplyScalar(lit * perf.haze * 0.14))
    if (field.flash > 0) this.fog.color.add(this.role(perf, 'accent', this.tint).multiplyScalar(field.flash * 0.22 * master))
    this.fog.density = 0.007 + perf.haze * 0.018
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
    this.root.remove(this.group)
    this.hall.dispose()
    for (const geometry of this.geometries) geometry.dispose()
    for (const material of this.materials) material.dispose()
    for (const texture of this.textures) texture.dispose()
    this.cells.dispose(); this.squares.dispose(); this.floorPools.dispose(); this.wallWashes.dispose()
  }
}
