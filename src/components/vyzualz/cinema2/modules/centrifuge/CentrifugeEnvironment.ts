/**
 * The test pit around the CENTRIFUGE machine: a concrete bulkhead with a deep ribbed bore behind the rings, riveted steelwork carrying the
 * outer ring, catwalks, pipe runs, plant and a machine bed. It is built in code (no model bytes) and surfaced with a shipped photograph of
 * concrete, so nothing in it is a single clean color. The same grain at low relief reads as pitted, painted and rusting metal (the shipped
 * steel photograph is corrugated sheet, which would rib every beam). World frame as the machine model: floor y = 0, rotor axis at (0, 5.6).
 */
import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { cinema2TextureAssetRegistry } from '../../assets/Cinema2TextureAssetManifest'

const TAU = Math.PI * 2, AXIS_Y = 5.6, BED_Z = .4, BULKHEAD_Z = -8, BORE_RADIUS = 6.4

type V3 = readonly [number, number, number]
/** Names start with `env-` so the model controller's machine-metal pass leaves them alone; `energy` joins its musical emitter pass. */
type Surface = 'concrete' | 'frame' | 'bare' | 'paint' | 'brass' | 'rubber' | 'lamp' | 'indicator' | 'energy'
interface Bucket { surface: Surface; detail: boolean; position: number[]; normal: number[]; program: number[] }

export interface CentrifugeEnvironment {
  group: Three.Group
  /** Small parts (rivets, grating, bolts) that the low tier leaves out. */
  detail: Three.Object3D[]
  setTime(beat: number): void
  dispose(): void
}

