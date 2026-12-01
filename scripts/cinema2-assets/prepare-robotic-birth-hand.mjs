// Prepare the owner-supplied "Etherium Hand Prosthetic" (robohands.glb, CC BY 4.0) for ROBOTIC BIRTH.
//   node scripts/cinema2-assets/prepare-robotic-birth-hand.mjs /path/to/robohands.glb
//
// The source is one static model whose fingers are separate rigid pieces. This script keeps every surface and material, and only:
//   1. gives each mesh a unique name (the source repeats "defaultMaterial", which defeats the optimizer's round-trip check);
//   2. splits the finger and knuckle meshes into their connected pieces and nests them under named joint nodes
//      (`finger-<f>-joint-<j>`, f: 0 thumb, 1 index … 4 little; j: 0 knuckle … 3 tip) whose origins are the pivots, so the
//      runtime can curl each finger by rotating its joints about local X;
//   3. simplifies the geometry to fit the 250,000-triangle per-asset limit, compresses it losslessly (meshopt), converts colour
//      maps to WebP and caps textures at 384 px. One file serves every quality tier: at that size it fits the low tier's GPU
//      budget, and a second tier would double the installed size (owner approved about 6 MiB, 2026-12-01).
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { prune } from '@gltf-transform/functions'
import { readAsset } from './asset-tools/io.mjs'
import { optimizeAsset } from './asset-tools/optimize.mjs'

const input = process.argv[2]
if (!input) throw new Error('Pass the source robohands.glb path.')
const source = await readAsset(input)
const document = source.document, root = document.getRoot()

// Finger centre lines across the hand (source mesh space): the thumb sits beyond x = .19.
const FINGER_X = [null, .09, -.04, -.16, -.27]
const fingerOf = x => x > .19 ? 0 : FINGER_X.reduce((best, cx, i) => cx === null ? best : Math.abs(x - cx) < Math.abs(x - FINGER_X[best]) ? i : best, 1)

root.listMeshes().forEach((mesh, index) => mesh.setName(`robotic-birth-hand-${(mesh.listPrimitives()[0]?.getMaterial()?.getName() ?? 'part').toLowerCase()}-${index}`))
const meshNode = mesh => root.listNodes().find(node => node.getMesh() === mesh)

/** Splits a primitive into its connected pieces (vertices welded by position, so UV seams do not cut a rigid piece apart). */
function pieces(primitive) {
  const position = primitive.getAttribute('POSITION').getArray(), indices = primitive.getIndices().getArray(), count = position.length / 3
  const canonical = new Map(), rep = new Int32Array(count)
  for (let i = 0; i < count; i++) { const key = `${position[i * 3].toFixed(5)},${position[i * 3 + 1].toFixed(5)},${position[i * 3 + 2].toFixed(5)}`; if (!canonical.has(key)) canonical.set(key, i); rep[i] = canonical.get(key) }
  const parent = Int32Array.from({ length: count }, (_, i) => i)
  const find = a => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a] } return a }
  for (let t = 0; t < indices.length; t += 3) { const a = find(rep[indices[t]]); parent[find(rep[indices[t + 1]])] = a; parent[find(rep[indices[t + 2]])] = a }
  const groups = new Map()
  for (let t = 0; t < indices.length; t += 3) { const r = find(rep[indices[t]]); let g = groups.get(r); if (!g) groups.set(r, g = []); g.push(indices[t], indices[t + 1], indices[t + 2]) }
  return [...groups.values()].map(triangles => {
    const used = [...new Set(triangles)].sort((a, b) => a - b), remap = new Map(used.map((v, i) => [v, i]))
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
    for (const v of used) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], position[v * 3 + k]); max[k] = Math.max(max[k], position[v * 3 + k]) }
    return { used, triangles: triangles.map(v => remap.get(v)), min, max, center: min.map((m, k) => (m + max[k]) / 2) }
  })
}

/** A new primitive holding one piece, its positions moved by -pivot so the piece sits in its joint's space. */
function piecePrimitive(primitive, piece, pivot) {
  const result = document.createPrimitive().setMaterial(primitive.getMaterial()).setMode(primitive.getMode())
  for (const semantic of primitive.listSemantics()) {
    const accessor = primitive.getAttribute(semantic), size = accessor.getElementSize(), array = accessor.getArray()
    const out = new array.constructor(piece.used.length * size)
    piece.used.forEach((v, i) => { for (let k = 0; k < size; k++) out[i * size + k] = array[v * size + k] - (semantic === 'POSITION' ? pivot[k] : 0) })
    result.setAttribute(semantic, document.createAccessor().setType(accessor.getType()).setArray(out).setNormalized(accessor.getNormalized()).setBuffer(accessor.getBuffer()))
  }
  const indices = primitive.getIndices()
  return result.setIndices(document.createAccessor().setType('SCALAR').setArray(new Uint32Array(piece.triangles)).setBuffer(indices.getBuffer()))
}

