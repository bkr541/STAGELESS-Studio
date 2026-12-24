/**
 * The front view of a model as flat outlines, so it can be extruded into blocks like a letter.
 * Pure CPU: triangles are dropped onto a grid from the front (+Z), then the filled area is traced.
 */
export type TypepopPoint = [number, number]
export interface TypepopOutline { outer: TypepopPoint[]; holes: TypepopPoint[][] }
export interface TypepopSilhouette {
  outlines: TypepopOutline[]
  /** Width over height of the model seen from the front. */
  aspect: number
}

const RESOLUTION = 360

/** `triangles` holds x0,y0,x1,y1,x2,y2 per triangle. Result is centred, one unit tall. */
export function typepopSilhouette(triangles: ArrayLike<number>): TypepopSilhouette | null {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (let i = 0; i + 1 < triangles.length; i += 2) {
    const x = triangles[i]!, y = triangles[i + 1]!
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y)
  }
  const width = maxX - minX, height = maxY - minY
  if (!(width > 1e-6) || !(height > 1e-6)) return null
  const cell = Math.max(width, height) / RESOLUTION
  const columns = Math.ceil(width / cell) + 2, rows = Math.ceil(height / cell) + 2
  const filled = new Uint8Array(columns * rows)
  for (let t = 0; t + 5 < triangles.length; t += 6) {
    const ax = (triangles[t]! - minX) / cell + 1, ay = (triangles[t + 1]! - minY) / cell + 1
    const bx = (triangles[t + 2]! - minX) / cell + 1, by = (triangles[t + 3]! - minY) / cell + 1
    const cx = (triangles[t + 4]! - minX) / cell + 1, cy = (triangles[t + 5]! - minY) / cell + 1
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
    if (!(Math.abs(area) > 1e-9)) continue
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(columns - 1, Math.ceil(Math.max(ax, bx, cx)))
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(rows - 1, Math.ceil(Math.max(ay, by, cy)))
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + .5, py = y + .5
      const w0 = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / area
      const w1 = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / area
      if (w0 >= -.02 && w1 >= -.02 && w0 + w1 <= 1.02) filled[y * columns + x] = 1
    }
  }
  // Walk the borders between filled and empty squares, filled side on the left.
  const next = new Map<number, number[]>(), stride = columns + 1
  const edge = (x0: number, y0: number, x1: number, y1: number) => { const from = y0 * stride + x0; const list = next.get(from); if (list) list.push(y1 * stride + x1); else next.set(from, [y1 * stride + x1]) }
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < columns && y < rows && filled[y * columns + x] === 1
  for (let y = 0; y < rows; y++) for (let x = 0; x < columns; x++) {
    if (!at(x, y)) continue
    if (!at(x, y - 1)) edge(x, y, x + 1, y)
    if (!at(x + 1, y)) edge(x + 1, y, x + 1, y + 1)
    if (!at(x, y + 1)) edge(x + 1, y + 1, x, y + 1)
    if (!at(x - 1, y)) edge(x, y + 1, x, y)
  }
  const loops: TypepopPoint[][] = []
  for (const [start, targets] of next) {
    while (targets.length) {
      const loop: TypepopPoint[] = []
      let current = start
      let to: number | undefined = targets.pop()
      while (to !== undefined) {
        loop.push([current % stride, Math.floor(current / stride)])
        current = to
        if (current === start) break
        to = next.get(current)?.pop()
      }
      if (loop.length >= 4) loops.push(loop)
    }
  }
  const scale = cell / height
  const centred = (p: TypepopPoint): TypepopPoint => [((p[0] - 1) * cell - width / 2) / height, ((p[1] - 1) * cell - height / 2) / height]
  const shaped = loops.map(loop => simplify(smooth(loop), .65)).filter(loop => loop.length >= 3)
    .map(loop => ({ loop, area: signedArea(loop) })).filter(entry => Math.abs(entry.area) * scale * scale > 4e-4)
    .sort((a, b) => Math.abs(b.area) - Math.abs(a.area)).slice(0, 60)
  const outlines: (TypepopOutline & { source: TypepopPoint[] })[] = []
  for (const { loop, area } of shaped) {
    // Filled-on-the-left borders run counter-clockwise around solids and clockwise around holes.
    if (area > 0) outlines.push({ outer: loop.map(centred), holes: [], source: loop })
    else {
      const owner = [...outlines].reverse().find(outline => inside(loop[0]!, outline.source))
      owner?.holes.push(loop.map(centred))
    }
  }
  return outlines.length ? { outlines: outlines.map(({ outer, holes }) => ({ outer, holes })), aspect: width / height } : null
}

/** Rounds the grid staircase off before it is simplified, so curves stay curves. */
function smooth(loop: TypepopPoint[]): TypepopPoint[] {
  let points = loop
  for (let pass = 0; pass < 3; pass++) points = points.map((p, i): TypepopPoint => {
    const a = points[(i + points.length - 1) % points.length]!, b = points[(i + 1) % points.length]!
    return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]
  })
  return points
}
function signedArea(loop: readonly TypepopPoint[]) {
  let sum = 0
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) sum += loop[j]![0] * loop[i]![1] - loop[i]![0] * loop[j]![1]
  return sum / 2
}
function inside(point: TypepopPoint, loop: readonly TypepopPoint[]) {
  let result = false
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const a = loop[i]!, b = loop[j]!
    if ((a[1] > point[1]) !== (b[1] > point[1]) && point[0] < (b[0] - a[0]) * (point[1] - a[1]) / (b[1] - a[1]) + a[0]) result = !result
  }
  return result
}
/** Douglas–Peucker on a closed loop: turns the grid staircase back into straight and curved edges. */
function simplify(loop: TypepopPoint[], tolerance: number): TypepopPoint[] {
  if (loop.length <= 4) return loop
  let far = 0, best = -1
  for (let i = 1; i < loop.length; i++) { const d = Math.hypot(loop[i]![0] - loop[0]![0], loop[i]![1] - loop[0]![1]); if (d > best) { best = d; far = i } }
  const open = (points: TypepopPoint[]): TypepopPoint[] => {
    if (points.length <= 2) return points
    const a = points[0]!, b = points[points.length - 1]!, dx = b[0] - a[0], dy = b[1] - a[1], length = Math.hypot(dx, dy) || 1
    let index = 0, worst = 0
    for (let i = 1; i < points.length - 1; i++) { const d = Math.abs(dy * (points[i]![0] - a[0]) - dx * (points[i]![1] - a[1])) / length; if (d > worst) { worst = d; index = i } }
    if (worst <= tolerance) return [a, b]
    return [...open(points.slice(0, index + 1)).slice(0, -1), ...open(points.slice(index))]
  }
  return [...open(loop.slice(0, far + 1)).slice(0, -1), ...open([...loop.slice(far), loop[0]!]).slice(0, -1)]
}
