// Generates the OPENDECKS relief: the owner's Open_Decks_Master.svg extruded into stacked layers on a granite backdrop.
//   node scripts/cinema2-assets/generate-opendecks.mjs [out.glb]
//
// The SVG is the authority for every outline. Its colour layers are extruded at increasing heights so the black outline stands
// proud of the granite, the sunburst and lettering stand proud of the outline, and the microphone plug and bulldog stand proudest.
// Nothing here is traced or redrawn: the SVG's own closed M/L/C/Z contours are sampled, nested by even-odd fill, and extruded.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ExtrudeGeometry, Path, Shape, Vector2 } from 'three'
import sharp from 'sharp'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
export const SOURCE_PATH = join(root, 'scripts/cinema2-assets/sources/opendecks/Open_Decks_Master.svg')
export const DEFAULT_OUTPUT = join(root, 'public/cinema2/models/opendecks.glb')

export const OPTIONS = Object.freeze({
  /** World width of the artwork (the SVG is 1752 x 897 user units). */
  width: 16,
  /** Distance, in SVG units, between samples on a curve; the Douglas-Peucker tolerance then removes redundant points. */
  curveStep: 5,
  simplify: 0.22,
  /** Edge chamfer in world units: keeps every extruded edge catching light without moving the SVG silhouette. */
  bevel: 0.012,
  /** Height of each layer's front face above the granite, in world units. `outline` is the black slab, the rest stack onto it. The bulldog is line art printed on the slab's black face, so it sits only just proud of it. */
  heights: Object.freeze({ outline: 0.34, sunburst: 0.5, open: 0.7, decks: 0.7, cable: 0.88, bulldog: 0.46 }),
  /** Granite backdrop: world size and embedded texture width in pixels. */
  granite: Object.freeze({ width: 40, height: 22.5, texture: 2048, quality: 86 }),
  /**
   * The lit background: a grid of small LED dots and concentric rings of LED arcs on the wall, all centred on the logo. They are lit one segment at a
   * time by the shared three-scene segment lighting (see Cinema2ThreeSegmentLighting), so the dots and rings carry its `_SEGMENT` and `_GLOW_PHASE` attributes.
   */
  lights: Object.freeze({
    pitch: 0.4, halfWidth: 13, halfHeight: 9, dotRadius: 0.042, dotSides: 6,
    ringRadii: Object.freeze([5.2, 6.9, 8.8, 10.9, 13.2]), ringWidth: 0.18, arcLength: 0.95, arcGap: 0.14, arcSlices: 4,
    /** Radius, in world units, at which the outward phase reaches 1. */
    phaseRadius: 14,
    /** Dot rows grouped by distance from the centre, so Ring Chase sends neighbouring bands round in opposite directions. */
    bandWidth: 1.6,
    z: 0.012,
  }),
  /**
   * The USB stick below the logo: a yellow outline holding the user's typed text. Its interior (`window`) is where the runtime builds the letters, so
   * the preset's `CINEMA2_OPENDECKS_TEXT_WINDOW` mirrors these numbers (a test keeps them equal). The plug is on the left, as in the reference.
   */
  usb: Object.freeze({
    // Proportions from the supplied USB icon (usb-svgrepo-com.svg, 512 units): body 188.3 wide, plug 150.8 wide and 111.6 long with two windows, 20.4 wall,
    // and a keyring eyelet (outer radius 37.76, inner 17.36) on the end opposite the plug. `scale` is world units per icon unit; the body is stretched
    // along its length (the icon's is 354 long) to leave room for the typed text, and everything else keeps the icon's proportions.
    scale: 0.0112, bodyLeft: -2.235, bodyRight: 2.965, centreY: -4.9, bodyHeight: 2.109, corner: 0.06, stroke: 0.228,
    plugLength: 1.25, plugHeight: 1.689, eyelet: Object.freeze({ outerRadius: 0.423, innerRadius: 0.194, flat: 0.095 }),
    /** Height of the outline's front face above the wall, in world units; the letters stand at the same height. */
    height: 0.5,
    /** Breathing room between the outline and the letters inside it. */
    margin: 0.16,
    segments: 24,
  }),
})

/** The USB's interior in world units: where the typed letters fit. */
export function usbWindow(options = OPTIONS) {
  const u = options.usb, inset = u.stroke + u.margin
  const x0 = u.bodyLeft + inset, x1 = u.bodyRight - inset, y0 = u.centreY - u.bodyHeight / 2 + inset, y1 = u.centreY + u.bodyHeight / 2 - inset
  return { x0, x1, y0, y1, width: x1 - x0, height: y1 - y0, centre: [(x0 + x1) / 2, (y0 + y1) / 2] }
}
/** Everything the outline covers, including the plug, grown by `pad`. */
export function usbBounds(options = OPTIONS, pad = 0) {
  const u = options.usb
  return { x0: u.bodyLeft - u.plugLength - pad, x1: u.bodyRight + u.eyelet.flat + u.eyelet.outerRadius + pad, y0: u.centreY - u.bodyHeight / 2 - pad, y1: u.centreY + u.bodyHeight / 2 + pad }
}

