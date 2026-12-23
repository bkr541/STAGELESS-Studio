/* global window */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import sharp from 'sharp'

// One short review pass: the break-and-close cycle, the eight formations, the six views and the glitch swap, with a contact sheet of each set.
// Needs a dev server (default http://localhost:5191); screenshots land in the git-ignored artifacts folder.
const output = 'artifacts/shards'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: true, args: ['--use-angle=metal'] })
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  const api = (method, value) => page.evaluate(([m, v]) => window.shardsReview[m](v), [method, value])
  const set = (name, value) => page.evaluate(([n, v]) => window.shardsReview.set(n, v), [name, value])
  const inspect = async () => (await api('snapshot')).modules.modules[0].inspection
  const capture = async name => writeFile(`${output}/${name}.png`, Buffer.from((await api('capture')).split(',')[1], 'base64'))
  await page.goto(`${process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:5191'}/src/test/browser/cinema2-shards.html`)
  await page.waitForFunction(() => window.shardsReview, {}, { timeout: 90000 })
  for (let i = 0; ; i++) {
    if ((await inspect()).renderReady) break
    if (i > 300) throw Error(JSON.stringify(await api('snapshot')))
    await api('draw'); await page.waitForTimeout(50)
  }
  const report = {}
  const shot = async (name, seconds) => { await api('advance', seconds); await capture(name); report[name] = await inspect() }
  const sheet = async (file, names) => {
    const tiles = await Promise.all(names.map(async (name, i) => ({ input: await sharp(`${output}/${name}.png`).resize(800, 450).toBuffer(), left: (i % 2) * 800, top: Math.floor(i / 2) * 450 })))
    await sharp({ create: { width: 1600, height: Math.ceil(names.length / 2) * 450, channels: 3, background: '#400' } }).composite(tiles).png().toFile(`${output}/${file}.png`)
  }
  await set('camera-motion', false)
  const beat = 60 / 128
  await api('music', { kicks: false, energy: 0.5 })
  await api('media', true)
  await shot('1-intact', 1)
  await api('music', { kicks: true }); await shot('2-cracked', 4 * beat)
  await api('drop'); await shot('3-breaking', 0.7 * beat)
  await shot('4-burst', 1.5 * beat)
  await shot('5-floating', 9 * beat)
  await set('glass', 'intact'); await shot('6-closing', 2 * beat)
  await shot('7-closed', 4 * beat)
  await api('music', { kicks: false })
  await set('glass', 'shattered')
  await sheet('cycle', ['1-intact', '2-cracked', '3-breaking', '4-burst', '5-floating', '6-closing', '7-closed'])
  const patterns = ['burst', 'orbit', 'tunnel', 'gallery', 'vortex', 'ripple', 'helix', 'rain']
  await shot('settle', 6 * beat)
  for (const pattern of patterns) { await set('pattern', pattern); await shot(`pattern-${pattern}`, 2.2) }
  await sheet('patterns', patterns.map(p => `pattern-${p}`))
  await set('pattern', 'gallery'); await set('media-fill', 'screens')
  const views = ['front', 'quarter', 'low', 'side', 'inside', 'orbit']
  for (const view of views) { await set('camera-view', view); await shot(`view-${view}`, 1.6) }
  await sheet('views', views.map(v => `view-${v}`))
  await set('camera-view', 'front'); await set('media-fill', 'glitch'); await set('glitch-rate', 2)
  await shot('glitch-a', 2.02); await shot('glitch-b', beat)
  await set('glass', 'music'); await api('media', false); await set('media-fill', 'both')
  await shot('no-media', 4)
  await api('pool', false); await shot('no-media-no-pool', 1)
  await sheet('extras', ['glitch-a', 'glitch-b', 'no-media', 'no-media-no-pool'])
  const snapshot = await api('snapshot')
  report.failedModules = snapshot.modules.failedModuleCount
  report.moduleDiagnostics = snapshot.modules.modules[0].diagnostics
  report.gpuBytes = snapshot.resources.estimatedGpuBytes
  report.activeLeasesAfterDispose = (await api('dispose')).activeLeaseCount
  report.errors = errors
  await writeFile(`${output}/report.json`, JSON.stringify(report, null, 2))
  console.log(JSON.stringify({ failedModules: report.failedModules, gpuBytes: report.gpuBytes, leases: report.activeLeasesAfterDispose, errors: errors.slice(0, 5), diagnostics: report.moduleDiagnostics, stages: ['1-intact', '2-cracked', '3-breaking', '4-burst', '5-floating', '6-closing', '7-closed', 'no-media'].map(n => `${n}:${report[n].stage}:${report[n].damage.toFixed(2)}:feeds${report[n].feeds}`) }, null, 2))
  assert.equal(report.failedModules, 0); assert.equal(report.activeLeasesAfterDispose, 0); assert.deepEqual(errors, [])
} finally { await browser.close() }
