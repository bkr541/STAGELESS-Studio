import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'
import { chromium } from '@playwright/test'
import sharp from 'sharp'

const output = 'artifacts/word-salad'
mkdirSync(output, { recursive: true })
const stage = process.argv[2] ?? process.env.WORD_SALAD_STAGE ?? 'core'
const port = stage === 'quality' || stage === 'framing' ? 5197 : 5196
const baseUrl = `http://127.0.0.1:${port}`
const report = { stage, passed: [], measurements: [], errors: [], renderer: null }
const server = await createServer({ server: { host: '127.0.0.1', port, strictPort: true }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({ headless: true, args: process.env.WORD_SALAD_SOFTWARE ? ['--enable-unsafe-swiftshader'] : [] })
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 720 }, deviceScaleFactor: 1 })
  page.on('pageerror', e => report.errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') report.errors.push(m.text()) })
  const api = (m, v) => page.evaluate(([method, value]) => globalThis.wordSaladReview[method](value), [m, v])
  const set = async (n, v) => { const result = await page.evaluate(([name, value]) => globalThis.wordSaladReview.set(name, value), [n, v]); assert.ok(result.ok, `set ${n}: ${JSON.stringify(result)}`) }
  const snapshot = () => api('snapshot'), advance = seconds => api('advance', seconds)
  const ready = () => page.waitForFunction(() => globalThis.wordSaladReview?.snapshot().modules.modules[0]?.inspection.renderReady, {}, { timeout: 60000 })
  const pixels = async () => sharp(await page.screenshot()).removeAlpha().raw().toBuffer()
  const diff = (a, b) => { assert.equal(a.length, b.length); let sum = 0; for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]); return sum / a.length }
  const capture = name => page.screenshot({ path: `${output}/${name}.png` })
  const inspection = async () => (await snapshot()).modules.modules[0].inspection
  await page.goto(`${baseUrl}/src/test/browser/cinema2-word-salad.html${process.env.WORD_SALAD_QUALITY ? `?quality=${process.env.WORD_SALAD_QUALITY}` : ''}`)
  await ready()
  report.renderer = await page.evaluate(() => { const gl = globalThis.document.getElementById('scene').getContext('webgl2'), debug = gl.getExtension('WEBGL_debug_renderer_info'); return debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) })
  const defaults = (await snapshot()).parameters.persistentValues
  const restore = name => set(name, defaults[`word-salad-${name}`])
  if (stage === 'core') {
    await advance(.8)
    const frames = []
    for (const pattern of ['globe', 'halo', 'ribbons', 'wave', 'helix', 'vortex']) {
      await set('pattern', pattern); await advance(.5)
      const image = await pixels()
      await capture(`pattern-${pattern}`)
      assert.ok(frames.every(f => diff(f.image, image) > .2), `${pattern} is a distinct composition`)
      assert.ok((await sharp(await page.screenshot()).stats()).channels.some(c => c.stdev > 12), `${pattern} visible typography`)
      frames.push({ pattern, image })
      const before = image; await advance(.35)
      const delta = diff(before, await pixels())
      report.measurements.push({ pattern, motion: delta }); assert.ok(delta > .01, `${pattern} has visible motion (${delta})`)
    }
    report.passed.push('six distinct, visibly moving native patterns and reference captures')
    await set('pattern', 'globe')
    for (const [name, low, high] of [['intensity', 0, 2], ['size', .5, 1.15], ['motion', 0, 1], ['spread', 0, 1], ['twist', 0, 1], ['repetitions', 1, 6], ['letter-spacing', 0, .2], ['line-spacing', .65, 1.25], ['text-scale', .5, 1.3], ['bloom', 0, .6], ['finish', 0, 1]]) {
      await set(name, low); const lo = await pixels(); await restore(name); const middle = await pixels()
      await set(name, high); const delta = diff(lo, await pixels())
      report.measurements.push({ control: name, difference: delta, middle: diff(lo, middle) })
      assert.ok(delta > .003, `${name} visibly changes output (${delta})`); await restore(name)
    }
    await set('pattern', 'halo'); await advance(1)
    await set('rear-dimming', 0); const flat = await pixels(); await set('rear-dimming', 1)
    assert.ok(diff(flat, await pixels()) > .05, 'rear dimming creates depth'); await restore('rear-dimming')
    const speedPhase = async speed => { await set('speed', speed); const before = (await inspection()).phase; await advance(.5); return (await inspection()).phase - before }
    assert.ok(await speedPhase(2) > (await speedPhase(.15)) * 5); await restore('speed')
    for (const name of ['background', 'primary', 'secondary', 'accent']) {
      const before = await pixels(); await set(name, [.1, .75, .2, 1]); const delta = diff(before, await pixels())
      assert.ok(delta > .01, `${name} has an independent visible consumer`); await restore(name)
    }
    report.passed.push('all scalar controls at min/default/max, speed and four palette roles')
    await set('pattern', 'wave'); await set('line-mode', 'three'); await set('text', 'Hello'); await set('line-2', 'WORLD'); await set('line-3', 'Étage!')
    const three = await pixels(); await capture('three-line-wave')
    const saved = await api('saveText'); await set('line-mode', 'one'); assert.ok(diff(three, await pixels()) > .1)
    await set('text', 'OTHER'); const recalled = await api('recallText', saved); assert.deepEqual(recalled, ['Hello', 'WORLD', 'Étage!'])
    await set('font', 'light'); const light = await pixels(); await set('font', 'bold'); assert.ok(diff(light, await pixels()) > .01)
    await set('line-mode', 'one'); await set('text', ''); assert.equal((await inspection()).atlasCount, 0, 'empty input has no hidden fallback')
    await restore('text'); await restore('font'); await restore('line-2'); await restore('line-3'); await restore('line-mode')
    await api('input', true)
    await page.getByRole('button', { name: 'Add text line', exact: true }).click()
    await page.getByRole('button', { name: 'Add text line', exact: true }).click()
    assert.equal(await page.locator('[data-cinema2-input-group] input[type="text"]').count(), 3)
    assert.equal(await page.getByRole('button', { name: 'Add text line', exact: true }).isDisabled(), true)
    await capture('source-three-lines')
    await api('input', false)
    report.passed.push('one/two/three-line Input, case/accent/font rendering, empty input and Text Scene save/recall')
    for (const [w, h] of [[1280, 720], [720, 720], [540, 960]]) {
      await page.setViewportSize({ width: w, height: h }); await set('pattern', 'globe'); await set('size', 1.15); await capture(`aspect-${w}x${h}`)
      const s = await snapshot(); assert.equal(s.render.failedPassCount, 0); assert.equal(s.modules.failedModuleCount, 0)
      const { data, info } = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true })
      let edge = 0
      for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) if (x < 2 || x >= info.width - 2 || y < 2 || y >= info.height - 2) edge = Math.max(edge, data[(y * info.width + x) * 3])
      assert.ok(edge < 25, 'maximum sculpture size stays inside frame')
    }
    report.passed.push('landscape, square and portrait framing at maximum size')
  } else if (stage === 'framing') {
    await set('pattern', 'wave'); await set('line-mode', 'three')
    await set('text', 'ONE'); await set('line-2', 'TWO'); await set('line-3', 'THREE')
    for (const [name, value] of [['motion', 1], ['spread', 1], ['text-scale', 1.3], ['line-spacing', 1.25], ['size', 1.15], ['reactivity', 1]]) await set(name, value)
    await api('music', { active: true, energy: 1, bass: 1, high: 1, vocal: 0 }); await advance(1)
    for (const [w, h] of [[1280, 720], [720, 720], [540, 960]]) {
      await page.setViewportSize({ width: w, height: h }); await capture(`wave-maximum-${w}x${h}`)
      const { data, info } = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true })
      let edge = 0
      for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) if (x < 2 || x >= info.width - 2 || y < 2 || y >= info.height - 2) edge = Math.max(edge, data[(y * info.width + x) * 3])
      assert.ok(edge < 25, 'maximum three-line wave stays within the camera-safe frame')
    }
    report.passed.push('maximum three-line wave with maximum motion, spread, text scale, spacing, size and audio energy fits landscape/square/portrait')
  } else if (stage === 'quality') {
    await api('timing', { paused: true, textTransitions: true })
    const phase = (await inspection()).phase
    await set('text', 'BEFORE'); await advance(.8)
    await set('text', 'AFTER'); const initial = await pixels()
    await advance(.32); const midpoint = await pixels()
    await advance(.4); assert.ok(diff(initial, midpoint) > .1); assert.ok(diff(midpoint, await pixels()) > .1)
    assert.equal((await inspection()).phase, phase, 'text-change transition completes while sculpture motion is paused')
    report.passed.push('global text-change animation finishes on the shared wall clock while playback is paused')
    await page.setViewportSize({ width: 640, height: 480 })
    for (const quality of ['low', 'medium', 'high']) {
      await page.goto(`${baseUrl}/src/test/browser/cinema2-word-salad.html?quality=${quality}`); await ready()
      await set('line-mode', 'three')
      for (const [key, text] of [['text', 'Wide typography with punctuation! ABCDEFGHIJKLMNO'], ['line-2', 'abcdefghijklmnopqrstuvwxyz 0123456789!? Étage'], ['line-3', 'W'.repeat(48)]]) await set(key, text.slice(0, 48))
      for (const pattern of ['globe', 'halo', 'ribbons', 'wave', 'helix', 'vortex']) {
        await set('pattern', pattern); await advance(.2)
        const s = await snapshot(), module = s.modules.modules[0].inspection
        assert.equal(s.modules.failedModuleCount, 0); assert.equal(s.render.failedPassCount, 0)
        assert.equal(module.atlasCount, 3); assert.ok(module.gpuBytes < 24 * 1024 * 1024)
        if (pattern === 'wave') { assert.ok(module.glyphInstances > 300); await capture(`${quality}-long-text`) }
        report.measurements.push({ quality, pattern, gpuBytes: module.gpuBytes, glyphInstances: module.glyphInstances })
      }
      if (quality !== 'high') await api('dispose')
    }
    report.passed.push('all six patterns at low/medium/high quality with three long lines and bounded GPU storage')
  } else {
    await integration({ page, api, set, snapshot, advance, ready, pixels, diff, capture, inspection, report })
  }
  const resources = await api('dispose'); assert.equal(resources.activeLeaseCount, 0, 'all renderer leases released')
  assert.deepEqual(report.errors, [])
  console.log(`WORD SALAD ${stage} acceptance passed (${report.passed.length} groups); renderer: ${report.renderer}`)
} catch (error) { report.errors.push(error.stack); throw error }
finally { writeFileSync(`${output}/${stage}-${process.env.WORD_SALAD_QUALITY ?? 'high'}-report.json`, JSON.stringify(report, null, 2)); await browser.close(); await server.close() }