/** Source colours, read from the SVG so a colour edit in the master carries through. */
const LAYER_IDS = ['outline', 'sunburst', 'open', 'decks', 'cable', 'bulldog']

// ── Reading the SVG ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export function readLayers(svg = readFileSync(SOURCE_PATH, 'utf8')) {
  const view = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg)
  if (!view) throw new Error('The master SVG has no viewBox.')
  const layers = new Map()
  for (const match of svg.matchAll(/<g id="([a-z]+)"[^>]*?fill="(#[0-9A-Fa-f]{6})"[^>]*>([\s\S]*?)<\/g>/g)) {
    const [, id, fill, body] = match
    if (!LAYER_IDS.includes(id)) continue
    const paths = [...body.matchAll(/ d="([^"]+)"/g)].map(path => path[1])
    layers.set(id, { id, fill, paths })
  }
  for (const id of LAYER_IDS) if (!layers.has(id)) throw new Error(`The master SVG is missing the "${id}" layer.`)
  return { width: Number(view[1]), height: Number(view[2]), layers: LAYER_IDS.map(id => layers.get(id)) }
}

/** M/L/C/Z only (the master contains nothing else). Returns closed contours as arrays of [x, y] in SVG units. */
export function contoursOf(d, step = OPTIONS.curveStep) {
  const tokens = [...d.matchAll(/([MLCZ])|(-?\d*\.?\d+(?:e[-+]?\d+)?)/gi)].map(token => token[1] ?? Number(token[2]))
  const contours = []
  let contour = null, command = null, x = 0, y = 0, index = 0
  const number = () => { const value = tokens[index++]; if (typeof value !== 'number') throw new Error(`Malformed path data near token ${index}.`); return value }
  while (index < tokens.length) {
    if (typeof tokens[index] === 'string') command = tokens[index++]
    if (command === 'Z') { if (contour && contour.length > 2) contours.push(contour); contour = null; continue }
    if (command === 'M') { if (contour && contour.length > 2) contours.push(contour); x = number(); y = number(); contour = [[x, y]]; command = 'L'; continue }
    if (command === 'L') { x = number(); y = number(); contour.push([x, y]); continue }
    if (command === 'C') {
      const x1 = number(), y1 = number(), x2 = number(), y2 = number(), x3 = number(), y3 = number()
      const length = Math.hypot(x1 - x, y1 - y) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2)
      const count = Math.max(2, Math.min(24, Math.ceil(length / step)))
      for (let i = 1; i <= count; i++) {
        const t = i / count, u = 1 - t
        contour.push([
          u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
          u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3,
        ])
      }
      x = x3; y = y3; continue
    }
    throw new Error(`Unsupported path command ${String(command)}.`)
  }
  if (contour && contour.length > 2) contours.push(contour)
  return contours.map(points => dropClosingPoint(points))
}

function dropClosingPoint(points) {
  const first = points[0], last = points[points.length - 1]
  return Math.hypot(first[0] - last[0], first[1] - last[1]) < 1e-6 ? points.slice(0, -1) : points
}

/** Douglas-Peucker on a closed ring: split at the two mutually farthest-ish points so neither end is privileged. */
export function simplifyRing(points, tolerance = OPTIONS.simplify) {
  if (points.length < 8) return points
  let a = 0, b = 0, best = -1
  for (let i = 0; i < points.length; i++) {
    const d = Math.hypot(points[i][0] - points[0][0], points[i][1] - points[0][1])
    if (d > best) { best = d; b = i }
  }
  best = -1
  for (let i = 0; i < points.length; i++) {
    const d = Math.hypot(points[i][0] - points[b][0], points[i][1] - points[b][1])
    if (d > best) { best = d; a = i }
  }
  const lo = Math.min(a, b), hi = Math.max(a, b)
  const first = points.slice(lo, hi + 1), second = [...points.slice(hi), ...points.slice(0, lo + 1)]
  const merged = [...dp(first, tolerance).slice(0, -1), ...dp(second, tolerance).slice(0, -1)]
  return merged.length >= 3 ? merged : points
}
function dp(points, tolerance) {
  if (points.length < 3) return points
  const [x1, y1] = points[0], [x2, y2] = points[points.length - 1]
  const dx = x2 - x1, dy = y2 - y1, length = Math.hypot(dx, dy)
  let index = 0, max = 0
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = points[i]
    const distance = length === 0 ? Math.hypot(px - x1, py - y1) : Math.abs(dy * px - dx * py + x2 * y1 - y2 * x1) / length
    if (distance > max) { max = distance; index = i }
  }
  if (max <= tolerance) return [points[0], points[points.length - 1]]
  return [...dp(points.slice(0, index + 1), tolerance).slice(0, -1), ...dp(points.slice(index), tolerance)]
}

