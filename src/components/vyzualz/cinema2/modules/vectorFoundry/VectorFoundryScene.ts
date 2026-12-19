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
 * bolted base plus instanced barrel and cap, so a stroke is only a matrix change. The hull is kept near black: each cell's light is a set
 * of narrow LED slots or rings on its barrel, with a soft pool on the wall behind it standing in for spill. Nothing is built per frame.
 */
export class VectorFoundryScene {
  readonly root: Three.Group
  private readonly materials = new Set<Three.Material>()
  private readonly geometries = new Set<Three.BufferGeometry>()
  private readonly instanced: Three.InstancedMesh[] = []
  private readonly surfaces: Record<'metal' | 'edge' | 'panel' | 'dark' | 'black' | 'far' | 'brass' | 'rail', Three.MeshStandardMaterial>
  private readonly cores: Three.InstancedMesh[] = []
  /** LED slots on the diffuser barrels, then LED rings between the ribbed cells' discs. */
  private readonly leds: { mesh: Three.InstancedMesh; fill: Three.InstancedBufferAttribute }[] = []
  private readonly glow: Three.InstancedMesh
  private readonly glowMap: Three.DataTexture
  private readonly arches: Three.InstancedMesh
  private readonly collars: Three.InstancedMesh
  private readonly ceiling: Three.InstancedMesh
  private readonly trench: Three.InstancedMesh
  private readonly core: Three.InstancedMesh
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
  private readonly fog: Three.FogExp2
  private fogScene: Three.Scene | null = null
  private previousFog: Three.Scene['fog'] = null
  private readonly dummy: Three.Object3D
  private readonly quaternions: Three.Quaternion[] = []
  private readonly induction: Three.Color
  private readonly auxiliary: Three.Color
  private readonly dim: Three.Color
  private readonly color: Three.Color
  private readonly color2: Three.Color
  private readonly white: Three.Color
  private disposed = false

