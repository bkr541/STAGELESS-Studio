// Owner-supplied CC BY 4.0 neon signs for the AFTERSTREET alley. Each is baked into one orientation and size (front +Z, centred, one unit
// tall), only its colour and glow maps are kept, resized for how large a sign appears on screen, and it is Meshopt-compressed. From the
// motel file one of the three variants is used, with its ground pole cut short so it can hang on a wall.
// node scripts/cinema2-assets/prepare-afterstreet-signs.mjs /absolute/path/to/the/signs/folder
import { writeFile, mkdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { getBounds } from '@gltf-transform/core'
import { EXTMeshoptCompression, EXTTextureWebP } from '@gltf-transform/extensions'
import { prune, reorder, quantize } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
import sharp from 'sharp'
import { readAsset, writeGlb } from './asset-tools/io.mjs'

const folder = process.argv[2]
if (!folder) throw Error('Pass the folder holding the supplied sign .glb files.')

/** `turn` faces the sign along +Z; `mesh` keeps one node of the file; `cut` is the share of its height, from the top, that is kept. */
const SIGNS = [
  { id: 'japanese', file: 'japanese_neon_street_sign.glb', turn: 0,
    title: 'Japanese Neon Street Sign', author: 'Jackmcm', url: 'https://sketchfab.com/3d-models/japanese-neon-street-sign-c91524e74c8c463ca3ddf71bc73911db' },
  { id: 'chilli', file: 'neon_sign.glb', turn: 0,
    title: 'Neon Sign', author: 'NikiYani', url: 'https://sketchfab.com/3d-models/neon-sign-b45ac0a6e8e54932a205aa9d3793db3e' },
  { id: 'club', file: 'night_club_sign.glb', turn: 0, smallParts: true,
    title: 'Night club sign', author: 'Mantas Stankaitis', url: 'https://sketchfab.com/3d-models/night-club-sign-d4d6df348cac47018ce3482464947259' },
  { id: 'motel', file: 'neon_sign_motel_in_3_types.glb', turn: -Math.PI / 2, mesh: 'Object_6', cut: 0.745,
    title: 'Neon sign "Motel" in 3 types', author: 'Black vizual', url: 'https://sketchfab.com/3d-models/neon-sign-motel-in-3-types-794708f56b4e454caec677701781bca0' },
]
/** Longest texture edge per tier: the glow carries the lettering, so it is kept at twice the colour map. */
const TIERS = { high: { glow: 512, color: 256 }, low: { glow: 256, color: 128 } }

const transformPoint = (m, x, y, z, w) => [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w]

async function prepare(sign, tier) {
  const source = await readAsset(path.join(folder, sign.file)), document = source.document, root = document.getRoot()
  const scene = root.getDefaultScene() ?? root.listScenes()[0]
  // Lift the wanted meshes out of their hierarchy, with positions and normals already in world space, turned to face +Z.
  const placed = root.listNodes().filter(node => node.getMesh() && (!sign.mesh || node.getName() === sign.mesh))
    .map(node => ({ node, matrix: node.getWorldMatrix() }))
  const cos = Math.cos(sign.turn), sin = Math.sin(sign.turn)
  const turned = ([x, y, z]) => [x * cos + z * sin, y, -x * sin + z * cos]
  const flat = document.createNode(`sign-${sign.id}`)
  const parts = []
  for (const { node, matrix } of placed) {
    for (const primitive of node.getMesh().listPrimitives()) {
      const position = primitive.getAttribute('POSITION'), normal = primitive.getAttribute('NORMAL')
      const points = new Float32Array(position.getCount() * 3), normals = new Float32Array(position.getCount() * 3)
      for (let i = 0; i < position.getCount(); i++) {
        points.set(turned(transformPoint(matrix, ...position.getElement(i, []), 1)), i * 3)
        if (normal) {
          const n = turned(transformPoint(matrix, ...normal.getElement(i, []), 0)), length = Math.hypot(...n) || 1
          normals.set(n.map(v => v / length), i * 3)
        }
      }
      const copy = primitive.clone()
      copy.setAttribute('POSITION', document.createAccessor().setType('VEC3').setArray(points).setBuffer(root.listBuffers()[0]))
      if (normal) copy.setAttribute('NORMAL', document.createAccessor().setType('VEC3').setArray(normals).setBuffer(root.listBuffers()[0]))
      copy.setAttribute('TANGENT', null)
      parts.push({ primitive: copy, points })
    }
  }
  for (const node of root.listNodes()) if (node !== flat) node.dispose()

  const bounds = () => {
    const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity]
    for (const { points } of parts) for (let i = 0; i < points.length; i++) { low[i % 3] = Math.min(low[i % 3], points[i]); high[i % 3] = Math.max(high[i % 3], points[i]) }
    return { low, high }
  }
  if (sign.cut) {
    const { low, high } = bounds(), floor = high[1] - (high[1] - low[1]) * sign.cut
    for (const { points } of parts) for (let i = 1; i < points.length; i += 3) points[i] = Math.max(points[i], floor)
  }
  const { low, high } = bounds(), height = high[1] - low[1]
  const mesh = document.createMesh(`sign-${sign.id}`)
  for (const { primitive, points } of parts) {
    for (let i = 0; i < points.length; i++) points[i] = (points[i] - (low[i % 3] + high[i % 3]) / 2) / height
    primitive.getAttribute('POSITION').setArray(points)
    mesh.addPrimitive(primitive)
  }
  flat.setMesh(mesh); scene.addChild(flat)

  // Glow and colour only: the sign is lit by its own tubes, so the other maps do not show at this distance.
  for (const material of root.listMaterials()) {
    material.setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null)
    material.setRoughnessFactor(0.55).setMetallicFactor(0.15)
    for (const extension of material.listExtensions()) if (extension.extensionName !== 'KHR_materials_emissive_strength') material.setExtension(extension.extensionName, null)
  }
  await MeshoptEncoder.ready
  await document.transform(prune(), reorder({ encoder: MeshoptEncoder, target: 'size' }), quantize({ quantizeTexcoord: 14 }))
  document.createExtension(EXTTextureWebP).setRequired(true)
  document.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
  for (const texture of root.listTextures()) {
    const glow = root.listMaterials().some(material => material.getEmissiveTexture() === texture)
    let size = TIERS[tier][glow ? 'glow' : 'color']
    // The club sign is many small letters, each with its own maps: its letters need far less than its board and legs.
    if (sign.smallParts) {
      const users = root.listMeshes().flatMap(m => m.listPrimitives()).filter(p => [p.getMaterial()?.getBaseColorTexture(), p.getMaterial()?.getEmissiveTexture()].includes(texture))
      const extent = Math.max(0, ...users.map(p => { const a = p.getAttribute('POSITION'), min = a.getMinNormalized([]), max = a.getMaxNormalized([]); return Math.max(max[0] - min[0], max[1] - min[1]) }))
      size = TIERS[tier].color / (extent < 0.2 ? 2 : 1)
    }
    const image = await sharp(Buffer.from(texture.getImage())).resize(size, size, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 86, alphaQuality: 92 }).toBuffer()
    texture.setImage(new Uint8Array(image)).setMimeType('image/webp')
  }
  return { bytes: await writeGlb(document), sourceSha256: createHash('sha256').update(source.bytes).digest('hex'), bounds: getBounds(scene) }
}

