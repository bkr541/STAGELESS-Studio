/** Embed the Blender-baked view-color LUT using a standard glTF texture dependency. */
import fs from 'node:fs'
import path from 'node:path'
const directory = process.argv[2]
if (!directory) throw new Error('Usage: node scripts/cinema2-assets/package-fake-diamond.mjs <evaluation-directory>')
const source = fs.readFileSync(path.join(directory, 'evaluation-base.glb'))
const length = source.readUInt32LE(12), json = JSON.parse(source.subarray(20, 20 + length))
const binary = source.subarray(28 + length, 28 + length + source.readUInt32LE(20 + length))
const lut = fs.readFileSync(path.join(directory, 'sheen-lut.png'))
const offset = (binary.length + 3) & ~3
json.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: lut.length })
json.images ??= []; json.textures ??= []; json.samplers ??= []
json.images.push({ name: 'Source reflection-noise RGB divided by 2', bufferView: json.bufferViews.length - 1, mimeType: 'image/png' })
json.samplers.push({ magFilter: 9729, minFilter: 9729, wrapS: 33071, wrapT: 33071 })
json.textures.push({ source: json.images.length - 1, sampler: json.samplers.length - 1 })
json.extensionsUsed = [...new Set([...(json.extensionsUsed ?? []), 'KHR_materials_sheen', 'KHR_materials_ior'])]
for (const material of json.materials) {
  material.extras = { ...material.extras, cinema2MaterialProfile: 'procedural-fake-diamond-v1' }
  material.extensions ??= {}
  material.extensions.KHR_materials_sheen = { sheenColorFactor: [1, 1, 1], sheenRoughnessFactor: .5, sheenColorTexture: { index: json.textures.length - 1 } }
  material.extensions.KHR_materials_ior = { ior: 1.5 }
}
const data = Buffer.alloc((offset + lut.length + 3) & ~3)
binary.copy(data); lut.copy(data, offset); json.buffers[0].byteLength = data.length
const encoded = Buffer.from(JSON.stringify(json)), metadata = Buffer.alloc((encoded.length + 3) & ~3, 32)
encoded.copy(metadata)
const result = Buffer.alloc(28 + metadata.length + data.length)
result.writeUInt32LE(0x46546c67, 0); result.writeUInt32LE(2, 4); result.writeUInt32LE(result.length, 8)
result.writeUInt32LE(metadata.length, 12); result.writeUInt32LE(0x4e4f534a, 16); metadata.copy(result, 20)
result.writeUInt32LE(data.length, 20 + metadata.length); result.writeUInt32LE(0x004e4942, 24 + metadata.length); data.copy(result, 28 + metadata.length)
fs.writeFileSync(path.join(directory, 'DVYDRM Logo Procedural Fake Diamond.glb'), result)
console.log(JSON.stringify({ bytes: result.length, materials: json.materials.length, images: json.images.length }))
