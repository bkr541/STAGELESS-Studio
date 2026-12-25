/**
 * The typed lettering on the ATL HOE sign. The shipped model carries WAFFLE over HOUSE as one `signLetters` mesh; typed text swaps that mesh's
 * geometry for letters built here in the same style, cells and sign transform as scripts/cinema2-assets/generate-atl-hoe.mjs, so the material,
 * Letter Color and shadows carry over. The layout numbers mirror the generator (a unit test checks them against the shipped model).
 */
import type * as Three from 'three'
import type { Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'

export const CINEMA2_ATL_HOE_SIGN_LINES = Object.freeze([
  Object.freeze({ parameter: 'signLine1', cells: 6, text: 'WAFFLE' }),
  Object.freeze({ parameter: 'signLine2', cells: 5, text: 'HOUSE' }),
])
const PART = 'signLetters'

const PANEL = 1.42, GAP = 0.08, SIGN_Z = 3.25, CABINET_DEPTH = 0.72
const BOTTOM_START = -7.46, TOP_START = BOTTOM_START - (PANEL + GAP) / 2
const ROWS = [{ start: TOP_START, y: 6.9, dz: 0 }, { start: BOTTOM_START, y: 5.36, dz: 0.34 }] as const
const PIVOT = [-5.2, 6.65, SIGN_Z] as const
const SIGN_YAW_DEG = 47, SIGN_ROLL_DEG = -2.5
const LETTER_HEIGHT = 1.04, LETTER_DEPTH = 0.06, LETTER_BEVEL = 0.006

type Point = [number, number]
type Outline = { outline: Point[]; holes?: Point[][] }
/** A glyph in a box one unit tall and `width` units wide: filled outlines (overlaps are fine, they are one flat colour). */
type Glyph = { width: number; parts: Outline[] }

const PI = Math.PI
const rad = (degrees: number) => (degrees * PI) / 180
const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number, steps = 28): Point[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / steps
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]
  })
const superArc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number, steps = 48, power = 2.35): Point[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / steps, c = Math.cos(a), s = Math.sin(a)
    return [cx + rx * Math.sign(c) * Math.abs(c) ** (2 / power), cy + ry * Math.sign(s) * Math.abs(s) ** (2 / power)]
  })
const superEllipse = (cx: number, cy: number, rx: number, ry: number, power = 2.35) => superArc(cx, cy, rx, ry, 0, PI * 2 * (63 / 64), 63, power)
const rect = (x0: number, y0: number, x1: number, y1: number): Outline => ({ outline: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] })
const poly = (outline: Point[], ...holes: Point[][]): Outline => ({ outline, holes })
/** A band of an elliptical ring between two angles. */
const band = (cx: number, cy: number, rx: number, ry: number, tx: number, ty: number, from: number, to: number): Outline =>
  ({ outline: [...superArc(cx, cy, rx, ry, rad(from), rad(to)), ...superArc(cx, cy, rx - tx, ry - ty, rad(to), rad(from))] })
const ring = (cx: number, cy: number, rx: number, ry: number, hx: number, hy: number): Outline =>
  poly(superEllipse(cx, cy, rx, ry), superEllipse(cx, cy, hx, hy, 2.2))

