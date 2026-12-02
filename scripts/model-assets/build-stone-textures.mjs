// Original, deterministic, seamless PBR stone textures. No external artwork or downloads.
// Run from the repository root: node scripts/model-assets/build-stone-textures.mjs
import sharp from 'sharp'
import { mkdir, stat } from 'node:fs/promises'

const size = 1024, output = 'public/model-textures'
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v))
const wrap = (n, period) => ((n % period) + period) % period
function hash(x, y, seed) {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ seed
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295
}
function noise(x, y, periodX, periodY, seed) {
  const ix = Math.floor(x), iy = Math.floor(y)
  let u = x - ix, v = y - iy
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v)
  const sample = (dx, dy) => hash(wrap(ix + dx, periodX), wrap(iy + dy, periodY), seed)
  return (sample(0, 0) * (1 - u) + sample(1, 0) * u) * (1 - v)
    + (sample(0, 1) * (1 - u) + sample(1, 1) * u) * v
}
function fbm(u, v, seed, x = 4, y = x, octaves = 5) {
  let value = 0, weight = 0, amplitude = 1
  for (let i = 0; i < octaves; i++) {
    value += noise(u * x, v * y, x, y, seed + i * 71) * amplitude
    weight += amplitude; amplitude *= 0.5; x *= 2; y *= 2
  }
  return value / weight
}
function grain(u, v) {
  const cells = 92, x = u * cells, y = v * cells, ix = Math.floor(x), iy = Math.floor(y)
  let nearest = Infinity, second = Infinity, mineral = 0
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const gx = wrap(ix + dx, cells), gy = wrap(iy + dy, cells)
    const px = ix + dx + hash(gx, gy, 81), py = iy + dy + hash(gx, gy, 137)
    const d = (x - px) ** 2 + (y - py) ** 2
    if (d < nearest) { second = nearest; nearest = d; mineral = hash(gx, gy, 743) }
    else if (d < second) second = d
  }
  return { mineral, edge: clamp((Math.sqrt(second) - Math.sqrt(nearest)) * 9) }
}

await mkdir(output, { recursive: true })
let total = 0
for (const id of ['slate', 'rough-granite']) {
  const heights = new Float32Array(size * size)
  const color = Buffer.alloc(size * size * 3), roughness = Buffer.alloc(size * size * 3)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, i = y * size + x
    const fine = fbm(u, v, 941, 64, 64, 3), broad = fbm(u, v, 23)
    let rgb, height, rough
    if (id === 'slate') {
      const warp = fbm(u, v, 127, 4, 8, 4)
      const layers = noise(u * 12, v * 48 + warp * 3, 12, 48, 343)
      const fracture = Math.pow(clamp(1 - Math.abs(layers - 0.5) * 16), 2)
      const ridge = Math.floor(layers * 7) / 7
      height = broad * 0.25 + ridge * 0.35 + fine * 0.13 - fracture * 0.11
      const tone = broad * 25 + layers * 17 + fine * 13 - fracture * 15
      rgb = [34 + tone * 0.86, 41 + tone * 0.94, 47 + tone]
      rough = 0.74 + fine * 0.22 - ridge * 0.08
    } else {
      const { mineral, edge } = grain(u + (broad - 0.5) * 0.025, v + (broad - 0.5) * 0.025)
      const dark = mineral < 0.23, quartz = mineral > 0.78
      const pit = Math.pow(clamp((0.34 - fine) * 5), 2)
      height = broad * 0.24 + fine * 0.24 + edge * 0.12 + mineral * 0.08 - pit * 0.25
      const tone = broad * 26 + fine * 22 - (1 - edge) * 20 - pit * 30
      rgb = dark ? [30 + tone, 33 + tone, 35 + tone]
        : quartz ? [164 + tone, 163 + tone, 156 + tone]
          : [116 + tone, 104 + tone, 94 + tone]
      rough = 0.77 + fine * 0.2 - (quartz ? 0.12 : 0)
    }
    heights[i] = height
    for (let c = 0; c < 3; c++) {
      color[i * 3 + c] = Math.round(clamp(rgb[c], 0, 255))
      roughness[i * 3 + c] = Math.round(clamp(rough) * 255)
    }
  }
  const normals = Buffer.alloc(size * size * 3)
  const h = (x, y) => heights[wrap(y, size) * size + wrap(x, size)]
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    // Image rows run downward; tangent-space +Y points upward (OpenGL/glTF convention).
    const nx = -(h(x + 1, y) - h(x - 1, y)) * 4.5
    const ny = (h(x, y + 1) - h(x, y - 1)) * 4.5
    const length = Math.hypot(nx, ny, 1), i = (y * size + x) * 3
    normals[i] = Math.round((nx / length * 0.5 + 0.5) * 255)
    normals[i + 1] = Math.round((ny / length * 0.5 + 0.5) * 255)
    normals[i + 2] = Math.round((1 / length * 0.5 + 0.5) * 255)
  }
  for (const [suffix, bytes] of [['', color], ['-normal', normals], ['-roughness', roughness]]) {
    const file = `${output}/${id}${suffix}.webp`
    await sharp(bytes, { raw: { width: size, height: size, channels: 3 } })
      .webp(suffix ? { lossless: true } : { quality: 94 }).toFile(file)
    const { size: byteCount } = await stat(file)
    total += byteCount
    console.log(`${file}: ${byteCount} bytes`)
  }
}
console.log(`Runtime stone textures: ${total} bytes`)
