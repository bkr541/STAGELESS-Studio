/* global document, Image */
// Renders INFINIFORM through the production renderer and controller in Chromium and writes a contact sheet to the git-ignored artifacts/infiniform/.
// Covers: all geometries, a decoded video as hero, library assets per role (PNG, SVG, WebM), every treatment, mid-frames of all 14 transitions,
// the recursion feedback pass, and GPU timing. Start `npm run dev` first.
//   INFINIFORM_GPU=1  use the real GPU (ANGLE/Metal) instead of software GL, and report the device
//   INFINIFORM_EXAMPLES=/path/to/INFINIFORM/examples  (Orbital_Pattern.png, Signal_Mark.svg, Signal_Loop.webm)
import { chromium } from 'playwright'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'

const base = process.env.INFINIFORM_BASE_URL ?? 'http://localhost:5173'
const examples = process.env.INFINIFORM_EXAMPLES ?? path.join(os.homedir(), 'Desktop/INFINIFORM/examples')
const output = process.env.INFINIFORM_OUTPUT_DIR ?? 'artifacts/infiniform'
const gpu = process.env.INFINIFORM_GPU === '1'
await mkdir(output, { recursive: true })
const b64 = async file => (await readFile(path.join(examples, file))).toString('base64')
const files = { png: await b64('Orbital_Pattern.png'), svg: await b64('Signal_Mark.svg'), webm: await b64('Signal_Loop.webm') }
const browser = await chromium.launch({ headless: true, args: gpu ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--use-gl=angle', '--autoplay-policy=no-user-gesture-required'] : ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] })
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 600 }, deviceScaleFactor: 1 })
  page.on('pageerror', e => console.error('pageerror', e.message))
  await page.route('**/__infiniform.html', route => route.fulfill({ contentType: 'text/html', body: '<html><body style="margin:0;background:#000"></body></html>' }))
  await page.goto(`${base}/__infiniform.html`)
  const result = await page.evaluate(async files => {
    const dir = '/src/components/vyzualz/react/renderers/infiniform/'
    const { InfiniFormRenderer } = await import(dir + 'InfiniFormRenderer.ts')
    const { InfiniFormPerformance } = await import(dir + 'InfiniFormPerformance.ts')
    const { InfiniFormAssetPool } = await import(dir + 'InfiniFormAssets.ts')
    const { DEFAULT_CANVAS_INFINIFORM_SETTINGS: defaults, INFINIFORM_GEOMETRIES, INFINIFORM_TREATMENTS, INFINIFORM_TRANSITIONS } = await import(dir + 'InfiniFormSettings.ts')
    const wait = ms => new Promise(r => setTimeout(r, ms))
    const load = src => new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = src })
    const blobUrl = (b64, type) => URL.createObjectURL(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], { type }))
    const png = await load(`data:image/png;base64,${files.png}`)
    // a transparent-background mark: treatments (and Mask) need real alpha
    const alphaMark = Object.assign(document.createElement('canvas'), { width: 600, height: 400 }), am = alphaMark.getContext('2d')
    am.fillStyle = '#e0a030'; am.font = '900 330px Arial Black, Arial, sans-serif'; am.textAlign = 'center'; am.textBaseline = 'middle'; am.fillText('A', 300, 215); am.strokeStyle = '#2a90ff'; am.lineWidth = 14; am.strokeRect(30, 30, 540, 340)
    const video = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, src: blobUrl(files.webm, 'video/webm') })
    await video.play(); await wait(400)
    const W = 640, H = 400, canvas = Object.assign(document.createElement('canvas'), { width: W, height: H })
    const gl0 = document.createElement('canvas').getContext('webgl2'), info = gl0.getExtension('WEBGL_debug_renderer_info')
    const device = info ? gl0.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl0.getParameter(gl0.RENDERER)
    const pool = new InfiniFormAssetPool()
    pool.setItems([
      { id: 'png', name: 'orbital.png', type: 'image', objectUrl: `data:image/png;base64,${files.png}`, createdAt: '', mediaRevision: 1 },
      { id: 'svg', name: 'mark.svg', type: 'svg', objectUrl: `data:image/svg+xml;base64,${files.svg}`, createdAt: '', mediaRevision: 1 },
      { id: 'webm', name: 'loop.webm', type: 'video', objectUrl: blobUrl(files.webm, 'video/webm'), createdAt: '', mediaRevision: 1 },
    ])
    const renderer = InfiniFormRenderer.create(canvas, pool)
    const transform = { scale: 1, positionX: 0, positionY: 0, rotation: 0 }
    const read = () => { const p = Object.assign(document.createElement('canvas'), { width: W, height: H }), c = p.getContext('2d'); c.drawImage(canvas, 0, 0); return c.getImageData(0, 0, W, H).data }
    const stats = data => { let lit = 0, sum = 0, sq = 0, n = 0; for (let i = 0; i < data.length; i += 16) { const l = (data[i] + data[i + 1] + data[i + 2]) / 3; if (data[i] + data[i + 1] + data[i + 2] > 60) lit++; sum += l; sq += l * l; n++ } const mean = sum / n; return { lit: lit / n, spread: Math.sqrt(Math.max(0, sq / n - mean * mean)) } }
    const sig = data => Array.from({ length: 96 }, (_, i) => data[((i * 997) % (W * H)) * 4]).join(',')
    const drive = (settings, seconds = 1.2) => {
      const controller = new InfiniFormPerformance(); let frame
      for (let t = 0; t <= seconds; t += 1 / 30) frame = controller.update(settings, null, t, 1 / 30, false, false)
      return frame
    }
    const shot = (settings, frame, source = png) => {
      const ok = renderer.render({ source, settings, frame, fitMode: 'contain', transform, viewport: { width: W, height: H }, dpr: 1 })
      const data = read(); const st = stats(data); return { ok, url: canvas.toDataURL(), lit: st.lit, spread: st.spread, sig: sig(data), data }
    }
    const shots = {}, checks = []
    const check = (name, pass, detail = '') => checks.push({ name, pass: Boolean(pass), detail: String(detail) })
    for (const pattern of INFINIFORM_GEOMETRIES) { const s = { ...defaults, pattern }; shots[pattern] = shot(s, drive(s)) }
    // video as the active media: the hero must change as the video plays
    const vs = { ...defaults, roles: { ...defaults.roles, hero: { ...defaults.roles.hero, content: 'inherit' } } }
    const v1 = shot(vs, drive(vs), video); await wait(450); const v2 = shot(vs, drive(vs), video)
    shots['video hero (t0)'] = v1; shots['video hero (t+450ms)'] = v2
    const heroDiff = (a, b) => { let d = 0, n = 0; for (let y = 160; y < 240; y++) for (let x = 270; x < 370; x++) { const i = (y * W + x) * 4; d += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]); n++ } return d / n }
    check('video frames reach the hero texture', heroDiff(v1.data, v2.data) > 1, `mean hero delta ${heroDiff(v1.data, v2.data).toFixed(2)}`)
    check('one decoder per media source', renderer.inspect().uploads >= 2, `uploads ${renderer.inspect().uploads}`)
    // library assets per role
    const roles = { ...defaults.roles,
      left: { ...defaults.roles.left, content: 'asset', assetId: 'svg', treatment: 'original' }, right: { ...defaults.roles.right, content: 'link', treatment: 'grayscale' },
      floor: { ...defaults.roles.floor, content: 'asset', assetId: 'png', treatment: 'original' }, ceiling: { ...defaults.roles.ceiling, content: 'pattern', pattern: 'stripes' },
      hero: { ...defaults.roles.hero, content: 'asset', assetId: 'webm', treatment: 'original' }, frame: { ...defaults.roles.frame, content: 'solid' } }
    const rs = { ...defaults, roles, pattern: 'recursion' }
    shot(rs, drive(rs)); await wait(600); const a1 = shot(rs, drive(rs)); await wait(300); shots['assets per role: svg / png / webm / pattern / solid'] = shot(rs, drive(rs))
    check('assets decode and show', renderer.inspect().assets.sort().join() === 'png,svg,webm', renderer.inspect().assets.join())
    check('asset video plays on the hero', heroDiff(a1.data, shots['assets per role: svg / png / webm / pattern / solid'].data) > .3, '')
    check('no asset fallback notice once loaded', renderer.getStatus() === null, renderer.getStatus())
    const missing = { ...defaults, roles: { ...defaults.roles, hero: { ...defaults.roles.hero, content: 'asset', assetId: 'nope' } } }
    shots['missing asset falls back to typography'] = shot(missing, drive(missing))
    check('missing asset reports a fallback', /missing/i.test(renderer.getStatus() ?? ''), renderer.getStatus())
    // treatments
    const treat = {}
    for (const treatment of INFINIFORM_TREATMENTS) {
      const r = Object.fromEntries(Object.entries(defaults.roles).map(([k, v]) => [k, { ...v, content: k === 'right' || k === 'ceiling' || k === 'frame' || k === 'accent' ? 'link' : 'inherit', treatment }]))
      const s = { ...defaults, roles: r, palette: 'ice', light: '#ff7a00', dark: '#10162a' }; treat[treatment] = shot(s, drive(s), alphaMark); shots['treatment: ' + treatment] = treat[treatment]
    }
    const tsigs = new Set(Object.values(treat).map(t => t.sig)); check('eight treatments look different', tsigs.size === INFINIFORM_TREATMENTS.length, tsigs.size)
    // transitions: mid-frame of each
    const mids = new Set()
    for (const type of INFINIFORM_TRANSITIONS) {
      const s = { ...defaults, transition: type, transitionDuration: 1, quantize: false }, c = new InfiniFormPerformance()
      c.update(s, null, 0, 1 / 30, false, false); let frame = c.update({ ...s, pattern: 'torsion' }, null, 1 / 30, 1 / 30, false, false)
      for (let t = 2 / 30; t < .5; t += 1 / 30) frame = c.update({ ...s, pattern: 'torsion' }, null, t, 1 / 30, false, false)
      const r = shot(s, frame); shots['transition: ' + type] = r; mids.add(r.sig)
      check(`${type}: mid-transition frame drawn`, r.ok && r.spread > 2, `lit ${r.lit.toFixed(3)} state ${frame.transitionState}`)
    }
    const groups = {}; for (const [n, v] of Object.entries(shots)) if (n.startsWith('transition: ')) (groups[v.sig] ??= []).push(n.slice(12))
    check('14 transitions give distinct mid-frames', mids.size === 14, JSON.stringify(Object.values(groups).filter(g => g.length > 1)))
    // recursion feedback
    const fb0 = { ...defaults, pattern: 'recursion' }, fb1 = { ...fb0, feedback: .85 }
    shot(fb0, drive(fb0)); const noFb = shot(fb0, drive(fb0))
    const cF = new InfiniFormPerformance(); let ff; for (let t = 0; t <= 1; t += 1 / 30) { ff = cF.update(fb1, null, t, 1 / 30, false, false); shot(fb1, ff) }
    const withFb = shot(fb1, ff); shots['recursion + feedback .85'] = withFb
    check('feedback pass allocates and changes the image', renderer.inspect().feedback && withFb.sig !== noFb.sig, `inspect ${renderer.inspect().feedback}`)
    shot({ ...fb1, pattern: 'torsion' }, drive({ ...fb1, pattern: 'torsion' }))
    check('feedback targets are released when leaving recursion', renderer.inspect().feedback === false, '')
    // hero protection: UV flow must not move a protected hero
    const flow = { ...defaults, uvFlow: 1, pattern: 'corridor' }
    const f0 = drive(flow, 1), f1 = drive(flow, 2.4)
    const p1 = shot({ ...flow, roles: { ...defaults.roles, hero: { ...defaults.roles.hero, content: 'inherit' } } }, f0), p2 = shot({ ...flow, roles: { ...defaults.roles, hero: { ...defaults.roles.hero, content: 'inherit' } } }, { ...f0, motion: f1.motion })
    check('UV flow leaves the protected hero still', heroDiff(p1.data, p2.data) < .6, `hero delta ${heroDiff(p1.data, p2.data).toFixed(2)}`)
    // timing at 1080p
    const big = Object.assign(document.createElement('canvas'), { width: 1920, height: 1080 }), gl = (() => { const r = InfiniFormRenderer.create(big, pool); return r })()
    const timing = {}
    for (const pattern of ['corridor', 'vortex', 'elastic']) {
      const s = { ...defaults, pattern, quality: 'high' }, frame = drive(s)
      const run = () => gl.render({ source: png, settings: s, frame, fitMode: 'contain', transform, viewport: { width: 1920, height: 1080 }, dpr: 1 })
      const g = big.getContext('webgl2'), px = new Uint8Array(4), sync = () => g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px)
      run(); sync(); const t0 = performance.now()
      for (let i = 0; i < 60; i++) { run(); sync() }
      timing[pattern] = +((performance.now() - t0) / 60).toFixed(2)
    }
    gl.dispose()
    const names = Object.keys(shots), sheet = Object.assign(document.createElement('canvas'), { width: 1280, height: Math.ceil(names.length / 4) * 205 }), s = sheet.getContext('2d')
    s.fillStyle = '#111'; s.fillRect(0, 0, sheet.width, sheet.height)
    for (const [index, name] of names.entries()) {
      const x = index % 4 * 320, y = Math.floor(index / 4) * 205
      s.fillStyle = '#fff'; s.font = '10px sans-serif'; s.fillText(name, x + 4, y + 10)
      s.drawImage(await load(shots[name].url), x + 1, y + 13, 318, 190)
    }
    const summary = Object.fromEntries(names.map(n => [n, { ok: shots[n].ok, lit: +shots[n].lit.toFixed(3), spread: +shots[n].spread.toFixed(1) }]))
    const inspect = renderer.inspect(); renderer.dispose(); pool.dispose()
    return { sheet: sheet.toDataURL(), summary, checks, device, timing, inspect, distinct: new Set(names.filter(n => !n.startsWith('video hero') && !n.startsWith('missing')).map(n => shots[n].sig)).size, total: names.length }
  }, files)
  await writeFile(path.join(output, gpu ? 'sheet-gpu.png' : 'sheet.png'), Buffer.from(result.sheet.split(',')[1], 'base64'))
  const blank = Object.entries(result.summary).filter(([, v]) => !v.ok || v.spread < 2).map(([n]) => n)
  const failed = result.checks.filter(c => !c.pass)
  console.log(JSON.stringify({ device: result.device, frames: result.total, distinctFrames: result.distinct, blankOrFailed: blank, checks: result.checks, msPerFrame1080: result.timing, output }, null, 1))
  if (blank.length || failed.length) process.exitCode = 1
} finally {
  await browser.close()
}