/** Stroke of constant width along a smooth centre line, as one closed outline. */
function stroke(THREE: typeof Three, centre: readonly Point[], thickness: number, samples = 90): Point[] {
  const curve = new THREE.CatmullRomCurve3(centre.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal')
  const points = curve.getSpacedPoints(samples)
  const left: Point[] = [], right: Point[] = []
  points.forEach((point, i) => {
    const before = points[Math.max(0, i - 1)]!, after = points[Math.min(points.length - 1, i + 1)]!
    const tx = after.x - before.x, ty = after.y - before.y
    const length = Math.hypot(tx, ty) || 1
    const nx = -ty / length, ny = tx / length
    left.push([point.x + nx * thickness / 2, point.y + ny * thickness / 2])
    right.push([point.x - nx * thickness / 2, point.y - ny * thickness / 2])
  })
  return [...left, ...right.reverse()]
}

/** WAFFLE HOUSE's letters are authored in a unit box and stretched to `width`, exactly as the generator draws them. */
const unit = (width: number, outline: Point[], holes: Point[][] = []): Glyph => {
  const scale = ([x, y]: Point): Point => [x * width, y]
  return { width, parts: [{ outline: outline.map(scale), holes: holes.map(hole => hole.map(scale)) }] }
}
const S_CENTRE: Point[] = [[0.88, 0.78], [0.8, 0.9], [0.62, 0.955], [0.42, 0.965], [0.22, 0.925], [0.12, 0.82], [0.17, 0.69], [0.34, 0.585], [0.52, 0.5], [0.72, 0.42], [0.82, 0.31], [0.78, 0.17], [0.62, 0.065], [0.4, 0.035], [0.2, 0.08], [0.08, 0.2], [0.05, 0.3]]
function sOutline(THREE: typeof Three) {
  const half = 0.12, xs = S_CENTRE.map(p => p[0]), ys = S_CENTRE.map(p => p[1])
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  return stroke(THREE, S_CENTRE.map(([x, y]): Point => [
    half + ((x - minX) / (maxX - minX)) * (1 - 2 * half),
    half + ((y - minY) / (maxY - minY)) * (1 - 2 * half),
  ]), 0.24)
}

/** Stem width and bar height of the letters drawn in height units. */
const T = 0.28, B = 0.25

function buildGlyphs(THREE: typeof Three): Readonly<Record<string, Glyph>> {
  const one = (width: number, ...parts: Outline[]): Glyph => ({ width, parts })
  const six = [ring(0.4, 0.32, 0.4, 0.32, 0.12, 0.09), rect(0, 0.3, 0.28, 0.63), band(0.4, 0.62, 0.4, 0.38, 0.28, 0.24, 30, 180)]
  const turned = (part: Outline, width: number): Outline => {
    const turn = ([x, y]: Point): Point => [width - x, 1 - y]
    return { outline: part.outline.map(turn), holes: part.holes?.map(hole => hole.map(turn)) }
  }
  const s = sOutline(THREE)
  const sGlyph = unit(0.8, s)
  return {
    W: unit(1.14, [[0, 1], [0.22, 0], [0.43, 0], [0.5, 0.4], [0.57, 0], [0.78, 0], [1, 1], [0.74, 1], [0.675, 0.44], [0.61, 0.92], [0.39, 0.92], [0.325, 0.44], [0.26, 1]]),
    A: unit(1.02, [[0, 0], [0.3, 0], [0.345, 0.2], [0.655, 0.2], [0.7, 0], [1, 0], [0.64, 1], [0.36, 1]], [[[0.405, 0.4], [0.595, 0.4], [0.5, 0.68]]]),
    F: unit(0.74, [[0, 0], [0.34, 0], [0.34, 0.36], [0.66, 0.36], [0.66, 0.58], [0.34, 0.58], [0.34, 0.74], [1, 0.74], [1, 1], [0, 1]]),
    L: unit(0.72, [[0, 0], [1, 0], [1, 0.26], [0.4, 0.26], [0.4, 1], [0, 1]]),
    E: unit(0.76, [[0, 0], [1, 0], [1, 0.26], [0.4, 0.26], [0.4, 0.37], [0.92, 0.37], [0.92, 0.59], [0.4, 0.59], [0.4, 0.74], [1, 0.74], [1, 1], [0, 1]]),
    H: unit(0.86, [[0, 0], [0.35, 0], [0.35, 0.38], [0.65, 0.38], [0.65, 0], [1, 0], [1, 1], [0.65, 1], [0.65, 0.62], [0.35, 0.62], [0.35, 1], [0, 1]]),
    O: unit(0.96, superEllipse(0.5, 0.5, 0.5, 0.5), [superEllipse(0.5, 0.5, 0.17, 0.24, 2.2)]),
    U: unit(0.88, [[0, 1], [0, 0.42], ...arc(0.5, 0.42, 0.5, 0.42, PI, PI * 2), [1, 1], [0.65, 1], [0.65, 0.42], ...arc(0.5, 0.42, 0.15, 0.15, PI * 2, PI), [0.35, 1]]),
    S: sGlyph,
    B: one(0.86, poly(
      [[0, 0], ...arc(0.54, 0.29, 0.32, 0.29, -PI / 2, rad(58)), [0.66, 0.54], ...arc(0.53, 0.76, 0.28, 0.24, rad(-55), PI / 2), [0, 1]],
      [[T, 0.21], [0.5, 0.21], ...arc(0.5, 0.31, 0.08, 0.1, -PI / 2, PI / 2, 10), [T, 0.41]],
      [[T, 0.62], [0.48, 0.62], ...arc(0.48, 0.7, 0.07, 0.08, -PI / 2, PI / 2, 10), [T, 0.78]],
    )),
    C: one(0.9, band(0.46, 0.5, 0.46, 0.5, 0.29, B, 40, 320)),
    D: one(0.92, poly(
      [[0, 0], ...arc(0.44, 0.5, 0.48, 0.5, -PI / 2, PI / 2), [0, 1]],
      [[T, 0.24], ...arc(0.44, 0.5, 0.19, 0.26, -PI / 2, PI / 2), [T, 0.76]],
    )),
    G: one(0.96, { outline: [...superArc(0.48, 0.5, 0.48, 0.5, rad(40), PI * 2), [0.96, 0.53], [0.48, 0.53], [0.48, 0.34], ...superArc(0.48, 0.5, 0.19, 0.25, rad(330), rad(40))] }),
    I: one(0.34, rect(0, 0, 0.34, 1)),
    J: one(0.68, rect(0.4, 0.34, 0.68, 1), band(0.34, 0.36, 0.34, 0.36, 0.28, 0.24, 180, 360)),
    K: one(0.92, poly([[0, 0], [T, 0], [T, 0.3], [0.4, 0.42], [0.57, 0], [0.92, 0], [0.61, 0.6], [0.9, 1], [0.55, 1], [T, 0.66], [T, 1], [0, 1]])),
    M: one(1.06, poly([[0, 0], [0.27, 0], [0.27, 0.6], [0.43, 0.14], [0.63, 0.14], [0.79, 0.6], [0.79, 0], [1.06, 0], [1.06, 1], [0.73, 1], [0.53, 0.46], [0.33, 1], [0, 1]])),
    N: one(0.9, poly([[0, 0], [0.27, 0], [0.27, 0.56], [0.58, 0], [0.9, 0], [0.9, 1], [0.63, 1], [0.63, 0.44], [0.32, 1], [0, 1]])),
    P: one(0.82, poly(
      [[0, 0], [T, 0], [T, 0.36], ...arc(0.47, 0.68, 0.35, 0.32, -PI / 2, PI / 2), [0, 1]],
      [[T, 0.58], ...arc(0.47, 0.68, 0.08, 0.1, -PI / 2, PI / 2, 10), [T, 0.78]],
    )),
    Q: one(0.96, ring(0.48, 0.5, 0.48, 0.5, 0.17, 0.25), poly([[0.46, 0.3], [0.7, 0.36], [0.98, 0.04], [0.76, -0.02]])),
    R: one(0.88, poly(
      [[0, 0], [T, 0], [T, 0.34], [0.42, 0.34], [0.54, 0], [0.88, 0], [0.71, 0.4], ...arc(0.52, 0.68, 0.33, 0.32, rad(-55), PI / 2), [0, 1]],
      [[T, 0.58], ...arc(0.5, 0.68, 0.08, 0.1, -PI / 2, PI / 2, 10), [T, 0.78]],
    )),
    T: one(0.82, poly([[0.27, 0], [0.55, 0], [0.55, 0.74], [0.82, 0.74], [0.82, 1], [0, 1], [0, 0.74], [0.27, 0.74]])),
    V: one(1, poly([[0.32, 0], [0.68, 0], [1, 1], [0.69, 1], [0.5, 0.34], [0.31, 1], [0, 1]])),
    X: one(0.94, poly([[0, 0], [0.33, 0], [0.47, 0.3], [0.61, 0], [0.94, 0], [0.65, 0.5], [0.93, 1], [0.6, 1], [0.47, 0.71], [0.34, 1], [0.01, 1], [0.29, 0.5]])),
    Y: one(0.96, poly([[0.34, 0], [0.62, 0], [0.62, 0.42], [0.96, 1], [0.65, 1], [0.48, 0.66], [0.31, 1], [0, 1], [0.34, 0.42]])),
    Z: one(0.82, poly([[0, 0], [0.82, 0], [0.82, B], [0.37, B], [0.82, 0.78], [0.82, 1], [0.02, 1], [0.02, 0.75], [0.45, 0.75], [0, 0.22]])),
    '0': one(0.8, ring(0.4, 0.5, 0.4, 0.5, 0.12, 0.26)),
    '1': one(0.54, poly([[0.24, 0], [0.54, 0], [0.54, 1], [0.28, 1], [0, 0.82], [0, 0.6], [0.24, 0.7]])),
    '2': one(0.78, poly([[0, 0], [0.78, 0], [0.78, 0.24], [0.42, 0.24], ...arc(0.39, 0.68, 0.39, 0.32, rad(-40), PI), ...arc(0.39, 0.68, 0.11, 0.09, PI, rad(-40)), [0, 0.26]])),
    '3': one(0.78, band(0.39, 0.72, 0.37, 0.28, 0.27, 0.2, -90, 155), band(0.39, 0.3, 0.39, 0.3, 0.28, 0.21, -155, 90)),
    '4': one(0.86, poly([[0.45, 0], [0.73, 0], [0.73, 0.2], [0.86, 0.2], [0.86, 0.42], [0.73, 0.42], [0.73, 1], [0.43, 1], [0, 0.42], [0, 0.2], [0.45, 0.2]],
      [[0.27, 0.42], [0.45, 0.42], [0.45, 0.68]])),
    '5': one(0.78, rect(0.06, 0.75, 0.74, 1), rect(0.05, 0.4, 0.33, 0.8), band(0.39, 0.31, 0.39, 0.31, 0.28, 0.22, -155, 130)),
    '6': one(0.8, ...six),
    '7': one(0.76, poly([[0.12, 0], [0.45, 0], [0.76, 0.75], [0.76, 1], [0, 1], [0, 0.74], [0.43, 0.74]])),
    '8': one(0.8, ring(0.4, 0.29, 0.4, 0.29, 0.12, 0.08), ring(0.4, 0.73, 0.36, 0.27, 0.09, 0.07)),
    '9': one(0.8, ...six.map(part => turned(part, 0.8))),
    '.': one(0.3, rect(0, 0, 0.3, 0.28)),
    ',': one(0.3, poly([[0.02, -0.14], [0.14, 0.02], [0, 0.02], [0, 0.28], [0.3, 0.28], [0.3, 0.06], [0.16, -0.14]])),
    '!': one(0.3, rect(0, 0, 0.3, 0.26), poly([[0.04, 0.36], [0.26, 0.36], [0.3, 1], [0, 1]])),
    '?': one(0.74, rect(0.22, 0, 0.52, 0.24), { outline: [...stroke(THREE, [[0.13, 0.74], [0.22, 0.86], [0.4, 0.89], [0.57, 0.83], [0.6, 0.69], [0.5, 0.58], [0.37, 0.49], [0.37, 0.32]], 0.25)] }),
    "'": one(0.28, poly([[0.05, 0.66], [0, 1], [0.28, 1], [0.23, 0.66]])),
    '"': one(0.68, poly([[0.05, 0.66], [0, 1], [0.28, 1], [0.23, 0.66]]), poly([[0.45, 0.66], [0.4, 1], [0.68, 1], [0.63, 0.66]])),
    '-': one(0.52, rect(0, 0.39, 0.52, 0.62)),
    '+': one(0.74, rect(0, 0.38, 0.74, 0.62), rect(0.25, 0.13, 0.49, 0.87)),
    '=': one(0.7, rect(0, 0.24, 0.7, 0.43), rect(0, 0.57, 0.7, 0.76)),
    ':': one(0.3, rect(0, 0.08, 0.3, 0.36), rect(0, 0.64, 0.3, 0.92)),
    '*': one(0.66, ...[90, 30, -30].map(degrees => {
      const x = Math.cos(rad(degrees)), y = Math.sin(rad(degrees))
      return poly(([[-0.33, -0.09], [0.33, -0.09], [0.33, 0.09], [-0.33, 0.09]] as Point[]).map(([u, v]): Point => [0.33 + u * x - v * y, 0.68 + u * y + v * x]))
    })),
    '/': one(0.66, poly([[0, 0], [0.26, 0], [0.66, 1], [0.4, 1]])),
    '#': one(0.9, rect(0, 0.24, 0.9, 0.41), rect(0, 0.6, 0.9, 0.77), poly([[0.14, 0], [0.34, 0], [0.48, 1], [0.28, 1]]), poly([[0.48, 0], [0.68, 0], [0.82, 1], [0.62, 1]])),
    '&': one(0.92, { outline: stroke(THREE, [[0.84, 0.05], [0.6, 0.27], [0.27, 0.62], [0.25, 0.8], [0.41, 0.9], [0.57, 0.8], [0.53, 0.65], [0.27, 0.48], [0.14, 0.27], [0.27, 0.11], [0.5, 0.1], [0.68, 0.25], [0.83, 0.46]], 0.2) }),
    '$': one(0.8, { outline: s.map(([x, y]): Point => [x * 0.8, 0.07 + y * 0.86]) }, rect(0.32, -0.04, 0.48, 1.04)),
    '(': one(0.42, band(0.62, 0.5, 0.62, 0.62, 0.26, 0.1, 130, 230)),
    ')': one(0.42, band(-0.2, 0.5, 0.62, 0.62, 0.26, 0.1, -50, 50)),
  }
}

const cache = new WeakMap<object, Readonly<Record<string, Glyph>>>()
function glyphs(THREE: typeof Three) {
  let found = cache.get(THREE)
  if (!found) cache.set(THREE, found = buildGlyphs(THREE))
  return found
}

/**
 * One typed line as the sign shows it: uppercase, accents removed, anything the sign has no letter for left as a blank cell, at most `cells`
 * characters, centred by the caller.
 */
export function normalizeCinema2AtlHoeSignLine(THREE: typeof Three, value: unknown, cells: number): string {
  if (typeof value !== 'string') return ''
  const set = glyphs(THREE)
  const plain = value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').toUpperCase()
  return Array.from(plain, character => set[character] ? character : ' ').slice(0, cells).join('').trim()
}

/** Both rows' letters as one geometry in the model's own coordinates, each line centred in its row of cells. Empty when nothing is typed. */
export function buildCinema2AtlHoeSignGeometry(THREE: typeof Three, lines: readonly string[]): Three.BufferGeometry {
  const set = glyphs(THREE)
  const sign = new THREE.Matrix4()
    .makeTranslation(PIVOT[0] + 2.38, PIVOT[1] + 0.19, PIVOT[2] + 5.7)
    .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, THREE.MathUtils.degToRad(SIGN_YAW_DEG), THREE.MathUtils.degToRad(SIGN_ROLL_DEG))))
    .multiply(new THREE.Matrix4().makeTranslation(-PIVOT[0], -PIVOT[1], -PIVOT[2]))
  const positions: number[] = [], normals: number[] = []
  ROWS.forEach((row, index) => {
    const characters = Array.from(lines[index] ?? '').slice(0, CINEMA2_ATL_HOE_SIGN_LINES[index]!.cells)
    const first = Math.floor((CINEMA2_ATL_HOE_SIGN_LINES[index]!.cells - characters.length) / 2)
    characters.forEach((character, position) => {
      const glyph = set[character]
      if (!glyph) return
      const toCell = ([x, y]: Point) => new THREE.Vector2((x - glyph.width / 2) * LETTER_HEIGHT, (y - 0.5) * LETTER_HEIGHT)
      const shapes = glyph.parts.map(part => {
        const shape = new THREE.Shape(part.outline.map(toCell))
        for (const hole of part.holes ?? []) shape.holes.push(new THREE.Path(hole.map(toCell)))
        return shape
      })
      const geometry = new THREE.ExtrudeGeometry(shapes, {
        depth: LETTER_DEPTH - LETTER_BEVEL * 2, steps: 1, bevelEnabled: true, bevelThickness: LETTER_BEVEL, bevelSize: LETTER_BEVEL * 0.85, bevelSegments: 2, curveSegments: 12,
      })
      geometry.translate(row.start + (first + position) * (PANEL + GAP), row.y, SIGN_Z + CABINET_DEPTH / 2 + row.dz + 0.02 + LETTER_BEVEL)
      geometry.applyMatrix4(sign)
      const p = geometry.getAttribute('position'), n = geometry.getAttribute('normal')
      for (let v = 0; v < p.count; v++) { positions.push(p.getX(v), p.getY(v), p.getZ(v)); normals.push(n.getX(v), n.getY(v), n.getZ(v)) }
      geometry.dispose()
    })
  })
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  return geometry
}

