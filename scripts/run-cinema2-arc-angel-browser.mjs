/* global window, document */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import sharp from 'sharp'

// Real Cinema2Runtime + shared Audio Intelligence / choreography, served by Vite.
// PLAYWRIGHT_BASE_URL defaults to http://127.0.0.1:5173. Evidence is ignored.
const output = 'artifacts/arc-angel-review'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: true, args: process.env.ARC_ANGEL_HARDWARE === '1' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'] })
const report = { passed: [], measurements: [], errors: [], modelRequests: [] }
const W = 640, H = 360
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } })
  page.on('pageerror', e => report.errors.push(e.message))
  page.on('request', request => { if (!/[?&]import(?:&|$)/.test(request.url()) && /\.(?:glb|gltf)(?:\?|$)|__stageless_arc_angel/.test(request.url())) report.modelRequests.push(request.url()) })
  const api = (method, value) => page.evaluate(([m, v]) => window.arcAngelReview[m](v), [method, value])
  const set = (name, value) => page.evaluate(([n, v]) => window.arcAngelReview.set(n, v), [name, value])
  const snapshot = () => api('snapshot'), advance = s => api('advance', s)
  const inspect = async () => (await snapshot()).modules.modules[0].inspection
  const ready = () => page.waitForFunction(() => window.arcAngelReview?.snapshot().modules.modules[0]?.inspection?.renderReady === true, {}, { timeout: 90000 })
  const capture = name => page.screenshot({ path: `${output}/${name}.png` })
  const pixels = async () => sharp(await page.screenshot()).removeAlpha().raw().toBuffer()
  const difference = (a, b, region = [0, 0, W, H]) => {
    const [x0, y0, x1, y1] = region; let sum = 0
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) for (let c = 0; c < 3; c++) { const i = (y * W + x) * 3 + c; sum += Math.abs(a[i] - b[i]) }
    return sum / ((x1 - x0) * (y1 - y0) * 3)
  }
  await page.goto(`${process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:5173'}/src/test/browser/cinema2-arc-angel.html`)
  await ready()
  report.renderer = await page.evaluate(() => {
    const gl = document.querySelector('canvas').getContext('webgl2'), debug = gl.getExtension('WEBGL_debug_renderer_info')
    return debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
  })
  await set('camera-motion', false); await advance(.1)
  assert.equal((await inspect()).provenance, 'supplied-body-adaptation')
  assert.equal((await inspect()).bodyTopology,'continuous-skinned')
  assert.equal((await inspect()).bodyTriangles,5176)
  assert.equal((await inspect()).wingJoints, 6)
  assert.equal((await inspect()).armRigs, 2)
  assert.equal((await inspect()).architecture, false)
  assert.equal((await inspect()).celestialSatellites, 7)
  assert.equal((await inspect()).celestialTetrahedra, 2)
  assert.equal((await inspect()).celestialDiamondCages, 2)
  assert.equal((await inspect()).celestialOrbs, 3)
  assert.equal((await inspect()).celestialDiagramSegments, 20)
  assert.equal((await inspect()).celestialDiagramNodes, 22)
  assert.equal((await inspect()).ascensionPose, 0, 'Idle does not enter the enhanced performance pose')
  await page.setViewportSize({ width: 1500, height: 864 }); await advance(.04); await capture('celestial-enhanced-production')
  await set('model-visible', false); await capture('celestial-geometry-only'); await set('model-visible', true)
  await page.setViewportSize({ width: W, height: H }); await advance(.04)
  const baseline = await pixels(); await capture('original-baseline')
  await set('model-visible', false); const absent = await pixels()
  const heroDifference = difference(baseline, absent, [140, 35, 500, 330])
  assert(heroDifference > 5, `The original hero is visible, not only its background (${heroDifference})`)
  await set('model-visible', true)
  report.measurements.push({ heroDifference }); report.passed.push('Continuous supplied body visible; six original wing joints; registered local body, wing and orb assets only')

  // Manual changes at held time isolate geometry, not the moving background.
  for (const [control, low, high] of [['wing-spread', 0, 1], ['wing-motion', 0, 1], ['arm-spread', 0, 1], ['articulation', 0, 1], ['movement', 0, 1], ['model-scale', .65, 1.12], ['animation-blend', 0, 1], ['levitation', 0, 1], ['halo-scale', .6, 1.4]]) {
    await set(control, low); const off = await pixels(); await set(control, high); const change = difference(off, await pixels())
    assert(change > .01, `${control} changes the rendered geometry (${change})`)
    report.measurements.push({ control, change })
    const defaults = { 'wing-spread': .82, 'wing-motion': .85, 'arm-spread': .75, articulation: .9, movement: .95, 'model-scale': 1, 'animation-blend': .95, levitation: .65, 'halo-scale': 1 }
    await set(control, defaults[control])
  }
  report.passed.push('Wing/arm spread, articulation, motion, scale, blend, levitation and halo controls visibly change geometry')
  for (const [control, value] of Object.entries({ 'environment-density': .55, 'ring-intensity': .8, 'fragment-formation': .7, 'platform-lighting': .8, 'crown-reactor': .8, 'fixture-lighting': .8, 'pillar-lighting': .85 })) {
    await set(control, 0); const off = await pixels(); await set(control, 1); const change = difference(off, await pixels())
    assert(change > .01, `${control} visibly controls the celestial geometry (${change})`)
    report.measurements.push({ control, change }); await set(control, value)
  }
  report.passed.push('Seven reference satellites and celestial diagram present; backdrop, fragments, frame inlays, nodes and arcs obey their controls')

  const signatures = []
  for (const pattern of ['awakening', 'divine-orbit', 'communion', 'ascension', 'revelation', 'eclipse', 'judgment', 'transcendence', 'procession', 'incantation', 'cathedral', 'dissolution']) {
    await set('pattern', pattern); const current = await pixels()
    assert(signatures.every(previous => difference(previous, current) > .02), `${pattern} has a distinct rendered pose`)
    signatures.push(current); await capture(`pattern-${pattern}`)
  }
  report.passed.push('All twelve choreography programs render distinct poses')
  const paletteDefaults = JSON.parse((await snapshot()).saved).values
  for (const [role, value] of [['body', [.05, .20, .9, 1], [1, .94, .84, 1]], ['primary', [.08, .6, 1, 1], [1, .43, .09, 1]], ['secondary', [.05, 1, .4, 1], [1, .075, .035, 1]], ['accent', [.1, .6, 1, 1], [1, .85, .55, 1]], ['structural', [.4, .05, .3, 1], [.27, .16, .09, 1]], ['background', [.1, .04, .22, 1], [.018, .009, .012, 1]]]) {
    const before = await pixels(); await set(role, value); const change = difference(before, await pixels()); assert(change > .01, `${role} visibly changes its role`); await set(role, paletteDefaults[`arc-angel-${role}`])
    report.measurements.push({ palette: role, change })
  }
  report.passed.push('Six independently resolved palette roles change the rendered output')

  await set('pattern', 'awakening')
  await api('music', { energy: .2, bass: .1, high: .1 }); await advance(.15)
  const quiet = await pixels()
  await api('music', { energy: .9, bass: 1, high: .9, build: .9 }); await advance(.2)
  const energetic = await pixels(); const audioDifference = difference(quiet, energetic, [140, 35, 500, 330])
  assert(audioDifference > .5, `Shared musical channels move/light the hero (${audioDifference})`)
  await api('event', 'snare'); await advance(.12); const accented = await pixels(); assert(difference(energetic, accented) > .1, 'Shared snare event changes the rendered picture')
  await api('event', 'drop'); await advance(.18); await capture('audio-drop')
  report.passed.push('Quiet/build energy, snare and drop reach the real rendered sculpture')

  // Reference pose is a temporary joint blend on the existing musical timeline.
  const poseControls={'motion-safety':'full',movement:1,articulation:1,'animation-blend':1,'wing-motion':1,'wing-spread':1}
  for(const [key,value] of Object.entries(poseControls))await set(key,value)
  await set('pattern','ascension');await api('music',{energy:1,build:0,vocal:0,event:null})
  await api('seek',0);await advance(4)
  const raised=await inspect();assert(raised.ascensionPose>.95,'Ascension reaches the raised-wing reference pose')
  await capture('reference-raised-wing-pose')
  await api('timing',{paused:true});await advance(.05);const held=await inspect(),heldPixels=await pixels()
  await advance(.3);assert.equal((await inspect()).ascensionPose,held.ascensionPose)
  assert(difference(heldPixels,await pixels())<.08,'Paused enhanced pose remains held')
  await api('timing',{paused:false})
  await set('reactivity',1)
  await api('event','drop');await advance(.45)
  const celestialDrop=await inspect()
  // The deterministic upstream event has 0.95 confidence; preserve that authority.
  assert(celestialDrop.dropPose>.94,`A shared drop reaches the outstretched reference pose: ${JSON.stringify(celestialDrop)}`)
  assert(celestialDrop.ascensionPose<.05,'The drop pose takes priority over ascension')
  await capture('reference-celestial-drop')
  await api('timing',{paused:true});await advance(.05);const dropHeld=await inspect(),dropHeldPixels=await pixels()
  await advance(.3);assert.equal((await inspect()).dropPose,dropHeld.dropPose)
  assert(difference(dropHeldPixels,await pixels())<.08,'Paused celestial drop remains held')
  await api('timing',{paused:false});await advance(2.7)
  assert((await inspect()).dropPose<.001,'Drop releases back into the current choreography')
  assert.equal(JSON.parse((await snapshot()).saved).values['arc-angel-pattern'],'ascension')
  await set('reactivity',.75)
  report.passed.push('Shared drop enters, holds and releases the distinct celestial pose without changing the saved pattern')
  for(const [key,value] of Object.entries({'motion-safety':'reduced',movement:.95,articulation:.9,'animation-blend':.95,'wing-motion':.85,'wing-spread':.82}))await set(key,value)
  report.passed.push('Raised-wing reference pose reached through shared music/pattern phase and held during pause')

  await set('pattern-change', true); await set('trigger', 'snare'); await set('pattern', 'communion')
  assert.equal((await inspect()).basePattern, 'communion')
  await api('event', 'snare'); await advance(.14); const triggered = (await inspect()).basePattern
  assert.notEqual(triggered, 'communion'); await advance(.04); assert.equal((await inspect()).basePattern, triggered)
  assert.equal(JSON.parse((await snapshot()).saved).values['arc-angel-pattern-change'], true)
  await set('pattern-change', false)
  report.passed.push('Fresh shared triggers advance once and preserve the saved Pattern Change permission')

  await api('timing', { paused: true }); await advance(.05); const paused = await inspect(); const pausedPixels = await pixels()
  await advance(.3); assert.equal((await inspect()).phase, paused.phase); assert(difference(pausedPixels, await pixels()) < .08, 'Paused image is held')
  await api('timing', { paused: false }); await advance(.15); assert((await inspect()).phase > paused.phase)
  await set('motion-safety', 'lockoff'); const locked = (await inspect()).phase; await advance(.15); assert.equal((await inspect()).phase, locked)
  await set('motion-safety', 'full'); await api('seek', 20); await advance(.1); assert(Number.isFinite((await inspect()).phase))
  report.passed.push('Pause/resume, Lock Off and seek keep bounded, coherent poses')

  await api('music', { energy: .6, bass: .4, build: 0 }); await set('camera-motion', true)
  for (const mode of ['celestial-orbit', 'divine-approach', 'ascension', 'cathedral-flythrough', 'cinematic-impact', 'manual']) {
    await set('camera-mode', mode); await advance(.1); const camera = (await snapshot()).camera
    assert(camera.position.every(Number.isFinite)); assert(camera.position[2] > 8); assert(camera.fovDegrees < 56)
  }
  const saved = (await snapshot()).saved; await set('auto-performance', true); await api('music', { energy: 1, bass: .9, build: .95, sectionType: 'build' }); await advance(.25)
  const automatic = await snapshot(); assert(automatic.mood); assert.equal(JSON.parse(automatic.saved).values['arc-angel-pattern'], JSON.parse(saved).values['arc-angel-pattern'])
  await set('auto-performance', false)
  report.passed.push('Six close camera modes and shared Auto Performance preserve authored settings')

  for (const [width, height] of [[360, 640], [960, 360]]) {
    await page.setViewportSize({ width, height }); await advance(.05); await capture(`aspect-${width}x${height}`)
    assert.equal((await snapshot()).render.failedPassCount, 0)
  }
  await page.setViewportSize({ width: W, height: H }); await api('restart'); await ready(); await advance(.1)
  const status = await snapshot(); assert.equal(status.modules.failedModuleCount, 0); assert.equal(status.render.failedPassCount, 0); assert.equal(status.effects.failedEffectCount, 0)
  const resources = await api('dispose'); assert.equal(resources.activeLeaseCount, 0)
  assert.deepEqual(report.errors, []); assert(report.modelRequests.length>=1);assert(report.modelRequests.every(url=>/\/cinema2\/models\/arc-angel\/(body-source|wings|orb-of-chi|time-orb)\.glb/.test(url)))
  report.passed.push('Portrait/ultrawide, preset re-entry and resource disposal; no module/pass/effect failures')
  await writeFile(`${output}/report.json`, JSON.stringify(report, null, 2))
  console.log(JSON.stringify(report, null, 2))
} catch (error) {
  await writeFile(`${output}/report.json`, JSON.stringify({ ...report, failure: String(error) }, null, 2)); throw error
} finally { await browser.close() }
