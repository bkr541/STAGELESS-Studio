// Prepares the supplied CC BY 4.0 "Abandoned Warehouse - Interior Scene" (Aurélien Martel, Sketchfab) for the 5AM preset.
// node scripts/cinema2-assets/prepare-5am-warehouse.mjs /absolute/path/abandoned_warehouse_-_interior_scene.glb
//
// What changes, and why (the original is never modified; a copy is kept in the git-ignored .asset-sources/5am/):
//  - KHR_materials_pbrSpecularGlossiness is converted to metal-roughness (the pinned three has no loader support for the extension).
//  - The floor's emissive map (baked light patches) is removed. 5AM's room must be dark until its own lighting elements are on.
//  - The room's 8 pendant lamps (70k triangles each), the gravel layer and the cables were 98% of the 993k triangles. They are
//    decimated; the building shell (walls, columns, roof, windows, doors) is untouched.
//  - Textures are capped at 1024 px (512 px for props that never read at this exposure) and stored as WebP.
//  - Geometry is Meshopt-compressed. One file serves every quality tier.
import { createHash } from 'node:crypto'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { EXTTextureWebP } from '@gltf-transform/extensions'
import { metalRough, prune, reorder, weld, listTextureSlots } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import sharp from 'sharp'
import { readAsset } from './asset-tools/io.mjs'
import { optimizeAsset } from './asset-tools/optimize.mjs'

const input = process.argv[2]
if (!input) throw Error('Pass the supplied abandoned_warehouse_-_interior_scene.glb path.')
const source = await readAsset(input)
const document = source.document
const root = document.getRoot()
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready])

// Keep the original out of the repository (owner decision: .asset-sources, ignored).
const sourceHash = createHash('sha256').update(source.bytes).digest('hex')
await mkdir('.asset-sources/5am', { recursive: true })
if (!existsSync('.asset-sources/5am/abandoned_warehouse_-_interior_scene.glb')) await copyFile(input, '.asset-sources/5am/abandoned_warehouse_-_interior_scene.glb')
await writeFile('.asset-sources/5am/SHA256.txt', `${sourceHash}  abandoned_warehouse_-_interior_scene.glb\nSource: https://sketchfab.com/3d-models/abandoned-warehouse-interior-scene-1d5285f2e0fd4211a27c8042496d5959 (CC BY 4.0, Aurélien Martel)\n`)

await document.transform(metalRough(), weld({ tolerance: 0.0001 }))
// The eleven gravel meshes share one name; the optimizer's fidelity check matches meshes by name.
const names = new Map()
for (const mesh of root.listMeshes()) {
  const n = names.get(mesh.getName()) ?? 0
  names.set(mesh.getName(), n + 1)
  if (n > 0) mesh.setName(`${mesh.getName()}.${n}`)
}

// The floor material carried an emissive map of baked light patches.
for (const material of root.listMaterials()) {
  if (material.getName() === 'material') { material.setEmissiveFactor([0, 0, 0]); material.setEmissiveTexture(null) }
}

