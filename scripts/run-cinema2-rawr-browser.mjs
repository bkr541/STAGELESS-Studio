/* global window */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import sharp from 'sharp'

// One short review pass: a drop chomp from wind-up to release, the five views and the eight patterns, with a contact sheet of each set.
// Needs a dev server (default http://localhost:5191); screenshots land in the git-ignored artifacts folder.
const output = 'artifacts/rawr'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: true, args: ['--use-angle=metal'] })
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  const api = (method, value) => page.evaluate(([m, v]) => window.rawrReview[m](v), [method, value])
  const set = (name, value) => page.evaluate(([n, v]) => window.rawrReview.set(n, v), [name, value])
  const inspect = async () => (await api('snapshot')).modules.modules[0].inspection
  const capture = async name => writeFile(`${output}/${name}.png`, Buffer.from((await api('capture')).split(',')[1], 'base64'))
  await page.goto(`${process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:5191'}/src/test/browser/cinema2-rawr.html`)
  await page.waitForFunction(() => window.rawrReview, {}, { timeout: 90000 })
  for (let i = 0; ; i++) {
    const inspection = await inspect()
    if (inspection.renderReady) break
    if (i > 600) throw Error(JSON.stringify({ errors, snapshot: (await api('snapshot')).modules }))
    await api('draw'); await page.waitForTimeout(50)
  }
  const report = {}
  const shot = async (name, seconds) => { await api('advance', seconds); await capture(name); report[name] = await inspect() }
  const sheet = async (file, names) => {
    const tiles = await Promise.all(names.map(async (name, i) => ({ input: await sharp(`${output}/${name}.png`).resize(800, 450).toBuffer(), left: (i % 2) * 804, top: Math.floor(i / 2) * 454 })))
    await sharp({ create: { width: 1604, height: Math.ceil(names.length / 2) * 454 - 4, channels: 3, background: '#fff' } }).composite(tiles).png().toFile(`${output}/${file}.png`)
  }
  await shot('1-prowl', 2)
  await api('dropIn', 1.4)
  await shot('2-windup', 0.6); await shot('3-rush', 0.5); await shot('4-shut', 0.32); await shot('5-release', 0.5); await shot('6-after', 1)
  await sheet('chomp', ['1-prowl', '2-windup', '3-rush', '4-shut', '5-release', '6-after'])
  const views = ['eye', 'ground', 'flank', 'canopy', 'jaws']
  for (const view of views) { await set('camera-view', view); await shot(`view-${view}`, 1.5) }
  await set('camera-view', 'eye'); await set('light', 'day'); await shot('day', 1); await set('light', 'dusk')
  await sheet('views', [...views.map(v => `view-${v}`), 'day'])
  const patterns = ['prowl', 'stare', 'snaps', 'roar', 'sweep', 'hunt', 'flank', 'charge']
  for (const pattern of patterns) { await set('pattern', pattern); await shot(`pattern-${pattern}`, 3.9) }
  await sheet('patterns', patterns.map(p => `pattern-${p}`))
  const snapshot = await api('snapshot')
  report.failedModules = snapshot.modules.failedModuleCount
  report.moduleDiagnostics = snapshot.modules.modules[0].diagnostics
  report.gpuBytes = snapshot.resources.estimatedGpuBytes
  report.activeLeasesAfterDispose = (await api('dispose')).activeLeaseCount
  report.errors = errors
  await writeFile(`${output}/report.json`, JSON.stringify(report, null, 2))
  console.log(JSON.stringify({ failedModules: report.failedModules, gpuBytes: report.gpuBytes, leases: report.activeLeasesAfterDispose, errors: errors.slice(0, 5), diagnostics: report.moduleDiagnostics, triangles: report['1-prowl'].triangles, chomp: ['2-windup', '3-rush', '4-shut', '5-release', '6-after'].map(n => `${n}: jaw ${report[n].jaw.toFixed(2)} lunge ${report[n].lunge.toFixed(2)} chomps ${report[n].chomps}`) }, null, 2))
  assert.equal(report.failedModules, 0); assert.equal(report.activeLeasesAfterDispose, 0); assert.deepEqual(errors, [])
} finally { await browser.close() }