  constructor(private readonly library: Cinema2ThreeLibrary, merge: Merge, parent: Three.Object3D) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'vector-foundry-world'; parent.add(this.root)
    this.dummy = new T.Object3D(); this.color = new T.Color(); this.color2 = new T.Color(); this.induction = new T.Color(); this.auxiliary = new T.Color(); this.dim = new T.Color(); this.white = new T.Color(1, 1, 1)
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
    const glowSpots: { at: [number, number, number]; q: Three.Quaternion }[] = []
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
        glowSpots[cell.index] = { at: along(panel, inward, 0.31), q: face }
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
      instances(new T.CylinderGeometry(RADIUS * 0.7, RADIUS * 0.7, 1, 24).translate(0, 0.5, 0), s.black, diffusers.length),
      instances(new T.CylinderGeometry(RADIUS * 0.72, RADIUS * 0.72, 1, 20).translate(0, 0.5, 0), s.black, ribbed.length),
    )
    this.ribs = instances(merged([0, 1, 2, 3].map(j => new T.CylinderGeometry(RADIUS * 0.1, RADIUS * 0.1, 1, 8).translate(Math.cos(j * Math.PI / 2 + Math.PI / 4) * RADIUS * 0.82, 0.5, Math.sin(j * Math.PI / 2 + Math.PI / 4) * RADIUS * 0.82))), s.metal, diffusers.length)
    this.discs = instances(merged(Array.from({ length: 7 }, (_, j) => lathe([[RADIUS * 0.66, 0], [RADIUS * 1.03, 0.012], [RADIUS * 1.13, 0.034], [RADIUS * 1.12, 0.06], [RADIUS * 0.66, 0.098]], 24).translate(0, 0.02 + j * 0.14, 0))), s.metal, ribbed.length)
    this.caps = instances(strip(lathe([[0, 0], [RADIUS * 0.98, 0], [RADIUS * 1.09, 0.035], [RADIUS * 1.09, 0.14], [RADIUS * 0.87, CAP_LENGTH], [0, CAP_LENGTH]], 24)), s.metal, VF_CELLS)
    this.capRings = instances(strip(new T.CylinderGeometry(RADIUS * 1.0, RADIUS * 1.0, 0.05, 24)), s.edge, VF_CELLS)

    // ── LED slots and rings ─────────────────────────────────────────────────
    // `aAlong` is the distance from the wall (0..1 of the barrel), `aAcross` runs -1..1 across a strip so its middle can run white-hot.
    const ledMaterial = lamp()
    ledMaterial.name = 'induction led'
    ledMaterial.onBeforeCompile = shader => {
      shader.vertexShader = `attribute float aAlong;\nattribute float aAcross;\nattribute float aFill;\nvarying vec3 vLed;\n${shader.vertexShader}`
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLed = vec3(aAlong, aAcross, aFill);')
      shader.fragmentShader = `varying vec3 vLed;\n${shader.fragmentShader}`
        .replace('#include <color_fragment>', `#include <color_fragment>
          float ledPeak = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
          float ledCore = 1.0 - smoothstep(0.1, 0.7, abs(vLed.y));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(ledPeak), ledCore * 0.7 * smoothstep(1.5, 5.0, ledPeak));
          diffuseColor.rgb *= mix(0.008, 1.0, 1.0 - smoothstep(vLed.z - 0.05, vLed.z + 0.05, vLed.x));`)
    }
    ledMaterial.customProgramCacheKey = () => 'vector-foundry-led-v1'
    const marked = (g: Three.BufferGeometry, along: (y: number) => number, across: (y: number, u: number) => number) => {
      const position = g.getAttribute('position'), uv = g.getAttribute('uv')
      g.setAttribute('aAlong', new T.BufferAttribute(Float32Array.from({ length: position.count }, (_, i) => along(position.getY(i))), 1))
      g.setAttribute('aAcross', new T.BufferAttribute(Float32Array.from({ length: position.count }, (_, i) => across(position.getY(i), uv.getX(i))), 1))
      return g
    }
    const leds = (parts: Three.BufferGeometry[], count: number) => {
      const geometry = merge(parts); parts.forEach(g => g.dispose())
      if (!geometry) throw new Error('VECTOR FOUNDRY LED geometry merge failed.')
      const fill = new T.InstancedBufferAttribute(new Float32Array(count), 1)
      fill.setUsage(T.DynamicDrawUsage); geometry.setAttribute('aFill', fill)
      this.leds.push({ mesh: instances(geometry, ledMaterial, count), fill })
    }
    // Four slots along each diffuser, between its rods.
    leds([0, 1, 2, 3].map(j => marked(new T.CylinderGeometry(RADIUS * 0.73, RADIUS * 0.73, 0.94, 4, 8, true, j * Math.PI / 2 - 0.19, 0.38).translate(0, 0.5, 0), y => y, (_, u) => u * 2 - 1)), diffusers.length)
    // One ring in each gap between a ribbed cell's discs.
    leds(Array.from({ length: 6 }, (_, j) => {
      const centre = 0.139 + j * 0.14
      return marked(new T.CylinderGeometry(RADIUS * 1.08, RADIUS * 1.08, 0.036, 24, 2, true).translate(0, centre, 0), () => centre, y => (y - centre) / 0.018)
    }), ribbed.length)

    // ── Light pooled on the wall behind each cell ───────────────────────────
    const size = 64, pool = new Uint8Array(size * size * 4)
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const r = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2)
      const level = Math.round(255 * Math.max(0, Math.min(1, (1 - r) / 0.5)) ** 2)
      pool.set([level, level, level, 255], (y * size + x) * 4)
    }
    this.glowMap = new T.DataTexture(pool, size, size)
    this.glowMap.magFilter = T.LinearFilter; this.glowMap.minFilter = T.LinearFilter; this.glowMap.needsUpdate = true
    // Additive, so an unlit cell adds nothing; fog would tint the whole quad, so it is off.
    const glowMaterial = new T.MeshBasicMaterial({ color: 0xffffff, map: this.glowMap, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })
    glowMaterial.name = 'induction spill'; this.materials.add(glowMaterial)
    this.glow = instances(new T.PlaneGeometry(2.95, 3.1), glowMaterial, VF_CELLS, false)
    glowSpots.forEach((spot, i) => { this.dummy.position.set(...spot.at); this.dummy.quaternion.copy(spot.q); this.dummy.scale.set(1, 1, 1); this.dummy.updateMatrix(); this.glow.setMatrixAt(i, this.dummy.matrix) })

    // ── Architecture lights ─────────────────────────────────────────────────
    const unit = new T.Vector3(1, 1, 1)
    const fixed = (mesh: Three.InstancedMesh, index: number, at: VectorFoundryVec, q?: Three.Quaternion, scale?: Three.Vector3) => {
      this.dummy.position.set(...at); this.dummy.quaternion.copy(q ?? new T.Quaternion()); this.dummy.scale.copy(scale ?? unit)
      this.dummy.updateMatrix(); mesh.setMatrixAt(index, this.dummy.matrix)
    }
    // A strip up each rib between its bay and the next, closed over the vault by a gable: together they read as portals.
    this.arches = instances(new T.BoxGeometry(1, 1, 1), lit, VF_RIBS * 4, false)
    for (const [bank, side] of ([-1, 1] as const).entries()) for (let rib = 0; rib < VF_RIBS; rib++) {
      const { start, end, up, outward, z } = vectorFoundrySlab(side, rib)
      const inward: VectorFoundryVec = [-outward[0], -outward[1], 0]
      const upV = new T.Vector3(...up), face = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(upV.clone().cross(new T.Vector3(...inward)), upV, new T.Vector3(...inward)))
      const on = (f: number): VectorFoundryVec => [start[0] + (end[0] - start[0]) * f + inward[0] * 1.66, start[1] + (end[1] - start[1]) * f + inward[1] * 1.66, z + 2.15]
      const foot = on(0.05), head = on(0.97), apex: VectorFoundryVec = [0, 16.02, z + 2.15]
      const span = (a: VectorFoundryVec, b: VectorFoundryVec) => Math.hypot(b[0] - a[0], b[1] - a[1])
      const middle = (a: VectorFoundryVec, b: VectorFoundryVec): VectorFoundryVec => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[2]]
      const slot = (bank * VF_RIBS + rib) * 2
      fixed(this.arches, slot, middle(foot, head), face, new T.Vector3(0.11, span(foot, head), 0.09))
      fixed(this.arches, slot + 1, middle(head, apex), alignY(new T.Vector3(apex[0] - head[0], apex[1] - head[1], 0)), new T.Vector3(0.09, span(head, apex), 0.11))
    }
    // A ring round each actuator base, just outside its flange so the barrel does not hide it.
    this.collars = instances(new T.TorusGeometry(RADIUS * 1.48, 0.045, 8, 40).rotateX(Math.PI / 2), lit, VF_CELLS, false)
    for (const cell of cells) fixed(this.collars, cell.index, along(cell.base, cell.axis, 0.14), this.quaternions[cell.index]!)
    // Two slots in every vault bay.
    this.ceiling = instances(new T.BoxGeometry(0.34, 0.05, 2.9), lit, VF_RIBS * 2, false)
    for (let rib = 0; rib < VF_RIBS; rib++) for (const [k, side] of [-1, 1].entries()) fixed(this.ceiling, rib * 2 + k, [side * 1.35, 16.13, 10 - 4.3 * rib])
    // Pools of light below the cross pipes, either side of the keel, so the pipes stand against them.
    this.trench = instances(new T.PlaneGeometry(6.4, 4.6).rotateX(-Math.PI / 2), glowMaterial, VF_KEEL_TILES * 2, false)
    for (let j = 0; j < VF_KEEL_TILES; j++) for (const [k, side] of [-1, 1].entries()) fixed(this.trench, j * 2 + k, [side * 4.6, -1.95, 13 - j * 3.6])
    // The core behind the terminus ring.
    this.core = instances(new T.PlaneGeometry(7, 7), glowMaterial, 1, false)
    fixed(this.core, 0, [0, TERMINUS_Y, -56.4])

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

    // ── Fill ────────────────────────────────────────────────────────────────
    // Only enough to keep the shapes readable: the cells are the light in this hull.
    const fill = (light: Three.Light) => { this.root.add(light); this.fills.push({ light, base: light.intensity }) }
    fill(new T.HemisphereLight(0x8fb4e8, 0x07090d, 0.09))
    const sun = (color: number, intensity: number, at: VectorFoundryVec) => { const light = new T.DirectionalLight(color, intensity); light.position.set(...at); fill(light); this.root.add(light.target) }
    sun(0x9fbbe6, 0.12, [-9, 11, 7]); sun(0xb07a58, 0.05, [5, -4, -8])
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
    tint(s.metal.color, palette.metal, 0.9); tint(s.edge.color, palette.metal, 1.1); tint(s.panel.color, palette.metal, 0.5)
    tint(s.dark.color, palette.channel, 1.1); tint(s.black.color, palette.channel, 0.45); tint(s.far.color, palette.channel, 0.8)
    s.brass.color.setRGB(0.58, 0.45, 0.31, T.SRGBColorSpace)
    const gain = 0.25 + look.intensity
    // Unchanged from the default upward; below it Master Intensity fades every emitter to the unlit color.
    const dimmer = Math.min(1, look.intensity / 0.6)
    // The rails are the one light that stays on at idle, pushed toward cyan.
    tint(s.rail.color, palette.induction, 0.14)
    tint(this.color, palette.induction); this.color.r *= 0.35; this.color.g *= 0.85
    s.rail.emissive.copy(this.color); s.rail.emissiveIntensity = look.accentLight * dimmer * (0.16 + look.engage * (0.1 + 0.45 * look.signals.energy)) * gain
    for (const { light, base } of this.fills) light.intensity = base * (0.6 + 0.4 * look.engage)
    tint(this.induction, palette.induction); tint(this.auxiliary, palette.auxiliary); this.dim.setRGB(0.125, 0.205, 0.247, T.SRGBColorSpace).multiplyScalar(0.25)
    this.fog.color.copy(tint(this.color, palette.background))
    this.fog.density = 0.003 + look.haze * 0.11

    const lamp = (mesh: Three.InstancedMesh, index: number, base: Three.Color, level: number, hot: number, whiten = 0.7) => {
      const l = Math.max(0, level) * dimmer
      // Strongly driven diffusers run white-hot so they bloom; low levels keep the palette color.
      this.color.copy(this.dim).lerp(base, Math.min(1, l * 1.4)).lerp(this.white, Math.min(1, l * l) * whiten).multiplyScalar(1 + l * l * hot * gain * 1.7)
      mesh.setColorAt(index, this.color)
    }
    let diffuser = 0, ribbed = 0
    for (let i = 0; i < VF_CELLS; i++) {
      const cell = look.cells[i]!, length = look.lengths[i]!, level = Math.max(0, look.lights[i]!)
      const turn = this.quaternions[i]!, barrel = Math.max(0.12, length - BARREL_START - CAP_LENGTH)
      const at = (distance: number) => this.dummy.position.set(cell.base[0] + cell.axis[0] * distance, cell.base[1] + cell.axis[1] * distance, cell.base[2] + cell.axis[2] * distance)
      this.dummy.quaternion.copy(turn)
      at(BARREL_START); this.dummy.scale.set(1, barrel, 1); this.dummy.updateMatrix()
      const isDiffuser = cell.kind === 'diffuser', slot = isDiffuser ? diffuser++ : ribbed++
      const kind = isDiffuser ? 0 : 1, led = this.leds[kind]!
      this.cores[kind]!.setMatrixAt(slot, this.dummy.matrix);
      (isDiffuser ? this.ribs : this.discs).setMatrixAt(slot, this.dummy.matrix)
      led.mesh.setMatrixAt(slot, this.dummy.matrix)
      // The light climbs the barrel from the wall as the cell is driven, and brightens as it goes.
      led.fill.array[slot] = Math.min(1.1, level * 1.5)
      const base = cell.accent ? this.auxiliary : this.induction
      led.mesh.setColorAt(slot, this.color.copy(base).multiplyScalar((0.006 + Math.pow(level, 1.5) * 6.5 * gain) * dimmer))
      this.glow.setColorAt(i, this.color.copy(base).multiplyScalar(level * level * 0.95 * gain * dimmer))
      this.dummy.scale.set(1, 1, 1)
      at(length - CAP_LENGTH); this.dummy.updateMatrix(); this.caps.setMatrixAt(i, this.dummy.matrix)
      at(length - CAP_LENGTH - 0.02); this.dummy.updateMatrix(); this.capRings.setMatrixAt(i, this.dummy.matrix)
    }
    for (const led of this.leds) led.fill.needsUpdate = true
    // The low tier drops the wall spill.
    this.glow.visible = quality !== 'low'
    // Architecture lights are black when unlit; Perimeter Accents and Master Intensity scale them.
    const architecture = look.architecture, accents = Math.min(1, look.accentLight * 1.34) * dimmer
    const emit = (mesh: Three.InstancedMesh, index: number, base: Three.Color, level: number, peak: number) =>
      mesh.setColorAt(index, this.color.copy(base).multiplyScalar(Math.pow(Math.max(0, level), 1.5) * peak * gain * accents))
    for (let k = 0; k < VF_RIBS * 2; k++) for (let part = 0; part < 2; part++) emit(this.arches, k * 2 + part, k % VF_RIBS % 5 === 4 ? this.auxiliary : this.induction, architecture.arches[k]!, 2.7)
    for (let i = 0; i < VF_CELLS; i++) emit(this.collars, i, look.cells[i]!.accent ? this.auxiliary : this.induction, look.collars[i]!, 4)
    for (let rib = 0; rib < VF_RIBS; rib++) for (let k = 0; k < 2; k++) emit(this.ceiling, rib * 2 + k, this.induction, architecture.ceiling[rib]!, 3.6)
    for (let j = 0; j < VF_KEEL_TILES; j++) for (let k = 0; k < 2; k++) emit(this.trench, j * 2 + k, this.auxiliary, architecture.trench[j]!, 0.5)
    emit(this.core, 0, this.color2.copy(this.auxiliary).lerp(this.white, architecture.core * architecture.core * 0.7), architecture.core, 3.2)

    this.lineCells.forEach((cell, i) => lamp(this.panelLines, i, look.cells[cell]!.accent ? this.auxiliary : this.induction, look.lights[cell]! * look.accentLight * 1.2, 1.6))
    for (let j = 0; j < VF_KEEL_TILES; j++) for (let k = 0; k < 2; k++) lamp(this.keelStrips, j * 2 + k, this.auxiliary, (j % 5 < 3 ? look.keel[j]! : 0) * look.accentLight * 1.2, 1.4, 0.3)
    this.terminusArcs.forEach((arcs, ring) => { for (let j = 0; j < 6; j++) lamp(arcs, j, this.induction, j % 4 === 3 ? 0.05 : look.terminus[ring]!, 1.4) })
    for (let j = 0; j < 6; j++) lamp(this.goldRing, j, this.auxiliary, 0.25 + look.engage * 0.55 + look.terminus[2]! * 0.4, 2, 0.35)

    for (const mesh of this.instanced) { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true }
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    if (this.fogScene?.fog === this.fog) this.fogScene.fog = this.previousFog
    this.fogScene = null
    this.instanced.forEach(mesh => mesh.dispose())
    this.geometries.forEach(geometry => geometry.dispose())
    this.materials.forEach(material => material.dispose())
    this.glowMap.dispose()
    this.root.removeFromParent()
  }
}
