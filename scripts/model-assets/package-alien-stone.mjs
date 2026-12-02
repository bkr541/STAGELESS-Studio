// Keep every baked channel lossless; source .blend and review evidence stay outside runtime assets.
import fs from 'node:fs/promises'
import crypto from 'node:crypto'
import sharp from 'sharp'
const input = process.argv[2] ?? 'artifacts/alien-stone/baked'
const output = 'public/model-textures'
await fs.mkdir(output, { recursive: true })
const manifest = JSON.parse(await fs.readFile(`${input}/source-manifest.json`, 'utf8'))
manifest.runtimeMaps = []
for (const channel of ['', '-normal', '-roughness', '-emissive']) {
  const filename = `alien-stone${channel}.webp`
  const data = await sharp(`${input}/alien-stone${channel}.png`).webp({ lossless: true }).toBuffer()
  await fs.writeFile(`${output}/${filename}`, data)
  manifest.runtimeMaps.push({ path: `${output}/${filename}`, bytes: data.length, sha256: crypto.createHash('sha256').update(data).digest('hex') })
}
await fs.mkdir('assets/materials', { recursive: true })
await fs.writeFile('assets/materials/alien-stone.json', JSON.stringify(manifest, null, 2) + '\n')
console.log(JSON.stringify({ runtimeBytes: manifest.runtimeMaps.reduce((sum, map) => sum + map.bytes, 0), maps: manifest.runtimeMaps.length }))
