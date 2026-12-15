// Preserve the supplied environment; convert baked-unlit behavior into selective physical illumination.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import sharp from 'sharp'
import { EXTMeshoptCompression } from '@gltf-transform/extensions'
import { prune } from '@gltf-transform/functions'
import { readAsset, writeGlb } from './asset-tools/io.mjs'
const input = process.argv[2]
if (!input) throw Error('Pass the supplied backrooms_vr.glb path.')
const sourceBytes = await readFile(input)
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const report = { losslessGeometryVerified: true, sourceSha256: hash(sourceBytes), sourceBytes: sourceBytes.length, sourceLocation: 'Downloads/backrooms_vr.glb', geometry: 'All original triangles, UVs and transforms preserved; partitioned by material, never simplified.', textures: 'High retains source dimensions and lossless decoded texels; medium 768px and low 512px device tiers.', files: [] }
for (const part of [0, 1]) {
 const id = `cinema2-backrooms-${part}`
 await mkdir(`assets/cinema2/${id}`, { recursive: true })
 for (const [tier, edge] of [['high', 1024], ['medium', 768], ['low', 512]]) {
  const { document: doc, io } = await readAsset(input)
  const root = doc.getRoot()
  for (const [index, mesh] of root.listMeshes().entries()) if (index % 2 !== part) {
   for (const node of root.listNodes()) if (node.getMesh() === mesh) node.dispose()
  }
  await doc.transform(prune())
  for (const material of root.listMaterials()) {
   material.setExtension('KHR_materials_unlit', null).setExtension('KHR_materials_emissive_strength', null)
   material.setEmissiveFactor([0, 0, 0]).setEmissiveTexture(null).setMetallicFactor(0).setRoughnessFactor(.94)
  }
  for (const texture of root.listTextures()) {
   const original = Buffer.from(texture.getImage())
   const image = sharp(original)
   const metadata = await image.metadata()
   if (tier !== 'high') image.resize({ width: edge, height: edge, fit: 'inside', withoutEnlargement: true })
   const encoded = await image.webp({ lossless: true, effort: 5 }).toBuffer()
   if (tier === 'high') {
    const before = await sharp(original).ensureAlpha().raw().toBuffer(), after = await sharp(encoded).ensureAlpha().raw().toBuffer()
    if (!before.equals(after)) throw Error('Lossless texture verification failed')
   }
   texture.setImage(encoded).setMimeType('image/webp')
   if (metadata.width > 1024 || metadata.height > 1024) throw Error('Unexpected source texture dimensions')
  }
  const geometry = geometrySignature(doc)
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
  const bytes = await writeGlb(doc), path = `public/cinema2/models/backrooms-${part}${tier === 'high' ? '' : `-${tier}`}.glb`
  verifyGeometry(geometry, geometrySignature(await io.readBinary(bytes)))
  await writeFile(path, bytes)
  report.files.push({ path, tier, bytes: bytes.length, sha256: hash(bytes) })
 }
 const file = tier => `public/cinema2/models/backrooms-${part}${tier === 'high' ? '' : `-${tier}`}.glb`
 await writeFile(`assets/cinema2/${id}/asset.json`, JSON.stringify({ id, kind: 'model', compression: 'meshopt', license: 'CC-BY-4.0', origin: 'User-supplied Backrooms VR. Prepared by scripts/cinema2-assets/prepare-backrooms.mjs; original retained in Downloads. Original geometry and high-tier texture texels preserved; unlit/emission removed for localized lighting; two material partitions fit existing per-asset budgets.', files: { high: file('high'), medium: file('medium'), low: file('low') }, attribution: 'Backrooms VR by carlcapu9 (https://sketchfab.com/carlcapu9), https://sketchfab.com/3d-models/backrooms-vr-d9b98eca8d064d0eafcd7f5484bb61ed, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), as declared in the supplied GLB. Modified by STAGELESS: physical materials, selective lighting, material partitions and lossless WebP encoding; medium/low texture tiers.' }, null, 2) + '\n')
}
await writeFile('assets/cinema2/cinema2-backrooms-0/preparation.json', JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report, null, 2))

// Meshopt may cyclically rotate triangle indices, while preserving orientation and every vertex attribute bit.
function geometrySignature(doc) {
 return doc.getRoot().listMeshes().flatMap(mesh => mesh.listPrimitives().map(p => ({
  indices: Array.from(p.getIndices().getArray()),
  attributes: p.listAttributes().map(a => { const v=a.getArray(); return Buffer.from(v.buffer,v.byteOffset,v.byteLength).slice() }),
 })))
}
function verifyGeometry(before, after) {
 if (before.length !== after.length) throw Error('Mesh topology changed')
 for (let i=0;i<before.length;i++) {
  const a=before[i], b=after[i]
  if (a.attributes.length !== b.attributes.length || !a.attributes.every((v,k)=>v.equals(b.attributes[k]))) throw Error('Vertex attributes changed')
  if (a.indices.length !== b.indices.length) throw Error('Triangle count changed')
  for(let k=0;k<a.indices.length;k+=3) if(![0,1,2].some(r=>[0,1,2].every(j=>a.indices[k+j]===b.indices[k+(j+r)%3]))) throw Error('An oriented triangle changed')
 }
}
