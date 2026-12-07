#!/usr/bin/env node
// Renders 3D DUST with typed text through the production Cinema 2.0 runtime and writes evidence to artifacts/cinema2-typed-dust.
//   node scripts/verify-cinema2-typed-dust.mjs
// Shot sequence: the built-in model, then typed text (model -> text), a second typed change (text -> text), and back to the model (text -> model).
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'

const output = 'artifacts/cinema2-typed-dust'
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
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/src/test/browser/cinema2-typed-dust.html`)
  await page.waitForFunction(() => { const s = globalThis.typedDustReview?.snapshot(); return s && s.modules.estimatedGpuBytes > 0 && s.runtime.frameCount >= 12 }, null, { timeout: 120000 })
  await page.waitForTimeout(2500)
  const status = await page.evaluate(() => globalThis.typedDustReview.snapshot())
  assert.equal(status.modules.failedModuleCount, 0, JSON.stringify(status.modules))
  assert.equal(status.render.failedPassCount, 0)
  const log = []
  const shoot = async name => {
    const at = Date.now(), inspection = await page.evaluate(() => globalThis.typedDustReview.inspection())
    await writeFile(`${output}/${name}.png`, await page.screenshot())
    log.push({ name, contentKind: inspection?.contentKind, contentKey: inspection?.contentKey, contentTransition: inspection?.contentTransition, at })
  }
  const sequence = async (prefix, count, gap = 150) => { for (let i = 0; i < count; i++) { await shoot(`${prefix}-${i}`); await page.waitForTimeout(gap) } }
  await shoot('0-model')
  const first = await page.evaluate(() => globalThis.typedDustReview.inspection())
  assert.equal(first?.contentKind, 'model')
  await page.evaluate(() => { globalThis.typedDustReview.set('contentType', 'text'); globalThis.typedDustReview.set('text', 'DVYDRM') })
  await sequence('1-model-to-text', 6)
  await page.waitForTimeout(3000)
  await shoot('2-text-settled')
  assert.equal((await page.evaluate(() => globalThis.typedDustReview.inspection())).contentKind, 'text')
  await page.evaluate(() => { globalThis.typedDustReview.set('text', 'OPEN SET'); globalThis.typedDustReview.set('line2', 'LIVE TONIGHT') })
  await sequence('3-text-to-text', 6)
  await page.waitForTimeout(3000)
  await shoot('4-two-lines-settled')
  await page.evaluate(() => globalThis.typedDustReview.set('contentType', 'model'))
  await sequence('5-text-to-model', 5)
  await page.waitForTimeout(3000)
  await shoot('6-model-again')
  assert.equal((await page.evaluate(() => globalThis.typedDustReview.inspection())).contentKind, 'model')
  assert.deepEqual(errors, [], errors.join('\n'))
  await writeFile(`${output}/log.json`, JSON.stringify({ log, errors }, null, 2))
  console.log(JSON.stringify(log.map(({ name, contentKind, contentTransition }) => ({ name, contentKind, contentTransition: Number(contentTransition?.toFixed?.(2) ?? 0) })), null, 1))
} finally { await browser?.close(); await server.close() }
