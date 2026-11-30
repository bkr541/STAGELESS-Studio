import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import {
  SUBSTATION_ROOM, SUBSTATION_WALL_STRIPS, SUBSTATION_FLOOR_CENTER, SUBSTATION_RING_CENTER, substationFrontZ, substationNetwork, substationTerminals,
  type SubstationNetwork, type SubstationVec3,
} from './SubstationNetwork'
import type { SubstationLook } from './SubstationPerformance'
import { SubstationElectricalArcs } from './SubstationElectricalArcs'

type Merge = typeof import('three/examples/jsm/utils/BufferGeometryUtils.js')['mergeGeometries']

/** Peak emission of a fully lit LED segment in the HDR target; the finish tone-maps it. */
export const SUBSTATION_SEGMENT_STRENGTH = 9
/** How much light above full gathers into a restrained white-hot core, so the Energy Color stays legible. */
const SEGMENT_CORE = 0.35
/** Neutral utility strips are dimmer than energy at full. */
const WHITE_STRENGTH = 2.4

/** Native transformer chamber. Static meshes are merged by material; the network owns all diffuser positions. */
export class SubstationScene {
  readonly root: Three.Group
  private readonly network: SubstationNetwork
  private readonly materials = new Set<Three.Material>()
  private readonly geometries = new Set<Three.BufferGeometry>()
  private readonly leds: Three.InstancedMesh
  private readonly glowAttribute: Three.InstancedBufferAttribute
  private readonly ledUniforms: { uEnergy: { value: Three.Color }; uWhite: { value: Three.Color }; uStrength: { value: number }; uWhiteStrength: { value: number }; uCore: { value: number } }
  private readonly arcs: SubstationElectricalArcs
  private readonly sectorLights: Three.PointLight[] = []
  private readonly fill: Three.HemisphereLight
  private readonly energy: Three.Color
  private disposed = false

