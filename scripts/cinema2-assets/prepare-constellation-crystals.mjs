// Normalize each owner-supplied crystal independently; preserve every source triangle and texture pixel.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { Matrix4, Vector3, Box3 } from 'three'
import { Document } from '@gltf-transform/core'
import { copyToDocument, prune, transformPrimitive } from '@gltf-transform/functions'
import { readAsset } from './asset-tools/io.mjs'
import { optimizeAsset } from './asset-tools/optimize.mjs'
const input = process.argv[2]
if (!input) throw Error('Pass the supplied crystals.glb path.')
const source = await readAsset(input), doc = source.document, root = doc.getRoot(), scene = root.listScenes()[0]
const nodes = root.listNodes().filter(node => node.getMesh()), records = [], point = new Vector3()
for (const node of nodes) {
  const name = node.getParentNode()?.getName() ?? node.getName(), world = new Matrix4().fromArray(node.getWorldMatrix()), bounds = new Box3()
  let triangles = 0
  for (const primitive of node.getMesh().listPrimitives()) {
    const position = primitive.getAttribute('POSITION')
    for (let i = 0; i < position.getCount(); i++) { point.fromArray(position.getElement(i, [])).applyMatrix4(world); bounds.expandByPoint(point) }
    triangles += primitive.getIndices().getCount() / 3
  }
  const center = bounds.getCenter(new Vector3()), size = bounds.getSize(new Vector3()), scale = 2 / Math.max(size.x, size.y, size.z)
  const matrix = new Matrix4().makeScale(scale, scale, scale).multiply(new Matrix4().makeTranslation(-center.x, -center.y, -center.z)).multiply(world)
  for (const primitive of node.getMesh().listPrimitives()) {
    transformPrimitive(primitive, matrix.elements)
    // These unused UV sets are not referenced by either supplied material texture.
    primitive.setAttribute('TEXCOORD_1', null).setAttribute('TEXCOORD_2', null)
  }
  node.getParentNode()?.removeChild(node)
  node.setName(name).setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]).setScale([1, 1, 1])
  scene.addChild(node); records.push({ name, triangles })
}
for (const child of scene.listChildren()) if (!child.getMesh()) scene.removeChild(child)
await doc.transform(prune())
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const sourceSha256 = hash(await readFile(input)), outputs = []
await mkdir('public/cinema2/models/constellation', { recursive: true })
for (let i = 0; i < nodes.length; i++) {
  const node = nodes[i], name = node.getName(), slug = name.replaceAll(' ', '-'), target = new Document()
  const copy = copyToDocument(target, doc, [node]).get(node)
  target.createScene('Constellation crystal').addChild(copy)
  await target.transform(prune())
  const [result] = await optimizeAsset({ ...source, document: target }, { tiers: ['high'], geometry: 'meshopt', textures: 'keep', maxTexture: { high: 1024 } })
  if (!result.ok) throw Error(JSON.stringify(result.failures))
  const id = `cinema2-constellation-crystal-${slug}`, directory = `assets/cinema2/${id}`, runtime = `public/cinema2/models/constellation/${slug}.glb`
  await mkdir(directory, { recursive: true }); await writeFile(runtime, result.bytes)
  const attribution = `Crystals by Eydeet (https://sketchfab.com/eydeet), https://sketchfab.com/3d-models/crystals-5153580039984e569ca15c687412dc2b, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), as declared in the supplied GLB metadata. Adapted by STAGELESS: ${name} centered and uniformly scaled; unused UV sets removed; geometry compressed losslessly. All source triangles and original color/normal texture pixels retained. Runtime lighting and palette treatment adapted for Constellation.`
  await writeFile(`${directory}/asset.json`, JSON.stringify({ id, kind: 'model', compression: 'meshopt', license: 'CC-BY-4.0', attribution, origin: `User-supplied Downloads/crystals.glb (${sourceSha256}). Original retained in Downloads; reproducible preparation: scripts/cinema2-assets/prepare-constellation-crystals.mjs. Full-fidelity geometry/textures shared across quality tiers; only three variants are resident per look.`, files: { high: runtime } }, null, 2) + '\n')
  outputs.push({ ...records[i], id, path: runtime, bytes: result.bytes.length, sha256: hash(result.bytes), textures: target.getRoot().listTextures().length })
}
await mkdir('assets/constellation-crystals', { recursive: true })
await writeFile('assets/constellation-crystals/preparation.json', JSON.stringify({ sourceSha256, sourceBytes: source.bytes.length, license: root.getAsset().extras, triangles: records.reduce((n, r) => n + r.triangles, 0), textureResolution: 1024, losslessGeometry: true, crystals: outputs }, null, 2) + '\n')
await writeFile('assets/constellation-crystals/LICENSE.md', '# Crystals by Eydeet\n\nSource: https://sketchfab.com/3d-models/crystals-5153580039984e569ca15c687412dc2b\n\nAuthor: https://sketchfab.com/eydeet\n\nCC BY 4.0: https://creativecommons.org/licenses/by/4.0/\n\nEach crystal was centered and uniformly scaled, unused UV sets removed and geometry compressed losslessly. Geometry and texture pixels retained; lighting and palette adapted for Constellation. Original supplied GLB retained in Downloads.\n')
console.log(JSON.stringify({ crystals: outputs.length, runtimeBytes: outputs.reduce((n, r) => n + r.bytes, 0), triangles: records.reduce((n, r) => n + r.triangles, 0), sourceSha256 }))
