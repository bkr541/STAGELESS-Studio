import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import {
  SUBSTATION_COOLING, SUBSTATION_ROOM, SUBSTATION_WALL_STRIPS, substationFrontZ, substationNetwork, substationRowY, substationTerminalY,
  type SubstationNetwork, type SubstationVec3,
} from './SubstationNetwork'
import type { SubstationLook } from './SubstationPerformance'

type Merge = typeof import('three/examples/jsm/utils/BufferGeometryUtils.js')['mergeGeometries']

/** Peak emission of a fully lit LED segment in the HDR target; the finish tone-maps it. */
export const SUBSTATION_SEGMENT_STRENGTH = 9
/** How much light above full gathers into a restrained white-hot core, so the Energy Color stays legible. */
const SEGMENT_CORE = 0.35
/** Neutral utility strips are dimmer than energy at full. */
const WHITE_STRENGTH = 2.4

/**
 * SUBSTATION's room, built in code from SubstationNetwork's layout: five staggered beveled towers with cooling-fin banks, recessed LED rows,
 * side service panels, stacked housings and ceramic insulator terminals; overhead busbars on insulated hangers; recessed floor channels with
 * junction plates; auxiliary cooling cabinets; and a dark paneled room with neutral utility strips.
 *
 * Static geometry is merged per group and material (a handful of draw calls); every LED diffuser is one instance of a single instanced mesh
 * whose per-instance light level comes from the choreography each frame. Rendering, camera, environment and postprocessing stay with the
 * shared Cinema2ThreeSceneBridge and render graph.
 */
