import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { TG_HAMMER_HOME, TG_HAMMER_SCALE, type ThunderGodVec } from './ThunderGodDomain'
import type { ThunderGodBuilder } from './ThunderGodBuilder'

export interface ThunderGodHammerMaterials {
  steel: Three.Material; edge: Three.Material; dark: Three.Material; black: Three.Material; leather: Three.Material; wrap: Three.Material; bronze: Three.Material
  /** Per knot lobe: the colored body and the hot filament above it. */
  lobes: readonly { glow: Three.Material; core: Three.Material }[]
  circuit: Three.Material
}

const bezier = (a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[], n = 28): [number, number][] =>
  Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1), s = 1 - t
    const at = (k: number) => s * s * s * a[k]! + 3 * s * s * t * b[k]! + 3 * s * t * t * c[k]! + t * t * t * d[k]!
    return [at(0), at(1)]
  })

/**
 * The floating hammer, built in its own frame: the head at the origin, the grip rising along +Y. Both broad faces carry the braided
 * band, the three-lobed knot and the circuit lines.
 */
export function buildThunderGodHammer(library: Cinema2ThreeLibrary, builder: ThunderGodBuilder, m: ThunderGodHammerMaterials): Three.Group {
  const T = library.THREE, group = new T.Group()
  group.name = 'thunder-god-hammer'
  group.position.set(...TG_HAMMER_HOME); group.scale.setScalar(TG_HAMMER_SCALE); group.rotation.order = 'YZX'

  builder.box(m.steel, 3.65, 1.92, 1.68, [0, 0, 0], 0.21, undefined, 4)
  for (const side of [-1, 1]) {
    builder.box(m.edge, 0.19, 1.64, 1.41, [side * 1.76, 0, 0], 0.095)
    builder.box(m.dark, 0.05, 1.48, 1.27, [side * 1.85, 0, 0], 0.02)
  }
  for (const face of [-1, 1]) {
    const z = face * 0.846
    builder.box(m.dark, 2.54, 1.45, 0.064, [0.2, 0, z], 0.025)
    builder.box(m.black, 0.31, 1.43, 0.065, [-1.3, 0, z], 0.025)
    for (const strand of [-1, 1]) builder.add(m.edge, builder.tubeGeometry(Array.from({ length: 90 }, (_, i): ThunderGodVec => {
      const t = i / 89
      return [-1.3 + strand * 0.085 * Math.sin(t * Math.PI * 6), -0.65 + 1.3 * t, z + face * 0.047]
    }), 0.019, 6))
    for (const x of [-1.46, -1.14]) builder.rod(m.edge, [x, -0.66, z + face * 0.042], [x, 0.66, z + face * 0.042], 0.012)
    const raised = z + face * 0.052
    for (let lobe = 0; lobe < 3; lobe++) {
      const a = lobe * Math.PI * 2 / 3, cos = Math.cos(a), sin = Math.sin(a)
      const outline = [...bezier([0, 0.98], [-0.62, 0.36], [-0.4, -0.42], [0, -0.48]), ...bezier([0, -0.48], [0.4, -0.42], [0.62, 0.36], [0, 0.98]).slice(1)]
        .map(([x, y]): ThunderGodVec => [0.23 + (x * cos - y * sin) * 0.63, -0.03 + (x * sin + y * cos) * 0.63, raised])
      const lift = (amount: number) => outline.map(([x, y, depth]): ThunderGodVec => [x, y, depth + face * amount])
      builder.add(m.black, builder.tubeGeometry(outline, 0.044, 8))
      builder.add(m.lobes[lobe]!.glow, builder.tubeGeometry(lift(0.037), 0.025, 8))
      builder.add(m.lobes[lobe]!.core, builder.tubeGeometry(lift(0.069), 0.01, 6))
    }
    for (const line of [
      [[-1.03, 0.58], [-0.48, 0.58], [-0.36, 0.48], [0.79, 0.48], [0.91, 0.61], [1.39, 0.61]],
      [[-1.02, -0.59], [-0.25, -0.25], [0.12, -0.1], [0.7, 0.13], [1.39, 0.3]],
    ]) {
      const path = line.map(([x, y]): ThunderGodVec => [x!, y!, raised])
      builder.add(m.black, builder.tubeGeometry(path, 0.024, 6))
      builder.add(m.circuit, builder.tubeGeometry(path.map(([x, y, depth]): ThunderGodVec => [x, y, depth + face * 0.028]), 0.011, 6))
    }
    // Rivets at the corners of the face plate.
    for (const x of [-0.93, 1.32]) for (const y of [-0.62, 0.62]) builder.add(m.edge, new T.SphereGeometry(0.035, 10, 6), [x, y, z + face * 0.04])
  }
  for (const y of [-0.91, 0.91]) for (const x of [-0.89, 0.89]) builder.rod(m.black, [x, y, -0.61], [x, y, 0.61], 0.015)

  builder.cylinder(m.edge, 0.37, 0.22, [0, 1.01, 0])
  builder.cylinder(m.dark, 0.3, 0.14, [0, 1.16, 0])
  builder.cylinder(m.leather, 0.224, 2.02, [0, 2.18, 0])
  builder.add(m.wrap, builder.tubeGeometry(Array.from({ length: 200 }, (_, i): ThunderGodVec => {
    const a = i / 199 * Math.PI * 16
    return [0.225 * Math.cos(a), 1.22 + 1.94 * a / (Math.PI * 16), 0.225 * Math.sin(a)]
  }), 0.035, 8))
  for (let j = 0; j < 64; j++) {
    const a = j * Math.PI * 16 / 64, y = 1.22 + 1.94 * a / (Math.PI * 16)
    builder.rod(m.bronze, [0.249 * Math.cos(a - 0.12), y - 0.027, 0.249 * Math.sin(a - 0.12)], [0.249 * Math.cos(a + 0.12), y + 0.027, 0.249 * Math.sin(a + 0.12)], 0.008, 5)
  }
  builder.cylinder(m.edge, 0.3, 0.22, [0, 3.25, 0])
  builder.ring(m.dark, [0, 3.35, 0], 0.26, 0.032, 48)

  // Leather carry strap: a flat band looping out from the pommel.
  const loop = [...bezier([0, 3.34], [0.48, 3.77], [0.9, 3.57], [0.69, 2.98]), ...bezier([0.69, 2.98], [0.53, 2.63], [0.16, 2.94], [0, 3.34]).slice(1)]
  const band: number[] = []
  const corner = (i: number, k: number): [number, number, number] => {
    const [x, y] = loop[i]!, before = loop[Math.max(0, i - 1)]!, after = loop[Math.min(loop.length - 1, i + 1)]!
    const tx = after[0] - before[0], ty = after[1] - before[1], length = Math.hypot(tx, ty) || 1
    const [s, z] = ([[-1, -0.06], [1, -0.06], [1, 0.06], [-1, 0.06]] as const)[k]!
    return [x - ty / length * s * 0.035, y + tx / length * s * 0.035, z]
  }
  for (let i = 1; i < loop.length; i++) for (let k = 0; k < 4; k++) {
    const a = corner(i - 1, k), b = corner(i - 1, (k + 1) % 4), c = corner(i, (k + 1) % 4), d = corner(i, k)
    band.push(...a, ...b, ...c, ...a, ...c, ...d)
  }
  const strap = new T.BufferGeometry()
  strap.setAttribute('position', new T.Float32BufferAttribute(band, 3)); strap.computeVertexNormals()
  builder.add(m.leather, strap)

  builder.build(group, true)
  return group
}