const fingerMesh = root.listMeshes().find(mesh => mesh.listPrimitives()[0]?.getMaterial()?.getName() === 'Fingers')
const knuckleMeshes = root.listMeshes().filter(mesh => mesh.listPrimitives()[0]?.getMaterial()?.getName() === 'Knuckles')
// The large knuckle mesh holds one knuckle per finger; the small one is the cable detail on the index knuckle.
const [knuckleMesh, knuckleDetail] = [...knuckleMeshes].sort((a, b) => b.listPrimitives()[0].getAttribute('POSITION').getCount() - a.listPrimitives()[0].getAttribute('POSITION').getCount())
const palm = meshNode(fingerMesh).getParentNode()
if (!fingerMesh || !knuckleMesh || !knuckleDetail || !palm) throw new Error('Unexpected source structure: Fingers and Knuckles meshes are required.')

// Every finger: segment 0 is its knuckle; the finger pieces follow, grouped by where they start along the finger (+Z).
const fingers = Array.from({ length: 5 }, () => [])
for (const piece of pieces(knuckleMesh.listPrimitives()[0])) fingers[fingerOf(piece.center[0])].push({ piece, source: knuckleMesh.listPrimitives()[0], segment: 0 })
const fingerPieces = pieces(fingerMesh.listPrimitives()[0]).filter(piece => piece.used.length > 8)
for (let f = 0; f < 5; f++) {
  const own = fingerPieces.filter(piece => fingerOf(piece.center[0]) === f).sort((a, b) => a.min[2] - b.min[2])
  let segment = 0, lastStart = -Infinity
  for (const piece of own) { if (piece.min[2] - lastStart > .04) { segment++; lastStart = piece.min[2] } fingers[f].push({ piece, source: fingerMesh.listPrimitives()[0], segment }) }
}

const report = []
for (const [f, parts] of fingers.entries()) {
  const segments = Math.max(...parts.map(p => p.segment)) + 1
  let parent = palm, parentPivot = [0, 0, 0]
  for (let s = 0; s < segments; s++) {
    const own = parts.filter(p => p.segment === s)
    if (!own.length) continue
    const min = [0, 1, 2].map(k => Math.min(...own.map(p => p.piece.min[k]))), max = [0, 1, 2].map(k => Math.max(...own.map(p => p.piece.max[k])))
    // Pivot: the segment's centre line, at its base along the finger.
    const pivot = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, min[2] + .01]
    const joint = document.createNode(`finger-${f}-joint-${s}`).setTranslation(pivot.map((v, k) => v - parentPivot[k]))
    parent.addChild(joint)
    own.forEach(({ piece, source: primitive }, i) => {
      const mesh = document.createMesh(`robotic-birth-hand-finger-${f}-${s}-${i}`).addPrimitive(piecePrimitive(primitive, piece, pivot))
      joint.addChild(document.createNode(`finger-${f}-piece-${s}-${i}`).setMesh(mesh))
    })
    if (f === 1 && s === 0) { const detail = meshNode(knuckleDetail); detail.getParentNode()?.removeChild(detail); detail.setTranslation(pivot.map(v => -v)); joint.addChild(detail) }
    report.push(`finger ${f} joint ${s}: ${own.length} piece(s), pivot ${pivot.map(v => v.toFixed(3)).join(', ')}`)
    parent = joint; parentPivot = pivot
  }
}
// The original finger and knuckle meshes are now represented by the pieces.
meshNode(fingerMesh).setMesh(null); meshNode(knuckleMesh).setMesh(null)
await document.transform(prune())
console.log(report.join('\n'))

const budgets = JSON.parse(await readFile('assets/cinema2/budgets.json', 'utf8'))
await mkdir('public/cinema2/models', { recursive: true })
const results = await optimizeAsset(source, { tiers: ['high'], geometry: 'meshopt', textures: 'webp', simplify: { high: .72 }, maxTexture: { high: 384 }, budgets })
for (const result of results) {
  if (!result.ok) throw new Error(`${result.tier}: ${result.failures.join('; ')}`)
  const path = 'public/cinema2/models/robotic-birth-hand.glb'
  await writeFile(path, result.bytes)
  console.log(`${path}: ${result.inspection.geometry.triangles} triangles, ${result.bytes.length} bytes, GPU ${JSON.stringify(result.inspection.gpuBytes ?? result.inspection.memory)}`)
}
