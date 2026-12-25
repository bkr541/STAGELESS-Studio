import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { BITCRUSH_NEUTRALS, BITCRUSH_PYLONS, bcHash } from './BitcrushDomain'
import type { BitcrushPerformance } from './BitcrushPerformance'

/**
 * The arcade city around the idol, on every side so an orbiting camera always has something behind its subject. From near to far: an equalizer
 * ring and two upright halos, floating pixel icons and giant cabinets, a skyline with searchlights, then a voxel ridge, a banded sun and stars.
 *
 * Camera orbits run 22 to 36 m out from the idol, so nothing taller than the equalizer (under 4 m) stands inside 38 m. Everything moves on the
 * musical beat, so a pause holds it exactly.
 */

export type BitcrushInstancer = (name: string, material: Three.Material, count: number, geometry?: Three.BufferGeometry) => Three.InstancedMesh
export interface BitcrushEnvironmentTools {
  instances: BitcrushInstancer
  material: <M extends Three.Material>(material: M, name: string) => M
  geometry: <G extends Three.BufferGeometry>(geometry: G) => G
}

const TAU = Math.PI * 2
const h = (i: number, k: number) => bcHash(i, 7321, k)

export const BC_TOWERS = 320
export const BC_EQ_COLUMNS = 84
export const BC_EQ_STEPS = 8
export const BC_EQ_RADIUS = 19.5
export const BC_CABINETS = 12
export const BC_CABINET_RADIUS = 42
export const BC_ICONS = 22
const WINDOW_CAP = 900
const STARS = 620
const RIDGE = 200
const BEAMS = 14
const SCREEN = { columns: 8, rows: 6 } as const
const CABINET_GLOW = 1 + SCREEN.columns * SCREEN.rows + 3

/** Original pixel icons; '#' is a cube. */
const ICONS: readonly (readonly string[])[] = [
  ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'],
  ['..###..', '.#...#.', '#..#..#', '#..#..#', '#..#..#', '.#...#.', '..###..'],
  ['...##', '..##.', '.##..', '#####', '..##.', '.##..', '##...', '#....'],
  ['#..#..#', '##.#.##', '#######', '#######', '.#####.'],
  ['.#####.', '#######', '#..#..#', '#..#..#', '#######', '.##.##.', '.#.#.#.'],
  ['..###..', '.##.##.', '##...##', '.##.##.', '..###..', '...#...'],
]

export class BitcrushEnvironment {
  private readonly towers: Three.InstancedMesh
  private readonly windows: Three.InstancedMesh[] = []
  private readonly windowTotals: number[] = []
  private readonly equalizer: Three.InstancedMesh
  private readonly eqColumns: { x: number; z: number; yaw: number; index: number }[] = []
  private readonly cabinets: Three.InstancedMesh
  private readonly cabinetGlow: Three.InstancedMesh
  private readonly icons: Three.InstancedMesh
  private readonly iconCells: { icon: number; x: number; y: number }[] = []
  private readonly iconHomes: { x: number; y: number; z: number; yaw: number; size: number; role: number }[] = []
  private readonly halo: Three.InstancedMesh
  private readonly beams: Three.InstancedMesh
  private readonly beamHomes: { x: number; z: number; role: number }[] = []
  private readonly ridge: Three.InstancedMesh
  private readonly ridgeCaps: Three.InstancedMesh
  private readonly sun: Three.InstancedMesh
  private readonly stars: Three.InstancedMesh
  private readonly glow: Three.InstancedMesh
  private readonly matrix: Three.Matrix4
  private readonly base: Three.Matrix4
  private readonly quat: Three.Quaternion
  private readonly euler: Three.Euler
  private readonly position: Three.Vector3
  private readonly scale: Three.Vector3
  private readonly color: Three.Color
  private readonly other: Three.Color
  private readonly palette: Record<'shell' | 'signal' | 'corruption' | 'eye' | 'core' | 'monolith', Three.Color>