const area = points => Math.abs(points.reduce((sum, p, i) => { const q = points[(i + 1) % points.length]; return sum + p[0] * q[1] - q[0] * p[1] }, 0)) / 2
function contains(ring, [x, y]) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j]
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** Even-odd nesting (the SVG's fill-rule): a contour inside an odd number of others is a hole of its nearest container. */
export function nestContours(rings) {
  const info = rings.map((points, i) => ({ points, i, area: area(points) }))
  for (const entry of info) {
    // A vertex can sit exactly on a neighbour's edge; the centroid of the first three vertices is a safe interior-ish probe for thin rings.
    const probe = entry.points[0]
    const containers = info.filter(other => other !== entry && other.area > entry.area && contains(other.points, probe))
    containers.sort((a, b) => a.area - b.area)
    entry.depth = containers.length
    entry.parent = containers[0]
  }
  const shapes = []
  const byRing = new Map()
  for (const entry of info.filter(e => e.depth % 2 === 0)) { const shape = { outer: entry.points, holes: [] }; shapes.push(shape); byRing.set(entry, shape) }
  for (const entry of info.filter(e => e.depth % 2 === 1)) byRing.get(entry.parent)?.holes.push(entry.points)
  return shapes
}

// ── Extruding ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function extrudeShapes(shapes, { scale, centre, z0, z1, bevel }) {
  const positions = [], normals = []
  const depth = Math.max(0.001, z1 - z0 - 2 * bevel)
  const world = ([x, y]) => new Vector2((x - centre[0]) * scale, (centre[1] - y) * scale)
  for (const entry of shapes) {
    const shape = new Shape(entry.outer.map(world))
    shape.holes = entry.holes.map(ring => new Path(ring.map(world)))
    const geometry = new ExtrudeGeometry(shape, {
      depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 1, steps: 1,
    })
    const p = geometry.attributes.position.array, n = geometry.attributes.normal.array
    // ExtrudeGeometry spans z = -bevelThickness .. depth + bevelThickness; lift it so the layer's back is at z0.
    for (let i = 0; i < p.length; i += 3) { positions.push(p[i], p[i + 1], p[i + 2] + z0 + bevel); normals.push(n[i], n[i + 1], n[i + 2]) }
    geometry.dispose()
  }
  return { positions: Float32Array.from(positions), normals: Float32Array.from(normals) }
}

export function buildReliefLayers(options = OPTIONS, svg) {
  const art = readLayers(svg)
  const scale = options.width / art.width
  const centre = [art.width / 2, art.height / 2]
  const bevel = options.bevel
  const slab = options.heights.outline
  const stats = {}
  const parts = art.layers.map(layer => {
    const rings = layer.paths.flatMap(d => contoursOf(d, options.curveStep)).map(ring => simplifyRing(ring, options.simplify))
    const shapes = nestContours(rings)
    // The outline is the slab on the granite; every colour layer rises from the slab's front face (1mm of overlap hides the seam).
    const z0 = layer.id === 'outline' ? 0 : slab - 0.004
    const z1 = options.heights[layer.id]
    const geometry = extrudeShapes(shapes, { scale, centre, z0, z1, bevel })
    stats[layer.id] = { contours: rings.length, shapes: shapes.length, vertices: geometry.positions.length / 3 }
    return { name: layer.id, fill: layer.fill, ...geometry }
  })
  return { parts, stats, size: [art.width * scale, art.height * scale] }
}

// ── The USB outline ────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A rounded rectangle as a counter-clockwise ring, in world units (y up). */
function roundedRect(x0, y0, x1, y1, radius, steps = 8) {
  const r = Math.max(0, Math.min(radius, (x1 - x0) / 2, (y1 - y0) / 2)), points = []
  const corner = (cx, cy, from) => { for (let k = 0; k <= steps; k++) { const a = from + (k / steps) * (Math.PI / 2); points.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]) } }
  if (r === 0) return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
  corner(x1 - r, y0 + r, -Math.PI / 2); corner(x1 - r, y1 - r, 0); corner(x0 + r, y1 - r, Math.PI / 2); corner(x0 + r, y0 + r, Math.PI)
  return points
}

