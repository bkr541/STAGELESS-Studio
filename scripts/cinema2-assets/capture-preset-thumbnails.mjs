import { access, copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { resolve, join } from 'node:path'
import { chromium } from '@playwright/test'
import sharp from 'sharp'

// An explicit thumbnail refresh, not SYS/VIS renderer-release approval. Originals
// and full-resolution candidates stay in ignored evidence until reviewed.
const baseUrl = process.env.DRMVYZ_ARTWORK_BASE_URL ?? 'http://127.0.0.1:5173'
const output = resolve('artifacts/cinema2-thumbnail-refresh')
const candidate = join(output, 'candidates'), originals = join(output, 'originals')
await Promise.all([mkdir(candidate, { recursive: true }), mkdir(originals, { recursive: true })])
const requested = process.argv.find(arg => arg.startsWith('--preset='))?.slice(9).split(',')
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const browser = await chromium.launch({ headless: true, args: ['--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] })
const reports = [], failures = []
async function open() {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } })
  await page.route('**/cinema2-thumbnail-capture', route => route.fulfill({ contentType: 'text/html', body: '<html><body style="margin:0"></body></html>' }))
  await page.goto(`${baseUrl}/cinema2-thumbnail-capture`)
  await page.evaluate(async () => {
    const { default: refresh } = await import('/@react-refresh')
    refresh.injectIntoGlobalHook(globalThis)
    globalThis.$RefreshReg$ = () => {}
    globalThis.$RefreshSig$ = () => type => type
    globalThis.__vite_plugin_react_preamble_installed__ = true
  })
  return page
}
try {
  const listing = await open()
  const catalog = await listing.evaluate(async () => {
    const { cinema2NativePresetRegistry } = await import('/src/components/vyzualz/cinema2/index.ts')
    return cinema2NativePresetRegistry.list().filter(p => !p.metadata.tags?.includes('internal')).map(p => ({ id: p.id, name: p.metadata.name }))
  })
  await listing.close()
  if (requested?.some(id => !catalog.some(p => p.id === id))) throw Error('Unknown requested Cinema 2.0 preset')
  await writeFile(join(output, 'expected.json'), JSON.stringify(catalog, null, 2) + '\n')
  const selected = catalog.filter(p => !requested || requested.includes(p.id))
  console.log(`Capturing ${selected.length}/${catalog.length} presets at the drop marker, with authored settings.`)
  for (const [index, preset] of selected.entries()) {
    const filename = `${encodeURIComponent(preset.id)}.webp`
    const page = await open(), errors = []
    page.on('pageerror', error => errors.push(error.message))
    try {
      const oldPath = join('public/preset-artwork', filename), backup = join(originals, filename)
      try {
        await access(backup)
      } catch {
        try { await copyFile(oldPath, backup); if (sha(await readFile(oldPath)) !== sha(await readFile(backup))) throw Error('Original preservation verification failed') }
        catch (error) { if (error.code !== 'ENOENT') throw error }
      }
      const result = await page.evaluate(async id => {
        const { captureCinema2PeakArtwork } = await import('/src/components/vyzualz/react/captureCinema2PresetArtwork.ts')
        return captureCinema2PeakArtwork(id)
      }, preset.id)
      if (errors.length) throw Error(errors.join('\n'))
      const { png, ...evidence } = result
      const source = Buffer.from(png.split(',')[1], 'base64')
      const image = await sharp(source).resize(480, 270, { kernel: 'lanczos3' }).webp({ quality: 86, effort: 6 }).toBuffer()
      if (image.length > 64 * 1024) throw Error(`Thumbnail exceeds the 64 KiB budget: ${image.length}`)
      const metadata = await sharp(image).metadata()
      if (metadata.format !== 'webp' || metadata.width !== 480 || metadata.height !== 270) throw Error('Invalid thumbnail encoding')
      await writeFile(join(candidate, filename), image)
      await writeFile(join('public/preset-artwork', filename), image)
      await writeFile(join(candidate, `${preset.id}.png`), source)
      const report = { ...evidence, bytes: image.length, sha256: sha(image), sourceSha256: sha(source), errors }
      await writeFile(join(candidate, `${preset.id}.json`), JSON.stringify(report, null, 2) + '\n')
      reports.push(report)
      console.log(`[${index + 1}/${selected.length}] ${preset.name}: ${(image.length / 1024).toFixed(1)} KiB; drop frame ${result.best.frame}`)
    } catch (error) {
      failures.push({ id: preset.id, error: String(error) })
      console.error(`FAILED ${preset.name}: ${error}`)
    } finally { await page.close() }
    await writeFile(join(output, 'latest-run.json'), JSON.stringify({ expected: catalog.length, selected: selected.length, reports, failures }, null, 2) + '\n')
  }
  // Build review sheets from every available candidate, including successful
  // earlier captures when a failed subset is rerun.
  const available = []
  for (const preset of catalog) {
    try { await access(join(candidate, `${preset.id}.webp`)); available.push(preset) } catch { /* Report missing entries below. */ }
  }
  for (let offset = 0; offset < available.length; offset += 30) {
    const group = available.slice(offset, offset + 30)
    const tiles = await Promise.all(group.map(async (p, i) => {
      const escaped = p.name.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
      const label = Buffer.from(`<svg width="240" height="28"><rect width="240" height="28" fill="#111820"/><text x="8" y="18" fill="white" font-size="12" font-family="sans-serif">${escaped}</text></svg>`)
      const thumb = await sharp(join(candidate, `${p.id}.webp`)).resize(240, 135).extend({ bottom: 28, background: '#111820' }).composite([{ input: label, left: 0, top: 135 }]).png().toBuffer()
      return { input: thumb, left: i % 6 * 240, top: Math.floor(i / 6) * 163 }
    }))
    await sharp({ create: { width: 1440, height: Math.ceil(group.length / 6) * 163, channels: 3, background: '#111820' } }).composite(tiles).png().toFile(join(output, `contact-sheet-${offset / 30 + 1}.png`))
  }
  const summary = { expected: catalog.length, captured: available.length, missing: catalog.filter(p => !available.includes(p)).map(p => p.id), failures,
    totalBytes: (await Promise.all(available.map(async p => (await readFile(join(candidate, `${p.id}.webp`))).length))).reduce((a, b) => a + b, 0) }
  await writeFile(join(output, 'summary.json'), JSON.stringify(summary, null, 2) + '\n')
  console.log(JSON.stringify(summary))
  if (failures.length) process.exitCode = 1
} finally { await browser.close() }
