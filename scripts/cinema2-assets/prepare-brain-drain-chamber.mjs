// Owner-supplied BRAIN DRAIN activation chamber: original procedural geometry. The two static tube banks are removed (the runtime draws live
// ones that plug into the android), the robot arms are moved outward to frame the android, the parts are merged to one mesh per material, and the geometry is quantized and Meshopt-compressed.
// node scripts/cinema2-assets/prepare-brain-drain-chamber.mjs /absolute/path/Cyborg_Activation_Chamber.glb
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { flatten, join, prune, quantize, weld } from '@gltf-transform/functions'
import { readAsset } from './asset-tools/io.mjs'
import { optimizeAsset } from './asset-tools/optimize.mjs'

const input = process.argv[2]
if (!input) throw Error('Pass the supplied Cyborg_Activation_Chamber.glb path.')
const source = await readAsset(input), doc = source.document, root = doc.getRoot()
const triangles = () => root.listMeshes().reduce((sum, mesh) => sum + mesh.listPrimitives().reduce((n, p) => n + p.getIndices().getCount() / 3, 0), 0)
const sourceTriangles = triangles()

/** The paired banks hang within this distance of the centre line; the side swags and everything else lie outside it. */
const BANK_HALF_WIDTH = 2.15
let removed = 0
for (const node of root.listNodes()) {
  if (!node.getName().startsWith('06_power_conduits')) continue
  for (const primitive of node.getMesh()?.listPrimitives() ?? []) {
    const position = primitive.getAttribute('POSITION').getArray(), index = primitive.getIndices().getArray()
    const keep = [], map = new Map()
    for (let i = 0; i < index.length; i += 3) {
      const corners = [index[i], index[i + 1], index[i + 2]]
      if (corners.every(v => Math.abs(position[v * 3]) < BANK_HALF_WIDTH)) { removed++; continue }
      for (const v of corners) { if (!map.has(v)) map.set(v, map.size); keep.push(map.get(v)) }
    }
    for (const semantic of primitive.listSemantics()) {
      const attribute = primitive.getAttribute(semantic), size = attribute.getElementSize(), from = attribute.getArray()
      const to = new from.constructor(map.size * size)
      for (const [old, next] of map) for (let c = 0; c < size; c++) to[next * size + c] = from[old * size + c]
      primitive.setAttribute(semantic, attribute.clone().setArray(to))
    }
    primitive.setIndices(primitive.getIndices().clone().setArray(new Uint32Array(keep)))
  }
}
/** The android stands far larger than the placement the chamber was modelled around, so each robot arm moves this far out from the centre. */
const ARM_CLEARANCE = .6
let movedArmParts = 0
for (const node of root.listNodes()) {
  const arm = node.getName().match(/^0[78]_(?:floor|overhead)_manipulator_(-?1)__/)
  if (!arm) continue
  const [x, y, z] = node.getTranslation()
  node.setTranslation([x + Number(arm[1]) * ARM_CLEARANCE, y, z]); movedArmParts++
}
if (!movedArmParts) throw Error('The supplied chamber has no robot arms to move.')
// Across the 28 m chamber, 16-bit positions move a vertex by under half a millimetre; this keeps the installer within its asset budget.
await doc.transform(flatten(), join({ keepNamed: false }), prune(), weld(), quantize({ quantizePosition: 16, quantizeNormal: 10 }))

const budgets = JSON.parse(await readFile('assets/cinema2/budgets.json', 'utf8'))
const [result] = await optimizeAsset(source, { tiers: ['high'], geometry: 'meshopt', textures: 'keep', simplify: false, budgets })
if (!result.ok) throw Error(result.failures.join('\n'))
await mkdir('public/cinema2/models', { recursive: true })
await writeFile('public/cinema2/models/brain-drain-chamber.glb', result.bytes)
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
await mkdir('assets/cinema2/cinema2-brain-drain-chamber', { recursive: true })
const record = { sourceSha256: sha(source.bytes), runtimeSha256: sha(result.bytes), runtimeBytes: result.bytes.length, sourceTriangles, removedTubeBankTriangles: removed, armClearanceMetres: ARM_CLEARANCE, movedArmParts, triangles: triangles(), meshes: root.listMeshes().reduce((n, m) => n + m.listPrimitives().length, 0), positionBits: 16, normalBits: 10 }
await writeFile('assets/cinema2/cinema2-brain-drain-chamber/preparation.json', `${JSON.stringify(record, null, 2)}\n`)
console.log(JSON.stringify(record, null, 2))
