// Owner-supplied CC BY 4.0 "Just Lava" slab for the AFTERBURN floor. Baked to one unit wide, centred, with the top of its crust at y = 0,
// reduced to positions and normals, its two materials named for what they are, and Meshopt-compressed.
// node scripts/cinema2-assets/prepare-afterburn-lava.mjs /absolute/path/to/just_lava.glb
import { writeFile, mkdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { EXTMeshoptCompression } from '@gltf-transform/extensions'
import { prune, reorder, quantize, weld } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
import { readAsset, writeGlb } from './asset-tools/io.mjs'

const input = process.argv[2]
if (!input) throw Error('Pass the supplied just_lava.glb.')
const source = await readAsset(input), document = source.document, root = document.getRoot()
const scene = root.getDefaultScene() ?? root.listScenes()[0]

// Positions and normals in world space, one node per material.
const placed = root.listNodes().filter(node => node.getMesh()).map(node => ({ matrix: node.getWorldMatrix(), primitives: node.getMesh().listPrimitives() }))
const point = (m, [x, y, z], w) => [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w]
const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity]
const parts = placed.flatMap(({ matrix, primitives }) => primitives.map(primitive => {
  const position = primitive.getAttribute('POSITION'), normal = primitive.getAttribute('NORMAL'), count = position.getCount()
  const points = new Float32Array(count * 3), normals = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const p = point(matrix, position.getElement(i, []), 1), n = point(matrix, normal.getElement(i, []), 0), length = Math.hypot(...n) || 1
    points.set(p, i * 3); normals.set(n.map(v => v / length), i * 3)
    for (let k = 0; k < 3; k++) { low[k] = Math.min(low[k], p[k]); high[k] = Math.max(high[k], p[k]) }
  }
  // The glowing layer is the file's emissive material; the other is the rock that floats on it.
  const molten = primitive.getMaterial().getEmissiveFactor().some(v => v > 0)
  return { primitive, points, normals, name: molten ? 'lava' : 'crust' }
}))
const width = high[0] - low[0], centre = [(low[0] + high[0]) / 2, high[1], (low[2] + high[2]) / 2]
for (const node of root.listNodes()) node.dispose()
const materials = new Map()
for (const { primitive, points, normals, name } of parts) {
  for (let i = 0; i < points.length; i++) points[i] = (points[i] - centre[i % 3]) / width
  const material = materials.get(name) ?? document.createMaterial(name)
    .setBaseColorFactor(name === 'lava' ? [0, 0, 0, 1] : [0.05, 0.02, 0.02, 1])
    .setEmissiveFactor(name === 'lava' ? [1, 0.07, 0] : [0, 0, 0]).setRoughnessFactor(0.85).setMetallicFactor(0.1)
  materials.set(name, material)
  const copy = document.createPrimitive().setMaterial(material).setIndices(primitive.getIndices())
    .setAttribute('POSITION', document.createAccessor().setType('VEC3').setArray(points).setBuffer(root.listBuffers()[0]))
    .setAttribute('NORMAL', document.createAccessor().setType('VEC3').setArray(normals).setBuffer(root.listBuffers()[0]))
  scene.addChild(document.createNode(name).setMesh(document.createMesh(name).addPrimitive(copy)))
}
for (const mesh of root.listMeshes()) if (!mesh.listParents().some(parent => parent.propertyType === 'Node')) mesh.dispose()

await MeshoptEncoder.ready
await document.transform(prune(), weld(), reorder({ encoder: MeshoptEncoder, target: 'size' }), quantize({ quantizePosition: 14, quantizeNormal: 8 }))
document.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
const bytes = await writeGlb(document)

const id = 'cinema2-afterburn-lava', file = 'public/cinema2/models/afterburn-lava.glb'
await mkdir(`assets/cinema2/${id}`, { recursive: true })
await writeFile(file, bytes)
await writeFile(`assets/cinema2/${id}/asset.json`, JSON.stringify({
  id, kind: 'model', compression: 'meshopt', license: 'CC-BY-4.0',
  origin: 'User-supplied Downloads/just_lava.glb, prepared by scripts/cinema2-assets/prepare-afterburn-lava.mjs. Source and runtime hashes in preparation.json.',
  files: { high: file, medium: file, low: file },
  attribution: 'Just Lava by Rowan Design (https://sketchfab.com/rowansreid), https://sketchfab.com/3d-models/just-lava-127487ca02524889b94345b2b205080e, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Modified by STAGELESS: rescaled and recompressed, with new materials for the AFTERBURN scene.',
}, null, 2) + '\n')
await writeFile(`assets/cinema2/${id}/preparation.json`, JSON.stringify({
  sourceSha256: createHash('sha256').update(source.bytes).digest('hex'), runtimeSha256: createHash('sha256').update(bytes).digest('hex'), runtimeBytes: bytes.length,
}, null, 2) + '\n')
console.log(id, bytes.length, 'bytes; source width', width.toFixed(1))