/** Adds points along long edges so a vertex attribute (the segment a vertex belongs to) varies along the outline instead of only at its corners. */
function densify(ring, maxEdge) {
  const out = []
  ring.forEach((point, i) => {
    const next = ring[(i + 1) % ring.length], steps = Math.max(1, Math.ceil(Math.hypot(next[0] - point[0], next[1] - point[1]) / maxEdge))
    for (let k = 0; k < steps; k++) out.push([point[0] + (next[0] - point[0]) * k / steps, point[1] + (next[1] - point[1]) * k / steps])
  })
  return out
}

/**
 * The USB stick: a body frame, a plug frame on its left and two contacts inside the plug, extruded to the same height as the letters. Each vertex carries the
 * segment-lighting attributes, so the outline is lit like the CONDUIT feeds: the energy enters at the plug (phase 0) and runs the length of the stick (phase 1).
 * Segments: the plug is group 0, then the body's top, right end and bottom edges are groups 1-3; `along` runs round the stick in `usb.segments` steps.
 */
export function buildUsb(options = OPTIONS, fill = '#ffc800') {
  const u = options.usb, bounds = usbBounds(options), bevel = options.bevel, e = u.eyelet
  const top = u.centreY + u.bodyHeight / 2, bottom = u.centreY - u.bodyHeight / 2, cy = u.centreY
  const flip = ring => densify(ring, 0.4).map(([x, y]) => [x, -y])
  const body = { outer: flip(roundedRect(u.bodyLeft, bottom, u.bodyRight, top, u.corner)), holes: [flip(roundedRect(u.bodyLeft + u.stroke, bottom + u.stroke, u.bodyRight - u.stroke, top - u.stroke, Math.max(0.02, u.corner / 2)))] }
  // The plug is the icon's two-window plug: one comb-shaped outline (end cap, top and bottom walls and a centre bar) whose windows are closed by the body's wall.
  const px = u.bodyLeft - u.plugLength, h = u.plugHeight / 2, w = u.stroke
  const plug = { outer: flip([[px, cy - h], [u.bodyLeft, cy - h], [u.bodyLeft, cy - h + w], [px + w, cy - h + w], [px + w, cy - w / 2], [u.bodyLeft, cy - w / 2], [u.bodyLeft, cy + w / 2], [px + w, cy + w / 2], [px + w, cy + h - w], [u.bodyLeft, cy + h - w], [u.bodyLeft, cy + h], [px, cy + h]]), holes: [] }
  // The keyring eyelet on the far end: a ring whose open side is closed by the body's wall.
  const ex = u.bodyRight + e.flat, arc = (radius, from, to, steps = 18) => Array.from({ length: steps + 1 }, (_, k) => { const a = from + ((to - from) * k) / steps; return [ex + Math.cos(a) * radius, cy + Math.sin(a) * radius] })
  const eyelet = { outer: flip([[u.bodyRight, cy - e.outerRadius], [ex, cy - e.outerRadius], ...arc(e.outerRadius, -Math.PI / 2, Math.PI / 2).slice(1, -1), [ex, cy + e.outerRadius], [u.bodyRight, cy + e.outerRadius], [u.bodyRight, cy + e.innerRadius], [ex, cy + e.innerRadius], ...arc(e.innerRadius, Math.PI / 2, -Math.PI / 2).slice(1, -1), [ex, cy - e.innerRadius], [u.bodyRight, cy - e.innerRadius]]), holes: [] }
  const solid = extrudeShapes([body, plug, eyelet], { scale: 1, centre: [0, 0], z0: 0, z1: u.height, bevel })
  const welded = weld(solid)
  const count = welded.positions.length / 3, segment = new Float32Array(count * 4), phase = new Float32Array(count)
  const cx = (u.bodyLeft + u.bodyRight) / 2, span = bounds.x1 - bounds.x0
  for (let v = 0; v < count; v++) {
    const x = welded.positions[v * 3], y = welded.positions[v * 3 + 1]
    const along = (Math.atan2(y - u.centreY, x - cx) / (Math.PI * 2) + 1) % 1
    const cell = Math.floor(along * u.segments)
    const group = x < u.bodyLeft ? 0 : x > u.bodyRight - 0.1 ? 2 : y >= u.centreY ? 1 : 3
    segment.set([group / 7, (cell + 0.5) / u.segments, Math.max(-1, Math.min(1, (x - cx) / (span / 2))), unitHash(cell + 41, group + 3)], v * 4)
    phase[v] = Math.max(0, Math.min(1, (x - bounds.x0) / span))
  }
  return { name: 'usb', fill, positions: welded.positions, normals: welded.normals, indices: welded.indices, segment, phase }
}

