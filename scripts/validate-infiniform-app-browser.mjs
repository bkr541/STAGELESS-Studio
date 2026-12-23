/* global document, window, requestAnimationFrame, AudioContext */
// Mounts the real CANVAS surface and controls with INFINIFORM selected (media store, preset store, shell, layer, shared effects canvas) in Chromium,
// then drives it with REAL audio: a wav excerpt decoded by WebAudio, analysed by the production track analyzer (beat grid, sections) and fed through the
// production analyser pump (AudioFeatureBus -> shared performance context), the same path the app uses. Start `npm run dev` first.
//   INFINIFORM_GPU=1 real GPU (ANGLE/Metal)   INFINIFORM_AUDIO=/path/to.wav   INFINIFORM_EXAMPLES=/path/to/INFINIFORM/examples
import { chromium } from 'playwright'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'

const base = process.env.INFINIFORM_BASE_URL ?? 'http://localhost:5173'
const examples = process.env.INFINIFORM_EXAMPLES ?? path.join(os.homedir(), 'Desktop/INFINIFORM/examples')
const audioPath = process.env.INFINIFORM_AUDIO
const output = process.env.INFINIFORM_OUTPUT_DIR ?? 'artifacts/infiniform'
const gpu = process.env.INFINIFORM_GPU === '1'
await mkdir(output, { recursive: true })
const b64 = async file => (await readFile(file)).toString('base64')
const files = { png: await b64(path.join(examples, 'Orbital_Pattern.png')), webm: await b64(path.join(examples, 'Signal_Loop.webm')), audio: audioPath ? await b64(audioPath) : null }
const browser = await chromium.launch({ headless: true, args: [...(gpu ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--use-gl=angle'] : ['--enable-unsafe-swiftshader']), '--autoplay-policy=no-user-gesture-required'] })
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 640 }, deviceScaleFactor: 1 })
  const errors = []; page.on('pageerror', e => errors.push(e.message))
  await page.route('**/__infiniform-app.html', route => route.fulfill({ contentType: 'text/html', body: `<html><head>
    <link rel="stylesheet" href="/src/styles.css"><link rel="stylesheet" href="/src/styles/reactView.css">
    <script type="module">import RefreshRuntime from '/@react-refresh';RefreshRuntime.injectIntoGlobalHook(window);window.$RefreshReg$=()=>{};window.$RefreshSig$=()=>type=>type;window.__vite_plugin_react_preamble_installed__=true;</script>
    </head><body style="margin:0;background:#172126"></body></html>` }))
  await page.goto(`${base}/__infiniform-app.html`)
  await page.waitForFunction(() => window.__vite_plugin_react_preamble_installed__)
  const result = await page.evaluate(async files => {
    const checks = [], check = (name, pass, detail = '') => checks.push({ name, pass: Boolean(pass), detail: String(detail) })
    const wait = ms => new Promise(r => setTimeout(r, ms))
    const frames = async n => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame) }
    const make = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
    const pixels = canvas => { const c = make(canvas.width, canvas.height).getContext('2d'); c.drawImage(canvas, 0, 0); return c.getImageData(0, 0, canvas.width, canvas.height).data }
    const diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 8) s += Math.abs(a[i] - b[i]); return s / (a.length / 8) }
    const { default: React } = await import('/node_modules/.vite/deps/react.js')
    const { default: { createRoot } } = await import('/node_modules/.vite/deps/react-dom_client.js')
    const { CanvasEngineSurface, CanvasEngineFxPanel } = await import('/src/components/vyzualz/react/ReactCanvasEngineShell.tsx')
    const { useReactStore: store } = await import('/src/stores/reactStore.ts')
    const { useMediaStore: media } = await import('/src/stores/mediaStore.ts')
    const dir = '/src/components/vyzualz/react/renderers/infiniform/'
    const { DEFAULT_CANVAS_INFINIFORM_SETTINGS: defaults } = await import(dir + 'InfiniFormSettings.ts')
    const { InfiniFormPerformance } = await import(dir + 'InfiniFormPerformance.ts')
    const blobUrl = (b64, type) => URL.createObjectURL(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], { type }))
    await store.persist.rehydrate(); store.getState().resetReactView()
    const pngUrl = `data:image/png;base64,${files.png}`, webmUrl = blobUrl(files.webm, 'video/webm')
    const item = (id, name, type, mimeType, url) => ({ id, name, type, mimeType, url, metadata: { width: 640, height: 400 }, tags: [], collectionIds: [], revision: 1 })
    media.setState({ items: [item('still', 'orbital.png', 'image', 'image/png', pngUrl), item('loop', 'signal-loop.webm', 'video', 'video/webm', webmUrl)] })
    store.getState().selectCanvasMediaItem('still'); store.getState().selectCanvasPreset('canvas-infiniform'); store.getState().setCanvasEngineSettings({ opacity: 1 })
    const set = patch => store.getState().setCanvasPresetSettings({ infiniForm: { ...store.getState().canvasPresetSettings.infiniForm, ...patch } })
    const host = document.createElement('div'); host.style.cssText = 'width:640px;height:400px;position:relative'; document.body.append(host)
    const controls = document.createElement('div'); document.body.append(controls)
    const root = createRoot(host), controlsRoot = createRoot(controls)
    let published = null, audioTime = 2, audioProps = {}
    const mount = (paused = false, playing = false) => root.render(React.createElement(CanvasEngineSurface, { isPlaying: playing, isPaused: paused, getAudioTime: () => audioTime, onCanvasReady: c => { published = c }, ...audioProps }))
    const layer = () => host.querySelector('.rv-canvas-infiniform-layer'), ready = () => Boolean(published?.width && layer()?.dataset.ready === 'true')
    const until = async (pred, label, n = 240) => { for (let i = 0; i < n; i++) { if (pred()) return; await frames(1) } throw new Error(label + ': ' + host.textContent.slice(0, 200)) }
    mount(); controlsRoot.render(React.createElement(CanvasEngineFxPanel))
    await until(ready, 'INFINIFORM live output')
    check('layer mounts in the real shell and publishes a canvas', ready(), `${published.width}x${published.height}`)
    await until(() => controls.textContent.includes('Floor & Ceiling') && controls.textContent.includes('Reduced Flash'), 'INFINIFORM controls')
    for (const label of ['Transformation', 'Walls', 'Floor & Ceiling', 'Hero', 'Frames & Slabs', 'Palette', 'Style', 'Placement', 'Camera', 'Fit Mode', 'Zoom', 'Angle', 'Tilt', 'Shift Left / Right', 'Shift Up / Down', 'Audio Reactivity', 'Pattern Change', 'Auto Performance', 'Sync BPM', 'Transition', 'Reduced Flash'])
      check(`control present: ${label}`, controls.textContent.includes(label))
    for (const label of ['Source Mix', 'Depth Shading', 'Quality', 'Seed', 'Impact Strength', 'Travel', 'Field of View', 'Horizontal Offset', 'Pitch', 'Transition Duration', 'Quantize to Beat', 'Tile Density', 'UV Flow', 'Hero Protection', 'Position X', 'Position Y', 'Rotation', 'Canvas Output Opacity'])
      check(`control removed: ${label}`, !controls.textContent.includes(label))
    await frames(10); const a = pixels(published); await frames(30); const b = pixels(published)
    check('output animates with no audio (free-running camera)', diff(a, b) > .3, diff(a, b).toFixed(2))
    // pattern change through the store changes the chamber
    set({ transitionDuration: 0, pattern: 'vortex' }); await frames(8); const vortex = pixels(published)
    check('changing Pattern changes the rendered chamber', diff(b, vortex) > 5, diff(b, vortex).toFixed(1))
    // library asset on a role (video) inside the real shell
    const hero = { ...defaults.roles.hero, content: 'asset', assetId: 'loop', treatment: 'original' }
    set({ pattern: 'corridor', roles: { ...defaults.roles, hero } }); await frames(40)
    const h1 = pixels(published); await wait(500); const h2 = pixels(published)
    check('a library video asset plays on the hero in the real shell', diff(h1, h2) > .3, diff(h1, h2).toFixed(2))
    // Source Mix 1 = clean bypass; the shell shows the source directly
    set({ roles: defaults.roles, sourceMix: 1 }); await frames(20)
    check('Source Mix 1 keeps a published canvas (clean path)', Boolean(published?.width), '')
    set({ sourceMix: 0 }); await until(ready, 'back from clean')
    // Reset button
    set({ pattern: 'fracture', speed: 1.7 }); await frames(4)
    controls.querySelector('[aria-label="Reset INFINIFORM settings"]').click(); await frames(6)
    check('Reset restores the defaults without replacing media', store.getState().canvasPresetSettings.infiniForm.pattern === 'corridor' && store.getState().activeCanvasMediaId === 'still', store.getState().canvasPresetSettings.infiniForm.pattern)
    // paused holds, seek moves
    set({ uvFlow: 0 }); mount(true, true); await frames(6); const held = published.toDataURL(); await frames(5)
    check('paused transport holds the frame', published.toDataURL() === held)
    audioTime = 9.4; await until(() => published?.toDataURL() !== held, 'paused seek', 120)
    check('a transport seek while paused updates the frame', true)
    // context loss and restore
    mount(false, false); await until(ready, 'resume')
    const lose = layer().getContext('webgl2').getExtension('WEBGL_lose_context')
    lose.loseContext(); await until(() => host.textContent.includes('Showing the original source'), 'context-loss fallback', 120)
    check('context loss shows the original-source fallback', true)
    lose.restoreContext(); await until(ready, 'context recovery', 240)
    check('context restore recovers the renderer', ready())
    const decoders = () => document.querySelectorAll('video').length
    check('video decoders stay bounded', decoders() <= 3, decoders())

    let audio = null
    if (files.audio) {
      const { analyzeTrackBuffer } = await import('/src/features/musicIntelligence/offlineTrackAnalyzer.ts')
      const { adaptMIAnalysis } = await import('/src/features/trackIntelligence/trackMapAdapter.ts')
      const { AudioFeatureBus } = await import('/src/features/musicIntelligence/AudioFeatureBus.ts')
      const { MusicIntelligenceAnalyserFramePump } = await import('/src/features/musicIntelligence/MusicIntelligenceAnalyserFramePump.ts')
      const { musicIntelligenceEngine } = await import('/src/features/musicIntelligence/MusicIntelligenceEngine.ts')
      const { buildSharedPerformanceContext } = await import('/src/features/performanceCore/index.ts')
      const { resolveMutagenMusicalEvents } = await import('/src/components/vyzualz/react/renderers/mutagen/MutagenPerformanceController.ts')
      const ctx = new AudioContext(); await ctx.resume()
      const buffer = await ctx.decodeAudioData(Uint8Array.from(atob(files.audio), c => c.charCodeAt(0)).buffer)
      const t0 = performance.now(); const analysis = await analyzeTrackBuffer(buffer, {}); const analysisMs = Math.round(performance.now() - t0)
      const sections = adaptMIAnalysis(analysis)
      const trackId = 'infiniform-real-audio'
      AudioFeatureBus.reset(); musicIntelligenceEngine.setSourceId(trackId, trackId)
      const analyser = ctx.createAnalyser(); analyser.fftSize = 2048
      const mute = ctx.createGain(); mute.gain.value = 0
      const src = ctx.createBufferSource(); src.buffer = buffer; src.connect(analyser); analyser.connect(mute); mute.connect(ctx.destination)
      const pump = new MusicIntelligenceAnalyserFramePump({ publisherId: 'infiniform-validation' })
      const start = ctx.currentTime; src.start()
      const musicTime = () => ctx.currentTime - start
      let running = true; const pumpLoop = () => { if (!running) return; pump.sample({ analyser, audioTime: musicTime(), isPlaying: true, trackIdentity: trackId }); requestAnimationFrame(pumpLoop) }; pumpLoop()
      audioTime = 0; audioProps = { analyser, trackAnalysis: analysis, trackSections: sections, activeAudioTrackId: trackId, getAudioTime: musicTime }
      const render = (patch) => { set({ audioReactivity: 1, pattern: 'corridor', roles: defaults.roles, transitionDuration: .6, ...patch }) }
      render({}); root.render(React.createElement(CanvasEngineSurface, { isPlaying: true, isPaused: false, onCanvasReady: c => { published = c }, ...audioProps, getAudioTime: musicTime }))
      await until(ready, 'audio mount')
      // independent controller fed with the same production context path the shell uses
      const controller = new InfiniFormPerformance(), settings = { ...defaults, audioReactivity: 1, autoPerformance: true, transitionDuration: .5 }
      let prev = null, maxImpact = 0, maxBass = 0, kicks = 0, kickStrengthMax = 0, rhythmCap = 0, transients = 0, snares = 0, geometries = new Set(), grid = 0, sectionTypes = new Set(), transitionsStarted = 0, wasActive = false
      const motion = []
      // Pattern Change on the real track, quantized: each geometry change should start on a beat
      const quantized = new InfiniFormPerformance(), quantSettings = { ...defaults, audioReactivity: 1, patternChange: true, trigger: 'beat2', quantize: true, transitionDuration: .4 }
      let qPrev = null, qActive = false, qStarts = 0, qOnBeat = 0, qGeometries = new Set()
      const sample = Math.round(30 * 1000 / 50)
      const tStart = performance.now()
      while (performance.now() - tStart < 9000) {
        await wait(50)
        const c = buildSharedPerformanceContext({ audioTimeSec: musicTime(), frame: AudioFeatureBus.getFrame(), analysis, resolvedSections: sections, trackIdentity: trackId, trackChangeIdentity: `track:${trackId}`, previous: prev })
        const f = controller.update(settings, c, musicTime(), .05, false, true); prev = c
        maxImpact = Math.max(maxImpact, f.impact); maxBass = Math.max(maxBass, f.bass); if (c.kick) kicks++; if (c.snare) snares++; if (c.transient > .55) transients++; kickStrengthMax = Math.max(kickStrengthMax, c.kickStrength ?? 0); if (c.capabilities.rhythmEvents) rhythmCap++
        geometries.add(f.geometry); if (c.capabilities.beatGrid && c.confidence.grid > .15) grid++; if (c.sectionType) sectionTypes.add(c.sectionType)
        if (f.transitionState === 'active' && !wasActive) transitionsStarted++; wasActive = f.transitionState === 'active'; motion.push(f.motion)
        const q = quantized.update(quantSettings, c, musicTime(), .05, false, true), qEvents = resolveMutagenMusicalEvents(c, qPrev, true); qPrev = c
        qGeometries.add(q.geometry); if (q.transitionState === 'active' && !qActive) { qStarts++; if (qEvents.beat) qOnBeat++ } qActive = q.transitionState === 'active'
        void sample
      }
      const busFrame = AudioFeatureBus.getFrame()
      // the mounted shell, with and without Audio Reactivity, over the same window of the same track
      const motionOf = async (n) => { let total = 0, last = pixels(published); for (let i = 0; i < n; i++) { await frames(2); const p = pixels(published); total += diff(last, p); last = p } return total / n }
      // alternate the two settings across the same stretch of the track, so a loud or quiet passage cannot favour one
      let reactive = 0, flat = 0
      for (let round = 0; round < 4; round++) { render({ audioReactivity: 1 }); reactive += await motionOf(15); render({ audioReactivity: 0 }); flat += await motionOf(15) }
      reactive /= 4; flat /= 4
      render({ audioReactivity: 1, autoPerformance: true }); const geometryBefore = published.toDataURL(); await wait(6000)
      audio = { analysisMs, durationSec: +buffer.duration.toFixed(1), bpm: analysis.bpm ?? analysis.tempo?.bpm ?? null, sections: sections.length, sectionTypes: [...sectionTypes], gridSamples: grid, kickSamples: kicks, snareSamples: snares, transientSamples: transients, kickStrengthMax: +kickStrengthMax.toFixed(2), rhythmEventSamples: rhythmCap, maxBass: +maxBass.toFixed(3), maxImpact: +maxImpact.toFixed(3), geometriesVisited: [...geometries], transitionsStarted, motionMonotonic: motion.every((m, i) => i === 0 || m >= motion[i - 1]), motionAdvanced: +(motion.at(-1) - motion[0]).toFixed(2), busBass: +(busFrame.bands?.bass ?? 0).toFixed(3), pumpSamples: pump.diagnostics?.sampleCount, shellMotionReactive: +reactive.toFixed(2), shellMotionNoReactivity: +flat.toFixed(2), autoPerformanceChangedFrame: published.toDataURL() !== geometryBefore, patternChange: { transitions: qStarts, onBeat: qOnBeat, geometries: [...qGeometries] } }
      running = false; src.stop(); pump.dispose(); await ctx.close()
      check('real audio reaches the shared bass and kick events', audio.maxBass > .05 && (audio.kickSamples > 0 || audio.kickStrengthMax > .1), `bass ${audio.maxBass}, kick samples ${audio.kickSamples}, kick strength max ${audio.kickStrengthMax}`)
      check('real audio gives a beat grid and sections', audio.gridSamples > 20 && audio.sections > 0, `grid ${audio.gridSamples}, sections ${audio.sections}`)
      check('Pattern Change on the real track starts its transitions on beats', audio.patternChange.transitions >= 2 && audio.patternChange.onBeat >= audio.patternChange.transitions * .7, JSON.stringify(audio.patternChange))
      check('real audio drives camera impacts', audio.maxImpact > .1, audio.maxImpact)
      check('the motion clock follows the real track monotonically', audio.motionMonotonic && audio.motionAdvanced > 1, audio.motionAdvanced)
      check('the mounted shell moves more with Audio Reactivity than without', audio.shellMotionReactive > audio.shellMotionNoReactivity, `${audio.shellMotionReactive} vs ${audio.shellMotionNoReactivity}`)
    }
    const capture = published.toDataURL()
    root.unmount(); controlsRoot.unmount(); URL.revokeObjectURL(webmUrl)
    return { checks, audio, capture }
  }, files)
  await writeFile(path.join(output, gpu ? 'app-gpu.png' : 'app.png'), Buffer.from(result.capture.split(',')[1], 'base64'))
  console.log(JSON.stringify({ gpu, checks: result.checks, audio: result.audio, pageErrors: errors }, null, 1))
  if (result.checks.some(c => !c.pass) || errors.length) process.exitCode = 1
} finally {
  await browser.close()
}