// Decimate only what is heavy: pendant lamps, gravel, cables. Everything else stays exactly as authored.
// The heavy props are flat-shaded (every triangle owns its vertices), so they are first welded by position, simplified, and re-lit with smooth normals.
const buffer = root.listBuffers()[0]
const accessor = (type, array) => document.createAccessor().setType(type).setArray(array).setBuffer(buffer)
function decimate(primitive, targetTriangles) {
  const positions = primitive.getAttribute('POSITION').getArray(), uvs = primitive.getAttribute('TEXCOORD_0')?.getArray() ?? null
  const indices = primitive.getIndices().getArray()
  const keyOf = new Map(), unique = [], uniqueUv = []
  const welded = new Uint32Array(indices.length)
  for (let i = 0; i < indices.length; i++) {
    const v = indices[i], x = positions[v * 3], y = positions[v * 3 + 1], z = positions[v * 3 + 2]
    const key = `${Math.round(x * 1e5)},${Math.round(y * 1e5)},${Math.round(z * 1e5)}`
    let id = keyOf.get(key)
    if (id === undefined) { id = unique.length / 3; keyOf.set(key, id); unique.push(x, y, z); if (uvs) uniqueUv.push(uvs[v * 2], uvs[v * 2 + 1]) }
    welded[i] = id
  }
  const uniquePositions = Float32Array.from(unique)
  let next = welded, error = 0
  for (const tolerance of [0.02, 0.1, 0.4]) {
    ;[next, error] = MeshoptSimplifier.simplify(welded, uniquePositions, 3, targetTriangles * 3, tolerance, ['LockBorder'])
    if (next.length / 3 <= targetTriangles * 1.6) break
  }
  // Drop degenerate (zero-area) triangles and exact duplicates so the compressed file has the same triangle count as this document.
  const kept = [], seen = new Set()
  for (let t = 0; t < next.length; t += 3) {
    const a = next[t], b = next[t + 1], c = next[t + 2]
    if (a === b || b === c || a === c) continue
    const ux = uniquePositions[b * 3] - uniquePositions[a * 3], uy = uniquePositions[b * 3 + 1] - uniquePositions[a * 3 + 1], uz = uniquePositions[b * 3 + 2] - uniquePositions[a * 3 + 2]
    const vx = uniquePositions[c * 3] - uniquePositions[a * 3], vy = uniquePositions[c * 3 + 1] - uniquePositions[a * 3 + 1], vz = uniquePositions[c * 3 + 2] - uniquePositions[a * 3 + 2]
    if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 1e-10) continue
    const key = [a, b, c].sort((x, y) => x - y).join(',')
    if (seen.has(key)) continue
    seen.add(key); kept.push(a, b, c)
  }
  next = Uint32Array.from(kept)
  const remap = new Map(), outPositions = [], outUv = [], outIndices = new Uint32Array(next.length)
  for (let i = 0; i < next.length; i++) {
    const v = next[i]
    let id = remap.get(v)
    if (id === undefined) { id = outPositions.length / 3; remap.set(v, id); outPositions.push(uniquePositions[v * 3], uniquePositions[v * 3 + 1], uniquePositions[v * 3 + 2]); if (uvs) outUv.push(uniqueUv[v * 2], uniqueUv[v * 2 + 1]) }
    outIndices[i] = id
  }
  const normals = new Float32Array(outPositions.length)
  for (let t = 0; t < outIndices.length; t += 3) {
    const [a, b, c] = [outIndices[t] * 3, outIndices[t + 1] * 3, outIndices[t + 2] * 3]
    const e1 = [outPositions[b] - outPositions[a], outPositions[b + 1] - outPositions[a + 1], outPositions[b + 2] - outPositions[a + 2]]
    const e2 = [outPositions[c] - outPositions[a], outPositions[c + 1] - outPositions[a + 1], outPositions[c + 2] - outPositions[a + 2]]
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]
    for (const v of [a, b, c]) { normals[v] += n[0]; normals[v + 1] += n[1]; normals[v + 2] += n[2] }
  }
  for (let i = 0; i < normals.length; i += 3) { const l = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1; normals[i] /= l; normals[i + 1] /= l; normals[i + 2] /= l }
  for (const semantic of primitive.listSemantics()) primitive.setAttribute(semantic, null)
  primitive.setAttribute('POSITION', accessor('VEC3', Float32Array.from(outPositions))).setAttribute('NORMAL', accessor('VEC3', normals))
  if (uvs) primitive.setAttribute('TEXCOORD_0', accessor('VEC2', Float32Array.from(outUv)))
  primitive.setIndices(accessor('SCALAR', outPositions.length / 3 <= 65535 ? Uint16Array.from(outIndices) : outIndices))
  return { to: outIndices.length / 3, error }
}
const budgets = { lampe: 2600, 'lampe-interieure': 700, gravas: 2200, cable: 6000, 'cable.001': 6000, Material: 4500 }
const report = { decimated: [] }
for (const mesh of root.listMeshes()) {
  for (const primitive of mesh.listPrimitives()) {
    const name = primitive.getMaterial()?.getName() ?? '', indices = primitive.getIndices()
    const limit = budgets[name]
    if (!limit || !indices || indices.getCount() / 3 <= limit * 1.2) continue
    const from = indices.getCount() / 3
    report.decimated.push({ material: name, from, ...decimate(primitive, limit) })
  }
}