export function createCentrifugeEnvironment(library: Cinema2ThreeLibrary): CentrifugeEnvironment {
  const T = library.THREE
  const group = new T.Group(); group.name = 'centrifuge-test-pit'
  const buckets = new Map<string, Bucket>(), owned: { dispose(): void }[] = [], detail: Three.Object3D[] = []
  const up = new T.Vector3(0, 1, 0)

  // ---------------------------------------------------------------- geometry
  const place = (position: V3, rotation: V3 = [0, 0, 0]) =>
    new T.Matrix4().compose(new T.Vector3(...position), new T.Quaternion().setFromEuler(new T.Euler(...rotation)), new T.Vector3(1, 1, 1))
  const add = (surface: Surface, geometry: Three.BufferGeometry, matrix: Three.Matrix4, small = false, program?: (i: number) => [number, number, number, number]) => {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry
    flat.applyMatrix4(matrix)
    const key = `${surface}:${small}`
    let bucket = buckets.get(key)
    if (!bucket) { bucket = { surface, detail: small, position: [], normal: [], program: [] }; buckets.set(key, bucket) }
    const position = flat.getAttribute('position'), normal = flat.getAttribute('normal')
    for (let i = 0; i < position.count; i++) {
      bucket.position.push(position.getX(i), position.getY(i), position.getZ(i))
      bucket.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i))
      if (program) bucket.program.push(...program(i))
    }
    if (flat !== geometry) flat.dispose()
    geometry.dispose()
  }
  const box = (surface: Surface, size: V3, position: V3, rotation?: V3, small = false) => add(surface, new T.BoxGeometry(...size), place(position, rotation), small)
  const disc = (surface: Surface, radius: number, depth: number, position: V3, rotation?: V3, small = false, segments = 12) =>
    add(surface, new T.CylinderGeometry(radius, radius, depth, segments), place(position, rotation), small)
  const torus = (surface: Surface, radius: number, tube: number, position: V3, rotation?: V3, arc = TAU, small = false) =>
    add(surface, new T.TorusGeometry(radius, tube, 8, Math.max(8, Math.round(radius * 16)), arc), place(position, rotation), small)
  /** A round bar, or a square one with `square`, from one point to another. */
  const bar = (surface: Surface, from: V3, to: V3, radius: number, small = false, square = false) => {
    const a = new T.Vector3(...from), along = new T.Vector3(...to).sub(a), length = along.length()
    const turn = new T.Quaternion().setFromUnitVectors(up, along.clone().normalize())
    const matrix = new T.Matrix4().compose(a.addScaledVector(along, .5), turn, new T.Vector3(1, 1, 1))
    add(surface, square ? new T.BoxGeometry(radius * 2, length, radius * 2) : new T.CylinderGeometry(radius, radius, length, radius > .2 ? 20 : 8), matrix, small)
  }
  const hose = (surface: Surface, points: readonly V3[], radius: number) =>
    add(surface, new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p))), 48, radius, radius > .2 ? 16 : 7), new T.Matrix4())

  // ---------------------------------------------------------------- bulkhead and bore
  const wall = new T.Shape()
  wall.moveTo(-19, -.2); wall.lineTo(19, -.2); wall.lineTo(19, 20); wall.lineTo(-19, 20); wall.closePath()
  const opening = new T.Path(); opening.absarc(0, AXIS_Y, BORE_RADIUS, 0, TAU, true); wall.holes.push(opening)
  add('concrete', new T.ShapeGeometry(wall, 64), place([0, 0, BULKHEAD_Z]))
  // Pour joints and form-tie holes, broken where the bore cuts through.
  const clear = (y: number) => Math.sqrt(Math.max(0, (BORE_RADIUS + 1.3) ** 2 - (y - AXIS_Y) ** 2))
  for (const y of [2.4, 6.9, 11.4, 15.9]) {
    const gap = clear(y)
    for (const side of [-1, 1]) box('rubber', [19 - gap, .07, .05], [side * (gap + (19 - gap) / 2), y, BULKHEAD_Z + .02])
  }
  for (const x of [-15.5, -11, 11, 15.5]) box('rubber', [.07, 20, .05], [x, 10, BULKHEAD_Z + .02])
  for (let x = -17.2; x <= 17.3; x += 2.15) for (let y = 1.2; y < 18; y += 2.25)
    if (Math.hypot(x, y - AXIS_Y) > BORE_RADIUS + 1.6) disc('rubber', .085, .05, [x, y, BULKHEAD_Z + .02], [Math.PI / 2, 0, 0], true, 10)
  // Side walls close the pit toward the camera.
  for (const side of [-1, 1]) box('concrete', [.4, 20, 15], [side * 15.6, 10, -.8], [0, side * .24, 0])
  // Bolted steel collar around the bore mouth.
  torus('frame', BORE_RADIUS + .12, .34, [0, AXIS_Y, BULKHEAD_Z + .08])
  torus('bare', BORE_RADIUS + 1.05, .09, [0, AXIS_Y, BULKHEAD_Z + .1])
  for (let i = 0; i < 44; i++) {
    const a = i / 44 * TAU, r = BORE_RADIUS + .68
    disc('bare', .1, .14, [Math.cos(a) * r, AXIS_Y + Math.sin(a) * r, BULKHEAD_Z + .12], [Math.PI / 2, 0, 0], true, 6)
  }
  // The bore itself: a lining seen from inside, hoops and stringers receding, and a grille at the far end.
  const liner = new T.CylinderGeometry(BORE_RADIUS, BORE_RADIUS, 16, 64, 1, true)
  const index = liner.getIndex()!
  for (let i = 0; i < index.count; i += 3) { const b = index.getX(i + 1); index.setX(i + 1, index.getX(i + 2)); index.setX(i + 2, b) }
  const inward = liner.getAttribute('normal')
  for (let i = 0; i < inward.count; i++) inward.setXYZ(i, -inward.getX(i), -inward.getY(i), -inward.getZ(i))
  add('concrete', liner, place([0, AXIS_Y, BULKHEAD_Z - 8], [Math.PI / 2, 0, 0]))
  for (const [i, z] of [-9.6, -12.2, -15, -18, -21.2].entries()) {
    torus('frame', BORE_RADIUS - .16, .2, [0, AXIS_Y, z])
    torus(i % 2 ? 'brass' : 'bare', BORE_RADIUS - .62, .07, [0, AXIS_Y, z - .35])
  }
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * TAU, r = BORE_RADIUS - .2
    bar('frame', [Math.cos(a) * r, AXIS_Y + Math.sin(a) * r, BULKHEAD_Z], [Math.cos(a) * r, AXIS_Y + Math.sin(a) * r, -23.5], .09, false, true)
  }
  disc('rubber', BORE_RADIUS, .1, [0, AXIS_Y, -24], [Math.PI / 2, 0, 0], false, 48)
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * TAU
    bar('frame', [Math.cos(a) * 1.3, AXIS_Y + Math.sin(a) * 1.3, -23.6], [Math.cos(a + .35) * 6.1, AXIS_Y + Math.sin(a + .35) * 6.1, -23.6], .13, false, true)
  }
  for (const r of [1.3, 3.4, 5.2]) torus('frame', r, .11, [0, AXIS_Y, -23.4])

  // ---------------------------------------------------------------- steelwork
  for (const side of [-1, 1]) {
    for (const [x, z] of [[8.15, -3.2], [11.7, -5.8]] as const) {
      const at = side * x
      for (const face of [-.34, .34]) box('frame', [.82, 18, .12], [at, 9, z + face])
      box('frame', [.12, 18, .58], [at, 9, z])
      box('frame', [1.5, .22, 1.35], [at, .11, z])
      for (const dx of [-.6, .6]) for (const dz of [-.5, .5]) disc('bare', .09, .2, [at + dx, .3, z + dz], undefined, true, 6)
      for (let y = .7; y < 16.5; y += .52) for (const dx of [-.29, .29]) disc('bare', .048, .06, [at + dx, y, z + .42], [Math.PI / 2, 0, 0], true, 7)
    }
    const near = (y: number): V3 => [side * 8.15, y, -3.2], far = (y: number): V3 => [side * 11.7, y, -5.8]
    for (const y of [4.3, 9.9, 13.7]) {
      bar('frame', near(y), far(y), .19, false, true)
      bar('frame', near(y), [side * 8.15, y, BULKHEAD_Z], .15, false, true)
      for (const end of [near(y), far(y)]) box('paint', [1.05, .8, .06], [end[0], y, end[2] + .43])
    }
    for (const [low, high] of [[.5, 4.1], [10.1, 13.5]] as const) for (const [a, b] of [[near(low), far(high)], [far(low), near(high)]] as const) {
      bar('bare', a, b, .055)
      const middle = a.map((v, i) => (v + b[i]!) / 2), lean = a.map((v, i) => (b[i]! - v) * .05)
      bar('frame', middle.map((v, i) => v - lean[i]!) as unknown as V3, middle.map((v, i) => v + lean[i]!) as unknown as V3, .12)
    }
    // Trunnion: the box beam, bearing and hydraulic strut that carry the outer ring.
    box('paint', [2.35, .82, .86], [side * 7.05, AXIS_Y, -.2])
    bar('frame', [side * 8.15, AXIS_Y, -.3], near(AXIS_Y), .36, false, true)
    for (const x of [6.02, 8.2]) box('frame', [.2, 1.55, 1.5], [side * x, AXIS_Y, -.2])
    disc('bare', .7, .42, [side * 6.3, AXIS_Y, -.2], [0, 0, Math.PI / 2], false, 32)
    disc('brass', .34, .62, [side * 6.3, AXIS_Y, -.2], [0, 0, Math.PI / 2], false, 24)
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * TAU
      disc('bare', .055, .14, [side * 6.55, AXIS_Y + Math.sin(a) * .56, -.2 + Math.cos(a) * .56], [0, 0, Math.PI / 2], true, 6)
    }
    const foot: V3 = [side * 8.0, 1.5, -2.7], knee: V3 = [side * 7.45, 3.6, -1.35], head: V3 = [side * 7.0, 5.15, -.35]
    bar('paint', foot, knee, .23); bar('bare', knee, head, .12); bar('brass', [side * 7.5, 3.4, -1.48], [side * 7.4, 3.8, -1.22], .27)
    for (const joint of [foot, head]) disc('frame', .26, .6, [...joint], [0, 0, Math.PI / 2])
  }

  // ---------------------------------------------------------------- catwalks and ladder
  const catwalk = (x0: number, x1: number, y: number, back: number, front: number) => {
    const middle = (x0 + x1) / 2, width = x1 - x0, depth = front - back
    for (let x = x0; x <= x1; x += .17) box('bare', [.035, .07, depth], [x, y, back + depth / 2], undefined, true)
    for (const z of [back, front]) box('frame', [width, .2, .09], [middle, y - .06, z])
    box('paint', [width, .16, .04], [middle, y + .12, front])
    for (let x = x0; x <= x1 + .01; x += width / Math.round(width / 1.35)) {
      bar('bare', [x, y, front], [x, y + 1.12, front], .04)
      bar('frame', [x, y - .1, front - .1], [x, y - .95, back], .06, false, true)
    }
    for (const h of [.6, 1.12]) bar('bare', [x0, y + h, front], [x1, y + h, front], .038)
  }
  catwalk(-15, -7.4, 8.5, BULKHEAD_Z, -6.6)
  catwalk(7.4, 15, 8.5, BULKHEAD_Z, -6.6)
  catwalk(8.8, 14.2, 3.0, -5.3, -3.9)
  for (const x of [-10.25, -9.55]) bar('bare', [x, 0, -6.4], [x, 9.7, -6.4], .045)
  for (let y = .35; y < 8.6; y += .33) bar('bare', [-10.25, y, -6.4], [-9.55, y, -6.4], .025, true)
  for (let y = 2.4; y <= 9.6; y += .85) torus('frame', .48, .028, [-9.9, y, -6.35], [Math.PI / 2, 0, 0], Math.PI)
  for (const a of [.5, 1.57, 2.64]) bar('frame', [-9.9 + Math.cos(a) * .48, 2.4, -6.35 + Math.sin(a) * .48], [-9.9 + Math.cos(a) * .48, 9.55, -6.35 + Math.sin(a) * .48], .022)

  // ---------------------------------------------------------------- pipework and plant (deliberately unlike side to side)
  const flange = (position: V3, radius: number, rotation?: V3) => {
    disc('bare', radius * 1.38, .15, position, rotation, false, 20)
    disc('frame', radius * 1.16, .26, position, rotation, false, 20)
  }
  for (const [x, z, radius, surface] of [[-13.3, -6.9, .48, 'paint'], [-12.3, -7.4, .28, 'bare'], [-7.75, -7.55, .2, 'brass'], [13.9, -7.2, .36, 'bare']] as const) {
    bar(surface, [x, 0, z], [x, 19, z], radius)
    for (let y = 1.6; y < 18; y += 3.3) flange([x, y, z], radius)
  }
  const wheel = (x: number, y: number, z: number, radius: number) => {
    torus('brass', radius, radius * .12, [x, y, z])
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI; bar('brass', [x - Math.cos(a) * radius, y - Math.sin(a) * radius, z], [x + Math.cos(a) * radius, y + Math.sin(a) * radius, z], radius * .07) }
    bar('bare', [x, y, z - .6], [x, y, z + .06], .07)
  }
  wheel(-13.3, 5.1, -6.1, .55); wheel(-12.3, 3.3, -6.85, .34)
  hose('bare', [[-12.3, 10.2, -7.4], [-12.2, 11.5, -7.2], [-11.2, 12.1, -7.1], [-8.6, 12.2, -7.2], [-7.4, 12.9, -7.6], [-7.3, 14, -8.1]], .2)
  for (const [y, radius, surface] of [[11.3, .24, 'paint'], [11.9, .16, 'brass'], [12.4, .13, 'bare']] as const) {
    hose(surface, [[15.6, y, -7.35], [10, y, -7.35], [8.6, y - .05, -7.35], [8.0, y - .7, -7.5], [7.9, y - 1.8, -8.2]], radius)
    for (const x of [9.4, 12.2]) flange([x, y, -7.35], radius, [0, 0, Math.PI / 2])
  }
  // Ventilation duct with its riveted seams.
  bar('paint', [15.5, 14.1, -5.4], [8.4, 14.1, -6.9], .78)
  for (let i = 0; i <= 5; i++) torus('bare', .8, .045, [15.5 - i * 1.42, 14.1, -5.4 - i * .3], [0, Math.PI / 2 - .208, 0])
  bar('paint', [8.6, 14.1, -6.86], [8.6, 14.1, -8.2], .72)
  // Left: an accumulator tank on saddles.
  disc('paint', 1.12, 4.2, [-12.1, 1.55, -3.9], [0, 0, Math.PI / 2], false, 40)
  for (const x of [-14.2, -10]) add('paint', new T.SphereGeometry(1.12, 28, 14), place([x, 1.55, -3.9]).scale(new T.Vector3(.42, 1, 1)))
  for (const x of [-13.5, -12.1, -10.7]) torus('bare', 1.135, .05, [x, 1.55, -3.9], [0, Math.PI / 2, 0])
  for (const x of [-13.2, -11]) box('frame', [.34, 1.1, 1.8], [x, .5, -3.9])
  hose('brass', [[-11.4, 2.6, -3.9], [-11.3, 3.5, -4], [-10.6, 4, -4.6], [-10.3, 3.6, -5.6], [-10.4, 2, -6.6], [-10.6, .2, -6.9]], .12)
  hose('bare', [[-12.9, 2.6, -3.9], [-13, 3.4, -4.4], [-13.2, 4, -5.8], [-13.3, 4.4, -6.9]], .16)
  // Right: switchgear.
  for (const [i, x] of [9.6, 11.0, 12.4].entries()) {
    box('paint', [1.28, 2.35, .85], [x, 1.33, -2.5])
    box('frame', [1.34, .16, .92], [x, .08, -2.5])
    box('bare', [.05, .34, .06], [x + .45, 1.4, -2.05])
    for (let k = 0; k < 7; k++) box('rubber', [.82, .045, .05], [x - .08, .5 + k * .09, -2.055], undefined, true)
    for (let k = 0; k < 3; k++) disc(k === i ? 'lamp' : 'indicator', .038, .05, [x - .32 + k * .2, 2.15, -2.05], [Math.PI / 2, 0, 0], true, 8)
  }

  // ---------------------------------------------------------------- cables and crane
  for (const side of [-1, 1]) for (const [i, radius] of [.13, .09, .07].entries()) {
    const spread = i * .28
    hose('rubber', [[side * (8.1 + spread), 9.8 - i * .4, -2.7], [side * (9 + spread), 6.6 - i, -2], [side * (7.9 + spread), 2.2 - i * .3, -1.5], [side * (6.2 + spread), .45, -1.3 + i * .25], [side * (4.6 + spread), .2, -1.2]], radius)
  }
  for (let i = 0; i < 5; i++) {
    const z = -4.6 - i * .42, y = 14.6 - i * .2
    hose('rubber', [[-15.5, y + .8, z], [-8, y - 1.1 - (i % 2) * .5, z], [-1 + i, y - 2 - (i % 3) * .35, z], [7, y - .9, z], [15.5, y + .5, z]], .06 + (i % 3) * .025)
  }
  for (const y of [15.6, 16.2]) box('frame', [32, .14, .5], [0, y, -3.4])
  box('frame', [32, .55, .08], [0, 15.9, -3.4])
  box('paint', [1.5, .7, .8], [3.6, 15.2, -3.4])
  for (const x of [3.3, 3.9]) bar('bare', [x, 14.9, -3.4], [x, 12.9, -3.4], .03)
  box('paint', [.85, .4, .35], [3.6, 12.75, -3.4])
  torus('bare', .24, .07, [3.6, 12.25, -3.4], [0, 0, 2.2], Math.PI * 1.5)

  // ---------------------------------------------------------------- machine bed
  disc('paint', 5.5, .18, [0, .09, BED_Z], undefined, false, 96)
  disc('frame', 4.68, .17, [0, .265, BED_Z], undefined, false, 96)
  for (const r of [1.5, 2.7, 3.75, 4.62]) torus('bare', r, .032, [0, .355, BED_Z], [Math.PI / 2, 0, 0])
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * TAU
    box('rubber', [3.1, .02, .05], [Math.cos(a) * 3.1, .352, BED_Z + Math.sin(a) * 3.1], [0, -a, 0])
  }
  for (let i = 0; i < 36; i++) {
    const a = (i + .5) / 36 * TAU
    disc('bare', .1, .1, [Math.cos(a) * 5.25, .22, BED_Z + Math.sin(a) * 5.25], undefined, true, 6)
  }
  for (const r of [5.62, 6.75]) torus('frame', r, .07, [0, .07, BED_Z], [Math.PI / 2, 0, 0])
  for (let i = 0; i < 170; i++) {
    const a = i / 170 * TAU
    box('bare', [1.1, .05, .06], [Math.cos(a) * 6.18, .055, BED_Z + Math.sin(a) * 6.18], [0, -a, 0], true)
  }
  // Saddle clamps gripping the foot of the outer ring.
  for (const side of [-1, 1]) {
    box('paint', [1.15, .78, 1.3], [side * 2.55, .6, 0], [0, 0, side * .45])
    box('frame', [1.45, .22, 1.6], [side * 2.55, .42, 0])
    for (const dz of [-.52, .52]) for (const dx of [-.42, .42]) disc('bare', .09, .12, [side * 2.55 + dx, .58, dz * 1.35], undefined, true, 6)
  }

  // ---------------------------------------------------------------- musical light strips (routes 6: bed, 5: steelwork)
  const strip = (geometry: Three.BufferGeometry, matrix: Three.Matrix4, route: number, along: number, segment: number) =>
    add('energy', geometry, matrix, false, () => [route === 6 ? 2 : 0, route, along, segment])
  for (let i = 0; i < 24; i++) strip(new T.RingGeometry(4.86, 4.98, 6, 1, (i + .12) / 24 * TAU, .72 / 24 * TAU), place([0, .186, BED_Z], [-Math.PI / 2, 0, 0]), 6, i / 24, i / 24)
  let slit = 0
  for (const side of [-1, 1]) for (const [x, z] of [[8.15, -3.2], [11.7, -5.8]] as const) for (const y of [2.6, 7.4, 11.9]) {
    box('rubber', [.17, 1.25, .04], [side * x, y, z + .42])
    strip(new T.BoxGeometry(.055, 1.1, .03), place([side * x, y, z + .45]), 5, slit / 12, (slit++ % 24) / 24)
  }

  // ---------------------------------------------------------------- caged work lamps
  const lamp = (x: number, y: number, z: number) => {
    disc('frame', .27, .1, [x, y, z], [Math.PI / 2, 0, 0], false, 16)
    add('lamp', new T.SphereGeometry(.15, 14, 8), place([x, y, z + .1]))
    torus('rubber', .2, .016, [x, y, z + .15])
    for (const turn of [0, Math.PI / 2]) torus('rubber', .2, .014, [x, y, z + .08], [turn ? Math.PI / 2 : 0, turn ? 0 : Math.PI / 2, 0])
  }
  for (const side of [-1, 1]) { lamp(side * 11.7, 6.3, -5.3); lamp(side * 8.15, 11.0, -2.7); lamp(side * 9.3, 5.0, BULKHEAD_Z + .12) }
  lamp(10.6, 2.62, -3.85)
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; lamp(Math.cos(a) * 5.7, AXIS_Y + Math.sin(a) * 5.7, -12.0); lamp(Math.cos(a) * 5.7, AXIS_Y + Math.sin(a) * 5.7, -17.8) }

  // ---------------------------------------------------------------- surfaces
  const pixel = (r: number, g: number, b: number) => {
    const texture = new T.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); texture.needsUpdate = true; owned.push(texture); return texture
  }
  // Flat stand-ins until each photograph arrives, so the first frames are plain rather than black.
  const loaded = () => {
    const maps = { color: { value: pixel(128, 128, 128) as Three.Texture }, normal: { value: pixel(128, 128, 255) as Three.Texture }, rough: { value: pixel(180, 180, 180) as Three.Texture } }
    if (typeof document === 'undefined') return maps
    const loader = new T.TextureLoader()
    for (const [slot, map] of [['color', 'color'], ['normal', 'normal'], ['rough', 'roughness']] as const) {
      const record = cinema2TextureAssetRegistry.resolve(`cinema2-afterstreet-concrete-${map}`, 'high')
      if (!record) continue
      const texture = loader.load(record.url, ready => { maps[slot].value = ready })
      texture.wrapS = texture.wrapT = T.RepeatWrapping; texture.anisotropy = 8
      if (slot === 'color') texture.colorSpace = T.SRGBColorSpace
      owned.push(texture)
    }
    return maps
  }
  const photo = loaded()

  /** The photograph laid on from three world axes, with grime streaks running down walls and rust breaking through the steel. */
  const weathered = (name: Surface, color: number, metalness: number, roughness: number, metres: number, rust: number, grime: number, relief: number) => {
    const material = new T.MeshStandardMaterial({ color, metalness, roughness })
    material.name = `env-${name}`
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, { uEnvColor: photo.color, uEnvNormal: photo.normal, uEnvRough: photo.rough, uEnvRelief: { value: relief }, uEnvTile: { value: 1 / metres }, uEnvRust: { value: rust }, uEnvGrime: { value: grime } })
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vEnvPosition;varying vec3 vEnvNormal;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEnvPosition=(modelMatrix*vec4(position,1.)).xyz;vEnvNormal=normalize(mat3(modelMatrix)*normal);')
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
          uniform sampler2D uEnvColor;uniform sampler2D uEnvNormal;uniform sampler2D uEnvRough;uniform float uEnvTile;uniform float uEnvRelief;uniform float uEnvRust;uniform float uEnvGrime;
          varying vec3 vEnvPosition;varying vec3 vEnvNormal;
          vec4 envSample(sampler2D map,vec3 p,vec3 w){return texture2D(map,p.zy)*w.x+texture2D(map,p.xz)*w.y+texture2D(map,p.xy)*w.z;}`)
        .replace('#include <map_fragment>', `#include <map_fragment>
          vec3 envN=normalize(vEnvNormal);
          vec3 envW=pow(abs(envN),vec3(5.));envW/=envW.x+envW.y+envW.z;
          vec3 envP=vEnvPosition*uEnvTile;
          vec3 envAlbedo=envSample(uEnvColor,envP,envW).rgb;
          // A second, much larger read of the same photograph breaks up the repeat and places the rust.
          float envPatch=dot(envSample(uEnvColor,envP*.17+.31,envW).rgb,vec3(.333));
          diffuseColor.rgb*=envAlbedo*2.6*(.55+1.5*envPatch);
          // Water has run down the upright faces.
          float envRun=texture2D(uEnvRough,vec2((vEnvPosition.x+vEnvPosition.z)*.31,vEnvPosition.y*.022)).r;
          diffuseColor.rgb*=1.-uEnvGrime*smoothstep(.42,.72,envRun)*(1.-abs(envN.y));
          diffuseColor.rgb*=1.-uEnvGrime*.7*(1.-smoothstep(0.,2.6,vEnvPosition.y));
          float envRusted=uEnvRust*smoothstep(.2,.34,envPatch*(.4+envAlbedo.r*1.6));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.115,.045,.018)*(.5+envAlbedo.r*2.),envRusted);`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor=clamp(roughnessFactor*(.45+1.1*envSample(uEnvRough,envP,envW).g)+envRusted*.35,.18,1.);`)
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-.8*envRusted;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          vec3 envTx=texture2D(uEnvNormal,envP.zy).xyz*2.-1.,envTy=texture2D(uEnvNormal,envP.xz).xyz*2.-1.,envTz=texture2D(uEnvNormal,envP.xy).xyz*2.-1.;
          vec3 envBump=vec3(0.,envTx.y,envTx.x)*envW.x+vec3(envTy.x,0.,envTy.y)*envW.y+vec3(envTz.x,envTz.y,0.)*envW.z;
          normal=normalize(normal+mat3(viewMatrix)*envBump*uEnvRelief);`)
    }
    material.customProgramCacheKey = () => 'centrifuge-test-pit-v1'
    return material
  }
  const materials: Record<Surface, Three.Material> = {
    concrete: weathered('concrete', 0x87939b, 0, .95, 5.5, 0, .55, .9),
    frame: weathered('frame', 0x333b42, .72, .6, 2.6, .7, .3, .3),
    bare: weathered('bare', 0x6b737a, .9, .42, 1.8, .3, .2, .18),
    paint: weathered('paint', 0x1d2d33, .35, .55, 3.2, .5, .4, .22),
    brass: weathered('brass', 0x8a5a2b, .92, .38, 1.6, .25, .2, .18),
    rubber: new T.MeshStandardMaterial({ name: 'env-rubber', color: 0x07090a, metalness: .05, roughness: .82 }),
    lamp: new T.MeshStandardMaterial({ name: 'env-lamp', color: 0x221205, emissive: 0xffa552, emissiveIntensity: 3.2, roughness: .4 }),
    indicator: new T.MeshStandardMaterial({ name: 'env-indicator', color: 0x1a0b08, emissive: 0xc2361c, emissiveIntensity: 1.4, roughness: .4 }),
    energy: new T.MeshStandardMaterial({ name: 'energy', color: 0x0b1614, metalness: 0, roughness: .36, emissive: 0x000000 }),
  }
  owned.push(...Object.values(materials))

  for (const bucket of buckets.values()) {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(bucket.position, 3))
    geometry.setAttribute('normal', new T.Float32BufferAttribute(bucket.normal, 3))
    if (bucket.program.length) geometry.setAttribute('_centrifuge', new T.Float32BufferAttribute(bucket.program, 4))
    const mesh = new T.Mesh(geometry, materials[bucket.surface])
    mesh.name = `centrifuge-pit-${bucket.surface}${bucket.detail ? '-detail' : ''}`
    mesh.receiveShadow = bucket.surface !== 'energy' && bucket.surface !== 'lamp'
    mesh.castShadow = mesh.receiveShadow && !bucket.detail
    owned.push(geometry); group.add(mesh)
    if (bucket.detail) detail.push(mesh)
  }

  // Warm practicals rake the steel and concrete from well behind the machine, against its mint energy.
  for (const [x, y, z, intensity, distance] of [[-10.8, 7.2, -4.6, 30, 10], [10.8, 6.6, -4.8, 30, 10], [0, 10.4, -13, 60, 14], [10.6, 2.3, -3.2, 7, 5], [-9, 5, -6.6, 14, 7]] as const) {
    const light = new T.PointLight(0xffa862, intensity, distance, 1.8); light.position.set(x, y, z); group.add(light)
    owned.push({ dispose: () => light.shadow.dispose() })
  }

  // Dust hanging in the air. Fixed sequences, so every run shows the same motes.
  const count = 500, motes = new Float32Array(count * 3)
  const sequence = (i: number, step: number) => (.5 + i * step) % 1
  for (let i = 0; i < count; i++) motes.set([(sequence(i, .7548776662) - .5) * 26, sequence(i, .5698402909) * 14, -7 + sequence(i, .6180339887) * 10], i * 3)
  const dust = new T.BufferGeometry(); dust.setAttribute('position', new T.BufferAttribute(motes, 3))
  const time = { value: 0 }
  const dustMaterial = new T.ShaderMaterial({
    uniforms: { uTime: time }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `uniform float uTime;void main(){vec3 p=position;p.x+=sin(uTime*.19+position.y*2.)*.35;p.y+=sin(uTime*.13+position.x*3.)*.45;
      vec4 view=modelViewMatrix*vec4(p,1.);gl_PointSize=min(4.,32./-view.z);gl_Position=projectionMatrix*view;}`,
    fragmentShader: 'void main(){float a=max(0.,1.-length(gl_PointCoord-.5)*2.);gl_FragColor=vec4(vec3(.62,.66,.68)*a*a*.34,1.);}',
  })
  owned.push(dust, dustMaterial)
  const points = new T.Points(dust, dustMaterial); points.frustumCulled = false; group.add(points); detail.push(points)

  return {
    group, detail,
    setTime(beat) { time.value = beat },
    dispose() { group.removeFromParent(); for (const resource of owned) resource.dispose() },
  }
}