/** A one-triangle stand-in for the typed letters. The runtime replaces its geometry (the material, shader hooks and attributes are shared); it exists so the part is authored, named and lit like every other. */
export function buildTextPlaceholder(options = OPTIONS, fill = '#ffc800') {
  const { centre } = usbWindow(options), z = options.usb.height
  return {
    name: 'text', fill, positions: Float32Array.from([centre[0] - 0.1, centre[1] - 0.1, z, centre[0] + 0.1, centre[1] - 0.1, z, centre[0], centre[1] + 0.1, z]),
    normals: Float32Array.from([0, 0, 1, 0, 0, 1, 0, 0, 1]), indices: Uint32Array.from([0, 1, 2]), segment: new Float32Array(12), phase: new Float32Array(3),
  }
}

// ── The lit background ─────────────────────────────────────────────────────────────────────────────────────────────────────────

const unitHash = (a, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x) }

/**
 * Dots and arcs as indexed geometry with the segment-lighting attributes: `_SEGMENT` = (group / 7, position along the group 0-1, side -1..1, random 0-1) and
 * `_GLOW_PHASE` = distance from the centre as 0-1. Each dot and each arc is one segment, so all of its vertices carry the same `_SEGMENT`.
 */
export function buildLightField(options = OPTIONS) {
  const L = options.lights
  const make = () => ({ positions: [], normals: [], segment: [], phase: [], indices: [] })
  const dots = make(), rings = make()
  const clamp01 = v => Math.max(0, Math.min(1, v))
  const sideOf = x => (x < -0.8 ? -1 : x > 0.8 ? 1 : 0)
  const push = (target, x, y, group, along, side, random, phase) => {
    target.positions.push(x, y, L.z); target.normals.push(0, 0, 1)
    target.segment.push(group / 7, along, side, random); target.phase.push(clamp01(phase))
    return target.positions.length / 3 - 1
  }
  const nx = Math.floor(L.halfWidth / L.pitch), ny = Math.floor(L.halfHeight / L.pitch)
  for (let i = -nx; i <= nx; i++) for (let j = -ny; j <= ny; j++) {
    const cx = i * L.pitch, cy = j * L.pitch, r = Math.hypot(cx, cy)
    const group = Math.floor(r / L.bandWidth) % 8, along = (Math.atan2(cy, cx) / (Math.PI * 2) + 1) % 1
    const random = unitHash(i + 71, j + 13), phase = r / L.phaseRadius
    const centre = push(dots, cx, cy, group, along, sideOf(cx), random, phase)
    for (let k = 0; k < L.dotSides; k++) {
      const a = (k / L.dotSides) * Math.PI * 2
      push(dots, cx + Math.cos(a) * L.dotRadius, cy + Math.sin(a) * L.dotRadius, group, along, sideOf(cx), random, phase)
    }
    for (let k = 0; k < L.dotSides; k++) dots.indices.push(centre, centre + 1 + k, centre + 1 + ((k + 1) % L.dotSides))
  }
  L.ringRadii.forEach((radius, ring) => {
    const count = Math.max(8, Math.round((Math.PI * 2 * radius) / L.arcLength))
    for (let n = 0; n < count; n++) {
      const start = (n / count) * Math.PI * 2, span = (Math.PI * 2 / count) * (1 - L.arcGap)
      const mid = start + span / 2, mx = Math.cos(mid) * radius
      const along = (mid / (Math.PI * 2)) % 1, random = unitHash(ring * 97 + n, 5), phase = radius / L.phaseRadius
      const inner = radius - L.ringWidth / 2, outer = radius + L.ringWidth / 2
      let previous = null
      for (let k = 0; k <= L.arcSlices; k++) {
        const a = start + (k / L.arcSlices) * span
        const a0 = push(rings, Math.cos(a) * inner, Math.sin(a) * inner, ring, along, sideOf(mx), random, phase)
        const a1 = push(rings, Math.cos(a) * outer, Math.sin(a) * outer, ring, along, sideOf(mx), random, phase)
        if (previous) rings.indices.push(previous[0], previous[1], a1, previous[0], a1, a0)
        previous = [a0, a1]
      }
    }
  })
  const finish = (name, fill, geometry) => ({
    name, fill, positions: Float32Array.from(geometry.positions), normals: Float32Array.from(geometry.normals),
    segment: Float32Array.from(geometry.segment), phase: Float32Array.from(geometry.phase), indices: Uint32Array.from(geometry.indices),
  })
  return [finish('rings', '#0a0803', rings), finish('dots', '#0a0803', dots)]
}

// ── Granite ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function mulberry32(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
}

/** Fractal value noise on a lattice; returns a function of pixel coordinates in -1..1. */
function noiseField(seed, cell, octaves) {
  const random = mulberry32(seed), size = 256, lattice = Float32Array.from({ length: size * size }, () => random() * 2 - 1)
  const at = (x, y) => lattice[((y % size + size) % size) * size + ((x % size + size) % size)]
  const smooth = t => t * t * (3 - 2 * t)
  return (px, py) => {
    let sum = 0, amplitude = 1, total = 0, c = cell
    for (let o = 0; o < octaves; o++) {
      const x = px / c, y = py / c, x0 = Math.floor(x), y0 = Math.floor(y), fx = smooth(x - x0), fy = smooth(y - y0)
      const top = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx, bottom = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx
      sum += (top * (1 - fy) + bottom * fy) * amplitude; total += amplitude; amplitude *= 0.5; c /= 2
    }
    return sum / total
  }
}

