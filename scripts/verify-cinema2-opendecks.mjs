#!/usr/bin/env node
// Renders the OPENDECKS relief through the production Cinema 2.0 runtime and writes evidence to artifacts/cinema2-opendecks.
//   node scripts/verify-cinema2-opendecks.mjs            front view + a raking three-quarter view
//   node scripts/verify-cinema2-opendecks.mjs --artwork  also writes public/preset-artwork/drmvyz.cinema2.opendecks.webp
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import sharp from 'sharp'

const output = 'artifacts/cinema2-opendecks'
await mkdir(output, { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false }, logLevel: 'error' })
let browser
const errors = []
try {
  await server.listen()
  browser = await chromium.launch({ headless: true, args: ['--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error' && !/Failed to load resource|CONTEXT_LOST_WEBGL/.test(message.text())) errors.push(message.text()) })
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/src/test/browser/cinema2-opendecks.html`)
  await page.waitForFunction(() => { const s = globalThis.opendecksReview?.snapshot(); return s && s.modules.estimatedGpuBytes > 0 && s.runtime.frameCount >= 12 }, null, { timeout: 120000 })
  const settle = async () => {
    const frame = await page.evaluate(() => globalThis.opendecksReview.snapshot().runtime.frameCount)
    await page.waitForFunction(previous => globalThis.opendecksReview.snapshot().runtime.frameCount > previous + 3, frame)
  }
  await page.waitForTimeout(3000)
  await settle()
  const status = await page.evaluate(() => globalThis.opendecksReview.snapshot())
  assert.equal(status.modules.failedModuleCount, 0, JSON.stringify(status.modules))
  assert.equal(status.render.failedPassCount, 0)
  assert.equal(status.effects.failedEffectCount, 0)
  const frames = []
  for (let i = 0; i < 4; i++) { const png = await page.screenshot(); frames.push(png); await writeFile(`${output}/front${i ? `-${i}` : ''}.png`, png); await page.waitForTimeout(260) }
  const raw = await Promise.all(frames.map(png => sharp(png).removeAlpha().raw().toBuffer()))
  const delta = (a, b) => { let sum = 0; for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]); return sum / a.length }
  const motion = Math.max(...raw.slice(1).map(frame => delta(raw[0], frame)))
  console.log(`lighting motion (mean abs pixel delta across 4 frames): ${motion.toFixed(3)}`)
  assert(motion > 0.05, `The background lighting does not move (delta ${motion})`)
  await page.evaluate(() => globalThis.opendecksReview.set('pattern', 'ringChase'))
  await settle(); await page.waitForTimeout(400)
  await writeFile(`${output}/ring-chase.png`, await page.screenshot())
  await page.evaluate(() => globalThis.opendecksReview.set('pattern', 'energyFlow'))
  await settle()
  await page.evaluate(() => { globalThis.opendecksReview.set('heading', 24); globalThis.opendecksReview.set('elevation', 14) })
  await settle()
  await writeFile(`${output}/raking.png`, await page.screenshot())
  await page.evaluate(() => { globalThis.opendecksReview.set('heading', 0); globalThis.opendecksReview.set('elevation', 0) })
  await settle()
  // Typed text: with Animate Text Changes on and no music playing (zero frame delta), a change must not land at once: the old text retracts, the new one is built
  // on a beat and rises. Frames are taken on the wall clock; the 120 BPM reference puts a beat every 500 ms.
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/src/test/browser/cinema2-opendecks.html?transitions=1&idle=1`)
  await page.waitForFunction(() => { const s = globalThis.opendecksReview?.snapshot(); return s && s.modules.estimatedGpuBytes > 0 && s.runtime.frameCount >= 12 }, null, { timeout: 120000 })
  await page.waitForTimeout(1500); await settle()
  await writeFile(`${output}/text-0-before.png`, await page.screenshot())
  const typedAt = Date.now()
  await page.evaluate(() => globalThis.opendecksReview.set('text', 'OPEN SET'))
  const shots = []
  for (let i = 0; i < 8; i++) { shots.push({ ms: Date.now() - typedAt, png: await page.screenshot() }); await page.waitForTimeout(120) }
  shots.forEach((shot, i) => writeFile(`${output}/text-${i + 1}-${shot.ms}ms.png`, shot.png))
  await page.waitForTimeout(1800); await settle()
  await writeFile(`${output}/text-9-after.png`, await page.screenshot())
  assert.deepEqual(errors, [], errors.join('\n'))
  await writeFile(`${output}/status.json`, JSON.stringify({ modules: status.modules, camera: status.camera, errors }, null, 2))
  if (process.argv.includes('--artwork')) await sharp(`${output}/front.png`).resize(480, 270).webp({ quality: 86 }).toFile('public/preset-artwork/drmvyz.cinema2.opendecks.webp')
  console.log(`OPENDECKS rendered; evidence in ${output}`)
} finally { await browser?.close(); await server.close() }
