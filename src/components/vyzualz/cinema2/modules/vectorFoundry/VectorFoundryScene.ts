import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { VF_CELLS, VF_KEEL_TILES, VF_RIBS, VF_ROWS, vectorFoundryCells, vectorFoundrySlab, type VectorFoundryVec } from './VectorFoundryDomain'
import type { VectorFoundryPerformance } from './VectorFoundryPerformance'

type Merge = typeof import('three/examples/jsm/utils/BufferGeometryUtils.js')['mergeGeometries']

const RADIUS = 0.59
const BARREL_START = 0.38
const CAP_LENGTH = 0.17
const TERMINUS = [{ z: -48, radius: 6.1 }, { z: -51.5, radius: 5.1 }, { z: -55, radius: 4.2 }] as const
const TERMINUS_Y = 6.8

/**
 * The induction hull in native Y-up, looking toward negative Z. Permanent structure is merged by material; every actuator is a fixed
 * bolted base plus instanced barrel and cap, so a stroke is only a matrix change. Nothing is built per frame.
 */
export class VectorFoundryScene {
  readonly root: Three.Group
  private readonly materials = new Set<Three.Material>()
  private readonly geometries = new Set<Three.BufferGeometry>()
  private readonly instanced: Three.InstancedMesh[] = []
  private readonly surfaces: Record<'metal' | 'edge' | 'panel' | 'dark' | 'black' | 'far' | 'brass' | 'rail', Three.MeshStandardMaterial>
  private readonly cores: Three.InstancedMesh[] = []
  private readonly ribs: Three.InstancedMesh
  private readonly discs: Three.InstancedMesh
  private readonly caps: Three.InstancedMesh
  private readonly capRings: Three.InstancedMesh
  private readonly panelLines: Three.InstancedMesh
  private readonly lineCells: number[] = []
  private readonly keelStrips: Three.InstancedMesh
  private readonly terminusArcs: Three.InstancedMesh[] = []
  private readonly goldRing: Three.InstancedMesh
  private readonly fills: { light: Three.Light; base: number }[] = []
  private readonly accentLights: { light: Three.PointLight; base: number; warm: boolean; side: -1 | 0 | 1 }[] = []
  private readonly fog: Three.FogExp2
  private fogScene: Three.Scene | null = null
  private previousFog: Three.Scene['fog'] = null
  private readonly dummy: Three.Object3D
  private readonly quaternions: Three.Quaternion[] = []
  private readonly induction: Three.Color
  private readonly auxiliary: Three.Color
  private readonly dim: Three.Color
  private readonly color: Three.Color
  private readonly white: Three.Color
  private disposed = false

  constructor(private readonly library: Cinema2ThreeLibrary, merge: Merge, parent: Three.Object3D) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'vector-foundry-world'; parent.add(this.root)
    this.dummy = new T.Object3D(); this.color = new T.Color(); this.induction = new T.Color(); this.auxiliary = new T.Color(); this.dim = new T.Color(); this.white = new T.Color(1, 1, 1)
    this.fog = new T.FogExp2(0x080b10, 0.014)

    const surface = (name: string, metalness: number, roughness: number) => {
      const m = new T.MeshStandardMaterial({ metalness, roughness }); m.name = name; this.materials.add(m); return m
    }
    this.surfaces = {
      metal: surface('machined hull steel', 0.72, 0.36), edge: surface('satin edge trim', 0.85, 0.28), panel: surface('recessed wall panel', 0.6, 0.44),
      dark: surface('structural channel', 0.5, 0.46), black: surface('gaskets and grilles', 0.3, 0.6), far: surface('outer shell', 0.2, 0.75),
      brass: surface('service pipe', 0.75, 0.34), rail: surface('perimeter rail light', 0.1, 0.4),
    }
    const s = this.surfaces