/** A polished-granite look: a near-black gradient, soft mottling, and scattered feldspar, quartz and mica flecks. Deterministic. */
export async function graniteJpeg({ texture, quality, width, height }) {
  const w = texture, h = Math.round(texture * height / width), data = new Float32Array(w * h * 3)
  const mottle = noiseField(7, 230, 5), tone = noiseField(19, 520, 3), grain = noiseField(31, 3, 1)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x / w, v = y / h
    // Gradient: a lit upper-left shoulder falling into a deep lower-right, plus a broad central lift so the artwork sits in a pool of light.
    const sweep = 1.22 - 0.62 * (0.55 * u + 0.45 * v)
    const pool = 1 + 0.08 * Math.exp(-(((u - 0.46) / 0.42) ** 2 + ((v - 0.42) / 0.36) ** 2))
    const m = mottle(x, y), t = tone(x, y), g = grain(x, y)
    const base = 0.036 * sweep * pool * (1 + 0.42 * m) * (1 + 0.04 * g)
    const i = (y * w + x) * 3
    data[i] = base * (1 + 0.10 * t); data[i + 1] = base * (1 + 0.02 * t); data[i + 2] = base * (1 - 0.08 * t) + 0.012
  }
  const random = mulberry32(2024), flecks = Math.round(w * h / 420)
  for (let n = 0; n < flecks; n++) {
    const cx = random() * w, cy = random() * h, radius = 0.5 + random() ** 3 * 1.6, kind = random()
    const colour = kind < 0.30 ? [0.16, 0.16, 0.16] : kind < 0.42 ? [0.16, 0.13, 0.12] : kind < 0.80 ? [0.006, 0.006, 0.008] : [0.10, 0.10, 0.11]
    const strength = 0.5 + random() * 0.4
    for (let y = Math.max(0, Math.floor(cy - radius)); y <= Math.min(h - 1, Math.ceil(cy + radius)); y++) for (let x = Math.max(0, Math.floor(cx - radius)); x <= Math.min(w - 1, Math.ceil(cx + radius)); x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / radius
      if (d >= 1) continue
      const a = (1 - d * d) * strength, i = (y * w + x) * 3
      for (let c = 0; c < 3; c++) data[i + c] += (colour[c] - data[i + c]) * a
    }
  }
  const bytes = Buffer.alloc(w * h * 3)
  for (let i = 0; i < data.length; i++) bytes[i] = Math.max(0, Math.min(255, Math.round(data[i] * 255)))
  return sharp(bytes, { raw: { width: w, height: h, channels: 3 } }).jpeg({ quality, mozjpeg: true }).toBuffer()
}

// ── Writing the GLB ────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The granite is matte stone: its reflections are held down so it stays close to the dark of a black CDJ surface instead of mirroring the lights. */
const GRANITE_SPECULAR = 0.1

