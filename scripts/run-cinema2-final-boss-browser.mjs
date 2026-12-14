/* global window */
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { chromium } from '@playwright/test'
import sharp from 'sharp'

// FINAL BOSS phase 5 evidence (HUD, impact words and arcade effects on top of the phase 4 patterns and the phase 3 music wiring): real native output of the deterministic encounter captured at exact simulation times (the hidden development preview), the
// phase 1 regression (controls, aspect fit, static off, motion, lifecycle and independence checks), and the music wiring: explicit synthetic upstream frames
// go through the real shared choreography into the module, and every accepted or ignored intent is logged with its id and timestamp. The clock is virtual;
// no real track is loaded, so this is NOT evidence about a real song.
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
  const shot = async (name, sec) => { const png = await decode(await api('captureAt', sec)); await writeFile(path.join(output, `${name}.png`), png); return raw(png) }
  /** Starts a fresh development-preview encounter running `move` (the hidden switch, off by default): off then on rebuilds it, so its time is 0 right now. */
  let origin = 0
  const restart = async move => { await api('set', 'previewCombat', false); await api('set', 'previewMove', move); await api('set', 'previewCombat', true); origin = await api('clockSec') }
  /** A capture `sim` simulated seconds after the last restart (the simulation time and the virtual clock advance together). */
  const at = (name, sim) => shot(name, origin + sim)
  const next = async (period, phase) => { const now = await api('clockSec'); return Math.ceil((now + 0.06 - phase) / period) * period + phase }

  await api('load'); await api('settle')
  const prepared = await api('status')
  assert.equal(prepared.modules.failedModuleCount, 0, JSON.stringify(prepared.modules)); assert.equal(prepared.render.failedPassCount, 0, JSON.stringify(prepared.render))

  // 1. The scripted battle at 1920x1080, captured at exact simulation times of the Full Cycle (beam at 0.5 s, volley 1.5 s, counter 3.6 s,
  //    critical 4.7 s, finisher 11.8 s, reset 13.4 s). Timings are the Phase 2 starting points: a beam is 100 ms on screen.
  await restart('cycle')
  const idle = await at('1080-idle', 0.3)
  const charge = await at('1080-cycle-charge', 0.6)
  const beam = await at('1080-cycle-beam', 0.68)
  const ring = await at('1080-cycle-ring', 0.85)
  const diamonds = await at('1080-cycle-diamonds', 1.72)
  const counter = await at('1080-cycle-counter', 3.8)
  const counterRing = await at('1080-cycle-counter-ring', 3.95)
  const critical = await at('1080-cycle-critical', 4.86)
  const exposed = await at('1080-cycle-armor-exposed', 5.8)
  const armorCritical = await at('1080-cycle-armor-critical', 11.4)
  const collapse = await at('1080-cycle-finisher-collapse', 12.05)
  const defeated = await at('1080-cycle-defeated', 12.9)
  const afterReset = await at('1080-cycle-reset', 13.8)
  const poses = [idle, charge, beam, ring, diamonds, counter, counterRing, critical, exposed, armorCritical, collapse, defeated]
  for (let i = 0; i < poses.length; i += 1) for (let j = i + 1; j < poses.length; j += 1) assert(different(poses[i], poses[j]), `capture ${i} and ${j} must differ`)
  assert(diffCount(idle, beam) > 2000, 'the beam must visibly change the picture')
  assert(diffCount(idle, counter) > 1500, 'the counter must visibly change the picture')
  assert(diffCount(idle, exposed) > 600, 'the exposed armor stage must differ from full armor')
  assert(diffCount(exposed, armorCritical) > 600, 'the critical armor stage must differ from exposed')
  assert(diffCount(armorCritical, defeated) > 3000, 'the defeat must visibly change the boss')
  assert(diffCount(defeated, afterReset) > 3000, 'the reset must restore the boss from the defeat')
  // The isolated defeat move walks the same stages on its own loop: full, exposed, critical, collapse, hold, reset.
  await restart('defeat')
  await at('1080-defeat-full', 1.0); await at('1080-defeat-exposed', 3.2); await at('1080-defeat-critical', 5.3); await at('1080-defeat-collapse', 5.95); await at('1080-defeat-hold', 6.6)
  await restart('beam'); await at('1080-beam-only', 0.27)
  await restart('counter'); await at('1080-counter-only', 0.3)
  await restart('projectile'); await at('1080-projectile-only', 0.36)
  await restart('impact'); await at('1080-critical-only', 0.3)

  // 1b. Phase 5: the HUD, the impact words and the effects at the planned states and at three output sizes. The HUD is drawn in screen coordinates
  //     and the arena's punch never moves it.
  const brightHash = (pixels, width, x0, y0, x1, y1) => { let count = 0, hash = 0; for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) { const i = (y * width + x) * 3; if (pixels[i] > 200 && pixels[i + 1] > 200 && pixels[i + 2] > 200) { count += 1; hash = (hash * 31 + x * 7 + y) % 1000003 } } return { count, hash } }
  const states = [['idle', 0.3], ['beam', 0.68], ['projectile', 1.72], ['counter', 3.8], ['critical', 4.86], ['ko', 12.2]]
  const p5Report = {}
  for (const [width, height, label] of [[1920, 1080, '1080'], [1280, 720, '720p'], [540, 960, 'narrow']]) {
    await api('reset'); await page.setViewportSize({ width, height }); await api('resize'); await api('settle'); await restart('cycle')
    const frames = {}
    for (const [state, sim] of states) frames[state] = await at(`p5-${label}-${state}`, sim)
    const scale = Math.min(width / 960, height / 540), offX = Math.round((width - 960 * scale) / 2), offY = Math.round((height - 540 * scale) / 2)
    const title = brightHash(frames.idle, width, offX + Math.round(462 * scale), offY + Math.round(40 * scale), offX + Math.round(660 * scale), offY + Math.round(70 * scale))
    assert(title.count > 40, `${label}: the HUD title must be drawn (${title.count} bright pixels)`)
    assert(diffCount(frames.idle, frames.beam) > 1500, `${label}: the beam must change the picture`)
    assert(diffCount(frames.idle, frames.counter) > 800, `${label}: the counter must change the picture`)
    assert(diffCount(frames.idle, frames.ko) > 2500, `${label}: the K.O. must change the picture`)
    const list = Object.values(frames)
    for (let i = 0; i < list.length; i += 1) for (let j = i + 1; j < list.length; j += 1) assert(different(list[i], list[j]), `${label}: states ${i} and ${j} must differ`)
    p5Report[label] = { width, height, titleBrightPixels: title.count }
  }
  await api('reset'); await page.setViewportSize({ width: 1920, height: 1080 }); await api('resize'); await api('settle')
  // The K.O. lettering and the HUD against the same state without them (same simulation time), and the static HUD under a full punch.
  await restart('cycle'); const withWords = await at('p5-ko-words', 12.2)
  await api('reset'); await api('set', 'impactTextVisibility', false); await restart('cycle'); const noWords = await at('p5-ko-no-words', 12.2)
  assert(diffCount(withWords, noWords) > 2500, 'the K.O. lettering must be drawn over the defeat')
  await api('reset'); await api('set', 'hudVisibility', false); await restart('cycle'); const noHud = await at('p5-ko-no-hud', 12.2)
  assert(diffCount(withWords, noHud) > 1500, 'the HUD must be drawn')
  await api('reset'); await api('set', 'screenShake', 0); await restart('impact'); const calm = await at('p5-hud-calm', 0.3)
  await api('reset'); await api('set', 'screenShake', 1); await restart('impact'); const punched = await at('p5-hud-punched', 0.3)
  assert(diffCount(calm, punched) > 800, 'the punch must move the arena')
  assert.deepEqual(brightHash(calm, 1920, 924, 80, 1320, 140), brightHash(punched, 1920, 924, 80, 1320, 140), 'the HUD title must not move with the arena')
  await api('reset')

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
  await restart('idle')
  const motionA = await at('motion-a', 0.5); const motionB = await at('motion-b', 1.5)
  assert(different(motionA, motionB), 'Motion must visibly move the idle composition')
  await api('set', 'motion', 0)
  const heldA = await at('motion0-a', 2.5); const heldB = await at('motion0-b', 3.5)
  assert(!different(heldA, heldB) || diffCount(heldA, heldB) < 400, 'Motion 0 must hold the body baseline (only the background fans may turn)')
  await api('set', 'motion', 0.65)

  // 4. Every control changes the picture. A visual control is compared at the same simulation time (the clock is held, so the encounter state
  //    is identical) and changes only the control. Controls that decide what the scripts do are compared across two restarts.
  const BEAM = 0.27, CRITICAL = 0.3, VOLLEY = 0.36
  const pair = async (name, move, sim, mutate) => {
    await api('reset'); await restart(move)
    const before = await at(`ctl-${name}-before`, sim)
    await mutate(); await api('settle')
    const after = await shot(`ctl-${name}-after`, origin + sim)
    assert(different(before, after), `${name} must affect final pixels`)
    return diffCount(before, after)
  }
  const pairRestart = async (name, move, sim, mutate) => {
    await api('reset'); await restart(move)
    const before = await at(`ctl-${name}-before`, sim)
    await mutate(); await restart(move)
    const after = await at(`ctl-${name}-after`, sim)
    assert(different(before, after), `${name} must affect final pixels`)
    return diffCount(before, after)
  }
  const sizes = {}
  const set = (key, value) => () => api('set', key, value)
  for (const [key, value] of [['intensity', 0], ['playerScale', 1.25], ['bossScale', 0.75], ['platformDetail', 1], ['backgroundDetail', 1], ['beamWidth', 1], ['glow', 1], ['scanlines', 0.8],
    ['background', [0.5, 0.1, 0.5, 1]], ['panel', [0.4, 0.2, 0.1, 1]], ['player', [1, 0.2, 0.9, 1]], ['boss', [0.2, 1, 0.3, 1]], ['platform', [0.9, 0.9, 0.2, 1]], ['impact', [0.2, 0.3, 1, 1]]]) {
    sizes[key] = await pair(key, 'beam', BEAM, set(key, value))
  }
  sizes.impactStrength = await pair('impactStrength', 'impact', CRITICAL, set('impactStrength', 1))
  sizes.screenShake = await pair('screenShake', 'impact', CRITICAL, set('screenShake', 1))
  sizes.hudVisibility = await pair('hudVisibility', 'beam', BEAM, set('hudVisibility', false))
  sizes.hudDetail = await pair('hudDetail', 'beam', BEAM, set('hudDetail', 'expanded'))
  sizes.impactTextVisibility = await pair('impactTextVisibility', 'beam', 0.4, set('impactTextVisibility', false))
  // A strike already on screen keeps the light it was thrown with, so the control is compared across two restarts of the same script.
  sizes.impactFlash = await pairRestart('impactFlash', 'impact', CRITICAL, set('impactFlash', 0))
  sizes.trailAmount = await pairRestart('trailAmount', 'projectile', VOLLEY, set('trailAmount', 0))
  // Motion Safety: with a strong Screen Shake the arena moves; Lock Off holds it still and turns the localized flash off.
  await api('reset'); await api('set', 'screenShake', 1); await restart('impact')
  const unsafe = await at('ctl-motionSafety-before', CRITICAL)
  await api('set', 'motionSafety', 'lockoff'); await api('settle')
  const safe = await shot('ctl-motionSafety-after', origin + CRITICAL)
  assert(different(unsafe, safe), 'motionSafety must affect final pixels'); sizes.motionSafety = diffCount(unsafe, safe)
  await api('set', 'motionSafety', 'reduced'); await api('settle')
  const reducedShot = await shot('ctl-motionSafety-reduced', origin + CRITICAL)
  assert(different(reducedShot, safe) && different(reducedShot, unsafe), 'Reduced Motion must sit between Full and Lock Off')
  sizes.projectileAmount = await pairRestart('projectileAmount', 'projectile', VOLLEY, set('projectileAmount', 1))
  sizes.motion = await pair('motion', 'idle', 0.5, set('motion', 0))
  sizes.previewCombat = await pair('previewCombat', 'beam', BEAM, set('previewCombat', false))
  // Preview Move: two different scripts at the same simulated time.
  await api('reset'); await restart('idle'); const idleShot = await at('ctl-previewMove-before', BEAM)
  await restart('beam'); const beamShot = await at('ctl-previewMove-after', BEAM)
  assert(different(idleShot, beamShot), 'previewMove must affect final pixels'); sizes.previewMove = diffCount(idleShot, beamShot)
  // Scale extremes in the counter pose (player hop and shield) and with mixed characters; the sockets must stay on the characters.
  await api('reset'); await restart('counter')
  await api('set', 'playerScale', 0.75); await at('scale-min-counter', 0.3); await api('set', 'playerScale', 1.25); await shot('scale-max-counter', origin + 0.3)
  await api('reset'); await restart('beam'); await api('set', 'playerScale', 0.75); await api('set', 'bossScale', 1.2); await at('scale-min-player-max-boss', BEAM)
  await api('set', 'playerScale', 1.25); await api('set', 'bossScale', 0.75); await shot('scale-max-player-min-boss', origin + BEAM)
  await writeFile(path.join(output, 'control-pixel-differences.json'), JSON.stringify(sizes, null, 2))

  // 5. Auto Performance is reserved and BPM Sync only gates music grid events: with no source neither changes the preview (same demo time).
  await api('reset'); await restart('beam')
  const permBase = await at('perm-base', BEAM)
  await api('set', 'bpmSync', false); await api('set', 'autoPerformance', true)
  assert(!different(permBase, await shot('perm-changed', origin + BEAM)), 'BPM Sync (no source) and Auto Performance must not change the preview')
  assert.match(await api('saved'), /final-boss-auto-performance/)
  await api('reset')

  // 6. Design tab with the four standard parent groups.
  await api('showInspector', true); await api('settle', 8)
  await page.screenshot({ path: path.join(output, 'design-tab.png') })
  const labels = await page.locator('aside:last-of-type').innerText()
  for (const text of ['Master Controls', 'Design', 'Effects', 'Palette', 'Music Reactivity', 'Combat', 'Pattern', 'Pattern Change', 'Beam Width', 'Projectile Amount', 'Characters', 'Arena', 'Player Scale', 'HUD', 'HUD Visibility', 'Impact Text Visibility', 'Motion Safety']) assert(labels.toLowerCase().includes(text.toLowerCase()), `Design tab must show "${text}"`)
  // The Phase 1 preview is a development fixture: no inspector control exposes it any more.
  for (const text of ['Preview Move', 'Preview Combat', 'Development Preview', 'Combat Intent']) assert(!labels.toLowerCase().includes(text.toLowerCase()), `Design tab must not show "${text}"`)
  const hasTriggerLabel = text => text.split('\n').some(line => line.trim().toLowerCase() === 'trigger')
  assert(!hasTriggerLabel(labels), 'Trigger is hidden while Pattern Change is off')
  await api('set', 'patternChange', true); await api('settle', 6)
  assert(hasTriggerLabel(await page.locator('aside:last-of-type').innerText()), 'Trigger must appear once Pattern Change is on')
  await page.screenshot({ path: path.join(output, 'design-tab-pattern-change.png') })
  await api('set', 'patternChange', false)
  await api('showInspector', false)

  // 6b. Music wiring (explicit synthetic upstream frames through the real choreography; the virtual clock steps 100 ms per visual frame).
  await api('reset')
  const inspect = async () => (await api('status')).modules.modules.find(entry => entry.inspection)?.inspection
  // A stalled frame loop (a failed module stops the runtime) must fail the run with the evidence, not hang it.
  const run = async sec => {
    const png = await Promise.race([api('captureAt', (await api('clockSec')) + sec), new Promise(resolve => setTimeout(() => resolve(null), 20000))])
    if (png === null) { const status = await api('status'); throw Error(`the frame loop stalled: ${JSON.stringify({ modules: status.modules, errors })}`) }
    return decode(png)
  }
  const neutralInspection = await inspect()
  assert.equal(neutralInspection.source, 'neutral'); assert.equal(neutralInspection.phase, null); assert.equal(neutralInspection.intents.received, 0)
  await api('music', { active: true, track: 'review-a', level: 0.6 })
  await run(0.5)
  const live = await inspect()
  assert.equal(live.source, 'music'); assert.equal(live.mode, 'live'); assert.equal(live.bossHp, 100)
  const musicIdle = await raw(await run(0.2)); await writeFile(path.join(output, 'music-idle.png'), await decode(await api('captureAt', await api('clockSec'))))
  // A kick: the beam fires and HP drops. Capture during the exchange and after the recovery.
  await api('play', 'kick'); await run(0.1)
  const kicked = await inspect()
  assert.equal(kicked.intents.accepted, live.intents.accepted + 1, 'a kick must be accepted exactly once')
  assert.equal(kicked.log.at(-1).kind, 'kick'); assert.equal(kicked.log.at(-1).outcome, 'accepted')
  let busiest = 0
  for (const [name, sec] of [['music-kick-a', 0.1], ['music-kick-b', 0.2], ['music-kick-c', 0.2]]) { const png = await run(sec); await writeFile(path.join(output, `${name}.png`), png); busiest = Math.max(busiest, diffCount(musicIdle, await raw(png))) }
  assert(busiest > 1500, 'a music kick must visibly change the picture (beam, ring, damage)')
  await run(1.2)
  const afterKick = await inspect()
  assert(afterKick.bossHp < 100, 'the accepted kick must have damaged the boss'); assert.equal(afterKick.intents.accepted, kicked.intents.accepted)
  // A snare answers with the boss counter; a drop is a critical; both are logged.
  await api('play', 'snare'); await run(0.3); await writeFile(path.join(output, 'music-snare.png'), await run(0.1))
  await run(1.5); await api('play', 'drop'); await run(0.3); await writeFile(path.join(output, 'music-drop.png'), await run(0.2))
  const fought = await inspect()
  assert(fought.log.some(entry => entry.kind === 'snare' && entry.outcome === 'accepted'), 'the snare must reach the encounter')
  assert(fought.log.some(entry => entry.kind === 'drop' && entry.outcome === 'accepted'), 'the drop must reach the encounter')
  // Rhythm accents never hurt: a run of beats, downbeats and transients leaves HP alone.
  await run(1.5)
  const rhythmBefore = await inspect()
  await api('play', 'beat', 'downbeat', 'transient', 'bar', 'phrase'); await run(0.8)
  const rhythmAfter = await inspect()
  assert.equal(rhythmAfter.bossHp, rhythmBefore.bossHp, 'rhythm accents must never damage the boss')
  assert(rhythmAfter.intents.cosmetic > rhythmBefore.intents.cosmetic, 'rhythm accents must be handled as cosmetics')
  // Pause: nothing advances, the kick that arrives during the pause is discarded and never replayed on resume.
  const beforePause = await inspect()
  await api('music', { paused: true }); await run(0.3); await api('play', 'kick'); await run(1)
  const pausedInspection = await inspect()
  assert.equal(pausedInspection.mode, 'paused'); assert.equal(pausedInspection.simTime, beforePause.simTime); assert.equal(pausedInspection.bossHp, beforePause.bossHp)
  await api('music', { paused: false }); await run(1)
  assert.equal((await inspect()).intents.accepted, beforePause.intents.accepted, 'a kick during a pause must not be replayed on resume')
  // Silence: events are ignored with a reason, the arena keeps running.
  //     The choreography's not-silent gate normally stops the event before it reaches the module; the module's own silence guard is the second line.
  const beforeSilence = await inspect()
  await api('music', { level: 0 }); await run(0.4); await api('play', 'kick'); await run(0.2)
  const silent = await inspect()
  assert.equal(silent.mode, 'silent'); assert.equal(silent.intents.accepted, beforeSilence.intents.accepted, 'a kick in silence must not attack')
  assert(!silent.log.slice(beforeSilence.log.length).some(entry => entry.kind === 'kick' && entry.outcome === 'accepted'))
  await api('music', { level: 0.6 }); await run(0.4)
  // Music Reactivity 0 ignores every event.
  await api('set', 'musicReactivity', 0); await run(0.2); await api('play', 'kick'); await run(0.2)
  assert.equal((await inspect()).log.at(-1).reason, 'Music Reactivity is zero')
  await api('set', 'musicReactivity', 0.75); await run(0.2)
  // Seek and track change both start a fresh boss at the new position.
  const beforeSeek = await inspect()
  await api('music', { seek: 90 }); await run(0.3)
  const seeked = await inspect()
  assert(seeked.epoch > beforeSeek.epoch, 'a seek must start a new encounter'); assert.equal(seeked.bossHp, 100)
  await api('music', { track: 'review-b' }); await run(0.3)
  const switched = await inspect()
  assert(switched.epoch > seeked.epoch, 'a track change must start a new encounter'); assert.equal(switched.bossHp, 100)
  // Removing the source returns to the neutral arena.
  await api('music', { active: false }); await run(0.4)
  assert.equal((await inspect()).source, 'neutral')
  // 6c. Phase 4: intro, build, drop and the six manual patterns, with the trace of saved / effective pattern, trigger, override, stage, HP and phase.
  await api('reset')
  const PATTERNS = ['lock-on', 'crossfire', 'counterattack', 'barrage', 'critical', 'knockout']
  const traces = {}
  await api('music', { active: true, track: 'p4-auto', level: 0.3, paused: false })
  await api('set', 'autoPerformance', true)
  await run(1.5)
  const intro = await inspect()
  assert.equal(intro.pattern.override, null); assert.equal(intro.pattern.effective, 'lock-on'); assert.equal(intro.bossHp, 100, 'intro: HP stable')
  await writeFile(path.join(output, 'p4-intro.png'), await run(0.2))
  await api('music', { level: 0.6 })
  await api('play', ...Array(20).fill('build')); await run(1.5)
  const building = await inspect()
  await writeFile(path.join(output, 'p4-build.png'), await run(0.1))
  await run(1.5)
  await api('play', 'drop'); await run(0.4)
  const dropped = await inspect()
  await writeFile(path.join(output, 'p4-drop.png'), await run(0.2))
  traces.auto = { intro: [intro.pattern, intro.progression], build: [building.pattern, building.progression], drop: [dropped.pattern, dropped.progression], trace: dropped.trace }
  assert(building.pattern.override === 'build' && building.pattern.effective === 'critical', `a build must put the critical program on stage (got ${JSON.stringify(building.pattern)})`)
  assert(dropped.pattern.override === 'drop' && dropped.pattern.effective === 'barrage', `a drop must put the barrage on stage (got ${JSON.stringify(dropped.pattern)})`)
  assert.equal(dropped.pattern.authored, 'lock-on', 'the saved pattern is never written')
  assert.match(await api('saved'), /"final-boss-pattern":"lock-on"|final-boss-pattern.{0,6}lock-on/)
  // The six manual patterns on the same short score, from a fresh fight each (a track change starts one). Auto Performance is off.
  await api('set', 'autoPerformance', false)
  const shots = []
  for (const pattern of PATTERNS) {
    await api('set', 'pattern', pattern); await api('music', { track: `p4-manual-${pattern}`, level: 0.6 }); await run(0.8)
    for (const profile of ['kick', 'snare', 'kick', 'kick']) { await api('play', profile); await run(0.5) }
    await api('play', 'kick'); await run(0.2)
    const png = await run(0.1); await writeFile(path.join(output, `p4-pattern-${pattern}.png`), png); shots.push(await raw(png))
    const state = await inspect()
    assert.equal(state.pattern.effective, pattern); assert.equal(state.pattern.override, null)
    traces[pattern] = { pattern: state.pattern, progression: state.progression, log: state.log.slice(-8).map(entry => ({ kind: entry.kind, outcome: entry.outcome, reason: entry.reason, simTime: entry.simTime })) }
  }
  for (let i = 0; i < shots.length; i += 1) for (let j = i + 1; j < shots.length; j += 1) assert(different(shots[i], shots[j]), `${PATTERNS[i]} and ${PATTERNS[j]} must look different`)
  // Pattern Change: a new Trigger event advances the base pattern; the saved Pattern stays.
  await api('set', 'pattern', 'lock-on'); await api('set', 'patternChange', true); await api('set', 'trigger', 'beat'); await api('music', { track: 'p4-change' }); await run(0.6)
  const startPattern = (await inspect()).pattern.effective
  await api('play', 'beat', 'verse', 'beat', 'verse', 'beat'); await run(1)
  const changed = await inspect()
  assert.notEqual(changed.pattern.effective, startPattern, 'Pattern Change must advance on a new Trigger event'); assert.equal(changed.pattern.authored, 'lock-on'); assert.equal(changed.pattern.savedTrigger, 'beat')
  traces.patternChange = { before: startPattern, after: changed.pattern, trace: changed.trace }
  await api('set', 'patternChange', false)
  await writeFile(path.join(output, 'pattern-trace.json'), JSON.stringify({ note: 'Explicit synthetic upstream frames, not a real track. simTime is the encounter clock.', ...traces }, null, 2))
  await api('music', { active: false }); await run(0.4)

  // 6d. Phase 5: one actual progression through the music, with the HUD, the words and the K.O. and the reset. A synthetic groove (explicit frames
  //     on a 120 BPM grid: a phrase every 16 beats, a bar every 4, kicks and snares on the off-beats), not a real track.
  await api('reset')
  await api('music', { active: true, track: 'p5-groove', level: 0.6, paused: false })
  await run(0.6)
  const groove = []
  for (let frame = 0; frame < 400; frame += 1) {
    const beat = Math.floor(frame / 5)
    groove.push(frame % 5 === 0 ? (beat % 16 === 0 ? 'phrase' : beat % 4 === 0 ? 'bar' : 'beat') : frame % 5 === 3 ? (beat % 2 === 0 ? 'kick' : 'snare') : 'verse')
  }
  await api('play', ...groove)
  const progress = []
  let ko = null, restored = null, middle = null
  for (let step = 0; step < 320 && !restored; step += 1) {
    const png = await run(0.2); const state = await inspect()
    const words = state.presentation.words.map(word => word.kind)
    if (step % 5 === 0) progress.push({ simTime: state.simTime, stage: state.progression.stage, hp: state.bossHp, phase: state.phase, finishOpen: state.progression.finishOpen, hud: state.presentation.hud.litSegments, words })
    assert.equal(state.presentation.hud.hp, state.bossHp, 'the HUD must show the encounter\'s own HP')
    if (!middle && state.progression.stage === 'middle') { middle = state.simTime; await writeFile(path.join(output, 'p5-track-progression.png'), png) }
    if (!ko && state.phase === 'defeated') { ko = state; await writeFile(path.join(output, 'p5-track-ko.png'), png); assert.equal(state.presentation.hud.litSegments, 0, 'the bar is empty at the actual K.O.') }
    if (ko && state.bossHp === 100) { restored = state; await writeFile(path.join(output, 'p5-track-reset.png'), png) }
  }
  assert(middle !== null, 'the groove must reach the middle stage'); assert(ko, 'the groove must reach an actual K.O.'); assert(restored, 'and the controller must reset the fight')
  assert.equal(restored.presentation.hud.litSegments, 24, 'the HUD is whole again after the reset'); assert.deepEqual(restored.presentation.words.filter(word => word.kind === 'ko'), [], 'the K.O. lettering is gone after the reset')
  await writeFile(path.join(output, 'p5-track-trace.json'), JSON.stringify({ note: 'Explicit synthetic upstream frames on a 120 BPM grid, not a real track. simTime is the encounter clock.', progress, koAt: ko.simTime, resetAt: restored.simTime, ...p5Report }, null, 2))
  await api('music', { active: false }); await run(0.4)

  await writeFile(path.join(output, 'music-intents.json'), JSON.stringify({ note: 'Explicit synthetic upstream frames, not a real track.', final: await inspect(), seeked: seeked.log, silent: silent.log.slice(-3) }, null, 2))

  // 7. Re-entry keeps authored settings; disposal releases every lease.
  await api('set', 'bossScale', 0.9)
  const before = await api('saved'); await api('reenter'); assert.equal(await api('saved'), before, 'switching away and back must keep the authored settings')
  await api('reset')
  const final = await api('dispose')
  assert.equal(final.resources.activeLeaseCount, 0, 'GPU leases must be released'); assert.deepEqual(errors, [])
  await writeFile(path.join(output, 'lifecycle.json'), JSON.stringify({ final, neutralBytes: neutral.length, failedRequests }, null, 2))
  console.log(`FINAL BOSS phase 5 captures: ${output}`)
} finally { await browser?.close(); server.kill() }
