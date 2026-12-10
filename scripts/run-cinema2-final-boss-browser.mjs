/* global window */
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { chromium } from '@playwright/test'
import sharp from 'sharp'

// FINAL BOSS phase 1 evidence: real native output captured at exact demo times, plus control, aspect-fit, lifecycle and independence checks.
const port = 48600 + process.pid % 1000
const url = `http://127.0.0.1:${port}/src/test/browser/cinema2-final-boss.html`
const output = path.resolve('artifacts/cinema2-final-boss')
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'] })
let log = '', browser
server.stdout.on('data', value => { log += value }); server.stderr.on('data', value => { log += value })
try {
  await mkdir(output, { recursive: true })
  let ready = false
  for (let i = 0; i < 150; i += 1) {
    if (server.exitCode !== null) throw Error(log)
    try { if ((await fetch(url)).ok) { ready = true; break } } catch { /* server not up yet */ }
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  assert(ready, log)
  browser = await chromium.launch({ headless: true, args: ['--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'], ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) })
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
  const errors = []
  // Script errors and console errors fail the run. A failed network request (the harness's preset rail asks the app's backend for artwork) is
  // recorded with its URL instead: it is not the scene, and the scene itself makes no network request.
  const failedRequests = []
  page.on('response', response => { if (response.status() >= 400) failedRequests.push(`${response.status()} ${response.url()}`) })
  page.on('pageerror', error => errors.push(error.message)); page.on('console', message => { if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) errors.push(message.text()) })
  await page.goto(url); await page.waitForFunction(() => !!window.__finalBoss)
  const api = (method, ...args) => page.evaluate(({ method, args }) => window.__finalBoss[method](...args), { method, args })
  const decode = async dataUrl => Buffer.from(dataUrl.split(',')[1], 'base64')
  const raw = buffer => sharp(buffer).removeAlpha().raw().toBuffer()
  const different = (a, b) => a.length !== b.length || a.some((value, index) => value !== b[index])
  const diffCount = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 3) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n += 1; return n }
  /** Next absolute time that is `phase` seconds into a `period`-second loop and later than the current clock. */
  const next = async (period, phase) => { const now = await api('clockSec'); return Math.ceil((now + 0.06 - phase) / period) * period + phase }
  const shot = async (name, sec) => { const png = await decode(await api('captureAt', sec)); await writeFile(path.join(output, `${name}.png`), png); return raw(png) }
  const shotMove = async (name, move, period, phase) => { await api('set', 'previewMove', move); return shot(name, await next(period, phase)) }

  await api('load'); await api('settle')
  const prepared = await api('status')
  assert.equal(prepared.modules.failedModuleCount, 0, JSON.stringify(prepared.modules)); assert.equal(prepared.render.failedPassCount, 0, JSON.stringify(prepared.render))

  // 1. Named poses at 1920x1080 (each is an isolated Preview Move, so the pose is the move's peak).
  const idle = await shotMove('1080-idle', 'idle', 4, 0)
  const beam = await shotMove('1080-beam', 'beam', 1.5, 0.5)
  const projectile = await shotMove('1080-projectile', 'projectile', 1, 0.3)
  const counter = await shotMove('1080-counter', 'counter', 1.2, 0.45)
  const impact = await shotMove('1080-impact', 'impact', 1.1, 0.3)
  const poses = [idle, beam, projectile, counter, impact]
  for (let i = 0; i < poses.length; i += 1) for (let j = i + 1; j < poses.length; j += 1) assert(different(poses[i], poses[j]), `pose ${i} and ${j} must differ`)
  assert(diffCount(idle, beam) > 2000, 'the beam pose must visibly change the picture')

  // Full cycle at its documented moments.
  await api('set', 'previewMove', 'cycle')
  await shot('1080-cycle-charge', await next(4, 1.1)); await shot('1080-cycle-beam', await next(4, 1.3)); await shot('1080-cycle-ring', await next(4, 1.7)); await shot('1080-cycle-diamonds', await next(4, 2.9))

  // 2. Aspect fit: 720p, 4:3 and portrait, neutral composition so only the framing is compared.
  await api('set', 'previewCombat', false)
  const neutral = await shot('1080-neutral', await next(1, 0))
  for (const [width, height, name] of [[1280, 720, '720p'], [1024, 768, '4x3'], [540, 960, 'portrait'], [2560, 1080, 'ultrawide']]) {
    await page.setViewportSize({ width, height }); await api('resize'); await api('settle')
    const png = await decode(await api('captureAt', await next(1, 0)))
    await writeFile(path.join(output, `${name}.png`), png)
    const meta = await sharp(png).metadata()
    assert.deepEqual([meta.width, meta.height], [width, height])
    // The artboard is letterboxed with a flat dark extension: the outermost rows/columns on the short axis must be a single flat color.
    const pixels = await raw(png)
    const at = (x, y) => [...pixels.subarray((y * width + x) * 3, (y * width + x) * 3 + 3)]
    const artH = Math.min(height, width * 9 / 16), artW = Math.min(width, height * 16 / 9)
    if (artH < height - 4) { const edge = at(Math.floor(width / 2), 1); assert.deepEqual(at(3, 2), edge, `${name}: top extension must be flat`); assert.deepEqual(at(width - 4, height - 3), edge, `${name}: bottom extension must be flat`) }
    if (artW < width - 4) { const edge = at(1, Math.floor(height / 2)); assert.deepEqual(at(2, 3), edge, `${name}: left extension must be flat`); assert.deepEqual(at(width - 3, height - 4), edge, `${name}: right extension must be flat`) }
  }
  await page.setViewportSize({ width: 1920, height: 1080 }); await api('resize'); await api('settle')

  // 3. Preview Combat off is static; on animates.
  const a = await shot('off-a', await next(1, 0)); const b = await shot('off-b', await next(1, 0.5))
  assert(!different(a, b), 'neutral composition must be static (bob and scale-free)')
  await api('set', 'previewCombat', true); await api('set', 'previewMove', 'idle')
  const motionA = await shot('motion-a', await next(4, 0.5)); const motionB = await shot('motion-b', await next(4, 1.5))
  assert(different(motionA, motionB), 'Motion must visibly move the idle composition')
  await api('set', 'motion', 0)
  const heldA = await shot('motion0-a', await next(4, 0.5)); const heldB = await shot('motion0-b', await next(4, 1.5))
  assert(!different(heldA, heldB), 'Motion 0 must hold the baseline pose')
  await api('set', 'motion', 0.65); await api('set', 'previewMove', 'beam')

  // 4. Every control changes the picture. Each comparison renders the same demo time twice (the clock is held, so the pose is identical)
  //    and changes only the control, so a difference can only come from that control.
  const pair = async (name, move, period, phase, mutate) => {
    await api('reset'); await api('set', 'previewMove', move)
    const time = await next(period, phase)
    const before = await shot(`ctl-${name}-before`, time)
    await mutate(); await api('settle')
    const after = await shot(`ctl-${name}-after`, time)
    assert(different(before, after), `${name} must affect final pixels`)
    return diffCount(before, after)
  }
  const sizes = {}
  const set = (key, value) => () => api('set', key, value)
  for (const [key, value] of [['intensity', 0], ['playerScale', 1.25], ['bossScale', 0.75], ['platformDetail', 1], ['backgroundDetail', 1], ['beamWidth', 1], ['glow', 1], ['scanlines', 0.8],
    ['background', [0.5, 0.1, 0.5, 1]], ['panel', [0.4, 0.2, 0.1, 1]], ['player', [1, 0.2, 0.9, 1]], ['boss', [0.2, 1, 0.3, 1]], ['platform', [0.9, 0.9, 0.2, 1]], ['impact', [0.2, 0.3, 1, 1]]]) {
    sizes[key] = await pair(key, 'beam', 1.5, 0.5, set(key, value))
  }
  sizes.impactStrength = await pair('impactStrength', 'impact', 1.1, 0.3, set('impactStrength', 1))
  sizes.screenShake = await pair('screenShake', 'impact', 1.1, 0.3, set('screenShake', 1))
  sizes.projectileAmount = await pair('projectileAmount', 'projectile', 1, 0.3, set('projectileAmount', 1))
  sizes.motion = await pair('motion', 'idle', 4, 0.5, set('motion', 0))
  sizes.previewMove = await pair('previewMove', 'idle', 4, 1.3, set('previewMove', 'beam'))
  sizes.previewCombat = await pair('previewCombat', 'beam', 1.5, 0.5, set('previewCombat', false))
  // Scale extremes in the counter pose (player hop and shield) and with mixed characters; the sockets must stay on the characters.
  await api('reset'); await api('set', 'previewMove', 'counter')
  await api('set', 'playerScale', 0.75); await shot('scale-min-counter', await next(1.2, 0.45)); await api('set', 'playerScale', 1.25); await shot('scale-max-counter', await next(1.2, 0.45))
  await api('reset'); await api('set', 'previewMove', 'beam'); await api('set', 'playerScale', 0.75); await api('set', 'bossScale', 1.2); await shot('scale-min-player-max-boss', await next(1.5, 0.5))
  await api('set', 'playerScale', 1.25); await api('set', 'bossScale', 0.75); await shot('scale-max-player-min-boss', await next(1.5, 0.5))
  await writeFile(path.join(output, 'control-pixel-differences.json'), JSON.stringify(sizes, null, 2))

  // 5. The reserved permissions are stored but change nothing (same demo time, only the permissions differ).
  await api('reset'); await api('set', 'previewMove', 'beam')
  const permTime = await next(1.5, 0.5)
  const permBase = await shot('perm-base', permTime)
  await api('set', 'bpmSync', false); await api('set', 'autoPerformance', true)
  assert(!different(permBase, await shot('perm-changed', permTime)), 'BPM Sync and Auto Performance must not change the preview yet')
  assert.match(await api('saved'), /final-boss-auto-performance/)
  await api('reset')

  // 6. Design tab with the four standard parent groups.
  await api('showInspector', true); await api('settle', 8)
  await page.screenshot({ path: path.join(output, 'design-tab.png') })
  const labels = await page.locator('aside:last-of-type').innerText()
  for (const text of ['Master Controls', 'Design', 'Effects', 'Palette', 'Characters', 'Arena', 'Preview', 'Preview Combat', 'Player Scale', 'Preview Move']) assert(labels.toLowerCase().includes(text.toLowerCase()), `Design tab must show "${text}"`)
  await api('showInspector', false)

  // 7. Re-entry keeps authored settings; disposal releases every lease.
  await api('set', 'bossScale', 0.9)
  const before = await api('saved'); await api('reenter'); assert.equal(await api('saved'), before, 'switching away and back must keep the authored settings')
  await api('reset')
  const final = await api('dispose')
  assert.equal(final.resources.activeLeaseCount, 0, 'GPU leases must be released'); assert.deepEqual(errors, [])
  await writeFile(path.join(output, 'lifecycle.json'), JSON.stringify({ final, neutralBytes: neutral.length, failedRequests }, null, 2))
  console.log(`FINAL BOSS phase 1 captures: ${output}`)
} finally { await browser?.close(); server.kill() }