    const buckets = new Map<Three.Material, Three.BufferGeometry[]>()
    const strip = (g: Three.BufferGeometry) => {
      const flat = g.index ? g.toNonIndexed() : g.clone()
      g.dispose(); flat.clearGroups()
      for (const key of Object.keys(flat.attributes)) if (key !== 'position' && key !== 'normal' && key !== 'uv') flat.deleteAttribute(key)
      return flat
    }
    const place = (material: Three.Material, g: Three.BufferGeometry, at: VectorFoundryVec, q?: Three.Quaternion) => {
      const placed = strip(g).applyMatrix4(new T.Matrix4().compose(new T.Vector3(...at), q ?? new T.Quaternion(), new T.Vector3(1, 1, 1)))
      const list = buckets.get(material) ?? []; list.push(placed); buckets.set(material, list)
    }
    const bevelBox = (w: number, h: number, d: number, bevel: number) => {
      const b = Math.min(bevel, w * 0.3, h * 0.3, d * 0.3)
      if (b < 0.012) return new T.BoxGeometry(w, h, d)
      const shape = new T.Shape(), x = w / 2 - b, y = h / 2 - b
      shape.moveTo(-x, -y); shape.lineTo(x, -y); shape.lineTo(x, y); shape.lineTo(-x, y); shape.closePath()
      return new T.ExtrudeGeometry(shape, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, -d / 2 + b)
    }
    const box = (material: Three.Material, w: number, h: number, d: number, at: VectorFoundryVec, bevel = 0.04, q?: Three.Quaternion) => place(material, bevelBox(w, h, d, bevel), at, q)
    const alignY = (direction: Three.Vector3) => new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), direction.clone().normalize())
    const pipe = (material: Three.Material, a: VectorFoundryVec, b: VectorFoundryVec, radius: number, segments = 12) => {
      const direction = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
      place(material, new T.CylinderGeometry(radius, radius, direction.length(), segments), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], alignY(direction))
    }
    const along = (a: VectorFoundryVec, d: VectorFoundryVec, k: number): [number, number, number] => [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k]
    const lathe = (points: readonly (readonly [number, number])[], segments = 24) => new T.LatheGeometry(points.map(([r, y]) => new T.Vector2(r, y)), segments)

    // ── Hull ribs: two tilted banks ─────────────────────────────────────────
    const cells = vectorFoundryCells()
    const lineSpots: { at: [number, number, number]; q: Three.Quaternion }[] = []
    for (const side of [-1, 1] as const) for (let rib = 0; rib < VF_RIBS; rib++) {
      const { start, end, up, outward, z } = vectorFoundrySlab(side, rib)
      const inward: VectorFoundryVec = [-outward[0], -outward[1], 0]
      const upV = new T.Vector3(...up), normal = new T.Vector3(...inward)
      const face = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(upV.clone().cross(normal), upV, normal))
      const middle: VectorFoundryVec = [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2, z]
      box(s.dark, 4.25, 17.8, 2.3, middle, 0.28, face)
      box(s.metal, 3.86, 16.8, 0.48, along(middle, inward, 1.25), 0.16, face)
      for (let row = 0; row < VF_ROWS; row++) {
        const cell = cells[(side < 0 ? 0 : VF_RIBS * VF_ROWS) + rib * VF_ROWS + row]!
        const panel = cell.panel
        box(s.black, 3.3, 3.45, 0.23, panel, 0.09, face)
        box(s.panel, 2.95, 3.1, 0.16, along(panel, inward, 0.22), 0.07, face)
        for (const sign of [-1, 1]) box(s.edge, 0.105, 2.7, 0.15, [panel[0] + inward[0] * 0.33, panel[1] + inward[1] * 0.33, z + sign * 1.33], 0.03, face)
        // Deterministic panel furniture, so neighbouring bays never read as one repeated tile.
        const variant = (rib * 5 + row * 3 + (side < 0 ? 0 : 2)) % 7
        const onFace = (x: number, y: number, depth: number): [number, number, number] => {
          const p = along(along(panel, inward, depth), up, y)
          return [p[0], p[1], z + x]
        }
        if (variant === 1) for (let k = 0; k < 4; k++) box(s.black, 1.5, 0.09, 0.07, onFace(0.2, -1.32 + k * 0.17, 0.33), 0.012, face)
        else if (variant === 3) { box(s.metal, 0.62, 0.95, 0.16, onFace(0.82, -0.92, 0.34), 0.05, face); box(s.edge, 0.12, 0.12, 0.1, onFace(0.82, -0.68, 0.44), 0.02, face) }
        else if (variant === 5) { box(s.edge, 0.07, 1.6, 0.08, onFace(-0.92, -0.35, 0.34), 0.02, face); box(s.edge, 0.07, 1.6, 0.08, onFace(-0.72, -0.35, 0.34), 0.02, face) }
        else if (variant === 6) box(s.brass, 1.9, 0.09, 0.09, onFace(0, -1.22, 0.34), 0.02, face)
        const top = along(along(panel, inward, 0.35), up, 1.22)
        if ((rib + row) % 4 === 0) { lineSpots.push({ at: top, q: face }); this.lineCells.push(cell.index) }
        else box(s.metal, 2.25, 0.075, 0.09, top, 0.02, face)
        // Bolted actuator base: flange, two collar rings and six bolts.
        const axis = new T.Vector3(...cell.axis), turn = alignY(axis)
        this.quaternions[cell.index] = turn
        place(s.dark, lathe([[0, 0], [RADIUS * 1.33, 0], [RADIUS * 1.33, 0.14], [RADIUS * 0.95, 0.2], [RADIUS * 0.95, 0.37], [RADIUS * 0.82, 0.4], [0, 0.4]]), cell.base, turn)
        place(s.edge, new T.CylinderGeometry(RADIUS * 1.05, RADIUS * 1.05, 0.045, 24), along(cell.base, cell.axis, 0.21), turn)
        place(s.black, new T.CylinderGeometry(RADIUS * 1.01, RADIUS * 1.01, 0.07, 24), along(cell.base, cell.axis, 0.31), turn)
        for (let bolt = 0; bolt < 6; bolt++) {
          const offset = new T.Vector3(Math.cos(bolt * Math.PI / 3) * RADIUS * 1.16, 0.155, Math.sin(bolt * Math.PI / 3) * RADIUS * 1.16).applyQuaternion(turn)
          place(s.edge, new T.CylinderGeometry(0.045, 0.045, 0.035, 8), [cell.base[0] + offset.x, cell.base[1] + offset.y, cell.base[2] + offset.z], turn)
        }
      }
      pipe(s.dark, [start[0], start[1], z - 1.95], [end[0], end[1], z - 1.95], 0.32)
      const brassStart = along(start, inward, 0.95), brassEnd = along(end, inward, 0.95)
      pipe(s.brass, [brassStart[0], brassStart[1], z - 1.83], [brassEnd[0], brassEnd[1], z - 1.83], 0.09, 8)
    }

    // ── Longitudinal beams, rail lights, outer shell ────────────────────────
    for (const side of [-1, 1]) {
      for (const [y, x] of [[0.3, 8.4], [14.9, 5.3]] as const) {
        box(s.dark, 1.8, 0.84, 62, [side * x, y, -20], 0.2)
        box(s.rail, 0.1, 0.09, 61, [side * (x - 0.95), y + 0.46, -20], 0.02)
        box(s.metal, 0.3, 0.3, 61, [side * (x - 0.95), y + 0.27, -20], 0.05)
      }
      box(s.far, 2, 24, 72, [side * 15, 8, -22], 0)
    }
    box(s.far, 33, 0.7, 74, [0, -3, -22], 0)
    box(s.far, 33, 0.8, 74, [0, 17.2, -22], 0)
    // Vaulted ceiling bays closing the gap between the two banks.
    for (let rib = 0; rib < VF_RIBS; rib++) {
      const z = 10 - 4.3 * rib
      box(s.dark, 11.6, 0.5, 4.05, [0, 16.55, z], 0.14)
      box(s.panel, 5.4, 0.16, 3.3, [0, 16.24, z], 0.06)
      for (const side of [-1, 1]) box(s.edge, 0.12, 0.12, 3.5, [side * 3.2, 16.2, z], 0.03)
    }
    for (const y of [-9, 4, 17, 30, 43]) for (const side of [-1, 1]) pipe(s.metal, [side * 5.7, 14.9, -y], [0, 16.7, -(y + 2.2)], 0.37)

    // ── Central keel ────────────────────────────────────────────────────────
    for (let j = 0; j < VF_KEEL_TILES; j++) {
      const z = 13 - j * 3.6
      box(s.dark, 4.1, 0.9, 3.55, [0, -0.4, z], 0.16)
      box(s.panel, 3.5, 0.14, 3.45, [0, 0.1, z], 0.05)
      for (const side of [-1, 1]) {
        box(s.edge, 0.2, 0.14, 3.33, [side * 1.64, 0.21, z], 0.04)
        pipe(s.dark, [side * 2.1, -0.43, z], [side * 9.6, -1.45, z], 0.27)
      }
      for (let k = 0; k < 5; k++) box(s.black, 1.7, 0.1, 0.14, [0, 0.19, z + 1.1 - k * 0.5], 0.02)
    }

    // ── Distant terminus ────────────────────────────────────────────────────
    const sector = (inner: number, outer: number, from: number, to: number, depth: number) => {
      const shape = new T.Shape()
      shape.absarc(0, 0, outer, from, to, false)
      shape.absarc(0, 0, inner, to, from, true)
      shape.closePath()
      return new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -depth / 2)
    }
    const step = Math.PI / 3
    for (const { z, radius } of TERMINUS) for (let j = 0; j < 6; j++) {
      const a = j * step
      place(s.dark, sector(radius - 0.42, radius + 0.68, a + 0.035, a + step - 0.035, 1.15), [0, TERMINUS_Y, z])
      place(s.metal, sector(radius - 0.36, radius + 0.63, a + 0.07, a + step - 0.07, 0.22), [0, TERMINUS_Y, z + 0.52])
      place(s.edge, sector(radius + 0.46, radius + 0.57, a + 0.12, a + step - 0.12, 0.08), [0, TERMINUS_Y, z + 0.65])
      for (const k of [0.18, 0.74]) {
        const t = a + k * step
        place(s.edge, new T.CylinderGeometry(0.085, 0.085, 0.07, 8).rotateX(Math.PI / 2), [Math.cos(t) * (radius + 0.34), TERMINUS_Y + Math.sin(t) * (radius + 0.34), z + 0.73])
      }
    }
    box(s.black, 30, 24, 2, [0, 7, -58], 0)

    for (const [material, list] of buckets) {
      const geometry = merge(list); list.forEach(g => g.dispose())
      if (!geometry) throw new Error(`VECTOR FOUNDRY geometry merge failed: ${material.name}`)
      this.geometries.add(geometry)
      this.root.add(new T.Mesh(geometry, material))
    }

    // ── Instanced moving and lit parts ──────────────────────────────────────
    const lamp = () => { const m = new T.MeshBasicMaterial({ color: 0xffffff }); this.materials.add(m); return m }
    const lit = lamp()
    const instances = (geometry: Three.BufferGeometry, material: Three.Material, count: number, dynamic = true) => {
      this.geometries.add(geometry)
      const mesh = new T.InstancedMesh(geometry, material, count)
      if (dynamic) mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.frustumCulled = false
      this.instanced.push(mesh); this.root.add(mesh)
      return mesh
    }
    const merged = (list: Three.BufferGeometry[]) => {
      const flat = list.map(strip), geometry = merge(flat); flat.forEach(g => g.dispose())
      if (!geometry) throw new Error('VECTOR FOUNDRY actuator geometry merge failed.')
      return geometry
    }
    const diffusers = cells.filter(c => c.kind === 'diffuser'), ribbed = cells.filter(c => c.kind === 'ribbed')
    this.cores.push(
      instances(new T.CylinderGeometry(RADIUS * 0.7, RADIUS * 0.7, 1, 24).translate(0, 0.5, 0), lit, diffusers.length),
      instances(new T.CylinderGeometry(RADIUS * 0.72, RADIUS * 0.72, 1, 20).translate(0, 0.5, 0), lit, ribbed.length),
    )
    this.ribs = instances(merged([0, 1, 2, 3].map(j => new T.CylinderGeometry(RADIUS * 0.1, RADIUS * 0.1, 1, 8).translate(Math.cos(j * Math.PI / 2 + Math.PI / 4) * RADIUS * 0.82, 0.5, Math.sin(j * Math.PI / 2 + Math.PI / 4) * RADIUS * 0.82))), s.metal, diffusers.length)
    this.discs = instances(merged(Array.from({ length: 7 }, (_, j) => lathe([[RADIUS * 0.66, 0], [RADIUS * 1.03, 0.012], [RADIUS * 1.13, 0.034], [RADIUS * 1.12, 0.06], [RADIUS * 0.66, 0.098]], 24).translate(0, 0.02 + j * 0.14, 0))), s.metal, ribbed.length)
    this.caps = instances(strip(lathe([[0, 0], [RADIUS * 0.98, 0], [RADIUS * 1.09, 0.035], [RADIUS * 1.09, 0.14], [RADIUS * 0.87, CAP_LENGTH], [0, CAP_LENGTH]], 24)), s.metal, VF_CELLS)
    this.capRings = instances(strip(new T.CylinderGeometry(RADIUS * 1.0, RADIUS * 1.0, 0.05, 24)), s.edge, VF_CELLS)

    this.panelLines = instances(bevelBox(2.25, 0.075, 0.09, 0.02), lit, lineSpots.length, false)
    lineSpots.forEach((spot, i) => { this.dummy.position.set(...spot.at); this.dummy.quaternion.copy(spot.q); this.dummy.scale.set(1, 1, 1); this.dummy.updateMatrix(); this.panelLines.setMatrixAt(i, this.dummy.matrix) })
    this.keelStrips = instances(new T.BoxGeometry(0.065, 0.045, 2.75), lit, VF_KEEL_TILES * 2, false)
    this.dummy.quaternion.identity()
    for (let j = 0; j < VF_KEEL_TILES; j++) for (const [k, side] of [-1, 1].entries()) {
      this.dummy.position.set(side * 1.38, 0.22, 13 - j * 3.6); this.dummy.updateMatrix(); this.keelStrips.setMatrixAt(j * 2 + k, this.dummy.matrix)
    }
    for (const { z, radius } of TERMINUS) {
      const arcs = instances(sector(radius + 0.04, radius + 0.13, 0.11, step - 0.13, 0.04), lit, 6, false)
      for (let j = 0; j < 6; j++) { this.dummy.position.set(0, TERMINUS_Y, z + 0.68); this.dummy.rotation.set(0, 0, j * step); this.dummy.updateMatrix(); arcs.setMatrixAt(j, this.dummy.matrix) }
      this.terminusArcs.push(arcs)
    }
    this.goldRing = instances(sector(3.18, 3.34, 0.04, step - 0.04, 0.12), lit, 6, false)
    for (let j = 0; j < 6; j++) { this.dummy.position.set(0, TERMINUS_Y, -55.8); this.dummy.rotation.set(0, 0, j * step); this.dummy.updateMatrix(); this.goldRing.setMatrixAt(j, this.dummy.matrix) }

    // ── Practical lighting ──────────────────────────────────────────────────
    const fill = (light: Three.Light) => { this.root.add(light); this.fills.push({ light, base: light.intensity }) }
    fill(new T.HemisphereLight(0x8fb4e8, 0x0d121a, 0.42))
    const sun = (color: number, intensity: number, at: VectorFoundryVec) => { const light = new T.DirectionalLight(color, intensity); light.position.set(...at); fill(light); this.root.add(light.target) }
    sun(0x9fbbe6, 0.5, [-9, 11, 7]); sun(0xb07a58, 0.2, [5, -4, -8])
    for (const [at, warm, side, intensity, range] of [
      [[-4, 4, -1], false, -1, 70, 30], [[4, 7, -12], true, 1, 55, 28], [[-3, 8, -26], false, -1, 65, 30],
      [[0, 4, -40], false, 0, 60, 28], [[3.5, 3, 6], false, 1, 30, 18], [[0, 11, -4], false, 0, 35, 26],
    ] as const) {
      const light = new T.PointLight(0xffffff, intensity, range, 2); light.position.set(at[0], at[1], at[2]); this.root.add(light)
      this.accentLights.push({ light, base: intensity, warm, side })
    }
  }

  get ready() { return !this.disposed }

  prepareRender(scene: Three.Scene) {
    if (this.fogScene !== scene) { this.fogScene = scene; this.previousFog = scene.fog }
    scene.fog = this.fog
  }

  apply(look: VectorFoundryPerformance, quality: string) {
    if (this.disposed) return
    const T = this.library.THREE, palette = look.palette, s = this.surfaces
    const tint = (color: Three.Color, c: readonly number[], scale = 1) => color.setRGB(c[0]!, c[1]!, c[2]!, T.SRGBColorSpace).multiplyScalar(scale)
    tint(s.metal.color, palette.metal, 1.35); tint(s.edge.color, palette.metal, 2.1); tint(s.panel.color, palette.metal, 0.7)
    tint(s.dark.color, palette.channel, 1.5); tint(s.black.color, palette.channel, 0.45); tint(s.far.color, palette.channel, 0.8)
    s.brass.color.setRGB(0.58, 0.45, 0.31, T.SRGBColorSpace)
    const gain = 0.25 + look.intensity
    // Unchanged from the default upward; below it Master Intensity fades every emitter to the unlit color.
    const dimmer = Math.min(1, look.intensity / 0.6)
    // The rails are the one light that stays on at idle, pushed toward cyan.
    tint(s.rail.color, palette.induction, 0.3)
    tint(this.color, palette.induction); this.color.r *= 0.35; this.color.g *= 0.85
    s.rail.emissive.copy(this.color); s.rail.emissiveIntensity = look.accentLight * dimmer * (0.85 + look.engage * (0.35 + 0.8 * look.signals.energy)) * gain
    for (const { light, base } of this.fills) light.intensity = base * (0.42 + 0.58 * look.engage)
    tint(this.induction, palette.induction); tint(this.auxiliary, palette.auxiliary); this.dim.setRGB(0.125, 0.205, 0.247, T.SRGBColorSpace).multiplyScalar(0.55)
    this.fog.color.copy(tint(this.color, palette.background))
    this.fog.density = 0.003 + look.haze * 0.11

    const lamp = (mesh: Three.InstancedMesh, index: number, base: Three.Color, level: number, hot: number, whiten = 0.7) => {
      const l = Math.max(0, level) * dimmer
      // Strongly driven diffusers run white-hot so they bloom; low levels keep the palette color.
      this.color.copy(this.dim).lerp(base, Math.min(1, l * 1.4)).lerp(this.white, Math.min(1, l * l) * whiten).multiplyScalar(1 + l * l * hot * gain * 1.7)
      mesh.setColorAt(index, this.color)
    }
    let diffuser = 0, ribbed = 0, leftSum = 0, rightSum = 0
    for (let i = 0; i < VF_CELLS; i++) {
      const cell = look.cells[i]!, length = look.lengths[i]!, level = look.lights[i]!
      if (cell.side < 0) leftSum += level; else rightSum += level
      const turn = this.quaternions[i]!, barrel = Math.max(0.12, length - BARREL_START - CAP_LENGTH)
      const at = (distance: number) => this.dummy.position.set(cell.base[0] + cell.axis[0] * distance, cell.base[1] + cell.axis[1] * distance, cell.base[2] + cell.axis[2] * distance)
      this.dummy.quaternion.copy(turn)
      at(BARREL_START); this.dummy.scale.set(1, barrel, 1); this.dummy.updateMatrix()
      const isDiffuser = cell.kind === 'diffuser', slot = isDiffuser ? diffuser++ : ribbed++
      const core = this.cores[isDiffuser ? 0 : 1]!
      core.setMatrixAt(slot, this.dummy.matrix);
      (isDiffuser ? this.ribs : this.discs).setMatrixAt(slot, this.dummy.matrix)
      lamp(core, slot, cell.accent ? this.auxiliary : this.induction, level, isDiffuser ? 2.2 : 1.5, cell.accent ? 0.3 : 0.75)
      this.dummy.scale.set(1, 1, 1)
      at(length - CAP_LENGTH); this.dummy.updateMatrix(); this.caps.setMatrixAt(i, this.dummy.matrix)
      at(length - CAP_LENGTH - 0.02); this.dummy.updateMatrix(); this.capRings.setMatrixAt(i, this.dummy.matrix)
    }
    this.lineCells.forEach((cell, i) => lamp(this.panelLines, i, look.cells[cell]!.accent ? this.auxiliary : this.induction, look.lights[cell]! * look.accentLight * 1.2, 1.6))
    for (let j = 0; j < VF_KEEL_TILES; j++) for (let k = 0; k < 2; k++) lamp(this.keelStrips, j * 2 + k, this.auxiliary, (j % 5 < 3 ? look.keel[j]! : 0) * look.accentLight * 1.2, 1.4, 0.3)
    this.terminusArcs.forEach((arcs, ring) => { for (let j = 0; j < 6; j++) lamp(arcs, j, this.induction, j % 4 === 3 ? 0.05 : look.terminus[ring]!, 1.4) })
    for (let j = 0; j < 6; j++) lamp(this.goldRing, j, this.auxiliary, 0.25 + look.engage * 0.55 + look.terminus[2]! * 0.4, 2, 0.35)

    const half = VF_CELLS / 2
    for (const [n, spot] of this.accentLights.entries()) {
      const level = spot.side < 0 ? leftSum / half : spot.side > 0 ? rightSum / half : (leftSum + rightSum) / VF_CELLS
      tint(spot.light.color, spot.warm ? palette.auxiliary : palette.induction)
      // The low tier keeps only the two nearest practicals.
      spot.light.intensity = quality === 'low' && n > 1 ? 0 : spot.base * (0.16 + look.engage * (0.3 + 0.75 * level)) * (0.55 + 0.6 * look.intensity)
    }
    for (const mesh of this.instanced) { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true }
    this.root.position.set(look.trackX, 0, look.trackZ)
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    if (this.fogScene?.fog === this.fog) this.fogScene.fog = this.previousFog
    this.fogScene = null
    this.instanced.forEach(mesh => mesh.dispose())
    this.geometries.forEach(geometry => geometry.dispose())
    this.materials.forEach(material => material.dispose())
    this.root.removeFromParent()
  }
}
