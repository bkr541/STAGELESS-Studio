// Build runtime templates from all four owner-supplied files; originals are never modified.
// Usage: node scripts/cinema2-assets/build-crystalized-field.mjs /path/to/source-directory
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { resolve, join } from 'node:path'
import { Document } from '@gltf-transform/core'
import { EXTMeshoptCompression } from '@gltf-transform/extensions'
import { copyToDocument, dedup, getBounds, prune, transformPrimitive, unpartition } from '@gltf-transform/functions'
import { Matrix4 } from 'three'
import sharp from 'sharp'
import { readAsset, writeGlb } from './asset-tools/io.mjs'

const root = resolve(import.meta.dirname, '../..')
const sourceDirectory = process.argv[2]
if (!sourceDirectory) throw new Error('Provide the directory containing the four supplied crystal GLBs.')
const inputs = [['crystal (1).glb', 'faceted'], ['fantasy_stylized_crystals.glb', 'stylized'], ['crystal.glb', 'mineral'], ['crystals.glb', 'colored']]
const sources = []
for (const [file, family] of inputs) {
  const path = join(sourceDirectory, file)
  const { document } = await readAsset(path)
  const nodes = document.getRoot().listNodes().filter(node => node.getMesh())
  for (const [index, node] of nodes.entries()) {
    const { min, max } = getBounds(node)
    const scale = 1 / (max[1] - min[1])
    const matrix = new Matrix4().makeScale(scale, scale, scale)
      .multiply(new Matrix4().makeTranslation(-(min[0] + max[0]) / 2, -min[1], -(min[2] + max[2]) / 2))
      .multiply(new Matrix4().fromArray(node.getWorldMatrix()))
    for (const primitive of node.getMesh().listPrimitives()) transformPrimitive(primitive, matrix.elements)
    node.setName(`crystal-field-${family}-${index}`).setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]).setScale([1, 1, 1])
    node.getMesh().setName(node.getName())
  }
  sources.push({ document, nodes, provenance: { file, family, ...document.getRoot().getAsset().extras,
    sha256: createHash('sha256').update(await readFile(path)).digest('hex') } })
}
const modelDirectory = join(root, 'public/cinema2/models')
await mkdir(modelDirectory, { recursive: true })
for (let pack = 0; pack < 3; pack++) {
  for (const [tier, edge] of [['high', 512], ['low', 256]]) {
    const target = new Document()
    const scene = target.createScene('crystalized-field-templates')
    for (const { document, nodes: allNodes, provenance } of sources) {
      const nodes = provenance.family === 'colored' ? allNodes.slice(pack * 7, (pack + 1) * 7) : pack === 0 ? allNodes : []
      const copied = copyToDocument(target, document, nodes)
      for (const node of nodes) scene.addChild(copied.get(node))
    }
    target.getRoot().getAsset().extras = { sources: sources.map(source => source.provenance), textureTierEdge: edge }
    // These templates appear as repeated environment dressing. Retain every triangle,
    // UV and material; tier texture sizes keep the complete field within GPU budgets.
    for (const texture of target.getRoot().listTextures()) {
      const image = await sharp(texture.getImage()).resize({ width: edge, height: edge, fit: 'inside', withoutEnlargement: true }).png({ compressionLevel: 9 }).toBuffer()
      texture.setImage(image).setMimeType('image/png')
    }
    await target.transform(dedup(), prune(), unpartition())
    target.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
    const bytes = await writeGlb(target)
    await writeFile(join(modelDirectory, `crystalized-field-${pack}-${tier}.glb`), bytes)
    console.log(`${pack}/${tier}: ${target.getRoot().listMeshes().length} templates, ${bytes.length} bytes, ${edge}px textures`)
  }
  const attributions = sources.map(({ provenance: p }) => `${p.title} by ${p.author}; ${p.source}; ${p.license}. Source ${p.file}, SHA-256 ${p.sha256}. Modified by STAGELESS: individually normalized and floor-anchored for instancing; field texture tiers 512px/256px; lossless geometry compression, no simplification.`)
  const assetDirectory = join(root, `assets/cinema2/cinema2-crystalized-field-${pack}`)
  await mkdir(assetDirectory, { recursive: true })
  await writeFile(join(assetDirectory, 'asset.json'), JSON.stringify({ id: `cinema2-crystalized-field-${pack}`, kind: 'model', compression: 'meshopt', license: 'CC-BY-4.0',
    origin: 'All meshes from four owner-supplied crystal GLBs. Original files remain in the owner source directory. Rebuild with scripts/cinema2-assets/build-crystalized-field.mjs.',
    files: { high: `public/cinema2/models/crystalized-field-${pack}-high.glb`, low: `public/cinema2/models/crystalized-field-${pack}-low.glb` },
    attribution: attributions.join('\n') }, null, 2) + '\n')

}
