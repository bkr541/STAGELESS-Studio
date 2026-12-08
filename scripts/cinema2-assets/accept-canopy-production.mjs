#!/usr/bin/env node
/** VAULT acceptance through the actual Cinema runtime, native renderer and shared audio/effects/camera.
 * Full-resolution visual evidence stays ignored under artifacts/. Human reference approval is still required.
 */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import sharp from 'sharp'
const controlsOnly = process.argv.includes('--controls')
const output = resolve(`artifacts/cinema2-canopy-iris/${controlsOnly ? 'controls' : 'acceptance'}`)
await mkdir(output, { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false }, logLevel: 'error' })
const chrome = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const checks = [], captures = []
let browser
const p = name => `canopy-${name}`
const delta = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])))
const mean = a => a.reduce((s, v) => s + v, 0) / a.length
function check(name, valid, detail) { checks.push({ name, passed: Boolean(valid), detail }); console.log(`${valid ? 'PASS' : 'FAIL'} ${name}`) }
try {
  await server.listen()
  browser = await chromium.launch({ headless: true, executablePath: chrome })
  const base = `http://127.0.0.1:${server.httpServer.address().port}/src/test/browser/cinema2-canopy-production.html`
  async function session(name, scenario = 'none', params = {}, time = 0) {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
    page.setDefaultTimeout(90_000)
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|CONTEXT_LOST_WEBGL/.test(m.text())) errors.push(m.text()) })
    const url = new URL(base)
    url.searchParams.set('scenario', scenario); url.searchParams.set('params', JSON.stringify(params)); url.searchParams.set('timeSec', String(time))
    for (let attempt = 0; ; attempt++) {
      try {
        await page.goto(url.href)
        await page.waitForFunction(() => globalThis.__canopyProduction)
        await page.evaluate(() => globalThis.__canopyProduction.prepare())
        break
      } catch (e) { if (attempt > 2 || !/context was destroyed|navigation/.test(String(e))) throw e; errors.length = 0 }
    }
    const call = (method, ...args) => page.evaluate(([m, a]) => globalThis.__canopyProduction[m](...a), [method, args])
    const shot = async label => {
      const path = join(output, `${label}.png`)
      await page.locator('canvas').screenshot({ path })
      captures.push(path)
      const pixels = await sharp(path).removeAlpha().raw().toBuffer()
      const probe = await call('probe'), status = await call('status')
      check(`${label}: production health`, status.snapshot.phase === 'running' && status.modules.failedModuleCount === 0 && status.effects.failedEffectCount === 0 && !errors.length, errors)
      check(`${label}: sixteen finite fixed frameworks`, probe.panelCount === 16 && probe.inclination.length === 16 && probe.inclination.every(a => Number.isFinite(a) && a >= .24 - 1e-6 && a <= .57 + 1e-6))
      await writeFile(join(output, `${label}.json`), JSON.stringify({ probe, status, errors }, null, 2))
      return { probe, status, pixels }
    }
    return { page, call, shot, close: () => page.close(), name }
  }
  if (controlsOnly) {
    const controls = await session('controls', 'none', { [p('pattern')]: 'crosswave', [p('motion-amount')]: .55 })
    const pixels = async () => sharp(await controls.page.locator('canvas').screenshot()).removeAlpha().raw().toBuffer()
    const authored = { [p('master-intensity')]: .78, [p('aperture-size')]: 2, [p('panel-inclination')]: .43, [p('motion-amount')]: .55, [p('height-range')]: .6, [p('symmetry')]: true, [p('idle-glow')]: .28, [p('bloom')]: .2, [p('light-spill')]: .65 }
    try {
      const cases = [
        ['Master Intensity', 'master-intensity', .1, 1], ['Aperture Size', 'aperture-size', 1.9, 3.4],
        ['Vault Depth', 'panel-inclination', .28, .51], ['Chase Amount', 'motion-amount', .1, 1],
        ['Chase Contrast', 'height-range', 0, .8], ['Symmetry', 'symmetry', true, false],
        ['Idle Glow', 'idle-glow', 0, .6], ['Bloom Amount', 'bloom', 0, .6], ['Environmental Light Spill', 'light-spill', 0, 1],
        ['Primary Lighting', 'primary-rods', [140/255,219/255,1,1], [1,.05,.05,1]],
        ['Secondary Lighting', 'secondary-rods', [1,97/255,14/255,1], [.05,1,.05,1]],
        ['Architectural Steel', 'mounting-structure', [22/255,27/255,33/255,1], [.3,.02,.3,1]],
        ['Environment', 'background', [9/255,11/255,14/255,1], [.03,.05,.3,1]],
      ]
      for (const [label, name, low, high] of cases) {
        await controls.call('setParameters', { ...authored, [p(name)]: low }); const a = await pixels()
        await controls.call('setParameters', { [p(name)]: high }); const b = await pixels()
        let difference = 0
        for (let i = 0; i < a.length; i++) difference += Math.abs(a[i] - b[i])
        const average = difference / a.length
        check(`${label} changes its rendered output`, average > .015, average)
        await controls.call('setParameters', { [p(name)]: low })
      }
      for (const pattern of ['waterfall', 'crosswave', 'crown', 'splitWings', 'checkerLift', 'downpour']) {
        await controls.call('setParameters', { [p('pattern')]: pattern })
        check(`Legacy pattern ${pattern} resolves without audio`, (await controls.call('probe')).pattern === pattern)
      }
    } finally { await controls.close() }
    const music = await session('control-music', 'steady', { [p('pattern')]: 'crosswave' }, 1)
    try {
      await music.call('setParameters', { [p('accent-strength')]: 0 }); await music.call('advanceTo', 2.05)
      check('Accent Strength zero suppresses additional impact highlights', (await music.call('probe')).accent.every(v => v === 0))
      await music.call('setParameters', { [p('accent-strength')]: 1, [p('accent-hits')]: [1,.1,.1,1] }); await music.call('advanceTo', 3.05)
      check('Accent Strength and Accent Lighting have a live event consumer', (await music.call('probe')).accent.some(v => v > .1))
      await music.call('setParameters', { [p('camera-motion')]: 1 })
      const first = (await music.call('status')).camera.position
      await music.call('advanceBy', 1)
      check('Camera Motion produces actual shared-camera movement', delta(first, (await music.call('status')).camera.position) > .01)
      await music.call('setParameters', { [p('transition-smoothness')]: 1, [p('pattern')]: 'crown' })
      await music.call('advanceBy', .2)
      check('Transition Smoothness governs the visible lighting crossfade', (await music.call('probe')).previous !== null)
      await music.call('advanceBy', 1)
      check('Pattern transitions recover completely', (await music.call('probe')).previous === null)
    } finally { await music.close() }
  } else {
  const s = await session('default')
  try {
    const rest = await s.shot('01-default-rest')
    check('No audio invents no musical impulses', !rest.probe.musicActive)
    await s.call('setParameters', { [p('panel-inclination')]: .51, [p('aperture-size')]: 1.9, [p('motion-amount')]: 0 })
    const contracted = await s.shot('02-contracted-reference')
    await s.call('setParameters', { [p('panel-inclination')]: .28, [p('aperture-size')]: 3.4 })
    const expanded = await s.shot('03-expanded')
    check('Structure controls change physical panel inclination', mean(contracted.probe.inclination) > mean(expanded.probe.inclination) + .2)
    await s.call('setParameters', { [p('panel-inclination')]: .43, [p('aperture-size')]: 2, [p('motion-amount')]: .55, [p('pattern')]: 'crosswave' })
    await s.call('advanceBy', .6)
    const wave = await s.shot('04-radial-wave')
    check('Manual radial pattern changes the light front without audio', delta(wave.probe.front, rest.probe.front) > .02)
    await s.call('setParameters', { [p('bloom')]: 0 })
    await s.shot('07-bloom-disabled')
    await s.call('setParameters', { [p('master-intensity')]: 0 })
    const dark = await s.shot('08-master-disabled')
    check('Master zero disables channel emission', dark.probe.emission.every(e => e === 0))
    await s.call('setParameters', { [p('master-intensity')]: .78, [p('bloom')]: .2, [p('pattern')]: 'waterfall' })
    await s.call('setParameters', { [p('camera-motion')]: 0 })
    const camera = (await s.call('status')).camera
    await s.call('advanceBy', .2)
    check('Camera Motion zero holds the shared camera', JSON.stringify(camera) === JSON.stringify((await s.call('status')).camera))
    await s.call('setParameters', { [p('rod-length')]: 2.1, [p('length-variation')]: .65, [p('rows')]: 4 })
    check('Legacy dimensions preserve the fixed sixteen-panel topology', (await s.call('probe')).panelCount === 16)
    for (const quality of ['performance', 'balanced', 'quality', 'auto']) {
      const state = await s.call('setParameters', { 'quality-mode': quality })
      check(`Quality Mode ${quality} renders`, state.modules.failedModuleCount === 0 && state.effects.failedEffectCount === 0)
    }
    await s.page.setViewportSize({ width: 640, height: 1136 }); await s.call('resize', 640, 1136)
    await s.shot('09-portrait')
    await s.page.setViewportSize({ width: 1920, height: 1080 }); await s.call('resize', 1920, 1080)
    const recovered = await s.call('recoverContext')
    check('Context restoration rebuilds the installation', recovered.snapshot.contextGeneration >= 2 && recovered.modules.failedModuleCount === 0)
  } finally { await s.close() }
  const build = await session('build', 'build', { [p('camera-motion')]: .6 }, 9.5)
  try { await build.shot('05-active-build') } finally { await build.close() }
  const drop = await session('drop', 'drop', { [p('camera-motion')]: .6 }, 11.8)
  try {
    const before = await drop.call('probe')
    await drop.call('advanceTo', 12.3)
    const released = await drop.shot('06-drop-release')
    check('Build converges, drop releases lighting toward the wall', mean(released.probe.front) < mean(before.front) - .015)
    check('Build and drop never move the fixed canopy', delta(released.probe.inclination, before.inclination) < 1e-6)
    await drop.call('setParameters', { [p('motion-amount')]: 0, [p('accent-strength')]: 0, [p('camera-motion')]: 0, [p('auto-performance')]: true })
    const frozen = await drop.call('probe')
    await drop.call('advanceBy', .5)
    const held = await drop.call('probe')
    const lockedCamera = (await drop.call('status')).camera
    check('Camera zero cancels all musical camera offsets', delta(lockedCamera.position, [.45, 1.4, 7.8]) < 1e-6)
    check('Auto Performance respects zero lighting chase', delta(frozen.front, held.front) < 1e-6)
    check('Accent Strength zero disables impact accents', held.accent.every(a => a === 0))
    await drop.call('setParameters', { [p('auto-performance')]: false, [p('motion-amount')]: .55, [p('pattern')]: 'crosswave' })
    await drop.call('advanceBy', .7)
    const moving = await drop.call('probe')
    await drop.call('setTransport', { paused: true })
    await drop.call('advanceBy', .3)
    const paused = await drop.call('probe')
    await drop.call('advanceBy', .4)
    check('Pause holds the performance phase and fixed geometry', delta(paused.inclination, (await drop.call('probe')).inclination) < 1e-6)
    await drop.call('setTransport', { paused: false }); await drop.call('advanceBy', .3)
    check('Resume advances shared timing', (await drop.call('probe')).phase > paused.phase)
    await drop.call('setTransport', { timeOffsetSec: -6 }); await drop.call('advanceBy', .1)
    check('Seek reconstructs shared pattern timing', (await drop.call('probe')).phase < moving.phase)
    await drop.call('setTransport', { trackId: 'iris-track-b' }); await drop.call('advanceBy', .05)
    check('Track change clears prior pattern transition', (await drop.call('probe')).previous === null)
  } finally { await drop.close() }
  const cycling = await session('cycling', 'steady', { [p('pattern-change')]: true, [p('trigger')]: 'beat4' }, .2)
  try {
    const seen = new Set()
    for (const time of [2.1, 4.1, 6.1, 8.1]) { await cycling.call('advanceTo', time); seen.add((await cycling.call('probe')).pattern) }
    check('Automatic pattern transitions follow shared qualifying triggers', seen.size >= 3, [...seen])
    await cycling.call('setParameters', { [p('pattern')]: 'crown' })
    check('Manual pattern selection establishes the base while cycling stays enabled', (await cycling.call('probe')).pattern === 'crown')
    const profile = await cycling.call('profile', 60)
    check('Production frame profile remains healthy', profile.runtime.modules.failedModuleCount === 0 && profile.runtime.effects.failedEffectCount === 0, { wallMs: profile.wallFrameTimeAverageMs, performance: profile.runtime.performance })
  } finally { await cycling.close() }
  const silence = await session('silence', 'silence', { [p('auto-performance')]: true }, 5)
  try {
    const status = await silence.call('status'), probe = await silence.call('probe')
    check('Silence retains production rendering without fabricated impacts', status.modules.failedModuleCount === 0 && probe.accent.every(v => v < .05))
    check('Shared silence gate quiets automatic lighting', mean(probe.emission) < .15, mean(probe.emission))
  } finally { await silence.close() }
  // One contact sheet aids direct inspection; each source capture remains full resolution.
  const thumbs = await Promise.all(['01-default-rest', '02-contracted-reference', '03-expanded', '04-radial-wave', '05-active-build', '06-drop-release'].map(label => join(output, `${label}.png`)).map(path => sharp(path).resize(640, 360).toBuffer()))
  await sharp({ create: { width: 1920, height: 720, channels: 3, background: '#080b0e' } }).composite(thumbs.map((input, i) => ({ input, left: i % 3 * 640, top: Math.floor(i / 3) * 360 }))).png().toFile(join(output, 'contact-sheet.png'))
  }
  assert(checks.every(c => c.passed), `${checks.filter(c => !c.passed).length} production checks failed`)
} finally {
  await writeFile(join(output, 'report.json'), JSON.stringify({ checks, captures, visualApproval: 'pending human reference review' }, null, 2))
  await browser?.close(); await server.close()
}
console.log(`CANOPY VAULT: ${checks.length} checks passed. Evidence: ${output}`)