export class SubstationScene {
  readonly root: Three.Group
  private readonly network: SubstationNetwork
  private readonly materials = new Set<Three.Material>()
  private readonly geometries = new Set<Three.BufferGeometry>()
  private readonly leds: Three.InstancedMesh
  private readonly glowAttribute: Three.InstancedBufferAttribute
  private readonly ledUniforms: { uEnergy: { value: Three.Color }; uWhite: { value: Three.Color }; uStrength: { value: number }; uWhiteStrength: { value: number }; uCore: { value: number } }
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
    const steel = mat('steel', 0x2a2f37, 0.88, 0.4)
    const panel = mat('panel', 0x3a4049, 0.82, 0.44)
    const fin = mat('fin', 0x6a717b, 0.85, 0.32)
    const flange = mat('flange', 0xa6adb6, 1, 0.22)
    const vent = mat('vent', 0x0c0e11, 0.35, 0.6)
    const ceramic = mat('ceramic', 0x17191d, 0, 0.32)
    const channel = mat('channel', 0x060708, 0.4, 0.55)
    const wall = mat('wall', 0x14171c, 0.55, 0.52)
    const floor = mat('floor', 0x0a0c0f, 0.35, 0.5)
    floor.envMapIntensity = 0.12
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
    /** A ceramic insulator: a core rod with a stack of sheds and a polished cap. */
    const insulator = (group: string, x: number, y: number, z: number, sheds: number, scale = 1) => {
      cylinder(group, ceramic, 0.055 * scale, sheds * 0.13 * scale, x, y + sheds * 0.065 * scale, z, 10)
      for (let k = 0; k < sheds; k++) cylinder(group, ceramic, 0.15 * scale, 0.05 * scale, x, y + (k + 0.5) * 0.13 * scale, z, 18)
      cylinder(group, flange, 0.09 * scale, 0.08 * scale, x, y + sheds * 0.13 * scale + 0.04 * scale, z, 14)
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

    // ── Towers ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
    for (const s of network.sectors) {
      const g = s.id, front = substationFrontZ(s), housing = s.height - 0.3
      box(g, steel, s.width + 0.34, 0.3, s.depth + 0.34, s.x, 0.15, s.z, 0.05)
      box(g, steel, s.width, housing, s.depth, s.x, 0.3 + housing / 2, s.z, 0.06)
      // Front: one recessed dark channel per LED row, cooling-fin banks between rows, side LED channels at the corners.
      const rowYs = Array.from({ length: s.rows }, (_, r) => substationRowY(s, r))
      for (const y of rowYs) { box(g, channel, s.width * 0.82, 0.17, 0.06, s.x, y, front + 0.005, 0.01); box(g, panel, s.width * 0.86, 0.03, 0.08, s.x, y + 0.12, front + 0.02, 0.01); box(g, panel, s.width * 0.86, 0.03, 0.08, s.x, y - 0.12, front + 0.02, 0.01) }
      for (let r = 1; r < rowYs.length; r++) {
        const lo = rowYs[r - 1]! + 0.2, hi = rowYs[r]! - 0.2
        for (let k = 0; k < s.fins; k++) box(g, fin, s.width * 0.8, 0.035, 0.13, s.x, lo + (k + 0.5) * ((hi - lo) / s.fins), front + 0.06, 0.01)
      }
      for (const side of [-1, 1]) box(g, channel, 0.12, s.height - 0.6, 0.05, s.x + side * (s.width / 2 - 0.09), s.height / 2 + 0.1, front + 0.004, 0.01)
      // Base vent grille below the first row and a top cap rail.
      box(g, vent, s.width * 0.7, 0.28, 0.05, s.x, 0.48, front + 0.01, 0.01)
      for (let k = 0; k < 6; k++) box(g, panel, s.width * 0.68, 0.02, 0.06, s.x, 0.37 + k * 0.045, front + 0.03, 0.005)
      box(g, flange, s.width + 0.06, 0.06, s.depth + 0.06, s.x, s.height, s.z, 0.02)
      // Side service panels with handles, and a vent on each side.
      for (const side of [-1, 1]) {
        for (const yFrac of [0.32, 0.68]) {
          box(g, panel, 0.05, housing * 0.26, s.depth * 0.62, s.x + side * (s.width / 2 + 0.02), housing * yFrac + 0.3, s.z, 0.015)
          box(g, flange, 0.05, 0.05, 0.22, s.x + side * (s.width / 2 + 0.06), housing * yFrac + 0.3, s.z + s.depth * 0.2, 0.01)
        }
        box(g, vent, 0.04, 0.6, s.depth * 0.5, s.x + side * (s.width / 2 + 0.02), 0.9, s.z, 0.01)
      }
      // Stacked upper housing with its own fins, then the insulator terminals and their bus connection.
      box(g, steel, s.width * 0.72, 0.55, s.depth * 0.72, s.x, s.height + 0.275, s.z, 0.05)
      for (let k = 0; k < 3; k++) box(g, fin, s.width * 0.76, 0.03, s.depth * 0.76, s.x, s.height + 0.12 + k * 0.15, s.z, 0.008)
      const terminals = s.index % 2 ? [-0.55, 0, 0.55] : [-0.4, 0.4, 0]
      for (const dx of terminals) insulator(g, s.x + dx * (s.width / 3), s.height + 0.55, s.z, dx === 0 ? 7 : 5, dx === 0 ? 1 : 0.8)
      const top: SubstationVec3 = [s.x, substationTerminalY(s), s.z]
      box(g, flange, 0.32, 0.12, 0.32, top[0], top[1], top[2], 0.02)
    }

    // ── Floor distribution ────────────────────────────────────────────────────────────────────────────────────────────────────
    for (const edge of network.edges) {
      if (edge.kind === 'floor') {
        for (let i = 1; i < edge.points.length; i++) {
          const a = edge.points[i - 1]!, b = edge.points[i]!
          bar('substation-floor-routes', channel, [a[0], 0.008, a[2]], [b[0], 0.008, b[2]], 0.28, 0.016)
          const dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz) || 1, nx = -dz / len, nz = dx / len
          for (const side of [-1, 1]) bar('substation-floor-routes', fin, [a[0] + nx * 0.17 * side, 0.014, a[2] + nz * 0.17 * side], [b[0] + nx * 0.17 * side, 0.014, b[2] + nz * 0.17 * side], 0.045, 0.028)
        }
      } else if (edge.kind === 'bus' || edge.kind === 'riser') {
        // Three phase conductors on the main and rear rails; a single conductor on risers and ties.
        const phases = edge.kind === 'bus' && edge.id.includes('main') ? [-0.24, 0, 0.24] : edge.id.includes('rear-') ? [-0.18, 0, 0.18] : [0]
        for (let i = 1; i < edge.points.length; i++) {
          const a = edge.points[i - 1]!, b = edge.points[i]!, vertical = Math.abs(b[1] - a[1]) > Math.hypot(b[0] - a[0], b[2] - a[2])
          for (const off of phases) {
            const shift: SubstationVec3 = vertical ? [0, 0, 0] : Math.abs(b[0] - a[0]) > Math.abs(b[2] - a[2]) ? [0, 0, off] : [off, 0, 0]
            bar('substation-bus', off === 0 ? fin : steel, [a[0] + shift[0], a[1], a[2] + shift[2]], [b[0] + shift[0], b[1], b[2] + shift[2]], off === 0 ? 0.13 : 0.08, off === 0 ? 0.16 : 0.09)
          }
          // Elbow flanges at every corner of the run.
          box('substation-bus', flange, 0.3, 0.3, 0.3, b[0], b[1], b[2], 0.04)
        }
        // Insulated hangers up to the ceiling beams every few metres on the horizontal rails.
        if (edge.kind === 'bus') {
          const a = edge.points[0]!, b = edge.points[edge.points.length - 1]!, hangers = Math.max(1, Math.floor(edge.length / 3))
          for (let k = 1; k <= hangers; k++) {
            const t = k / (hangers + 1), x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t
            bar('substation-bus', steel, [x, y + 0.1, z], [x, R.height - 0.45, z], 0.07, 0.07)
            insulator('substation-bus', x, y + 0.12, z, 3, 0.6)
          }
        }
      }
    }
    for (const j of network.junctions) {
      if (j.layer === 'floor') { box('substation-floor-routes', steel, 0.9, 0.035, 0.9, j.position[0], 0.0175, j.position[2], 0.012); box('substation-floor-routes', flange, 0.22, 0.05, 0.22, j.position[0], 0.03, j.position[2], 0.01) }
      else box('substation-bus', flange, 0.44, 0.34, 0.44, j.position[0], j.position[1], j.position[2], 0.05)
    }

