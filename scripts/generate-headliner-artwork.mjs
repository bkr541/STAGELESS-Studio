/* global window */
// Regenerates every Headliner scene thumbnail: public/preset-artwork/<preset-id>.webp (480x270).
//   npm run artwork:headliner                  render and write all 22
//   npm run artwork:headliner -- --sheet       also write artifacts/headliner-artwork/contact-sheet.png (ignored folder)
//   npm run artwork:headliner -- --check       render twice and fail unless both runs are pixel-identical
//   npm run artwork:headliner -- aura x-ray    only those presets
// The artwork is drawn by scripts/headliner-artwork/headliner-artwork.mjs (Canvas 2D, seeded, no external images).
// No dev server, camera or app code is used; scripts/generate-preset-artwork.mjs deliberately skips Headliner.
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import sharp from 'sharp'

const sourceUrl = new URL('./headliner-artwork/headliner-artwork.mjs', import.meta.url)
const output = new URL('../public/preset-artwork/', import.meta.url)
const sheetDir = new URL('../artifacts/headliner-artwork/', import.meta.url)
const args = process.argv.slice(2)
const flags = new Set(args.filter(arg => arg.startsWith('--')))
const requested = new Set(args.filter(arg => !arg.startsWith('--')))
const WIDTH = 480; const HEIGHT = 270; const SCALE = 2

const source = (await readFile(sourceUrl, 'utf8')).replace(/^export /gm, '')
const { HEADLINER_ARTWORK_IDS } = await import(sourceUrl.href)
const ids = HEADLINER_ARTWORK_IDS.filter(id => !requested.size || requested.has(id))
for (const id of requested) if (!HEADLINER_ARTWORK_IDS.includes(id)) throw new Error(`Unknown Headliner preset "${id}"`)

const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 })
  await page.setContent('<!doctype html><html><body style="margin:0"></body></html>')
  await page.addScriptTag({ content: `${source}\nwindow.__render = id => { const c = document.createElement('canvas'); c.width = ${WIDTH * SCALE}; c.height = ${HEIGHT * SCALE}; const g = c.getContext('2d'); g.setTransform(${SCALE}, 0, 0, ${SCALE}, 0, 0); drawHeadlinerArtwork(id, g); return c.toDataURL('image/png').split(',')[1] }` })
  const render = async id => {
    const png = Buffer.from(await page.evaluate(name => window.__render(name), id), 'base64')
    return sharp(png).resize(WIDTH, HEIGHT, { kernel: 'lanczos3' }).png().toBuffer()
  }
  const rendered = new Map()
  for (const id of ids) rendered.set(id, await render(id))
  if (flags.has('--check')) {
    for (const id of ids) {
      const again = await render(id)
      const a = createHash('sha256').update(rendered.get(id)).digest('hex'); const b = createHash('sha256').update(again).digest('hex')
      if (a !== b) { console.error(`${id}: two renders differ`); process.exitCode = 1 }
    }
    if (!process.exitCode) console.log(`Deterministic: ${ids.length} presets rendered twice, identical.`)
  }
  await mkdir(output, { recursive: true })
  for (const id of ids) {
    const webp = await sharp(rendered.get(id)).webp({ quality: 84, effort: 6 }).toBuffer()
    await writeFile(new URL(`${encodeURIComponent(id)}.webp`, output), webp)
    console.log(`headliner: ${id} ${webp.length} bytes`)
  }
  if (flags.has('--sheet')) {
    await mkdir(sheetDir, { recursive: true })
    const gap = 8; const columns = 2; const rows = Math.ceil(ids.length / columns)
    const sheet = sharp({ create: { width: columns * WIDTH + (columns + 1) * gap, height: rows * HEIGHT + (rows + 1) * gap, channels: 3, background: '#101315' } })
    const tiles = []
    for (const [index, id] of ids.entries()) tiles.push({ input: await sharp(await readFile(new URL(`${encodeURIComponent(id)}.webp`, output))).png().toBuffer(), left: gap + (index % columns) * (WIDTH + gap), top: gap + Math.floor(index / columns) * (HEIGHT + gap) })
    await sheet.composite(tiles).png().toFile(fileURLToPath(new URL('contact-sheet.png', sheetDir)))
    console.log('Contact sheet: artifacts/headliner-artwork/contact-sheet.png')
  }
} finally { await browser.close() }
