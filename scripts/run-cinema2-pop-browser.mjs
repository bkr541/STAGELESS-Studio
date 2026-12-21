/* global window */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import sharp from 'sharp'

const output = 'artifacts/pop'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: true, args: ['--use-angle=metal'] })
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  const api = (method, value) => page.evaluate(([m, v]) => window.popReview[m](v), [method, value])
  const set = (name, value) => page.evaluate(([n, v]) => window.popReview.set(n, v), [name, value])
  const inspect = async () => (await api('snapshot')).modules.modules[0].inspection
  const png = async () => Buffer.from((await api('capture')).split(',')[1], 'base64')
  const capture = async name => { const data = await png(); await writeFile(`${output}/${name}.png`, data); return data }
  await page.goto(`${process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:5189'}/src/test/browser/cinema2-pop.html`)
  await page.waitForFunction(() => window.popReview, {}, { timeout: 90000 })
  for (let i = 0; ; i++) {
    if ((await inspect()).renderReady) break
    if (i > 200) throw Error(JSON.stringify(await api('snapshot')))
    await api('draw'); await page.waitForTimeout(50)
  }
  await set('camera-movement', 0)
  await set('pop-timing', 'bar')
  const looks = ['big-laugh', 'krack', 'lime-shout', 'bang', 'bong', 'hero-dots', 'speech', 'poof', 'voltage', 'neon-night', 'splat', 'retro-rays', 'heartbeat', 'kaboom']
  const tiles = []
  for (const look of looks) { await set('look', look); await api('advance', .9); tiles.push(await capture(`look-${look}`)) }
  // Contact sheet of every look, three across.
  const small = await Promise.all(tiles.map(data => sharp(data).resize(533, 300).png().toBuffer()))
  await sharp({ create: { width: 1599, height: 1500, channels: 3, background: '#000' } })
    .composite(small.map((input, i) => ({ input, left: (i % 3) * 533, top: Math.floor(i / 3) * 300 }))).png().toFile(`${output}/looks.png`)
  // Default mix in every pattern, the angled view, typed words and the idle state.
  await set('look', 'mix'); await set('pop-timing', 'beat2')
  const patterns = []
  for (const pattern of ['solo', 'tennis', 'stack', 'wall', 'rush', 'orbit']) { await set('pattern', pattern); await api('advance', 2.1); patterns.push(await capture(`pattern-${pattern}`)) }
  await set('pattern', 'solo'); await set('look', 'big-laugh'); await set('camera-mode', 'angle'); await set('line-mode', 'one'); await set('line-1', 'LOL'); await api('advance', 1.2)
  patterns.push(await capture('angle-lol'))
  await set('camera-mode', 'hero'); await set('look', 'mix'); await set('line-mode', 'two'); await set('line-1', "DON'T STOP"); await set('line-2', 'MUSIC?!'); await set('pattern', 'wall'); await api('advance', 1.2)
  patterns.push(await capture('typed'))
  const report = { typed: await inspect() }
  await api('transport', { playing: false, sourcePresent: false }); await api('advance', 1.5)
  patterns.push(await capture('idle')); report.idle = await inspect()
  const tilesB = await Promise.all(patterns.map(data => sharp(data).resize(533, 300).png().toBuffer()))
  await sharp({ create: { width: 1599, height: 900, channels: 3, background: '#000' } })
    .composite(tilesB.map((input, i) => ({ input, left: (i % 3) * 533, top: Math.floor(i / 3) * 300 }))).png().toFile(`${output}/patterns.png`)
  const snapshot = await api('snapshot')
  report.failedModules = snapshot.modules.failedModuleCount
  report.moduleDiagnostics = snapshot.modules.modules[0].diagnostics
  report.gpuBytes = snapshot.resources.estimatedGpuBytes
  report.activeLeasesAfterDispose = (await api('dispose')).activeLeaseCount
  report.errors = errors
  await writeFile(`${output}/report.json`, JSON.stringify(report, null, 2))
  console.log(JSON.stringify({ failedModules: report.failedModules, diagnostics: report.moduleDiagnostics, gpuBytes: report.gpuBytes, leases: report.activeLeasesAfterDispose, errors, words: report.typed.words }, null, 2))
  assert.equal(report.failedModules, 0); assert.equal(report.activeLeasesAfterDispose, 0); assert.deepEqual(errors, [])
} finally { await browser.close() }
