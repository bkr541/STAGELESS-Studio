#!/usr/bin/env node
/* global document */
import { createServer } from 'vite'
import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const output = 'artifacts/melodic-acceptance'
await mkdir(output, { recursive: true })
await writeFile(`${output}/canvas.html`, '<!doctype html><html><body><canvas width="2400" height="520"></canvas></body></html>')
const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' }); await server.listen()
const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage(), errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(`${server.resolvedUrls.local[0]}${output}/canvas.html`)
  const scenarios = await page.evaluate(async () => {
    const { drawMelodicCanvas } = await import('/src/components/vyzualz/react/trackTimeline/trackTimelineMelodicCanvas.ts')
    const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d'), results = []
    ctx.setTransform(2, 0, 0, 2, 0, 0); ctx.font = '11px sans-serif'
    for (const count of [100, 4000]) for (const mode of ['notes', 'flow']) {
      const notes = Array.from({ length: count }, (_, i) => ({ id: String(i), startSec: i * 6 / count, endSec: i * 6 / count + .2, midi: 24 + i % 65, role: ['bass', 'lead', 'harmony', 'unknown'][i % 4] }))
      const spec = { notes, viewport: { startSec: 0, endSec: 6 }, minMidi: 24, maxMidi: 88, width: 1200, height: 260, mode, labels: count <= 100, colors: { bass: '#61d6aa', lead: '#4ac7db', harmony: '#c5adf0', unknown: '#9baeb8' }, text: '#e8eef0', grid: '#273338' }
      const times = []
      for (let i = 0; i < 70; i++) { const start = performance.now(); drawMelodicCanvas(ctx, spec, i / 60, null); const elapsed = performance.now() - start; if (i >= 10) times.push(elapsed) }
      times.sort((a, b) => a - b)
      results.push({ count, mode, samples: times.length, medianMs: times[Math.floor(times.length / 2)], p95Ms: times[Math.ceil(times.length * .95) - 1] })
    }
    return results
  })
  const report = { browser: browser.version(), width: 1200, height: 260, dpr: 2, scenarios, errors, method: 'Actual native draw function on a real Chromium 2D canvas; 10 warmup and 60 measured CPU submission calls per case. Dense case is the UI 4000-note display cap, not synthetic note reduction. Excludes React range/density preparation and asynchronous GPU/compositor completion.' }
  await writeFile(`${output}/canvas-benchmark.json`, JSON.stringify(report, null, 2))
  assert.deepEqual(errors, [])
  for (const scenario of scenarios) assert.ok(scenario.p95Ms <= 2, `${scenario.count} ${scenario.mode}: canvas p95 ${scenario.p95Ms} exceeded 2 ms`)
  console.log(JSON.stringify(report, null, 2))
} finally { await browser.close(); await server.close() }
