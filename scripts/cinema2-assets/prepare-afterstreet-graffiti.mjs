// Owner-supplied CC BY 4.0 graffiti sculpture. All triangles kept and losslessly compressed, with no visible change to its surfaces:
// the emissive map is removed because the model's emissive factor is zero (it never shows), and PNG maps are re-stored as lossless WebP.
// One file serves every quality tier within its GPU budget.
// node scripts/cinema2-assets/prepare-afterstreet-graffiti.mjs /absolute/path/crux_3d_graffiti.glb
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { EXTTextureWebP } from '@gltf-transform/extensions'
import { prune, reorder } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
import { PropertyType } from '@gltf-transform/core'
import sharp from 'sharp'
import { readAsset } from './asset-tools/io.mjs'
import { optimizeAsset } from './asset-tools/optimize.mjs'

const input = process.argv[2]
if (!input) throw Error('Pass the supplied crux_3d_graffiti.glb path.')
const source = await readAsset(input), document = source.document
for (const material of document.getRoot().listMaterials()) {
  assert.deepEqual(material.getEmissiveFactor(), [0, 0, 0], 'the emissive map only drops when the factor hides it')
  material.setEmissiveTexture(null)
}
// Reordering vertices and triangles changes nothing drawn and compresses far better.
await MeshoptEncoder.ready
await document.transform(prune({ propertyTypes: [PropertyType.TEXTURE] }), reorder({ encoder: MeshoptEncoder, target: 'size' }))
for (const texture of document.getRoot().listTextures()) {
  if (texture.getMimeType() !== 'image/png') continue
  const webp = await sharp(Buffer.from(texture.getImage())).webp({ lossless: true, effort: 6 }).toBuffer()
  texture.setImage(new Uint8Array(webp)).setMimeType('image/webp')
  document.createExtension(EXTTextureWebP).setRequired(true)
}
const budgets = JSON.parse(await readFile('assets/cinema2/budgets.json', 'utf8'))
const [result] = await optimizeAsset(source, { tiers: ['high'], geometry: 'meshopt', textures: 'keep', simplify: false, maxTexture: { high: 1024 }, budgets })
if (!result.ok) throw Error(result.failures.join('\n'))
await mkdir('public/cinema2/models', { recursive: true })
await writeFile('public/cinema2/models/afterstreet-graffiti.glb', result.bytes)
const report = {
  sourceSha256: createHash('sha256').update(source.bytes).digest('hex'), runtimeSha256: createHash('sha256').update(result.bytes).digest('hex'),
  runtimeBytes: result.bytes.length, notes: result.notes,
}
await writeFile('assets/cinema2/cinema2-afterstreet-graffiti/preparation.json', JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report))
