/* global window */
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { chromium } from '@playwright/test'
import sharp from 'sharp'

const out = path.resolve('artifacts/loudmouth-room'), baseline = process.argv.includes('--baseline')
const server = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false }, logLevel: 'error' })
const report = { checks: [], errors: [], images: {} }
let browser
try {
  await mkdir(out, { recursive: true }); await server.listen()
  const url = `http://127.0.0.1:${server.httpServer.address().port}/src/test/browser/cinema2-loudmouth.html`
  browser = await chromium.launch({ headless: true, args: ['--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist'] })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('pageerror', e => report.errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') report.errors.push(m.text()) })
  const api = (method, value) => page.evaluate(([m, v]) => window.loudmouthReview[m](v), [method, value])
  const set = (name, value) => page.evaluate(([n, v]) => window.loudmouthReview.set(n, v), [name, value])
  const loaded = () => page.waitForFunction(() => window.loudmouthReview?.snapshot().modules.modules[0]?.inspection?.renderReady, {}, { timeout: 60000 })
  const measure = async png => {
    // Sample the foreground tiles and an unobstructed rear-wall recess, rather
    // than the luminous screens, lamps or speaker faces in front of the room.
    const regions = { floor: { left: 160, top: 650, width: 960, height: 45 }, room: { left: 300, top: 140, width: 15, height: 15 } }
    const means = {}
    for (const [key, region] of Object.entries(regions)) {
      const { data } = await sharp(png).extract(region).removeAlpha().raw().toBuffer({ resolveWithObject: true })
      let total = 0; for (let i = 0; i < data.length; i += 3) total += data[i] * .2126 + data[i + 1] * .7152 + data[i + 2] * .0722
      means[key] = total / (data.length / 3)
    }
    return means
  }
  const shot = async name => {
    const png = await page.locator('#scene').screenshot(); await writeFile(path.join(out, `${name}.png`), png)
    return report.images[name] = await measure(png)
  }
  const pass = text => { report.checks.push(text); console.log(`PASS ${text}`) }
  // Captured revision-1 settings from n_mxhkc7x1d4w; no ignored notes needed to reproduce.
  const saved = {
    "accent": [
      0.55,
      0.68,
      1,
      1
    ],
    "aperture": 0.45,
    "auto-performance": true,
    "background": [
      0.002,
      0.003,
      0.006,
      1
    ],
    "blackout-depth": 0.25,
    "bloom": 0.2,
    "bpm-sync": true,
    "brightness": 1.1,
    "camera-distance": 9.6,
    "camera-motion": 0.12,
    "camera-orbit": 0,
    "carbon": [
      0.012,
      0.016,
      0.023,
      1
    ],
    "compression": 0.1,
    "conduit": [
      0.73,
      0.83,
      1,
      1
    ],
    "core": [
      0.85,
      0.92,
      1,
      1
    ],
    "core-media": null,
    "detail": 1,
    "finish": 0.78,
    "intensity": 0.9,
    "key": 0.65,
    "media-rotation": 0,
    "media-scale": 1,
    "metal": [
      0.035,
      0.043,
      0.055,
      1
    ],
    "mode": "auto",
    "motion": 0.7,
    "pattern": "call-response",
    "pattern-change": false,
    "piston": 0.45,
    "pool-trigger": "bar4",
    "radial-lighting": 0.75,
    "reactivity": 0.75,
    "reactor-lighting": 0.7,
    "reflection": 0.85,
    "relay": 0.8,
    "rim": [
      0.86,
      0.91,
      1,
      1
    ],
    "rotation": 0.5,
    "roughness": 0.36,
    "separation": 0.08,
    "size": 1,
    "speaker": 0.7,
    "spill": 0.65,
    "style": "color",
    "text": "LOUDMOUTH",
    "titanium": [
      0.22,
      0.26,
      0.33,
      1
    ],
    "trigger": "bar4"
  }
  const applyNote = async () => { for (const [name, value] of Object.entries(saved)) await set(name, value) }
  await page.goto(url); await loaded(); await api('advance', .1)
  await shot(baseline ? 'before-default' : 'default')
  await applyNote(); await api('advance', .1)
  const reviewed = await shot(baseline ? 'before-review-note' : 'review-note')
  if (!baseline) {
    const before = await readFile(path.join(out, 'before-review-note.png')).then(measure).catch(() => null)
    if (before) {
      report.before = before
      assert(reviewed.floor > before.floor * 1.5, `Floor luminance ${reviewed.floor} vs ${before.floor}`)
      assert(reviewed.room > before.room * 1.5, `Room luminance ${reviewed.room} vs ${before.room}`)
    }
    assert(reviewed.floor > 20 && reviewed.room > 40)
    pass('Paused review-note settings reveal the tiled floor and rear architecture')
    await set('reflection', 0); const matte = await shot('reflection-off'); assert(matte.floor > 20)
    assert(Math.abs(matte.floor - reviewed.floor) < 5, 'Reflection OFF must retain the same floor base')
    await set('reflection', 1.5); await shot('reflection-max')
    await set('roughness', .9); await shot('rough-floor')
    await set('pattern', 'negative-space'); await shot('negative-space')
    await set('intensity', 0); const black = await shot('master-zero'); assert(black.floor < 2 && black.room < 2)
    pass('Reflection OFF/MAX, Roughness, Negative Space and master zero remain functional')
    await set('intensity', .9); await set('roughness', .36); await set('pattern', 'call-response')
    await api('music', { active: true, energy: .7, bass: .5, high: .4 }); await api('advance', 1); await shot('performance')
    await api('timing', { paused: true }); await api('advance', .1); const held = (await api('snapshot')).modules.modules[0].inspection.phase
    await api('advance', .2); assert.equal((await api('snapshot')).modules.modules[0].inspection.phase, held)
    await api('restart'); await loaded(); await api('advance', .1); await shot('reentry')
    assert.equal((await api('dispose')).activeLeaseCount, 0)
    pass('Music, pause, saved-state re-entry and disposal preserve the shared runtime')
    for (const quality of ['medium', 'low']) {
      await page.goto(`${url}?quality=${quality}`); await loaded(); await applyNote(); await api('advance', .1)
      const image = await shot(quality); assert(image.floor > 20 && image.room > 40)
      assert(Math.abs(image.floor - reviewed.floor) < 8, `${quality} must retain the same floor finish`)
      assert.equal((await api('dispose')).activeLeaseCount, 0)
    }
    pass('Medium and Low preserve room readability without requiring planar reflection')
    const artwork = await page.evaluate(async () => {
      const { captureCinema2PeakArtwork } = await import('/src/components/vyzualz/react/captureCinema2PresetArtwork.ts')
      return captureCinema2PeakArtwork('drmvyz.cinema2.loudmouth')
    })
    await writeFile(path.join(out, 'artwork.json'), JSON.stringify(artwork))
    pass('Standard production preset-artwork capture')
  }
  assert.deepEqual(report.errors, [])
  await writeFile(path.join(out, baseline ? 'baseline.json' : 'report.json'), JSON.stringify(report, null, 2)); console.log(JSON.stringify(report))
} finally { await browser?.close(); await server.close() }
