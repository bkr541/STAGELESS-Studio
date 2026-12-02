import fs from 'node:fs/promises'
import crypto from 'node:crypto'
import sharp from 'sharp'
const input = process.argv[2] ?? 'artifacts/ribbed-rock/baked'
await fs.mkdir('public/model-textures', { recursive: true })
const manifest = JSON.parse(await fs.readFile(`${input}/source-manifest.json`, 'utf8'))
manifest.runtimeMaps = []
for (const suffix of ['', '-normal', '-roughness', '-height']) {
  const name = `gray-diagonal-ribbed-rock${suffix}.webp`, path = `public/model-textures/${name}`
  const data = await sharp(`${input}/${name.replace('.webp', '.png')}`).webp({ lossless: true }).toBuffer()
  await fs.writeFile(path, data)
  manifest.runtimeMaps.push({ path, bytes: data.length, sha256: crypto.createHash('sha256').update(data).digest('hex') })
}
await fs.mkdir('assets/materials', { recursive: true })
await fs.writeFile('assets/materials/gray-diagonal-ribbed-rock.json', JSON.stringify(manifest, null, 2) + '\n')
console.log(manifest.runtimeMaps.reduce((n, map) => n + map.bytes, 0), 'runtime bytes')