const hexToLinear = hex => [1, 3, 5].map(offset => { const c = parseInt(hex.slice(offset, offset + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })

/** Under the key light the lettering's faces would clip to a flat, glaring white; a modest albedo scale keeps them white but with room for shading. */
const LETTER_SHADE = Object.freeze({ open: 0.5, decks: 0.5 })
/** The lettering stays the master's white but is matte: little specular and a high roughness, so it shades smoothly instead of glaring. */
const LETTER_SPECULAR = 0.15

/** Surface character per layer: glossy lacquered outline, satin lettering, slightly waxier plug and bulldog. */
const FINISH = Object.freeze({
  outline: { roughness: 0.34, metalness: 0.0 },
  sunburst: { roughness: 0.42, metalness: 0.0 },
  open: { roughness: 0.85, metalness: 0.0 },
  decks: { roughness: 0.85, metalness: 0.0 },
  cable: { roughness: 0.38, metalness: 0.0 },
  bulldog: { roughness: 0.4, metalness: 0.0 },
  // Unlit LED diffusers: near-black; their light comes from the segment lighting, not from this material.
  usb: { roughness: 0.38, metalness: 0.0 },
  text: { roughness: 0.38, metalness: 0.0 },
  rings: { roughness: 0.55, metalness: 0.0 },
  dots: { roughness: 0.55, metalness: 0.0 },
})

function weld(part) {
  const count = part.positions.length / 3, map = new Map(), indices = new Uint32Array(count), positions = [], normals = []
  for (let v = 0; v < count; v++) {
    const key = `${part.positions[v * 3].toFixed(5)},${part.positions[v * 3 + 1].toFixed(5)},${part.positions[v * 3 + 2].toFixed(5)}|${part.normals[v * 3].toFixed(2)},${part.normals[v * 3 + 1].toFixed(2)},${part.normals[v * 3 + 2].toFixed(2)}`
    let index = map.get(key)
    if (index === undefined) { index = positions.length / 3; map.set(key, index); positions.push(part.positions[v * 3], part.positions[v * 3 + 1], part.positions[v * 3 + 2]); normals.push(part.normals[v * 3], part.normals[v * 3 + 1], part.normals[v * 3 + 2]) }
    indices[v] = index
  }
  return { positions: Float32Array.from(positions), normals: Float32Array.from(normals), indices }
}

export function writeGlb({ parts, granite, graniteImage }) {
  const pad = (buffer, fill = 0) => Buffer.concat([buffer, Buffer.alloc((4 - (buffer.length % 4)) % 4, fill)])
  const chunks = [], bufferViews = [], accessors = [], meshes = [], nodes = [], materials = [], textures = [], images = [], samplers = [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }]
  let offset = 0
  const add = (buffer, extra = {}) => { const padded = pad(buffer); chunks.push(padded); bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: buffer.length, ...extra }); offset += padded.length; return bufferViews.length - 1 }

  for (const part of parts) {
    const mesh = part.indices ? part : weld(part)
    // Quantised: positions are int16 against the mesh bounds (node scale and translation restore them), normals int8.
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
    for (let i = 0; i < mesh.positions.length; i += 3) for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], mesh.positions[i + a]); max[a] = Math.max(max[a], mesh.positions[i + a]) }
    const centre = min.map((v, a) => (v + max[a]) / 2), half = min.map((v, a) => Math.max((max[a] - v) / 2, 1e-6))
    const quantised = new Int16Array(mesh.positions.length)
    for (let i = 0; i < quantised.length; i += 3) for (let a = 0; a < 3; a++) quantised[i + a] = Math.round((mesh.positions[i + a] - centre[a]) / half[a] * 32767)
    const packedNormals = new Int8Array(mesh.normals.length)
    for (let i = 0; i < packedNormals.length; i++) packedNormals[i] = Math.round(Math.max(-1, Math.min(1, mesh.normals[i])) * 127)
    const normalStride = new Int8Array(mesh.normals.length / 3 * 4)
    for (let v = 0; v < mesh.normals.length / 3; v++) normalStride.set(packedNormals.subarray(v * 3, v * 3 + 3), v * 4)
    const positionStride = new Int16Array(mesh.positions.length / 3 * 4)
    for (let v = 0; v < mesh.positions.length / 3; v++) positionStride.set(quantised.subarray(v * 3, v * 3 + 3), v * 4)
    const count = mesh.positions.length / 3
    const big = count > 65535
    const indexBytes = big ? Buffer.from(mesh.indices.buffer) : Buffer.from(Uint16Array.from(mesh.indices).buffer)
    const indexAccessor = accessors.push({ bufferView: add(indexBytes, { target: 34963 }), componentType: big ? 5125 : 5123, count: mesh.indices.length, type: 'SCALAR' }) - 1
    const positionAccessor = accessors.push({ bufferView: add(Buffer.from(positionStride.buffer), { byteStride: 8, target: 34962 }), componentType: 5122, normalized: true, count, type: 'VEC3', min: [-1, -1, -1], max: [1, 1, 1] }) - 1
    const normalAccessor = accessors.push({ bufferView: add(Buffer.from(normalStride.buffer), { byteStride: 4, target: 34962 }), componentType: 5120, normalized: true, count, type: 'VEC3' }) - 1
    const [r, g, b] = hexToLinear(part.fill), finish = FINISH[part.name], shade = LETTER_SHADE[part.name] ?? 1
    const attributes = { POSITION: positionAccessor, NORMAL: normalAccessor }
    if (part.segment) {
      // Normalised signed bytes: group/7, along and random fill 0..1 and side -1..1 maps straight across (the loader reads them back as floats).
      const packed = Int8Array.from(part.segment, value => Math.round(Math.max(-1, Math.min(1, value)) * 127))
      attributes._SEGMENT = accessors.push({ bufferView: add(Buffer.from(packed.buffer), { target: 34962 }), componentType: 5120, normalized: true, count, type: 'VEC4' }) - 1
      attributes._GLOW_PHASE = accessors.push({ bufferView: add(Buffer.from(part.phase.buffer), { target: 34962 }), componentType: 5126, count, type: 'SCALAR' }) - 1
    }
    const material = materials.push({ name: part.name, pbrMetallicRoughness: { baseColorFactor: [r * shade, g * shade, b * shade, 1], metallicFactor: finish.metalness, roughnessFactor: finish.roughness }, ...(part.name in LETTER_SHADE ? { extensions: { KHR_materials_specular: { specularFactor: LETTER_SPECULAR } } } : {}) }) - 1
    const meshIndex = meshes.push({ name: part.name, primitives: [{ attributes, indices: indexAccessor, material, mode: 4 }] }) - 1
    nodes.push({ name: part.name, mesh: meshIndex, translation: centre, scale: half })
  }

  // Granite backdrop: one quad at z = 0 facing the camera.
  {
    const hw = granite.width / 2, hh = granite.height / 2
    const positions = Float32Array.from([-hw, -hh, 0, hw, -hh, 0, hw, hh, 0, -hw, hh, 0])
    const normals = Float32Array.from([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1])
    const uvs = Float32Array.from([0, 1, 1, 1, 1, 0, 0, 0])
    const indices = Uint16Array.from([0, 1, 2, 0, 2, 3])
    const indexAccessor = accessors.push({ bufferView: add(Buffer.from(indices.buffer), { target: 34963 }), componentType: 5123, count: 6, type: 'SCALAR' }) - 1
    const positionAccessor = accessors.push({ bufferView: add(Buffer.from(positions.buffer), { target: 34962 }), componentType: 5126, count: 4, type: 'VEC3', min: [-hw, -hh, 0], max: [hw, hh, 0] }) - 1
    const normalAccessor = accessors.push({ bufferView: add(Buffer.from(normals.buffer), { target: 34962 }), componentType: 5126, count: 4, type: 'VEC3' }) - 1
    const uvAccessor = accessors.push({ bufferView: add(Buffer.from(uvs.buffer), { target: 34962 }), componentType: 5126, count: 4, type: 'VEC2' }) - 1
    const image = images.push({ bufferView: add(graniteImage), mimeType: 'image/jpeg' }) - 1
    textures.push({ sampler: 0, source: image })
    const material = materials.push({ name: 'granite', pbrMetallicRoughness: { baseColorTexture: { index: 0 }, baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.7 }, extensions: { KHR_materials_specular: { specularFactor: GRANITE_SPECULAR } } }) - 1
    const meshIndex = meshes.push({ name: 'granite', primitives: [{ attributes: { POSITION: positionAccessor, NORMAL: normalAccessor, TEXCOORD_0: uvAccessor }, indices: indexAccessor, material, mode: 4 }] }) - 1
    nodes.push({ name: 'granite', mesh: meshIndex })
  }

  const json = {
    asset: { version: '2.0', generator: 'STAGELESS generate-opendecks.mjs' },
    extensionsUsed: ['KHR_mesh_quantization', 'KHR_materials_specular'], extensionsRequired: ['KHR_mesh_quantization'],
    scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }],
    nodes, meshes, materials, textures, images, samplers, accessors, bufferViews, buffers: [{ byteLength: offset }],
  }
  const jsonBytes = Buffer.from(JSON.stringify(json))
  const jsonChunk = pad(jsonBytes, 0x20), binaryChunk = Buffer.concat(chunks)
  const header = Buffer.alloc(12); header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + jsonChunk.length + 8 + binaryChunk.length, 8)
  const chunkHeader = (length, type) => { const b = Buffer.alloc(8); b.writeUInt32LE(length, 0); b.writeUInt32LE(type, 4); return b }
  return Buffer.concat([header, chunkHeader(jsonChunk.length, 0x4e4f534a), jsonChunk, chunkHeader(binaryChunk.length, 0x004e4942), binaryChunk])
}

export async function buildOpenDecks(options = OPTIONS) {
  const relief = buildReliefLayers(options)
  const graniteImage = await graniteJpeg(options.granite)
  const lights = buildLightField(options)
  // The stick and the letters are the SVG's sunburst yellow, so the typed text matches the logo.
  const yellow = relief.parts.find(part => part.name === 'sunburst').fill
  const usb = buildUsb(options, yellow), text = buildTextPlaceholder(options, yellow)
  const glb = writeGlb({ parts: [...relief.parts, usb, text, ...lights], granite: options.granite, graniteImage })
  return { glb, stats: { ...relief.stats, ...Object.fromEntries([usb, text, ...lights].map(part => [part.name, { vertices: part.positions.length / 3, triangles: part.indices.length / 3 }])) }, size: relief.size, graniteBytes: graniteImage.length }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const output = resolve(process.argv[2] ?? DEFAULT_OUTPUT)
  const { glb, stats, size, graniteBytes } = await buildOpenDecks()
  mkdirSync(dirname(output), { recursive: true })
  writeFileSync(output, glb)
  console.log(JSON.stringify({ output, bytes: glb.length, graniteBytes, size, layers: stats }, null, 1))
}
