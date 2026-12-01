import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'

/** Cross-sections follow anatomy, not a constant-radius primitive. +Z is the face/palm edge. */
type Section = {
  at: number; width: number; depth: number
  side?: number; z?: number; front?: number; back?: number; pectoral?: number
}
const section = (at: number, width: number, depth: number, extra: Partial<Section> = {}): Section => ({ at, width, depth, ...extra })

/** Closed indexed loft; alternating diagonals describe broad, intentional planar facets. */
function loft(T: Cinema2ThreeLibrary['THREE'], rings: readonly Section[], segments: number, axis: 'x' | 'y' = 'y') {
  const positions: number[] = [], uvs: number[] = [], indices: number[] = []
  for (const [i, ring] of rings.entries()) for (let j = 0; j < segments; j++) {
    const angle = j * Math.PI * 2 / segments, sine = Math.sin(angle), cosine = Math.cos(angle)
    const lateral = sine * ring.width
    // Paired pectoral planes beside a quieter sternum, fading before the obliques.
    const pec = cosine > 0 ? (ring.pectoral ?? 0) * Math.sin(Math.abs(sine) * Math.PI) : 0
    const z = (ring.z ?? 0) + cosine * (cosine >= 0 ? ring.front ?? ring.depth : ring.back ?? ring.depth) + pec
    if (axis === 'y') positions.push((ring.side ?? 0) + lateral, ring.at, z)
    else positions.push(ring.at, (ring.side ?? 0) - lateral, z)
    uvs.push(j / segments, i / (rings.length - 1))
    if (i === rings.length - 1) continue
    const a = i * segments + j, b = i * segments + (j + 1) % segments, c = a + segments, d = b + segments
    if ((i + j) % 2) indices.push(a, b, d, a, d, c)
    else indices.push(a, b, c, b, d, c)
  }
  for (const [ringIndex, reverse] of [[0, true], [rings.length - 1, false]] as const) {
    const ring = rings[ringIndex]!, center = positions.length / 3
    if (axis === 'y') positions.push(ring.side ?? 0, ring.at, ring.z ?? 0)
    else positions.push(ring.at, ring.side ?? 0, ring.z ?? 0)
    uvs.push(.5, reverse ? 0 : 1)
    for (let j = 0; j < segments; j++) {
      const a = ringIndex * segments + j, b = ringIndex * segments + (j + 1) % segments
      if (reverse) indices.push(center, b, a)
      else indices.push(center, a, b)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices); geometry.computeVertexNormals()
  return geometry
}

/** Consolidates palm, thumb and four curved fingers into a single animated hand draw. */
function hand(T: Cinema2ThreeLibrary['THREE']) {
  const pieces = [loft(T, [
    section(-.035, .048, .065), section(.045, .052, .105), section(.15, .045, .13),
    section(.24, .036, .115, { side: .018 }), section(.265, .029, .10, { side: .026 }),
  ], 8, 'x')]
  for (const [i, z] of [-.086, -.028, .032, .09].entries()) {
    const length = [.20, .265, .245, .19][i]!, radius = i === 3 ? .023 : .026
    pieces.push(loft(T, [
      section(.225, radius * 1.15, radius, { side: .023, z }),
      section(.30, radius, radius, { side: .024, z: z * 1.08 }),
      section(.25 + length * .65, radius * .86, radius * .85, { side: .008, z: z * 1.15 }),
      section(.25 + length, radius * .55, radius * .58, { side: .044, z: z * 1.20 }),
    ], 6, 'x'))
  }
  pieces.push(loft(T, [
    section(.07, .045, .048, { side: -.005, z: .093 }),
    section(.13, .038, .039, { side: .004, z: .17 }),
    section(.22, .030, .031, { side: .028, z: .205 }),
    section(.28, .020, .022, { side: .060, z: .204 }),
  ], 6, 'x'))
  const positions: number[] = [], uv: number[] = [], indices: number[] = []
  for (const piece of pieces) {
    const offset = positions.length / 3
    positions.push(...piece.getAttribute('position').array)
    uv.push(...piece.getAttribute('uv').array)
    indices.push(...Array.from(piece.index!.array, index => index + offset))
    piece.dispose()
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices); geometry.computeVertexNormals()
  return geometry
}

/** Built once per sculpture. Materials, wings and live choreography remain with ArcAngelSculpture. */
export function createArcAngelAnatomy(library: Cinema2ThreeLibrary) {
  const T = library.THREE, s = section
  const torso = loft(T, [
    s(-1.43,.105,.12,{z:.10}), s(-1.31,.245,.18,{z:.08}), s(-1.14,.335,.245,{z:.06,front:.225}),
    s(-.96,.33,.24,{z:.08}), s(-.77,.265,.19,{z:-.005,front:.18}), s(-.55,.245,.175,{z:-.02}),
    s(-.32,.28,.195,{z:-.06,front:.21,pectoral:.018}), s(-.09,.345,.235,{z:-.065,front:.255,pectoral:.025}),
    s(.14,.435,.275,{z:-.08,front:.29}), s(.38,.51,.29,{z:-.11,front:.30,pectoral:.07}),
    s(.60,.54,.28,{z:-.12,front:.275,pectoral:.07}), s(.76,.49,.25,{z:-.12,front:.25,pectoral:.025}),
    s(.88,.39,.20,{z:-.105}), s(1.00,.235,.15,{z:-.105}), s(1.13,.135,.115,{z:-.10}),
  ], 12)
  const neck = loft(T, [
    s(-.12,.19,.13,{z:-.09}),s(.015,.135,.115,{z:-.10}),s(.15,.10,.10,{z:-.12}),s(.29,.115,.105,{z:-.14}),
  ], 10)
  const head = loft(T, [
    s(.22,.085,.075,{z:-.07,front:.12}),s(.27,.135,.13,{z:-.08,front:.17}),
    s(.37,.195,.17,{z:-.095,front:.185}),s(.49,.225,.205,{z:-.11,front:.19}),
    s(.62,.224,.21,{z:-.13,front:.19}),s(.74,.19,.185,{z:-.145}),
    s(.82,.13,.135,{z:-.145}),s(.86,.045,.052,{z:-.14}),
  ], 12)
  // A lifted abstract facial plane with a rounded occiput; no eyes, lips or mechanical jaw.
  head.translate(0,-.22,.07); head.rotateX(-.30); head.rotateY(.10); head.translate(0,.22,-.07)
  const upperArm = loft(T, [
    s(-.13,.135,.16,{side:.005,z:-.04}),s(.015,.205,.205,{side:.015,z:-.035}),
    s(.16,.225,.21,{side:.005,z:-.025}),s(.32,.195,.18,{side:-.025,z:-.015}),
    s(.51,.168,.17,{side:-.045,front:.185}),s(.72,.13,.14,{side:-.028}),
    s(.91,.105,.115,{side:-.008}),s(1.075,.102,.108),
  ], 10, 'x')
  const forearm = loft(T, [
    s(-.06,.104,.11),s(.08,.128,.128,{side:.018}),s(.23,.15,.14,{side:.064}),
    s(.40,.132,.125,{side:.13}),s(.58,.098,.10,{side:.21}),s(.74,.068,.078,{side:.285}),
    s(.88,.057,.065,{side:.34}),
  ], 10, 'x')
  const thigh = loft(T, [
    s(-1.31,.105,.115,{z:.025}),s(-1.17,.12,.13,{z:.025}),s(-1.02,.14,.15,{side:.012,z:.005}),
    s(-.79,.17,.19,{side:.027,z:-.015}),s(-.51,.195,.215,{side:.028,z:-.035,front:.23}),
    s(-.28,.205,.23,{side:.012,z:-.025}),s(-.09,.185,.22),s(.09,.17,.21,{z:.02}),s(.28,.125,.15,{z:.04}),
  ], 10)
  const shin = loft(T, [
    s(-1.19,.057,.066,{z:-.025}),s(-1.03,.065,.075,{z:-.038}),s(-.85,.087,.095,{z:-.055}),
    s(-.61,.12,.145,{side:.008,z:-.078,front:.11}),s(-.38,.145,.175,{side:.01,z:-.075,front:.125}),
    s(-.20,.13,.15,{z:-.025}),s(-.06,.108,.12,{z:.02}),s(.065,.10,.108,{z:.025}),
  ], 10)
  const foot = loft(T, [
    s(-.36,.050,.065,{z:.195}),s(-.315,.075,.085,{z:.18}),s(-.23,.085,.12,{z:.135}),
    s(-.12,.072,.14,{z:.065}),s(-.015,.066,.12,{z:-.025}),s(.095,.058,.074,{z:-.028}),
  ], 10)
  return { torso, neck, head, upperArm, forearm, hand: hand(T), thigh, shin, foot }
}