  constructor(private readonly library: Cinema2ThreeLibrary, merge: Merge, parent: Three.Object3D, network: SubstationNetwork = substationNetwork()) {
    const T = library.THREE
    this.network = network
    this.root = new T.Group(); this.root.name = 'substation-root'; parent.add(this.root)
    const mat = (name: string, color: number, metalness: number, roughness: number) => { const m = new T.MeshStandardMaterial({ color, metalness, roughness }); m.name = name; this.materials.add(m); return m }
    // Structural steel, lighter satin fins, polished flanges, charcoal vents, dark ceramic, dark recessed channels and a dark floor.
    const steel = mat('steel', 0x242e3c, 0.88, 0.30)
    const panel = mat('panel', 0x344253, 0.82, 0.34)
    const fin = mat('fin', 0x566373, 0.85, 0.26)
    const flange = mat('flange', 0x8897a9, 1, 0.18)
    const vent = mat('vent', 0x0c0e11, 0.35, 0.6)
    const ceramic = mat('ceramic', 0x10151d, 0, 0.20)
    const channel = mat('channel', 0x060708, 0.4, 0.55)
    const wall = mat('wall', 0x14171c, 0.55, 0.52)
    const floor = mat('floor', 0x101923, 0.35, 0.23)
    floor.envMapIntensity = 0.35
    const utility = mat('utility', 0xc9ced6, 0.1, 0.5)

    // Static geometry is collected per named group and material, then merged.
    const buckets = new Map<string, Map<Three.Material, Three.BufferGeometry[]>>()
    const put = (group: string, m: Three.Material, g: Three.BufferGeometry, x: number, y: number, z: number, rotY = 0, rotX = 0, rotZ = 0) => {
      const matrix = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rotX, rotY, rotZ)), new T.Vector3(1, 1, 1))
      const placed = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(matrix)
      g.dispose()
      for (const key of Object.keys(placed.attributes)) if (key !== 'position' && key !== 'normal' && key !== 'uv') placed.deleteAttribute(key)
      placed.clearGroups()
      const byMaterial = buckets.get(group) ?? new Map<Three.Material, Three.BufferGeometry[]>(); buckets.set(group, byMaterial)
      const list = byMaterial.get(m) ?? []; list.push(placed); byMaterial.set(m, list)
    }
    /** A chamfered box: beveled edges catch narrow highlights instead of reading as flat gray blocks. */
    const bevelBox = (w: number, h: number, d: number, bevel = 0.04) => {
      const b = Math.min(bevel, Math.min(w, h, d) * 0.2)
      if (b < 0.008) return new T.BoxGeometry(w, h, d)
      const shape = new T.Shape(), hw = w / 2 - b, hh = h / 2 - b
      shape.moveTo(-hw, -hh); shape.lineTo(hw, -hh); shape.lineTo(hw, hh); shape.lineTo(-hw, hh); shape.closePath()
      return new T.ExtrudeGeometry(shape, { depth: d - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, -d / 2 + b)
    }
    const box = (group: string, m: Three.Material, w: number, h: number, d: number, x: number, y: number, z: number, bevel = 0.04, rotY = 0) => put(group, m, bevelBox(w, h, d, bevel), x, y, z, rotY)
    const cylinder = (group: string, m: Three.Material, r: number, h: number, x: number, y: number, z: number, segments = 14, rotX = 0, rotZ = 0) => put(group, m, new T.CylinderGeometry(r, r, h, segments), x, y, z, 0, rotX, rotZ)
    /** A bar between two points (busbars, rods, cables). */
    const bar = (group: string, m: Three.Material, a: SubstationVec3, b: SubstationVec3, w: number, h: number) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz)
      if (len < 1e-4) return
      const geometry = new T.BoxGeometry(len, h, w)
      const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(1, 0, 0), new T.Vector3(dx / len, dy / len, dz / len))
      const matrix = new T.Matrix4().compose(new T.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), q, new T.Vector3(1, 1, 1))
      const placed = geometry.toNonIndexed().applyMatrix4(matrix); geometry.dispose()
      const byMaterial = buckets.get(group) ?? new Map<Three.Material, Three.BufferGeometry[]>(); buckets.set(group, byMaterial)
      const list = byMaterial.get(m) ?? []; list.push(placed); byMaterial.set(m, list)
    }
    const annulus = (g: string, m: Three.Material, radius: number, width: number, height: number, center: SubstationVec3, start = 0, sweep = Math.PI * 2) => {
      const shape = new T.Shape(), inner = radius - width / 2, outer = radius + width / 2
      const count = Math.max(4, Math.ceil(sweep / (Math.PI / 48)))
      for (let i = 0; i <= count; i++) { const a = start + sweep * i / count; if (i === 0) shape.moveTo(Math.cos(a) * outer, Math.sin(a) * outer); else shape.lineTo(Math.cos(a) * outer, Math.sin(a) * outer) }
      for (let i = count; i >= 0; i--) { const a = start + sweep * i / count; shape.lineTo(Math.cos(a) * inner, Math.sin(a) * inner) }
      shape.closePath()
      put(g, m, new T.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, steps: 1 }), ...center, 0, -Math.PI / 2)
    }

    // ── Room ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
    const R = SUBSTATION_ROOM
    // Tiles sit just below y = 0: the reflective-floor effect draws the floor plane at y = 0 wherever it is nearer than the scene, so a tile top
    // exactly at 0 ties with it and depth precision splits each tile into a light/dark checker. Below it, the effect wins up close and the tile
    // seams show only where the effect fades out with distance.
    for (let x = -R.halfWidth + 1; x < R.halfWidth; x += 2) for (let z = R.backZ + 1; z < R.frontZ; z += 2) box('substation-room', floor, 1.97, 0.06, 1.97, x, -0.05, z, 0.01)
    // Back wall: dark panels in bays, vertical utility strips in recessed channels, columns between bays.
    for (let x = -R.halfWidth + 1.1; x < R.halfWidth; x += 2.2) for (let y = 1.25; y < R.height; y += 2.5) box('substation-room', wall, 2.12, 2.42, 0.18, x, y, R.backZ - 0.09, 0.05)
    for (const x of SUBSTATION_WALL_STRIPS) { box('substation-room', channel, 0.2, R.height - 0.6, 0.08, x, R.height / 2, R.backZ + 0.04, 0.01); box('substation-room', utility, 0.26, 0.1, 0.14, x, R.height - 0.25, R.backZ + 0.07, 0.02) }
    for (const x of [-R.halfWidth, -3.6, 4.4, R.halfWidth]) box('substation-room', steel, 0.5, R.height, 0.5, x, R.height / 2, R.backZ + 0.25, 0.05)
    // Side walls, recessed panels with neutral vertical strips set into the corners.
    for (const side of [-1, 1]) for (let z = R.backZ + 1.1; z < 1.2; z += 2.2) for (let y = 1.25; y < R.height; y += 2.5) box('substation-room', wall, 0.18, 2.42, 2.12, side * (R.halfWidth + 0.09), y, z, 0.05)
    // Ceiling beams carry the bus hangers; the ceiling itself stays dark.
    for (const z of [R.backZ + 1.2, -4.2, -1.0, 2.0]) box('substation-room', steel, R.halfWidth * 2, 0.45, 0.35, 0, R.height - 0.22, z, 0.04)
    for (const x of [-7.4, -2.2, 2.4, 7.6]) box('substation-room', steel, 0.3, 0.3, R.frontZ - R.backZ, x, R.height - 0.6, (R.frontZ + R.backZ) / 2, 0.03)

    // A layered, connected transformer silhouette, with a common foundation and stepped armour.
    box('substation-foundation', steel, 17.1, 0.40, 3.55, 0, 0.20, -2.0, 0.09)
    box('substation-foundation', panel, 16.5, 0.20, 3.15, 0, 0.48, -2.0, 0.05)
    for (const sector of network.sectors) {
      const g = sector.id, s = sector, front = substationFrontZ(s), h = s.height
      box(g, steel, s.width, h - 0.5, s.depth, s.x, h / 2 + 0.25, s.z, 0.10)
      box(g, channel, s.width * 0.72, h - 0.85, 0.14, s.x, h / 2 + 0.10, front + 0.045, 0.02)
      box(g, panel, s.width * 0.88, 0.38, s.depth + 0.13, s.x, h - 0.08, s.z, 0.065)
      // Recessed channels, segmented vertical emitters and raised bolted armor rails.
      for (const side of [-1, 1]) {
        const x = s.x + side * s.width * 0.43
        box(g, panel, 0.32, h - 0.6, 0.42, x, h / 2 + 0.12, front + 0.16, 0.06)
        box(g, flange, 0.10, h - 0.8, 0.12, x + side * 0.13, h / 2 + 0.1, front + 0.39, 0.015)
        bar(g, steel, [x, h - 0.4, front + 0.36], [x, h + 0.24, s.z + 0.25], 0.38, 0.34)
        for (const y of [0.82, h * 0.5, h - 0.55]) {
          cylinder(g, flange, 0.048, 0.035, x, y, front + 0.39, 6, Math.PI / 2)
          box(g, steel, 0.45, 0.18, 0.50, x, y, front + 0.13, 0.025)
        }
        // Dark equipment side cooling grilles, no server-rack front face.
        for (let k = 0; k < 6; k++) box(g, vent, 0.05, 0.10, s.depth * 0.66, s.x + side * (s.width / 2 + 0.02), 0.95 + k * 0.20, s.z, 0.01)
      }
      if (s.index === 2) {
        box(g, steel, 0.28, h - 0.65, 0.24, s.x, h / 2 + 0.04, front + 0.18, 0.025)
        for (const side of [-1, 1]) box(g, channel, 0.33, h - 0.72, 0.10, s.x + side * 0.29, h / 2 + 0.04, front + 0.12, 0.015)
      } else {
        box(g, steel, 0.18, h - 0.75, 0.25, s.x, h / 2 + 0.05, front + 0.20, 0.02)
      }
      box(g, steel, s.width + 0.28, 0.65, 0.85, s.x, 0.38, front + 0.32, 0.075)
      box(g, channel, s.width * 0.72, 0.29, 0.08, s.x, 0.38, front + 0.75, 0.025)
    }
    // Seven large ribbed ceramic bushings; the terminal anchors are also used by the discharge mesh.
    const terminals = substationTerminals(network.sectors)
    for (const [i, t] of terminals.entries()) {
      const g = 'substation-insulators', span = t.top - t.base, count = Math.max(7, Math.round(span / 0.26))
      box(g, steel, t.radius * 2.8, 0.32, t.radius * 2.8, t.x, t.base - 0.12, t.z, 0.05)
      if (i === 1 || i === 5) box(g, panel, 1.3, t.base - 0.5, 1.65, t.x, t.base / 2 + 0.25, t.z, 0.08)
      cylinder(g, ceramic, t.radius * 0.42, span - 0.15, t.x, t.base + span / 2 - 0.04, t.z, 24)
      cylinder(g, flange, t.radius * 0.82, 0.17, t.x, t.base + 0.1, t.z, 32)
      for (let k = 0; k < count; k++) {
        const y = t.base + 0.30 + k * (span - 0.62) / Math.max(1, count - 1)
        put(g, ceramic, new T.CylinderGeometry(t.radius * 0.88, t.radius, 0.105, 32), t.x, y, t.z)
        cylinder(g, panel, t.radius * 0.95, 0.025, t.x, y - 0.06, t.z, 32)
      }
      cylinder(g, flange, t.radius * 0.75, 0.13, t.x, t.top - 0.18, t.z, 32)
      cylinder(g, flange, t.radius * 0.22, 0.28, t.x, t.top - 0.07, t.z, 16)
      put(g, flange, new T.SphereGeometry(t.radius * 0.25, 16, 10), t.x, t.top, t.z)
    }
    // Physical side transfer pipes, ribbed couplings, reinforced pylons and latticework.
    for (const side of [-1, 1]) {
      const g = 'substation-conduits'
      cylinder(g, steel, 0.48, 6.1, side * 7.35, 2.02, -1.0, 40, 0, Math.PI / 2)
      for (const x of [4.45, 6.1, 8.7, 10.1]) {
        cylinder(g, flange, 0.60, 0.23, side * x, 2.02, -1.0, 40, 0, Math.PI / 2)
        for (let k = 0; k < 5; k++) cylinder(g, panel, 0.51, 0.06, side * (x + k * 0.085), 2.02, -1.0, 32, 0, Math.PI / 2)
      }
      for (const x of [9.8, 10.75]) box('substation-room', steel, 0.65, 9.6, 0.75, side * x, 4.8, -0.7, 0.08)
      for (const y of [1.0, 4.4, 7.8]) {
        box('substation-room', panel, 1.8, 0.50, 1.1, side * 10.25, y, -0.7, 0.07)
        bar('substation-room', steel, [side * 9.8, y, -0.25], [side * 10.75, y + 2.5, -0.25], 0.24, 0.27)
        bar('substation-room', steel, [side * 10.75, y, -0.24], [side * 9.8, y + 2.5, -0.24], 0.24, 0.27)
      }
      for (let j = 0; j < 3; j++) {
        const z = -5.4 + j * 2.4
        bar('substation-room', steel, [side * 10.75, 1, z], [side * 10.75, 8.8, z + 2.2], 0.30, 0.38)
        bar('substation-room', panel, [side * 10.75, 8.8, z], [side * 10.75, 1, z + 2.2], 0.30, 0.38)
      }
    }
    // Curved mechanical annular housing, divided into sectors with substantial clamps.
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, center = SUBSTATION_RING_CENTER
      annulus('substation-overhead-ring', steel, 4.7, 0.76, 0.42, [center[0], center[1] - 0.06, center[2]], a + 0.015, Math.PI / 4 - 0.03)
      annulus('substation-overhead-ring', panel, 4.7, 0.99, 0.11, [center[0], center[1] + 0.38, center[2]], a + 0.015, Math.PI / 4 - 0.03)
      const x = center[0] + 4.7 * Math.cos(a), z = center[2] - 4.7 * Math.sin(a)
      box('substation-overhead-ring', flange, 0.33, 0.62, 1.04, x, center[1] + 0.15, z, 0.04, a + Math.PI / 2)
      box('substation-overhead-ring', steel, 0.22, R.height - center[1] - 0.36, 0.32, x, (R.height + center[1] + 0.36) / 2, z, 0.03)
    }
    // Flush floor lighting circuits. Their windows are placed from the same polylines by the network.
    for (const radius of [5.15, 3.65]) {
      for (let i = 0; i < 8; i++) {
        const start = i * Math.PI / 4
        annulus('substation-floor-routes', channel, radius, 0.54, 0.010, SUBSTATION_FLOOR_CENTER, start, Math.PI / 4 - 0.002)
        for (const off of [-0.25, 0.25]) annulus('substation-floor-routes', fin, radius + off, 0.034, 0.025, [0, 0.005, SUBSTATION_FLOOR_CENTER[2]], start, Math.PI / 4 - 0.002)
      }
    }
    // Keep auxiliary routes as recessed hardware behind and beside the main performance area.
    for (const edge of network.edges) {
      if (edge.kind === 'tower' || (edge.id.includes('-ring-') && edge.id.includes('-arc-'))) continue
      for (let i = 1; i < edge.points.length; i++) {
        const a = edge.points[i - 1]!, b = edge.points[i]!
        if (edge.kind === 'floor') bar('substation-floor-routes', channel, [a[0], 0.006, a[2]], [b[0], 0.006, b[2]], 0.20, 0.025)
        else bar('substation-bus', steel, a, b, 0.12, 0.12)
      }
    }
    for (const j of network.junctions) {
      if (j.id.includes('-ring-') || j.id.includes('-terminal-')) continue
      if (j.layer === 'floor') box('substation-floor-routes', steel, 0.68, 0.035, 0.68, j.position[0], 0.012, j.position[2], 0.012)
      else box('substation-bus', panel, 0.32, 0.27, 0.32, ...j.position, 0.03)
    }

    // ── Merge static geometry ─────────────────────────────────────────────────────────────────────────────────────────────────
    for (const [groupName, byMaterial] of buckets) {
      const group = new T.Group(); group.name = groupName; this.root.add(group)
      for (const [m, list] of byMaterial) {
        const geometry = merge(list)
        list.forEach(g => g.dispose())
        if (!geometry) throw new Error(`SUBSTATION geometry merge failed for ${groupName}`)
        geometry.computeBoundingSphere()
        this.geometries.add(geometry)
        const mesh = new T.Mesh(geometry, m); mesh.name = `${groupName}-${m.name}`
        mesh.castShadow = m !== floor && m !== channel; mesh.receiveShadow = m !== floor
        group.add(mesh)
      }
    }

    // ── LED diffusers: one instanced mesh, per-instance light from the choreography ─────────────────────────────────────────
    const segments = network.segments
    const ledGeometry = new T.BoxGeometry(1, 1, 1); this.geometries.add(ledGeometry)
    this.glowAttribute = new T.InstancedBufferAttribute(new Float32Array(segments.length), 1); this.glowAttribute.setUsage(T.DynamicDrawUsage)
    ledGeometry.setAttribute('aGlow', this.glowAttribute)
    ledGeometry.setAttribute('aWhite', new T.InstancedBufferAttribute(new Float32Array(segments.map(s => s.white)), 1))
    const led = mat('led', 0x050607, 0, 0.3)
    this.energy = new T.Color()
    this.ledUniforms = { uEnergy: { value: this.energy }, uWhite: { value: new T.Color(0.92, 0.95, 1) }, uStrength: { value: SUBSTATION_SEGMENT_STRENGTH }, uWhiteStrength: { value: WHITE_STRENGTH }, uCore: { value: SEGMENT_CORE } }
    led.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this.ledUniforms)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aGlow;\nattribute float aWhite;\nvarying float vGlow;\nvarying float vWhite;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;\nvWhite = aWhite;')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uEnergy;\nuniform vec3 uWhite;\nuniform float uStrength;\nuniform float uWhiteStrength;\nuniform float uCore;\nvarying float vGlow;\nvarying float vWhite;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nvec3 ledTint = mix(uEnergy * uStrength, uWhite * uWhiteStrength, vWhite);\nfloat ledLevel = vWhite > 0.5 ? min(vGlow, 1.0) : pow(min(vGlow, 1.0), 1.2);\ntotalEmissiveRadiance += ledTint * ledLevel + mix(uEnergy, vec3(1.0), 0.55) * uStrength * uCore * max(vGlow - 1.0, 0.0);')
    }
    led.customProgramCacheKey = () => 'substation-led-v3'
    this.leds = new T.InstancedMesh(ledGeometry, led, segments.length); this.leds.name = 'substation-led-segments'
    const matrix = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler()
    for (const s of segments) {
      matrix.compose(new T.Vector3(...s.position), q.setFromEuler(e.set(0, s.yaw, s.roll ?? 0)), new T.Vector3(Math.max(0.01, s.size[0]), Math.max(0.01, s.size[1]), Math.max(0.01, s.size[2])))
      this.leds.setMatrixAt(s.index, matrix)
    }
    this.leds.instanceMatrix.needsUpdate = true
    this.leds.computeBoundingSphere()
    this.leds.castShadow = false; this.leds.receiveShadow = false
    this.root.add(this.leds)

    // ── Local light: a soft fill and one Energy-colored spill per tower (not one light per LED) ──────────────────────────────
    this.arcs = new SubstationElectricalArcs(library, this.root, terminals)
    this.fill = new T.HemisphereLight(0xb8c4d6, 0x06080b, 0.44); this.root.add(this.fill)
    for (const s of network.sectors) {
      const light = new T.PointLight(0x65ddf6, 0, 6.5, 2); light.name = `${s.id}-spill`
      light.position.set(s.x, s.height * 0.58, substationFrontZ(s) + 0.8); this.root.add(light); this.sectorLights.push(light)
    }
  }

  get ready(): boolean { return !this.disposed }

  apply(look: Readonly<SubstationLook>, quality: string): void {
    if (this.disposed) return
    const T = this.library.THREE
    const c = look.energyColor
    this.energy.setRGB(c[0], c[1], c[2], T.SRGBColorSpace)
    const glow = this.glowAttribute.array as Float32Array
    glow.set(look.glow)
    this.glowAttribute.needsUpdate = true
    this.fill.intensity = 0.44
    this.arcs.apply(look, this.energy, quality)
    // The spill follows each tower's own rows, so reflected light pools under the active sectors only; the low tier keeps the architecture's key and fill.
    this.sectorLights.forEach((light, s) => {
      light.color.copy(this.energy)
      light.intensity = quality === 'low' ? 0 : Math.min(12, 15 * (look.sectorLight[s] ?? 0))
    })
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.arcs.dispose()
    this.leds.dispose()
    this.geometries.forEach(g => g.dispose()); this.materials.forEach(m => m.dispose())
    this.root.removeFromParent()
  }
}