async function integration({ page, api, set, snapshot, advance, ready, pixels, diff, capture, inspection, report }) {
  await api('timing', { hostSync: true })
  const quiet = { active: true, energy: 0, bass: 0, high: 0, vocal: 0, build: 0, event: null }
  await api('music', quiet); await advance(.5)
  const calm = await pixels(); await api('music', { ...quiet, energy: .95, bass: .95, high: .9 }); await advance(.35)
  assert.ok(diff(calm, await pixels()) > .05, 'shared Audio Intelligence changes geometry')
  for (const kind of ['kick', 'snare', 'downbeat', 'phrase', 'drop']) {
    await api('event', kind); await advance(.12)
    let envelope = (await snapshot()).live[kind]
    // Tempo-aware downbeats/phrases use the engine clock, not an arbitrary fixture hit between boundaries.
    for (let waited = 0; envelope <= .05 && ['downbeat', 'phrase'].includes(kind) && waited < 17; waited += .1) {
      await advance(.1); envelope = (await snapshot()).live[kind]
    }
    assert.ok(envelope > .05, `${kind} produces a resolved visual envelope (${envelope})`)
  }
  await api('timing', { paused: true }); const phase = (await inspection()).phase; await advance(.4); assert.equal((await inspection()).phase, phase)
  await api('timing', { paused: false }); await advance(.2); assert.ok((await inspection()).phase > phase)
  const phaseAfter = async (bpm, sync, hostSync = true) => {
    await set('bpm-sync', sync); await api('restart'); await ready(); await api('timing', { bpm, hostSync, paused: false }); await api('music', { ...quiet, energy: .4 }); await advance(1)
    return (await inspection()).phase
  }
  const fast = await phaseAfter(180, true), slow = await phaseAfter(60, true), offSlow = await phaseAfter(60, false), offFast = await phaseAfter(180, false), hostOff = await phaseAfter(60, true, false)
  assert.ok(fast > slow * 1.4); assert.ok(Math.abs(offSlow - offFast) < .15); assert.ok(Math.abs(hostOff - offSlow) < .15)
  report.measurements.push({ tempo: { fast, slow, offSlow, offFast, hostOff } })
  report.passed.push('shared continuous/event audio, pause/resume and BPM Sync including Audio Dock gate')

  await api('timing', { bpm: 120, hostSync: true }); await set('pattern-change', true); await set('trigger', 'kick'); await set('pattern', 'globe')
  await api('event', 'kick'); await advance(.2); const changed = (await inspection()).basePattern
  assert.notEqual(changed, 'globe'); await advance(.2); assert.equal((await inspection()).basePattern, changed)
  await set('pattern', 'wave'); assert.equal((await inspection()).basePattern, 'wave')
  assert.equal((await snapshot()).parameters.persistentValues['word-salad-pattern-change'], true)
  await api('inspector', true)
  await page.locator('#cinema2-parameter-word-salad-trigger').click()
  assert.deepEqual(await page.getByRole('option').allTextContents(), ['Beat', 'Kick', 'Snare', 'Downbeat', 'Every 2 Beats', 'Every 4 Beats', 'Bar', 'Every 4 Bars', 'Every 8 Bars', 'Phrase', 'Drop'])
  await capture('canonical-trigger-menu'); await page.keyboard.press('Escape')
  await set('pattern-change', false)
  assert.equal(await page.locator('#cinema2-parameter-word-salad-trigger').count(), 0)
  await api('inspector', false)
  report.passed.push('fresh trigger progression, duplicate suppression and immediate manual takeover preserving Pattern Change')

  await set('reactivity', 1); await set('auto-performance', true); await api('music', { ...quiet, energy: .9, bass: .8, high: .7, build: .9, sectionBuild: true, tension: .8 }); await advance(1)
  const saved = (await snapshot()).parameters.persistentValues
  assert.equal((await inspection()).patternControlsAutomatic, true)
  await api('inspector', true)
  await page.locator('.drc-header').first().waitFor()
  await capture('inspector-auto')
  const beforeSizes = await page.locator('.drc-group').evaluateAll(nodes => nodes.map(n => [n.getBoundingClientRect().width, n.getBoundingClientRect().height]))
  assert.ok(await page.locator('[data-live-mark]').count() > 0, 'shared live markers visible')
  await set('auto-performance', false)
  const afterSizes = await page.locator('.drc-group').evaluateAll(nodes => nodes.map(n => [n.getBoundingClientRect().width, n.getBoundingClientRect().height]))
  assert.deepEqual(afterSizes, beforeSizes, 'Auto Performance/live values do not resize groups')
  assert.equal((await snapshot()).parameters.persistentValues['word-salad-pattern'], saved['word-salad-pattern'])
  assert.equal((await snapshot()).live.speed, saved['word-salad-speed'])
  await api('inspector', false)
  report.passed.push('shared mood policy, live markers, Inspector lock and no layout shift, saved-value restoration')

  await set('pattern', 'ribbons'); await set('auto-performance', true)
  await api('music', { ...quiet, energy: .6, bass: .5, build: 0, sectionBuild: false }); await advance(.5)
  await api('event', 'drop'); await advance(.12)
  assert.equal((await inspection()).activePattern, 'globe', 'fresh drop temporarily performs the globe')
  await advance(2.8)
  assert.equal((await inspection()).activePattern, (await inspection()).basePattern, 'underlying progression resumes after bounded drop override')
  await api('music', { ...quiet, event: null, sectionBuild: false, sectionType: 'verse' }); await advance(2)
  const silent = await snapshot()
  assert.ok(silent.mood.silence > .9); assert.ok(silent.live.intensity < .15, 'shared silence quiets the show')
  assert.equal(silent.modules.modules[0].inspection.effectivePatternChange, false)
  const held = silent.modules.modules[0].inspection.basePattern
  await api('event', 'kick'); await advance(.12)
  assert.equal((await inspection()).basePattern, held); assert.equal((await snapshot()).live.kick, 0, 'silent beat-grid accent is gated')
  await api('event', 'drop'); await advance(.12); assert.ok((await snapshot()).live.drop > .05, 'drops remain ungated through silence')
  await set('auto-performance', false); await set('reactivity', 0); await api('music', { ...quiet, energy: 1, bass: 1, high: 1 }); await advance(.2)
  assert.equal((await snapshot()).live.bass, 0); assert.equal((await inspection()).patternControlsAutomatic, false)
  report.passed.push('bounded drop override/restoration, shared silence gate, ungated drop and hard-zero reactivity')

  await api('seek', .1); await advance(.1)
  const persistent = (await snapshot()).parameters.persistentValues
  await api('restart'); await ready(); assert.deepEqual((await snapshot()).parameters.persistentValues, persistent)
  assert.equal((await snapshot()).modules.failedModuleCount, 0)
  report.passed.push('seek and full resource disposal/re-entry preserve saved state')
}