await mkdir('public/cinema2/models', { recursive: true })
for (const sign of SIGNS) {
  const id = `cinema2-afterstreet-sign-${sign.id}`, files = {}, report = {}
  for (const tier of Object.keys(TIERS)) {
    const result = await prepare(sign, tier)
    files[tier] = `public/cinema2/models/afterstreet-sign-${sign.id}${tier === 'high' ? '' : `-${tier}`}.glb`
    await writeFile(files[tier], result.bytes)
    report.sourceSha256 = result.sourceSha256
    report[tier] = { runtimeSha256: createHash('sha256').update(result.bytes).digest('hex'), runtimeBytes: result.bytes.length }
  }
  files.medium = files.low
  await mkdir(`assets/cinema2/${id}`, { recursive: true })
  await writeFile(`assets/cinema2/${id}/asset.json`, JSON.stringify({
    id, kind: 'model', compression: 'meshopt', license: 'CC-BY-4.0',
    origin: `User-supplied Downloads/signs/${sign.file}, prepared by scripts/cinema2-assets/prepare-afterstreet-signs.mjs. Source and runtime hashes in preparation.json.`,
    files: { high: files.high, medium: files.medium, low: files.low },
    attribution: `${sign.title} by ${sign.author}, ${sign.url}, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Modified by STAGELESS: reoriented and rescaled, textures reduced, geometry recompressed${sign.mesh ? ', one variant used with its pole shortened' : ''}, and relit in the AFTERSTREET scene.`,
  }, null, 2) + '\n')
  await writeFile(`assets/cinema2/${id}/preparation.json`, JSON.stringify(report, null, 2) + '\n')
  console.log(id, report.high.runtimeBytes, report.low.runtimeBytes)
}