    // ── Cooling and auxiliaries ───────────────────────────────────────────────────────────────────────────────────────────────
    SUBSTATION_COOLING.forEach((unit, u) => {
      const g = `substation-cooling-${u + 1}`
      box(g, steel, unit.width, unit.height, unit.depth, unit.x, unit.height / 2, unit.z, 0.05)
      box(g, vent, unit.width * 0.8, unit.height * 0.45, 0.05, unit.x, unit.height * 0.42, unit.z + unit.depth / 2 + 0.005, 0.01)
      for (let k = 0; k < 7; k++) box(g, fin, unit.width * 0.78, 0.025, 0.07, unit.x, unit.height * 0.24 + k * unit.height * 0.055, unit.z + unit.depth / 2 + 0.03, 0.005)
      for (let k = 0; k < 5; k++) box(g, fin, 0.04, 0.22, unit.depth * 0.8, unit.x - unit.width * 0.36 + k * unit.width * 0.18, unit.height + 0.11, unit.z, 0.008)
      // A short cable bundle to the nearest tower plinth.
      const target = network.sectors.reduce((best, s) => Math.hypot(s.x - unit.x, s.z - unit.z) < Math.hypot(best.x - unit.x, best.z - unit.z) ? s : best)
      for (const off of [-0.08, 0, 0.08]) bar(g, vent, [unit.x + off, 0.06, unit.z + unit.depth / 2], [target.x + off * 2, 0.06, target.z - target.depth / 2 - 0.17], 0.06, 0.06)
    })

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
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nvec3 ledTint = mix(uEnergy * uStrength, uWhite * uWhiteStrength, vWhite);\nfloat ledLevel = vWhite > 0.5 ? min(vGlow, 1.0) : pow(min(vGlow, 1.0), 1.8);\ntotalEmissiveRadiance += ledTint * ledLevel + mix(uEnergy, vec3(1.0), 0.55) * uStrength * uCore * max(vGlow - 1.0, 0.0);')
    }
    led.customProgramCacheKey = () => 'substation-led-v2'
    this.leds = new T.InstancedMesh(ledGeometry, led, segments.length); this.leds.name = 'substation-led-segments'
    const matrix = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler()
    for (const s of segments) {
      matrix.compose(new T.Vector3(...s.position), q.setFromEuler(e.set(0, s.yaw, 0)), new T.Vector3(Math.max(0.01, s.size[0]), Math.max(0.01, s.size[1]), Math.max(0.01, s.size[2])))
      this.leds.setMatrixAt(s.index, matrix)
    }
    this.leds.instanceMatrix.needsUpdate = true
    this.leds.computeBoundingSphere()
    this.leds.castShadow = false; this.leds.receiveShadow = false
    this.root.add(this.leds)

    // ── Local light: a soft fill and one Energy-colored spill per tower (not one light per LED) ──────────────────────────────
    this.fill = new T.HemisphereLight(0xb8c4d6, 0x06080b, 0.32); this.root.add(this.fill)
    for (const s of network.sectors) {
      const light = new T.PointLight(0x65ddf6, 0, 6.5, 2); light.name = `${s.id}-spill`
      light.position.set(s.x, 1.4, substationFrontZ(s) + 1.1); this.root.add(light); this.sectorLights.push(light)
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
    this.fill.intensity = 0.32
    // The spill follows each tower's own rows, so reflected light pools under the active sectors only; the low tier keeps the architecture's key and fill.
    this.sectorLights.forEach((light, s) => {
      light.color.copy(this.energy)
      light.intensity = quality === 'low' ? 0 : Math.min(5, 9 * (look.sectorLight[s] ?? 0))
    })
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.leds.dispose()
    this.geometries.forEach(g => g.dispose()); this.materials.forEach(m => m.dispose())
    this.root.removeFromParent()
  }
}