  constructor(private readonly library: Cinema2ThreeLibrary, tools: BitcrushEnvironmentTools) {
    const T = library.THREE, { instances } = tools
    this.matrix = new T.Matrix4(); this.base = new T.Matrix4(); this.quat = new T.Quaternion(); this.euler = new T.Euler()
    this.position = new T.Vector3(); this.scale = new T.Vector3(); this.color = new T.Color(); this.other = new T.Color()
    this.palette = { shell: new T.Color(), signal: new T.Color(), corruption: new T.Color(), eye: new T.Color(), core: new T.Color(), monolith: new T.Color() }
    const lit = (name: string, roughness = 0.6) => tools.material(new T.MeshStandardMaterial({ color: 0xffffff, roughness, metalness: 0.15 }), name)
    const flat = (name: string, extra: Three.MeshBasicMaterialParameters = {}) => tools.material(new T.MeshBasicMaterial({ color: 0xffffff, ...extra }), name)

    // ── Skyline ───────────────────────────────────────────────────────────
    this.towers = instances('city-towers', lit('city towers', 0.7), BC_TOWERS)
    const lights: number[][][] = [[], [], []]
    for (let i = 0; i < BC_TOWERS; i++) {
      const far = h(i, 1), radius = 48 + far * 62, angle = (i + h(i, 2) * 0.8) / BC_TOWERS * TAU * 7
      const x = Math.sin(angle) * radius, z = Math.cos(angle) * radius
      const width = 3 + h(i, 3) * 4
      // Lower in front of the sun, so it stays in view.
      const behind = z < 0 && Math.abs(x) < 30
      const height = (5 + h(i, 4) ** 2 * (13 + far * 20)) * (behind ? 0.45 : 1)
      this.transform(x, height / 2, z, Math.atan2(-x, -z), width, height, width)
      this.towers.setMatrixAt(i, this.matrix)
      this.base.compose(this.position.set(x, 0, z), this.quat.setFromEuler(this.euler.set(0, Math.atan2(-x, -z), 0)), this.scale.set(1, 1, 1))
      const columns = Math.max(2, Math.floor(width / 1.25)), rows = Math.floor(height / 1.9), family = Math.floor(h(i, 5) * 3)
      for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
        if (bcHash(i, row * 31 + column, 6) > 0.34 || lights[family]!.length >= WINDOW_CAP) continue
        lights[family]!.push([((column + 0.5) / columns - 0.5) * width * 0.86, 1 + row * 1.9, width / 2 + 0.06, 0.45 + bcHash(i, row, 8) * 0.55, ...this.base.elements])
      }
    }
    const windowNames = ['city-windows-signal', 'city-windows-corruption', 'city-windows-eye']
    lights.forEach((list, family) => {
      const mesh = instances(windowNames[family]!, flat(windowNames[family]!), list.length)
      list.forEach(([x, y, z, shade, ...elements], n) => {
        this.base.fromArray(elements as number[])
        this.matrix.compose(this.position.set(x!, y!, z!), this.quat.identity(), this.scale.set(0.55, 0.85, 0.08)).premultiply(this.base)
        mesh.setMatrixAt(n, this.matrix)
        mesh.setColorAt(n, this.color.setScalar(shade!))
      })
      this.windows.push(mesh); this.windowTotals.push(list.length)
    })

    // ── Equalizer ring ────────────────────────────────────────────────────
    for (let i = 0; i < BC_EQ_COLUMNS; i++) {
      const angle = i / BC_EQ_COLUMNS * TAU, x = Math.sin(angle) * BC_EQ_RADIUS, z = Math.cos(angle) * BC_EQ_RADIUS
      if (BITCRUSH_PYLONS.some(p => Math.abs(p.x - x) < 1.4 && Math.abs(p.z - z) < 1.4)) continue
      this.eqColumns.push({ x, z, yaw: angle, index: i })
    }
    this.equalizer = instances('equalizer', flat('equalizer'), this.eqColumns.length * BC_EQ_STEPS)

