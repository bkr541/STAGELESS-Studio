/**
 * Builds RAWR's runtime assets from the owner-supplied downloads (CC BY 4.0, see the asset records):
 * node scripts/cinema2-assets/prepare-rawr.mjs <folder with the RAWR_*.glb files>
 *
 * - T-Rex: spec-gloss converted to metal-rough, only base color and normal kept, unused UV sets dropped, animation resampled.
 * - Banyan: bark decimated (the leaf cards are kept), 4,008 meshes joined into one per material.
 * - Foliage: the plant and ground textures on named carrier planes; the scene builds its own ferns, grass, canopy and floor from them.
 */
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join as joinPath } from 'node:path'
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions'
import { dedup, flatten, join, meshopt, metalRough, prune, resample, simplifyPrimitive, textureCompress, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import sharp from 'sharp'

const source = process.argv[2]
if (!source) throw new Error('Usage: node scripts/cinema2-assets/prepare-rawr.mjs <source folder>')
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const MODELS = 'public/cinema2/models'
const names = ['RAWR_TREX', 'RAWR_jungle_1', 'RAWR_surface', 'RAWR_Jungle_Assets']
const sha = async path => createHash('sha256').update(await readFile(path)).digest('hex')
const inputs = Object.fromEntries(await Promise.all(names.map(async name => [name, joinPath(source, `${name}.glb`)])))

const webp = (slots, max, quality = 82) => textureCompress({ encoder: sharp, targetFormat: 'webp', quality, slots, resize: [max, max] })
const strip = (doc, keep = []) => {
  for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
    for (const semantic of ['TANGENT', 'TEXCOORD_1', 'TEXCOORD_2', 'TEXCOORD_3', 'TEXCOORD_4']) if (!keep.includes(semantic)) prim.setAttribute(semantic, null)
  }
  for (const material of doc.getRoot().listMaterials()) {
    material.setMetallicRoughnessTexture(null).setOcclusionTexture(null).setMetallicFactor(0)
    material.setExtension('KHR_materials_specular', null).setExtension('KHR_materials_ior', null)
  }
}

async function trex(file, baseSize, normalSize) {
  const doc = await io.read(inputs.RAWR_TREX)
  await doc.transform(metalRough())
  strip(doc)
  for (const material of doc.getRoot().listMaterials()) material.setRoughnessFactor(0.7).setEmissiveTexture(null).setEmissiveFactor([0, 0, 0])
  await doc.transform(dedup(), resample(), weld(), prune(), webp(/^baseColor/, baseSize, 86), webp(/^normal/, normalSize, 88), meshopt({ encoder: MeshoptEncoder }))
  await io.write(file, doc)
}

async function banyan(file) {
  const doc = await io.read(inputs.RAWR_jungle_1)
  strip(doc)
  await doc.transform(weld())
  for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
    // Only the trunk and branches are dense; the leaf cards are two triangles each.
    if (prim.getMaterial()?.getName() === 'Material_0') simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: 0.09, error: 0.02 })
  }
  await doc.transform(dedup(), flatten(), join(), weld(), prune(), webp(/.*/, 512), meshopt({ encoder: MeshoptEncoder }))
  await io.write(file, doc)
}

async function foliage(file, groundSize, plantSize) {
  const surface = await io.read(inputs.RAWR_surface), kit = await io.read(inputs.RAWR_Jungle_Assets)
  const kitTextures = kit.getRoot().listTextures()
  const doc = new Document()
  doc.createExtension(EXTTextureWebP).setRequired(true)
  const buffer = doc.createBuffer(), scene = doc.createScene('foliage')
  const accessor = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer)
  const position = accessor('VEC3', new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]))
  const uv = accessor('VEC2', new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]))
  const index = accessor('SCALAR', new Uint16Array([0, 1, 2, 0, 2, 3]))
  const carriers = [
    ['ground', surface.getRoot().listTextures()[0], groundSize],
    // Kit texture order: grass blades 1, fern fronds 3, seeding grass 6, oak sprigs 9.
    ['grass', kitTextures[1], plantSize], ['fern', kitTextures[3], plantSize], ['seed', kitTextures[6], plantSize], ['oak', kitTextures[9], plantSize],
  ]
  for (const [name, sourceTexture, size] of carriers) {
    const image = await sharp(Buffer.from(sourceTexture.getImage())).resize(size, size, { fit: 'inside' }).webp({ quality: 84, alphaQuality: 90 }).toBuffer()
    const texture = doc.createTexture(name).setImage(new Uint8Array(image)).setMimeType('image/webp')
    const material = doc.createMaterial(name).setBaseColorTexture(texture).setMetallicFactor(0).setRoughnessFactor(0.9).setDoubleSided(true)
    if (name !== 'ground') material.setAlphaMode('MASK').setAlphaCutoff(0.4)
    const prim = doc.createPrimitive().setAttribute('POSITION', position).setAttribute('TEXCOORD_0', uv).setIndices(index).setMaterial(material)
    scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)))
  }
  await io.write(file, doc)
}

