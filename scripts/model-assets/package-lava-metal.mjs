// Keep every baked channel lossless; the source .blend and review evidence stay outside runtime assets.
import fs from 'node:fs/promises'
import crypto from 'node:crypto'
import sharp from 'sharp'
const input = process.argv[2] ?? 'artifacts/lava-metal/baked'
const manifest = JSON.parse(await fs.readFile(`${input}/source-manifest.json`, 'utf8'))
manifest.runtimeMaps = []
for (const channel of ['', '-normal', '-roughness', '-emissive']) {
  const path = `public/model-textures/lava-metal${channel}.webp`
  const data = await sharp(`${input}/lava-metal${channel}.png`).webp({ lossless: true }).toBuffer()
  await fs.writeFile(path, data)
  manifest.runtimeMaps.push({ path, bytes: data.length, sha256: crypto.createHash('sha256').update(data).digest('hex') })
}
await fs.writeFile('assets/materials/lava-metal.json', JSON.stringify(manifest, null, 2) + '\n')
console.log(JSON.stringify({ runtimeBytes: manifest.runtimeMaps.reduce((sum, map) => sum + map.bytes, 0), maps: manifest.runtimeMaps.length }))
