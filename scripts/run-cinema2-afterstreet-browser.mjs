/* global window */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import sharp from 'sharp'

const output = 'artifacts/afterstreet'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: true, args: ['--use-angle=metal'] })
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  const api = (method, value) => page.evaluate(([m, v]) => window.afterstreetReview[m](v), [method, value])
  const set = (name, value) => page.evaluate(([n, v]) => window.afterstreetReview.set(n, v), [name, value])
  const inspect = async () => (await api('snapshot')).modules.modules[0].inspection
  const png = async () => Buffer.from((await api('capture')).split(',')[1], 'base64')
  const capture = async name => { const data = await png(); await writeFile(`${output}/${name}.png`, data); return data }
  await page.goto(`${process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:5189'}/src/test/browser/cinema2-afterstreet.html`)
  await page.waitForFunction(() => window.afterstreetReview, {}, { timeout: 90000 })
  for (let i = 0; ; i++) {
    if ((await inspect()).renderReady) break
    if (i > 200) throw Error(JSON.stringify(await api('snapshot')))
    await api('draw'); await page.waitForTimeout(50)
  }
  await set('camera-movement', 0)
  await api('advance', 2.1)
  await capture('hero')
  const report = { hero: await inspect() }
  // Held camera views, then the other patterns, then typed text with punctuation on two lines.
  for (const view of ['approach', 'tracking', 'reveal', 'tag']) { await set('camera-mode', view); await api('advance', .7); await capture(`view-${view}`) }
  await set('camera-mode', 'hero')
  for (const pattern of ['call-response', 'floor-climb', 'cross-town', 'checker', 'takeover']) { await set('pattern', pattern); await api('advance', 1.3); await capture(pattern); report[pattern] = await inspect() }
  await set('pattern', 'street-pulse')
  await set('line-mode', 'two'); await set('line-1', 'NIGHT SHIFT!'); await set('line-2', "DON'T @ ME (2AM?)"); await api('advance', 1.8); await capture('typed'); report.typed = await inspect()
  await api('transport', { playing: false, sourcePresent: false }); await api('advance', 1.5)
  await capture('idle'); report.idle = await inspect()
  const snapshot = await api('snapshot')
  report.failedModules = snapshot.modules.failedModuleCount
  report.moduleDiagnostics = snapshot.modules.modules[0].diagnostics
  report.gpuBytes = snapshot.resources.estimatedGpuBytes
  report.activeLeasesAfterDispose = (await api('dispose')).activeLeaseCount
  report.errors = errors
  await writeFile(`${output}/report.json`, JSON.stringify(report, null, 2))
  console.log(JSON.stringify(report, null, 2))
  assert.equal(report.failedModules, 0); assert.equal(report.activeLeasesAfterDispose, 0); assert.deepEqual(errors, [])
  const stats = await sharp(`${output}/hero.png`).stats()
  console.log('hero channel means', stats.channels.slice(0, 3).map(c => c.mean.toFixed(1)).join(' '))
} finally { await browser.close() }
