/* global window */
/** Real Cinema runtime/registry/render graph/Inspector; staged shared Audio Intelligence. */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import sharp from 'sharp'

const output = resolve('artifacts/cinema2-crossvault')
await mkdir(output, { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, clearScreen: false, logLevel: 'error' })
const errors = [], checks = [], captures = []
const resume = process.argv.includes('--resume')
const finish = process.argv.includes('--finish')
const tail = process.argv.includes('--tail') || finish
let browser
try {
  await server.listen()
  browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader'] })
  const page = await browser.newPage({ viewport: { width: resume ? 800 : 1600, height: resume ? 450 : 900 }, deviceScaleFactor: 1 })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errors.push(m.text()) })
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/src/test/browser/cinema2-crossvault.html`)
  await page.waitForFunction(() => window.crossvaultReview?.snapshot().modules.estimatedGpuBytes > 0, {}, { timeout: 90000 })
  const api = (method, ...args) => page.evaluate(([method, args]) => window.crossvaultReview[method](...args), [method, args])
  const set = async (key, value) => assert((await api('set', key, value)).ok, key)
  const snapshot = () => api('snapshot')
  const inspection = async () => (await snapshot()).modules.modules.find(m => m.moduleId === 'crossvault-machine')?.inspection
  const capture = async name => {
    const png = await page.locator('canvas').screenshot()
    await writeFile(`${output}/${name}.png`, png); captures.push(name)
    return png
  }
  const pixels = png => sharp(png).removeAlpha().raw().toBuffer()
  const difference = async (a, b) => {
    const [x, y] = await Promise.all([pixels(a), pixels(b)])
    let change = 0
    for (let i = 0; i < x.length; i++) change += Math.abs(x[i] - y[i])
    return change / x.length
  }
  // Allow shared model shader/environment preparation; timestamp remains fixed.
  await page.waitForFunction(() => window.crossvaultReview.snapshot().modules.modules.some(m => m.inspection?.renderReady && m.inspection?.etching?.dirty === false), {}, { timeout: 90000 })
  await set('camera-motion', false)
  let front = resume ? await page.locator('canvas').screenshot() : await capture(process.argv.includes('--draft') ? 'draft-front' : 'front')
  const stats = await sharp(front).stats(); assert(stats.channels[0].stdev > 12, 'Nonblank authored geometry')
  if (!resume) {
    await sharp(front).resize(400, 225).toFile(`${output}/stage-preview.png`)
    await api('music', { active: true, energy: .85, bass: .9, high: .8, sectionType: 'chorus' })
    await set('pattern', 'relay'); await api('advance', 1.2)
    for (const view of ['hero', 'axial', 'low', 'high', 'etch']) { await set('camera-mode', view); await api('advance', .6); await capture(`view-${view}`) }
  }
  await set('camera-mode', 'hero')
  if (process.argv.includes('--draft') || process.argv.includes('--views')) {
    assert.deepEqual(errors, []); console.log(`Draft native captures: ${output}`)
  } else {
    // Full-resolution reference views above; focused controls/audio at stage-view resolution.
    await page.setViewportSize({ width: 800, height: 450 })
    front = await page.locator('canvas').screenshot()
    const report = []
    if (!tail) {
    for (const pattern of ['docked', 'crossfire', 'relay', 'compression', 'breakout', 'counterphase', 'throat', 'service']) {
      await set('pattern', pattern); await api('advance', .6)
      const png = await capture(`pattern-${pattern}`)
      if (pattern !== 'docked') assert(await difference(front, png) > .05, `Visible ${pattern}`)
    }
    checks.push('Eight native pattern captures')
    console.log(checks.at(-1))
    // Model replacement traverses the actual shared Source binding and slot.
    const binding = version => `user-model:11111111-1111-4111-8111-111111111111:${version}`
    for (const [name, version] of [['wide', 1], ['tall', 2], ['deep', 3]]) {
      await set('model', binding(version))
      await page.waitForFunction(v => window.crossvaultReview.snapshot().modules.modules.some(m => m.inspection?.userModel?.binding.endsWith(`:${v}`) && m.inspection.userModel.status === 'ready' && !m.inspection.etching.dirty), version)
      await capture(`model-${name}`)
    }
    await set('model', binding(6)); await set('model', binding(1)); await page.waitForTimeout(300)
    assert.equal((await inspection()).userModel.binding, binding(1)); assert.equal((await snapshot()).fixtureLeases, 1)
    await set('model', binding(5)); await page.waitForTimeout(100)
    assert.notEqual((await inspection()).userModel.status, 'ready')
    assert.equal((await snapshot()).fixtureLeases, 0)
    await set('model', 'default-model'); await page.waitForTimeout(100)
    checks.push('Wide/tall/deep front projection, rapid replacement, failure fallback and lease release')
    console.log(checks.at(-1))

    await set('pattern', 'relay')
    const controls = (await snapshot()).parameters.persistentValues
    for (const [key, min, max] of [
      ['intensity', 0, 1], ['motion-amount', 0, 1], ['arm-articulation', 0, 1], ['armor-deployment', 0, 1],
      ['armor-articulation', 0, 1], ['jaw-opening', 0, 1], ['shell-clearance', .12, .5], ['rear-travel', 0, 1],
      ['coverage', 0, 1], ['tunnel-depth', .2, 1], ['model-scale', .5, 1], ['model-x', -.12, .12], ['model-y', -.12, .12],
      ['etch-depth', 0, .09], ['hero-emission', 0, 1], ['bloom', 0, 1], ['atmosphere', 0, 1],
      ['reflection', 0, 1], ['shadow', 0, 1], ['spill', 0, 1], ['finish', 0, 1],
    ]) {
      await set(key, min); const a = await page.locator('canvas').screenshot()
      await set(key, max); const b = await page.locator('canvas').screenshot()
      const delta = await difference(a, b); report.push({ key, delta }); assert(delta > .0001, `${key} visible output (${delta})`)
      await set(key, controls[`crossvault-${key}`])
    }
    for (const key of ['armor', 'trim', 'primary', 'secondary', 'service', 'background']) {
      await set(key, [1, .08, .02, 1]); const changed = await page.locator('canvas').screenshot()
      await set(key, controls[`crossvault-${key}`]); const restored = await page.locator('canvas').screenshot()
      const delta = await difference(changed, restored); report.push({ key, delta }); assert(delta > .005, `${key} palette consumer`)
    }
    checks.push('Twenty scalar controls at extremes; six independent palette roles')
    console.log(checks.at(-1))
    } else if (!finish) {
      await set('pattern', 'relay'); await api('advance', .6)
      await set('background', [1, .08, .02, 1]); const changed = await page.locator('canvas').screenshot()
      await set('background', [16/255, 24/255, 39/255, 1]); const restored = await page.locator('canvas').screenshot()
      const delta = await difference(changed, restored); assert(delta > .005, 'Background palette reaches enclosed architecture')
      report.push({key:'background',delta}); checks.push('Background palette regression')
    }
    if (!finish) {
    await api('music', { active: true, energy: .1, bass: .05, high: .05, sectionType: 'breakdown' })
    await api('advance', 1); await capture('calm')
    await api('music', { energy: .85, bass: .9, high: .8, sectionType: 'chorus' })
    await api('advance', 1); await capture('driving')
    await set('reactivity', 0); const quiet = await page.locator('canvas').screenshot()
    await set('reactivity', 1); await api('event', 'kick'); await api('advance', .1)
    const kick = await capture('kick'); assert(await difference(quiet, kick) > .01)
    await api('music', { build: .9, sectionType: 'build', sectionBuild: true }); await api('advance', 2); await capture('build')
    await api('event', 'drop'); await api('advance', .2); await capture('drop')
    const before = (await snapshot()).camera
    await api('advance', .5); assert.deepEqual((await snapshot()).camera.position, before.position, 'Camera Motion OFF hard gate')
    await set('pattern-change', true); await set('trigger', 'kick'); await api('advance', .1)
    const base = (await inspection()).basePattern
    await api('event', 'kick'); await api('advance', .1)
    const advanced = (await inspection()).basePattern; assert.notEqual(advanced, base)
    await api('advance', .01); assert.equal((await inspection()).basePattern, advanced)
    await set('pattern', 'docked'); assert.equal((await inspection()).activePattern, 'docked')
    assert.equal((await snapshot()).parameters.persistentValues['crossvault-pattern-change'], true)
    checks.push('Shared fixture band/event response; fresh Trigger advance, duplicate suppression and manual Pattern preservation')
    } else {
      await api('music', { active: true, energy: .85, bass: .9, high: .8, sectionType: 'chorus' })
      await api('advance', .6)
    }
    await api('inspector', true)
    await page.setViewportSize({ width: 1600, height: 1200 })
    await set('auto-performance', false)
    const rowHeights = () => page.locator('[data-cinema2-control-type="float"] .rv-ctrl-row').evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().height))
    const heights = await rowHeights()
    assert(heights.length > 0, 'Inspector exposes actual slider rows')
    await set('auto-performance', true); await api('advance', 1)
    assert.deepEqual(await rowHeights(), heights, 'Live indicators do not shift slider heights')
    assert(await page.locator('[data-live-mark]').count() > 0, 'Driven controls expose live markers')
    assert(await page.getByRole('button', { name: 'Reset Parameters', exact: true }).isDisabled())
    assert(await page.getByLabel('BPM Sync', { exact: true }).isEnabled())
    assert((await inspection()).patternControlsAutomatic)
    await capture('inspector-auto')
    await page.screenshot({ path: `${output}/inspector.png` })
    await set('auto-performance', false); await api('inspector', false)
    checks.push('Shared automatic policy and Inspector slider layout stability')
    // The same transport at 180 BPM must drive faster than the authored 90 BPM free clock.
    await api('timing', { bpm: 180, hostSync: true })
    await set('bpm-sync', false); let start = (await inspection()).phase
    await api('advance', .6); const free = (await inspection()).phase - start
    await set('bpm-sync', true); start = (await inspection()).phase
    await api('advance', .6); const synced = (await inspection()).phase - start
    assert(synced > free * 1.25, `Shared BPM consumer: ${synced} vs ${free}`)
    for (const key of ['motion-rate', 'relay-rate']) {
      const field = key === 'motion-rate' ? 'phase' : 'routePhase'
      await set(key, .25); start = (await inspection())[field]; await api('advance', .3)
      const slow = ((await inspection())[field] - start + 1) % 1
      await set(key, 2); start = (await inspection())[field]; await api('advance', .3)
      const fast = ((await inspection())[field] - start + 1) % 1
      assert(fast > slow * 2, `${key} timing consumer`); await set(key, 1)
    }
    checks.push('BPM Sync and independent mechanical/fixture rate consumers')
    for (const [width, height] of [[900, 900], [540, 960], [1600, 900]]) {
      await page.setViewportSize({ width, height }); await capture(`aspect-${width}x${height}`)
      assert((await snapshot()).camera.viewMatrix.every(Number.isFinite))
    }
    await api('timing', { paused: true }); const phase = (await inspection()).phase
    await api('advance', .5); assert.equal((await inspection()).phase, phase)
    await api('timing', { paused: false }); await api('seek', 1); await api('advance', .1)
    const saved = (await snapshot()).parameters.persistentValues
    await api('restart')
    await page.waitForFunction(() => window.crossvaultReview.snapshot().modules.modules.some(m => m.inspection?.renderReady && m.inspection?.etching?.dirty === false), {}, { timeout: 90000 })
    assert.deepEqual((await snapshot()).parameters.persistentValues, saved)
    checks.push('Square/portrait/wide resize; pause/seek; persisted re-entry')
    const final = await snapshot(), resources = await api('dispose')
    assert.equal(final.modules.failedModuleCount, 0); assert.equal(final.render.failedPassCount, 0)
    assert.equal(resources.activeLeaseCount, 0); assert.equal(resources.activeSurfaceCount, 0)
    assert.deepEqual(errors, [])
    await writeFile(`${output}/report.json`, JSON.stringify({ checks, controls: report, captures, errors, resources, final }, null, 2))
    console.log(`PASS CROSSVAULT production-canvas acceptance: ${checks.length} groups; ${captures.length} captures. ${output}`)
  }
} finally { await browser?.close(); await server.close() }