/** Scene controller: keeps the model's sign letters matching the module's `signLine1` / `signLine2` parameters. */
export class Cinema2AtlHoeSignText {
  private mesh: Three.Mesh | null = null
  private shipped: Three.BufferGeometry | null = null
  private built: Three.BufferGeometry | null = null
  private lines: readonly string[] = CINEMA2_ATL_HOE_SIGN_LINES.map(line => line.text)
  private shown = this.lines.join('\n')

  constructor(private readonly library: Pick<Cinema2ThreeLibrary, 'THREE'>) {}

  attach(root: Three.Object3D) {
    const found = root.getObjectByName(PART) as Three.Mesh | undefined
    if (!found?.isMesh) return
    this.mesh = found
    this.shipped = found.geometry
    this.shown = CINEMA2_ATL_HOE_SIGN_LINES.map(line => line.text).join('\n')
  }

  update({ parameters }: Pick<Cinema2ModuleUpdateContext, 'parameters'>) {
    this.lines = CINEMA2_ATL_HOE_SIGN_LINES.map(line => {
      const value = parameters.get(line.parameter)
      return normalizeCinema2AtlHoeSignLine(this.library.THREE, typeof value === 'string' ? value : line.text, line.cells)
    })
  }

  beforeDraw() {
    const key = this.lines.join('\n')
    if (!this.mesh || !this.shipped || key === this.shown) return
    this.shown = key
    // The shipped wording keeps the model's own letters. The shipped geometry belongs to the asset cache and is never disposed here.
    const next = key === CINEMA2_ATL_HOE_SIGN_LINES.map(line => line.text).join('\n') ? null : buildCinema2AtlHoeSignGeometry(this.library.THREE, this.lines)
    this.mesh.geometry = next ?? this.shipped
    this.built?.dispose()
    this.built = next
  }

  inspect() { return { signText: this.shown.split('\n') } }

  dispose() {
    if (this.mesh && this.shipped) this.mesh.geometry = this.shipped
    this.built?.dispose()
    this.built = null; this.mesh = null; this.shipped = null
  }
}