    // ── Arcade cabinets ───────────────────────────────────────────────────
    this.cabinets = instances('cabinets', lit('arcade cabinets', 0.45), BC_CABINETS * 4)
    this.cabinetGlow = instances('cabinet-screens', flat('cabinet screens'), BC_CABINETS * CABINET_GLOW)
    for (let c = 0; c < BC_CABINETS; c++) {
      this.cabinetBase(c)
      const parts = [[0, 5, 0, 6, 10, 3.6], [-3.3, 5.6, 0.2, 0.5, 11.2, 4.4], [3.3, 5.6, 0.2, 0.5, 11.2, 4.4], [0, 3.9, 2.4, 6, 0.7, 2]] as const
      parts.forEach(([x, y, z, w, high, d], p) => this.cabinetGlowPart(this.cabinets, c * 4 + p, x, y, z, w, high, d))
      const at = c * CABINET_GLOW
      this.cabinetGlowPart(this.cabinetGlow, at, 0, 10.1, 1.9, 5.6, 1.3, 0.2)
      for (let row = 0; row < SCREEN.rows; row++) for (let column = 0; column < SCREEN.columns; column++) {
        this.cabinetGlowPart(this.cabinetGlow, at + 1 + row * SCREEN.columns + column, (column - 3.5) * 0.64, 5.4 + row * 0.66, 1.86, 0.54, 0.56, 0.1)
      }
      for (let b = 0; b < 3; b++) this.cabinetGlowPart(this.cabinetGlow, at + 1 + SCREEN.columns * SCREEN.rows + b, -1.4 + b * 1.4, 4.45, 2.9, 0.6, 0.35, 0.6)
    }

    // ── Floating pixel icons ──────────────────────────────────────────────
    for (let i = 0; i < BC_ICONS; i++) {
      const icon = i % ICONS.length, angle = (i + h(i, 11) * 0.6) / BC_ICONS * TAU, radius = 39 + h(i, 12) * 9
      const x = Math.sin(angle) * radius, z = Math.cos(angle) * radius
      this.iconHomes.push({ x, y: 14 + ((i * 5) % 7) * 2.6, z, yaw: Math.atan2(-x, -z), size: 0.6 + h(i, 13) * 0.45, role: i % 4 })
      const rows = ICONS[icon]!
      rows.forEach((line, row) => [...line].forEach((cell, column) => { if (cell === '#') this.iconCells.push({ icon: i, x: column - (line.length - 1) / 2, y: (rows.length - 1) / 2 - row }) }))
    }
    this.icons = instances('pixel-icons', flat('pixel icons'), this.iconCells.length)

    // ── Halos behind the idol ─────────────────────────────────────────────
    this.halo = instances('halos', flat('halos'), 104)

    // ── Searchlights ──────────────────────────────────────────────────────
    const cone = tools.geometry(new T.CylinderGeometry(3.4, 0.35, 70, 14, 1, true).translate(0, 35, 0))
    this.fadeUp(cone, 70)
    const additive = { transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexColors: true, fog: false, side: T.DoubleSide } as const
    this.beams = instances('searchlights', flat('searchlights', additive), BEAMS, cone)
    for (let i = 0; i < BEAMS; i++) {
      const angle = (i + 0.3) / BEAMS * TAU, radius = 66 + h(i, 21) * 22
      this.beamHomes.push({ x: Math.sin(angle) * radius, z: Math.cos(angle) * radius, role: i % 3 })
    }
    const band = tools.geometry(new T.CylinderGeometry(175, 175, 44, 64, 4, true).translate(0, 22, 0))
    this.fadeUp(band, 44)
    this.glow = instances('horizon-glow', flat('horizon glow', additive), 1, band)
    this.glow.setMatrixAt(0, this.matrix.identity())