await mkdir(MODELS, { recursive: true })
const outputs = {
  trex: `${MODELS}/rawr-trex.glb`, trexLow: `${MODELS}/rawr-trex-low.glb`, banyan: `${MODELS}/rawr-banyan.glb`,
  foliage: `${MODELS}/rawr-foliage.glb`, foliageLow: `${MODELS}/rawr-foliage-low.glb`,
}
await trex(outputs.trex, 1024, 1024)
await trex(outputs.trexLow, 512, 256)
await banyan(outputs.banyan)
await foliage(outputs.foliage, 1024, 512)
await foliage(outputs.foliageLow, 512, 256)

const CC = 'CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)'
const record = async (id, compression, origin, attribution, files) => {
  await mkdir(`assets/cinema2/${id}`, { recursive: true })
  await writeFile(`assets/cinema2/${id}/asset.json`, `${JSON.stringify({ id, kind: 'model', compression, license: 'CC-BY-4.0', origin, attribution, files }, null, 2)}\n`)
}
await record('cinema2-rawr-trex', 'meshopt',
  'Owner-supplied RAWR_TREX.glb (Sketchfab). Prepared by scripts/cinema2-assets/prepare-rawr.mjs: materials converted to metal-rough, textures resized to WebP, animation resampled, compressed.',
  `Animated T-Rex Dinosaur Biting Attack Loop by LasquetiSpice (https://sketchfab.com/LasquetiSpice), https://sketchfab.com/3d-models/animated-t-rex-dinosaur-biting-attack-loop-5bbcadb7d9274843abb5ada35767dba1, ${CC}. Modified by STAGELESS: materials converted, textures resized, data compressed, posed and animated by the RAWR scene.`,
  { high: outputs.trex, low: outputs.trexLow })
await record('cinema2-rawr-banyan', 'meshopt',
  'Owner-supplied RAWR_jungle_1.glb (Sketchfab). Prepared by scripts/cinema2-assets/prepare-rawr.mjs: trunk decimated, meshes joined per material, textures resized to WebP, compressed.',
  `Big banyan tree 3d model free by iGauravRajput (https://sketchfab.com/iGauravRajput), https://sketchfab.com/3d-models/big-banyan-tree-3d-model-free-730023dc312a45668e0734bf6c66c265, ${CC}. Modified by STAGELESS: decimated, merged, textures resized, instanced by the RAWR scene.`,
  { high: outputs.banyan })
await record('cinema2-rawr-foliage', 'none',
  'Textures taken from the owner-supplied RAWR_surface.glb and RAWR_Jungle_Assets.glb (Sketchfab) by scripts/cinema2-assets/prepare-rawr.mjs, on named carrier planes.',
  `Jungle Ground with Water 3d model free by iGauravRajput (https://sketchfab.com/iGauravRajput), https://sketchfab.com/3d-models/jungle-ground-with-water-3d-model-free-3781a00ddb6146ceb51144d00349a240, ${CC}; organics assets by Kat_Cheese (https://sketchfab.com/Kat_Cheese), https://sketchfab.com/3d-models/organics-assets-6ea6e28ae7a94ef48893c27ffa656726, ${CC}. Modified by STAGELESS: textures only, resized, applied to the RAWR scene's own geometry.`,
  { high: outputs.foliage, low: outputs.foliageLow })

const preparation = { sources: Object.fromEntries(await Promise.all(names.map(async name => [`${name}.glb`, await sha(inputs[name])]))), outputs: {} }
for (const path of Object.values(outputs)) preparation.outputs[path] = { bytes: (await readFile(path)).length, sha256: await sha(path) }
await writeFile('assets/cinema2/cinema2-rawr-trex/preparation.json', `${JSON.stringify(preparation, null, 2)}\n`)
console.log(preparation.outputs)