// metalRough() leaves KHR_materials_specular maps (20 more textures); the room does not use them.
for (const extension of root.listExtensionsUsed()) if (['KHR_materials_specular', 'KHR_materials_ior'].includes(extension.extensionName)) extension.dispose()

// Texture budget per quality tier (one decoded RGBA texture with mips is w*h*4*1.33 bytes; budgets are 80/48/32 MB for high/medium/low).
// The walls, floor and columns carry the room; the roof, glazing and doors are secondary; props never read at this exposure.
const HERO = /^(mur|material$|colonne|briques)/i
const SECONDARY = /^(poutre|toiture|fenetre|Material$|TexturesCom_Doors)/i
const EDGES = { high: [1024, 512, 256], medium: [512, 256, 128], low: [256, 128, 64] }
const usedBy = new Map()
for (const material of root.listMaterials()) {
  for (const texture of [material.getBaseColorTexture(), material.getMetallicRoughnessTexture(), material.getNormalTexture(), material.getOcclusionTexture(), material.getEmissiveTexture()]) {
    if (texture) usedBy.set(texture, [...(usedBy.get(texture) ?? []), material.getName()])
  }
}
const edgeFor = (texture, tier) => {
  const names = usedBy.get(texture) ?? []
  return names.some(n => HERO.test(n)) ? EDGES[tier][0] : names.some(n => SECONDARY.test(n)) ? EDGES[tier][1] : EDGES[tier][2]
}
const originals = new Map(root.listTextures().map(texture => [texture, new Uint8Array(texture.getImage())]))
const limits = JSON.parse(await readFile('assets/cinema2/budgets.json', 'utf8'))
const { writeGlb } = await import('./asset-tools/io.mjs')
await mkdir('public/cinema2/models', { recursive: true })
await mkdir('assets/cinema2/cinema2-5am-warehouse', { recursive: true })
const files = {}
for (const tier of ['high', 'medium', 'low']) {
  for (const texture of root.listTextures()) {
    const edge = edgeFor(texture, tier), image = Buffer.from(originals.get(texture))
    const slots = listTextureSlots(texture), color = slots.length > 0 && slots.every(slot => slot === 'baseColorTexture')
    const hasAlpha = (await sharp(image).metadata()).hasAlpha
    const buffer = await sharp(image).resize({ width: edge, height: edge, fit: 'inside', withoutEnlargement: true, kernel: 'lanczos3' })
      .webp({ quality: color ? 80 : 88, alphaQuality: hasAlpha ? 90 : 100 }).toBuffer()
    texture.setImage(new Uint8Array(buffer)).setMimeType('image/webp')
  }
  if (!root.listExtensionsUsed().some(extension => extension.extensionName === 'EXT_texture_webp')) document.createExtension(EXTTextureWebP).setRequired(true)
  // Drop the vertices the decimation orphaned and compact the vertex data.
  await document.transform(prune({ keepLeaves: true, keepExtras: true }), reorder({ encoder: MeshoptEncoder, target: 'size' }))
  // Round-trip the prepared document so the optimizer's fidelity check compares it with exactly what it is given.
  await writeFile('.asset-sources/5am/prepared.tmp.glb', await writeGlb(document))
  const prepared = await readAsset('.asset-sources/5am/prepared.tmp.glb')
  const [result] = await optimizeAsset(prepared, { tiers: ['high'], geometry: 'meshopt', textures: 'keep', simplify: false, maxTexture: { high: 1024 }, budgets: limits })
  if (!result.ok) throw Error(`${tier}: ${result.failures.join('\n')}`)
  const name = tier === 'high' ? 'five-am-warehouse.glb' : `five-am-warehouse-${tier}.glb`
  await writeFile(`public/cinema2/models/${name}`, result.bytes)
  files[tier] = { file: name, bytes: result.bytes.length, sha256: createHash('sha256').update(result.bytes).digest('hex'), textureGpuMB: +(result.inspection.textures.gpuBytes / 1048576).toFixed(1), triangles: result.inspection.triangles }
}
const summary = { sourceSha256: sourceHash, sourceBytes: source.bytes.length, sourceTriangles: 993366, decimated: report.decimated, files }
await writeFile('assets/cinema2/cinema2-5am-warehouse/preparation.json', JSON.stringify(summary, null, 2) + '\n')
console.log(JSON.stringify({ ...summary, decimated: report.decimated.length }))