    // ── Ridge, sun and stars ──────────────────────────────────────────────
    this.ridge = instances('ridge', flat('ridge'), RIDGE)
    this.ridgeCaps = instances('ridge-caps', flat('ridge caps'), RIDGE)
    for (let i = 0; i < RIDGE; i++) {
      const angle = i / RIDGE * TAU, radius = 132 + (i % 3) * 7
      const height = 4 + Math.round((Math.abs(Math.sin(i * 0.17) * Math.sin(i * 0.053 + 1.3)) * 22 + h(i, 31) * 4) / 2) * 2
      const x = Math.sin(angle) * radius, z = Math.cos(angle) * radius, low = z < 0 && Math.abs(x) < 34 ? 0.3 : 1
      this.transform(x, height * low / 2, z, angle, 4.6, height * low, 4.6); this.ridge.setMatrixAt(i, this.matrix)
      this.transform(x, height * low + 0.15, z, angle, 4.7, 0.35, 4.7); this.ridgeCaps.setMatrixAt(i, this.matrix)
    }
    this.sun = instances('sun', flat('sun', { fog: false }), 16)
    for (let i = 0; i < 16; i++) {
      // Stripes that thin out toward the bottom, the arcade sunset.
      const y = 30 - (i + 0.5) * 3.75, width = 2 * Math.sqrt(Math.max(0, 900 - y * y))
      this.transform(0, 27 + y, -186, 0, width, i < 8 ? 3.75 : 3.75 * (1 - (i - 7) * 0.085), 0.5); this.sun.setMatrixAt(i, this.matrix)
    }
    this.stars = instances('stars', flat('stars', { fog: false }), STARS)
    for (let i = 0; i < STARS; i++) {
      const azimuth = h(i, 41) * TAU, elevation = 0.07 + h(i, 42) ** 1.4 * 1.25, radius = 196, size = 0.3 + h(i, 43) ** 3 * 0.9
      this.transform(Math.sin(azimuth) * Math.cos(elevation) * radius, Math.sin(elevation) * radius, Math.cos(azimuth) * Math.cos(elevation) * radius, azimuth, size, size, size)
      this.stars.setMatrixAt(i, this.matrix)
      this.stars.setColorAt(i, this.color.setScalar(0.35 + h(i, 44) * 1.1))
    }
  }

  private transform(x: number, y: number, z: number, yaw: number, w: number, high: number, d: number) {
    this.matrix.compose(this.position.set(x, y, z), this.quat.setFromEuler(this.euler.set(0, yaw, 0)), this.scale.set(w, high, d))
  }

  /** Vertex colors from full at the bottom to black at `height`. */
  private fadeUp(geometry: Three.BufferGeometry, height: number) {
    const position = geometry.getAttribute('position'), colors = new Float32Array(position.count * 3)
    for (let i = 0; i < position.count; i++) colors.fill(Math.max(0, 1 - position.getY(i) / height) ** 2, i * 3, i * 3 + 3)
    geometry.setAttribute('color', new this.library.THREE.BufferAttribute(colors, 3))
  }

  /** Cabinets ring the arena, each facing the idol. */
  private cabinetBase(c: number) {
    const angle = (c + 0.5) / BC_CABINETS * TAU, x = Math.sin(angle) * BC_CABINET_RADIUS, z = Math.cos(angle) * BC_CABINET_RADIUS
    this.base.compose(this.position.set(x, 0, z), this.quat.setFromEuler(this.euler.set(0, angle + Math.PI, 0)), this.scale.set(1.15, 1.15, 1.15))
  }

  private cabinetGlowPart(mesh: Three.InstancedMesh, index: number, x: number, y: number, z: number, w: number, high: number, d: number) {
    this.matrix.compose(this.position.set(x, y, z), this.quat.identity(), this.scale.set(w, high, d)).premultiply(this.base)
    mesh.setMatrixAt(index, this.matrix)
  }

  apply(look: BitcrushPerformance, quality: string, dimmer: number, gain: number) {
    const T = this.library.THREE, colors = this.palette, source = look.palette, field = look.field, signals = look.signals
    const tint = (color: Three.Color, c: readonly number[]) => color.setRGB(c[0]!, c[1]!, c[2]!, T.SRGBColorSpace)
    tint(colors.shell, source.shell); tint(colors.signal, source.signal); tint(colors.corruption, source.corruption); tint(colors.eye, source.eye); tint(colors.core, source.core)
    tint(colors.monolith, BITCRUSH_NEUTRALS.monolith)
    const beat = look.beat, engage = look.engage, level = dimmer * gain, flash = field.flash, low = quality === 'low'
    const roles = [colors.signal, colors.corruption, colors.eye, colors.shell]
    const pulse = 0.5 + 0.5 * Math.cos(beat * TAU)

    for (let i = 0; i < BC_TOWERS; i++) this.towers.setColorAt(i, this.color.copy(colors.monolith).lerp(colors.shell, h(i, 7) * 0.35).multiplyScalar(0.7 + h(i, 8) * 0.6))
    const bands = [signals.high, signals.mid, signals.bass]
    this.windows.forEach((mesh, family) => {
      (mesh.material as Three.MeshBasicMaterial).color.copy(roles[family]!).multiplyScalar((0.45 + 0.5 * field.stripGain + 1.1 * bands[family]! * engage + flash * 0.8) * level)
      mesh.count = low ? Math.ceil(this.windowTotals[family]! * 0.6) : this.windowTotals[family]!
    })

    const eqBands = [signals.sub, signals.bass, signals.mid, signals.high]
    this.eqColumns.forEach((column, n) => {
      const i = column.index, band = eqBands[Math.floor(i / 7) % 4]!
      const wave = 0.5 + 0.5 * Math.sin(i * 0.45 - beat * Math.PI), ripple = 0.5 + 0.5 * Math.sin(i * 1.7 + beat * TAU)
      const value = Math.min(1, 0.08 + 0.22 * wave + engage * band * (0.45 + 0.4 * ripple) + flash * 0.3)
      const steps = Math.max(1, Math.round(value * BC_EQ_STEPS))
      for (let s = 0; s < BC_EQ_STEPS; s++) {
        const index = n * BC_EQ_STEPS + s
        if (s < steps) this.transform(column.x, 0.2 + s * 0.46, column.z, column.yaw, 0.95, 0.34, 0.5); else this.matrix.makeScale(0, 0, 0)
        this.equalizer.setMatrixAt(index, this.matrix)
        const t = s / (BC_EQ_STEPS - 1)
        this.color.copy(colors.signal).lerp(colors.corruption, Math.min(1, t * 1.8)); if (t > 0.6) this.color.lerp(colors.eye, (t - 0.6) * 2.5)
        this.equalizer.setColorAt(index, this.color.multiplyScalar((s === steps - 1 ? 1.7 : 0.75) * level))
      }
    })

    for (let c = 0; c < BC_CABINETS; c++) {
      for (let p = 0; p < 4; p++) this.cabinets.setColorAt(c * 4 + p, this.color.copy(p === 1 || p === 2 ? colors.shell : colors.monolith).multiplyScalar(p === 1 || p === 2 ? 0.55 : 1))
      const at = c * CABINET_GLOW, main = roles[c % 3]!, second = roles[(c + 1) % 3]!, step = Math.floor(beat * 2)
      this.cabinetGlow.setColorAt(at, this.color.copy(main).multiplyScalar((0.8 + 0.5 * pulse * engage + flash) * level))
      for (let row = 0; row < SCREEN.rows; row++) for (let column = 0; column < SCREEN.columns; column++) {
        // Three little programs: scrolling bars, a checker and a bouncing block.
        const program = c % 3
        const on = program === 0 ? row < 1 + Math.floor(bcHash(column + step, c, 51) * SCREEN.rows)
          : program === 1 ? ((column + row + step) & 3) < 2
            : Math.abs(column - Math.abs((step % 14) - 7)) < 2 && Math.abs(row - Math.abs((step % 10) - 5)) < 2
        this.cabinetGlow.setColorAt(at + 1 + row * SCREEN.columns + column, this.color.copy(on ? (row > 3 ? second : main) : colors.monolith).multiplyScalar(on ? (0.9 + 0.7 * signals.high) * level : 0.5))
      }
      for (let b = 0; b < 3; b++) this.cabinetGlow.setColorAt(at + 1 + SCREEN.columns * SCREEN.rows + b, this.color.copy(roles[b]!).multiplyScalar((step % 3 === b ? 1.8 : 0.6) * level))
    }

    this.iconCells.forEach((cell, n) => {
      const home = this.iconHomes[cell.icon]!
      const bob = Math.sin(beat * Math.PI / 4 + cell.icon * 1.7) * 1.3, turn = home.yaw + Math.sin(beat * Math.PI / 8 + cell.icon) * 0.9
      const size = home.size * (1 + 0.14 * engage * signals.bass)
      this.base.compose(this.position.set(home.x, home.y + bob, home.z), this.quat.setFromEuler(this.euler.set(0, turn, Math.sin(beat * Math.PI / 8 + cell.icon * 2) * 0.18)), this.scale.set(size, size, size))
      this.matrix.compose(this.position.set(cell.x, cell.y, 0), this.quat.identity(), this.scale.set(0.9, 0.9, 0.9)).premultiply(this.base)
      this.icons.setMatrixAt(n, this.matrix)
      this.icons.setColorAt(n, this.color.copy(roles[home.role]!).multiplyScalar((0.75 + 0.3 * ((cell.x + cell.y) & 1) + flash * 0.6 + 0.3 * engage * signals.energy) * level))
    })

    // Two upright rings just behind the idol, turning against each other. Their middle is wider than the idol, so they frame it from either side.
    for (let i = 0; i < 104; i++) {
      const outer = i < 60, count = outer ? 60 : 44, k = outer ? i : i - 60, radius = outer ? 10.6 : 8.6
      const angle = k / count * TAU + beat * (outer ? 0.09 : -0.14), x = Math.cos(angle) * radius, y = 7.2 + Math.sin(angle) * radius
      const size = (outer ? 0.42 : 0.3) * (k % 5 === 0 ? 1.5 : 1)
      if (y > 0.4) this.matrix.compose(this.position.set(x, y, outer ? -3.6 : -2.4), this.quat.setFromEuler(this.euler.set(0, 0, angle + Math.PI / 2)), this.scale.set(size * 1.7, size * 0.6, size * 0.6))
      else this.matrix.makeScale(0, 0, 0)
      this.halo.setMatrixAt(i, this.matrix)
      const chase = Math.max(0, 1 - ((((k / count - beat / 4) % 1) + 1) % 1) * 4)
      this.halo.setColorAt(i, this.color.copy(outer ? colors.signal : colors.corruption).multiplyScalar((0.45 + 1.3 * chase + 0.6 * signals.mid * engage + flash) * level))
    }

    this.beamHomes.forEach((beam, i) => {
      this.matrix.compose(this.position.set(beam.x, 0, beam.z), this.quat.setFromEuler(this.euler.set(Math.sin(beat * Math.PI / 8 + i * 2.1) * 0.42, 0, Math.cos(beat * Math.PI / 6 + i * 1.3) * 0.42)), this.scale.set(1, 1, 1))
      this.beams.setMatrixAt(i, this.matrix)
      this.beams.setColorAt(i, this.color.copy(roles[beam.role]!).multiplyScalar((0.14 + 0.2 * engage * signals.energy + 0.25 * flash) * level))
    })
    this.glow.setColorAt(0, this.color.copy(colors.corruption).lerp(colors.shell, 0.45).multiplyScalar((0.22 + 0.12 * engage * signals.bass + 0.15 * flash) * level))

    for (let i = 0; i < RIDGE; i++) {
      this.ridge.setColorAt(i, this.color.copy(colors.monolith).multiplyScalar(0.55 + h(i, 32) * 0.25))
      this.ridgeCaps.setColorAt(i, this.color.copy(i % 9 < 5 ? colors.corruption : colors.signal).multiplyScalar((0.55 + 0.6 * field.stripGain) * level))
    }
    for (let i = 0; i < 16; i++) {
      this.other.copy(colors.eye).lerp(colors.corruption, i / 15)
      this.sun.setColorAt(i, this.other.multiplyScalar((0.62 + 0.18 * engage * signals.sub + 0.2 * flash) * level))
    }
    ;(this.stars.material as Three.MeshBasicMaterial).color.copy(colors.core).multiplyScalar((0.55 + 0.45 * signals.high * engage) * dimmer)
    this.stars.count = low ? Math.ceil(STARS * 0.6) : STARS
  }
}
