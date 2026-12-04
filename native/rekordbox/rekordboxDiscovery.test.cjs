'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { EventEmitter } = require('node:events')
const { spawn, spawnSync, execFileSync } = require('node:child_process')
const { createRekordboxDiscovery, hostIdentity, MAXIMUM_ARGS } = require('./rekordboxDiscovery.cjs')
const { generateCoverageReport, checkCoverage, STATUS, ITEMS } = require('./rekordboxCoverage.cjs')
const { STEPS, BROWSER_TARGETS } = require('./rekordboxMaxSteps.cjs')
const { installRekordboxLinkBridge, createLinkTrace, createSessionDiscovery } = require('./rekordboxLinkBridge.cjs')
const { generateDiscoveryReport, CLASSES } = require('./rekordboxDiscoveryReport.cjs')

const temp = label => fs.mkdtempSync(path.join(os.tmpdir(), `rb-${label}-`))
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
const readLines = file => fs.readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line))

function fakeProcess() {
  const proc = new EventEmitter(); proc.written = []; proc.stdout = new EventEmitter(); proc.stderr = new EventEmitter()
  proc.stdin = Object.assign(new EventEmitter(), { write: line => proc.written.push(line), end: () => { proc.ended = true; setImmediate(() => proc.emit('exit', 0)) } })
  proc.kill = () => { proc.killed = true }
  return proc
}
function managed(options = {}) {
  const processes = [], args = []
  const discovery = createRekordboxDiscovery({ sessionDir: temp('session'), platform: 'darwin', binaryPath: '/x/rbax-discover', exists: () => true, stopDelayMs: 20, env: {}, spawn: (_bin, a) => { args.push(a); const p = fakeProcess(); processes.push(p); return p }, ...options })
  return { discovery, processes, args }
}

test('discovery lifecycle: starts into the session folder, takes commands, survives a quick restart and stops its process', async () => {
  const { discovery, processes, args } = managed({ env: { STAGELESS_LINK_DISCOVERY_ARGS: '--interval-ms 8000' } })
  assert.equal(discovery.start(), true)
  assert.equal(args[0][0], '--out'); assert.deepEqual(args[0].slice(-3), ['--prompt', '--interval-ms', '8000'])
  discovery.requestSnapshot('deck change'); discovery.pause(); discovery.resume()
  assert.deepEqual(processes[0].written, ['snapshot deck-change\n', 'pause\n', 'resume\n'])
  discovery.stop(); discovery.start() // the development double start: one process, not stopped
  await wait(50); assert.equal(processes.length, 1); assert.equal(processes[0].ended, undefined)
  discovery.stop(); await wait(60)
  assert.equal(processes[0].ended, true); assert.equal(discovery.isRunning(), false)
})

test('discovery restarts a crashed reader a limited number of times, and does nothing off macOS or without the binary', () => {
  const { discovery, processes } = managed()
  discovery.start()
  for (let i = 0; i < 6; i += 1) processes.at(-1).emit('exit', 1)
  assert.equal(processes.length, 4) // the first and three restarts
  assert.equal(createRekordboxDiscovery({ sessionDir: temp('s'), platform: 'win32', spawn: () => { throw new Error('no') } }).start(), false)
  assert.equal(createRekordboxDiscovery({ sessionDir: temp('s'), platform: 'darwin', exists: () => false, spawn: () => { throw new Error('no') } }).start(), false)
})

test('production never runs discovery: it needs the test log and STAGELESS_LINK_DISCOVERY=1', () => {
  const app = { getPath: () => temp('user') }
  const createDiscovery = () => ({ made: true })
  assert.equal(createSessionDiscovery({ env: {}, app, trace: null, createDiscovery }), null)
  assert.equal(createSessionDiscovery({ env: { STAGELESS_LINK_DISCOVERY: '1' }, app, trace: null, createDiscovery }), null)
  assert.equal(createSessionDiscovery({ env: {}, app, trace: {}, createDiscovery }), null)
  assert.deepEqual(createSessionDiscovery({ env: { STAGELESS_LINK_DISCOVERY: '1' }, app, trace: {}, createDiscovery }), { made: true })
})

test('in a session folder, raw telemetry and parsed deck values are written separately and rotate without losing records', async () => {
  const dir = temp('trace')
  const trace = createLinkTrace({ env: { STAGELESS_LINK_LOG: 'raw', STAGELESS_LINK_SESSION_DIR: dir }, app: { getPath: () => '/unused' }, rotateBytes: 600 })
  const help = 'h'.repeat(500)
  for (let i = 0; i < 3; i += 1) trace.write({ t: i, kind: 'snapshot', elements: [{ h: help }] })
  trace.write({ t: 3, kind: 'state', decks: [] })
  trace.close(); await wait(60)
  const files = fs.readdirSync(path.join(dir, 'link-log')).sort()
  assert.ok(files.includes('parsed-deck-state.jsonl') && files.includes('raw-telemetry.jsonl') && files.includes('raw-telemetry.002.jsonl'), files.join())
  const raw = files.filter(f => f.startsWith('raw')).flatMap(f => readLines(path.join(dir, 'link-log', f)))
  assert.deepEqual(raw.filter(r => r.kind === 'snapshot').map(r => r.t).sort(), [0, 1, 2])
  assert.equal(raw.find(r => r.kind === 'snapshot').elements[0].h.length, 500)
  assert.deepEqual(readLines(path.join(dir, 'link-log', 'parsed-deck-state.jsonl')).map(r => r.kind), ['session', 'state'])
})

test('the bridge runs discovery with the link, asks for a scan when a deck changes and pauses it with the recording switch', async () => {
  const previous = { ...process.env }
  Object.assign(process.env, { STAGELESS_LINK_LOG: 'raw', STAGELESS_LINK_DISCOVERY: '1', STAGELESS_LINK_SESSION_DIR: temp('bridge') })
  const handlers = {}, calls = []
  let publish
  try {
    installRekordboxLinkBridge({
      ipcMain: { handle: (channel, fn) => { handlers[channel] = fn } }, BrowserWindow: { getAllWindows: () => [] }, app: { getPath: () => temp('u'), on() {} },
      createReader: ({ onState }) => { publish = onState; return { start: () => ({}), stop: () => ({}), getState: () => ({}) } },
      createDiscovery: () => Object.fromEntries(['start', 'stop', 'stopNow', 'pause', 'resume', 'requestSnapshot'].map(name => [name, (...a) => calls.push([name, ...a])])),
    })
  } finally { process.env = previous }
  await handlers['drmvyz:rekordbox-link:start']()
  const state = title => ({ status: 'connected', layout: '2Deck Horizontal', decks: [{ loaded: Boolean(title), title }] })
  publish(state('')); publish(state('')); publish(state('A track')); publish(state('A track'))
  await handlers['drmvyz:rekordbox-link:set-test-log'](null, false)
  await handlers['drmvyz:rekordbox-link:set-test-log'](null, true)
  await handlers['drmvyz:rekordbox-link:stop']()
  assert.deepEqual(calls, [['start'], ['requestSnapshot', 'deck-change'], ['pause'], ['resume'], ['stop']])
})

const readerSources = ['rbaxDiscover.swift', 'rbaxDiscoverMax.swift'].map(file => fs.readFileSync(path.join(__dirname, 'link', file), 'utf8'))

test('the discovery reader never acts on or types into another application, and writes only the two activation attributes', () => {
  const source = readerSources.join('\n')
  for (const forbidden of ['AXUIElementPerformAction', 'AXUIElementPostKeyboardEvent', 'CGEventPost', '.post(tap', 'CGWarpMouseCursorPosition', 'task_for_pid', 'mach_vm_read']) {
    assert.ok(!source.includes(forbidden), forbidden)
  }
  assert.equal(source.split('AXUIElementSetAttributeValue(').length - 1, 1, 'one call site')
  assert.match(source, /guard config\.allowActivation, activationAttributes\.contains\(name\) else \{ return \.notImplemented \}\n\s*return AXUIElementSetAttributeValue\(/)
  assert.match(source, /let activationAttributes = \["AXEnhancedUserInterface", "AXManualAccessibility"\]/)
  const live = fs.readFileSync(path.join(__dirname, 'link', 'rbax.swift'), 'utf8')
  assert.ok(!live.includes('SetAttributeValue') && !live.includes('--max'), 'the production reader is untouched by maximum mode')
})

test('maximum mode is opt-in, records who is asking, and leaves the ordinary discovery arguments alone', () => {
  const identify = () => ({ electronMain: { accessibilityTrusted: true } })
  const normal = managed({ identify }); normal.discovery.start()
  assert.ok(MAXIMUM_ARGS.every(arg => !normal.args[0].includes(arg)))
  const sessionDir = temp('max')
  const maximum = managed({ sessionDir, env: { STAGELESS_LINK_DISCOVERY_MAX: '1' }, identify }); maximum.discovery.start()
  assert.ok(maximum.args[0].includes('--max') && maximum.args[0].includes('--allow-activation'))
  assert.ok(!maximum.args[0].includes('--experiment'), 'activation waits to be asked for')
  assert.equal(JSON.parse(fs.readFileSync(path.join(sessionDir, 'accessibility-configuration.json'))).electronMain.accessibilityTrusted, true)
  const identity = hostIdentity({ binaryPath: '/x/bin/rbax-discover', electron: { systemPreferences: { isTrustedAccessibilityClient: prompt => { assert.equal(prompt, false); return false } } }, run: () => ({ stdout: '{"accessibility":true,"rekordbox":false}\n' }) })
  assert.deepEqual([identity.electronMain.accessibilityTrusted, identity.liveReader.accessibilityTrusted, identity.liveReader.executable], [false, true, '/x/bin/rbax'])
})

test('the guided test covers every manual configuration and data item the plan names', () => {
  const ids = new Set(STEPS.map(step => step.id))
  assert.equal(ids.size, STEPS.length, 'step ids are unique')
  for (const layout of ['2deck-vertical', '4deck-horizontal', '4deck-vertical', 'enlarged-browser', 'split-screen', 'local-collection', 'onelibrary', 'device-library', 'playlist-folders', 'related-tracks', 'export-mode', 'performance-mode', 'controller']) assert.ok(ids.has(`layout-${layout}`), layout)
  for (const phase of ['baseline', 'activation', 'voiceover', 'full-keyboard-access', 'accessibility-inspector', 'layouts', 'lifecycle']) assert.ok(STEPS.some(step => step.phase === phase), phase)
  for (const id of ['base-track-info', 'base-search', 'vo-before-launch', 'inspector-before-launch', 'arm-enhanced', 'restart-rekordbox']) assert.ok(ids.has(id), id)
  assert.ok(BROWSER_TARGETS.length >= 14)
  // every step a data item waits for exists, and every spec data item has a row
  for (const item of ITEMS) for (const step of item.steps) assert.ok(ids.has(step), `${item.label}: ${step}`)
  assert.equal(ITEMS.length, 33)
})

function coverageSession({ missingOutcome = false, restored = true, capped = false } = {}) {
  const dir = temp('coverage')
  for (const sub of ['accessibility', 'diagnostics', 'control']) fs.mkdirSync(path.join(dir, sub))
  const put = (file, records) => fs.writeFileSync(path.join(dir, file), records.map(r => JSON.stringify({ run: 'r', config: 'baseline', ...r })).join('\n') + '\n')
  const str = v => ({ ty: 'string', v })
  const element = (id, extra) => ({ kind: 'element', id, role: 'AXGroup', advertised: 1, attributes: { AXRole: str('AXGroup') }, explicit: { unsupported: missingOutcome ? [] : ['AXRows'] }, ...extra })
  put('accessibility/full-snapshots.jsonl', [
    element(1, { parameterized: ['AXRangeForLine'] }),
    element(2, { config: 'voiceover', attributes: { AXRole: str('AXGroup'), AXTitle: str('Open Decks') }, advertised: 2 }),
    { kind: 'snapshot-end', complete: true, inspectionComplete: true, durationMs: 5 },
  ])
  put('accessibility/parameterized.jsonl', [{ element: 1, attribute: 'AXRangeForLine', evaluated: true, code: -25212 }])
  put('accessibility/activation.jsonl', [{ kind: 'enable', attribute: 'AXEnhancedUserInterface', verified: true }, ...(restored ? [{ kind: 'restore', attribute: 'AXEnhancedUserInterface', verified: true }] : [])])
  put('diagnostics/capture-performance.jsonl', [{ kind: 'target', explicitAttributes: ['AXRole', 'AXRows'] }, ...(capped ? [{ kind: 'size-cap', reason: 'low-disk-space' }] : [])])
  put('diagnostics/manual-findings.jsonl', [{ kind: 'ground-truth:playlist-name', text: 'open decks' }, { kind: 'ground-truth:filename', text: 'a track.wav' }])
  fs.writeFileSync(path.join(dir, 'control/guide-progress.json'), JSON.stringify({ steps: Object.fromEntries(['base-browser', 'vo-select', 'base-track-info', 'base-point', 'vo-track-info'].map(id => [id, { result: 'done' }])) }))
  return dir
}

test('coverage classifies only on evidence, shows what a configuration added and keeps unexercised items apart', async () => {
  const dir = coverageSession()
  const { matrix, differences, summary } = await generateCoverageReport(dir)
  const row = label => matrix.find(item => item.item === label)
  assert.equal(row('Selected playlist').status, STATUS.unconsumed)
  assert.equal(row('Selected playlist').mechanisms.advertised, 'found')
  assert.equal(row('Track filenames').status, STATUS.absent)
  assert.equal(row('Search contents').status, STATUS.unexercised)
  assert.equal(row('Master deck state').status, STATUS.unexercised)
  assert.deepEqual(differences.find(d => d.config === 'voiceover').newValues, ['Open Decks'])
  assert.equal(summary.find(c => c.config === 'baseline').parameterized.failed, 1)
  assert.equal((await generateCoverageReport(coverageSession({ capped: true }))).matrix.find(item => item.item === 'Track filenames').status, STATUS.incomplete)
  for (const file of ['coverage-report.md', 'configuration-differences.md', 'data-matrix.md', 'text-values.jsonl']) assert.ok(fs.existsSync(path.join(dir, 'reports', file)), file)
})

test('the coverage check fails on a question without an outcome, an unrestored attribute and a cut-short recording', async () => {
  assert.equal((await checkCoverage(coverageSession())).pass, true)
  const kinds = async options => (await checkCoverage(coverageSession(options))).failures.map(item => item.kind)
  assert.deepEqual(await kinds({ missingOutcome: true }), ['attribute without a recorded outcome'])
  assert.deepEqual(await kinds({ restored: false }), ['activation attribute not confirmed restored'])
  assert.deepEqual(await kinds({ capped: true }), ['recording was cut short'])
})

test('rows exposed as textless groups are reported as exposed rows, not as absent', async () => {
  const dir = temp('rows')
  fs.mkdirSync(path.join(dir, 'accessibility')); fs.mkdirSync(path.join(dir, 'diagnostics'))
  const rows = Array.from({ length: 12 }, (_, i) => ({ kind: 'element', snapshot: 1, id: 10 + i, role: 'AXGroup', attributes: { AXSize: { ty: 'size', v: [996, 42] } } }))
  fs.writeFileSync(path.join(dir, 'accessibility/full-snapshots.jsonl'), [{ kind: 'snapshot-start', snapshot: 1, pid: 1, t: 1, windows: [] }, { kind: 'element', snapshot: 1, id: 1, role: 'AXWindow', attributes: {} }, ...rows, { kind: 'snapshot-end', snapshot: 1, t: 2, complete: true }].map(r => JSON.stringify(r)).join('\n'))
  fs.writeFileSync(path.join(dir, 'diagnostics/capture-performance.jsonl'), JSON.stringify({ kind: 'snapshot-end', snapshot: 1, t: 2, startedAt: 1, durationMs: 1, complete: true }))
  const row = (await generateDiscoveryReport(dir)).availability.find(item => item.item === 'Track row')
  assert.equal(row.status, CLASSES.partial)
  assert.match(row.evidence[0], /12 groups of 996x42/)
})

function syntheticSession() {
  const dir = temp('report')
  for (const sub of ['accessibility', 'diagnostics', 'link-log']) fs.mkdirSync(path.join(dir, sub))
  const put = (file, records) => fs.writeFileSync(path.join(dir, file), records.map(r => JSON.stringify(r)).join('\n') + '\n')
  const str = v => ({ ty: 'string', v }), refs = (...ids) => ({ ty: 'array', count: ids.length, v: ids.map(id => ({ ty: 'element', id })) })
  const el = (id, role, attributes, extra = {}) => ({ kind: 'element', snapshot: 1, id, role, attributes, parent: extra.parent ?? 1, ...extra })
  put('accessibility/full-snapshots.jsonl', [
    { kind: 'snapshot-start', snapshot: 1, pid: 7, t: 1000, windows: [{ id: 1, title: 'rekordbox', role: 'AXWindow' }, { id: 90, title: 'tooltip', role: 'AXWindow' }] },
    el(1, 'AXWindow', {}, { parent: null }),
    el(2, 'AXTable', { AXRows: refs(3), AXSelectedRows: refs(3), AXVisibleRows: refs(3) }),
    el(3, 'AXRow', { AXChildren: refs(4, 5) }, { parent: 2 }),
    // Reached through a column first: the row must still own it.
    el(4, 'AXCell', { AXValue: str('1') }, { parent: 99 }),
    el(5, 'AXCell', { AXValue: str('/Volumes/USB/Contents/A Track.wav'), AXFilename: { ty: 'error', code: -25200 }, AXHelp: str('x'.repeat(5000)) }, { parent: 3 }),
    { kind: 'snapshot-end', snapshot: 1, t: 1500, complete: true },
  ])
  put('accessibility/parameterized.jsonl', [{ element: 2, role: 'AXTable', attribute: 'AXMystery', evaluated: false, reason: 'parameter type unknown; not guessed' }])
  put('accessibility/notifications.jsonl', [{ kind: 'registration', name: 'AXSelectedRowsChanged', ok: false, code: -25207 }, { kind: 'notification', name: 'AXValueChanged' }])
  put('diagnostics/capture-performance.jsonl', [{ kind: 'target', t: 900, pid: 7, version: '7.2.17', volumes: ['USB'] }, { kind: 'snapshot-end', snapshot: 1, t: 1500, startedAt: 1000, durationMs: 500, complete: true }])
  put('link-log/parsed-deck-state.jsonl', [{ kind: 'state', t: 1200, decks: [{ loaded: true, title: 'A Track', artist: '' }] }])
  fs.appendFileSync(path.join(dir, 'accessibility/full-snapshots.jsonl'), '{"kind":"element","cut off')
  return dir
}

test('a session that never saw a window’s contents reports Unknown, never "Not exposed"', async () => {
  const dir = temp('empty')
  fs.mkdirSync(path.join(dir, 'accessibility')); fs.mkdirSync(path.join(dir, 'diagnostics'))
  fs.writeFileSync(path.join(dir, 'accessibility/full-snapshots.jsonl'), [{ kind: 'snapshot-start', snapshot: 1, pid: 1, t: 1, windows: [] }, { kind: 'element', snapshot: 1, id: 1, role: 'AXApplication', attributes: {} }, { kind: 'snapshot-end', snapshot: 1, t: 2, complete: true }].map(r => JSON.stringify(r)).join('\n'))
  fs.writeFileSync(path.join(dir, 'diagnostics/capture-performance.jsonl'), JSON.stringify({ kind: 'snapshot-end', snapshot: 1, t: 2, startedAt: 1, durationMs: 1, complete: true, screenLocked: true }))
  const { statistics, availability } = await generateDiscoveryReport(dir)
  assert.equal(statistics.screenLockedSnapshots, 1)
  assert.ok(availability.every(row => row.status !== CLASSES.absent), JSON.stringify(availability.map(r => r.status)))
  assert.match(availability.find(row => row.item === 'Track row').note, /screen was locked/)
})

test('the report catalogs attributes, keeps long text in the raw files, classifies only what has evidence and counts cut lines', async () => {
  const dir = syntheticSession()
  const rawBefore = fs.readFileSync(path.join(dir, 'accessibility/full-snapshots.jsonl'), 'utf8')
  const { statistics, availability } = await generateDiscoveryReport(dir, { appVersion: '1.2.3' })
  assert.equal(fs.readFileSync(path.join(dir, 'accessibility/full-snapshots.jsonl'), 'utf8'), rawBefore) // the raw capture is never rewritten
  assert.ok(rawBefore.includes('x'.repeat(5000)))
  assert.deepEqual([statistics.windowsDiscovered, statistics.unreadableLines, statistics.rekordboxVersion, statistics.stagelessVersion], [2, 1, '7.2.17', '1.2.3'])
  const status = Object.fromEntries(availability.map(row => [row.item, row.status]))
  assert.equal(status['Full file path'], CLASSES.ok); assert.equal(status['Filename'], CLASSES.ok); assert.equal(status['Loaded deck number'], CLASSES.partial)
  assert.equal(status['Playlist hierarchy'], CLASSES.unknown); assert.equal(status['Artist'], CLASSES.unexercised)
  const [row] = readLines(path.join(dir, 'browser/track-rows.jsonl'))
  assert.deepEqual(row.cells, ['1', '/Volumes/USB/Contents/A Track.wav']); assert.equal(row.selected, true); assert.equal(row.visibility, 'visible')
  const catalog = JSON.parse(fs.readFileSync(path.join(dir, 'accessibility/attribute-catalog.json'))).attributes
  assert.deepEqual(catalog.find(a => a.attribute === 'AXFilename').errorCodes, [-25200])
  const unsupported = JSON.parse(fs.readFileSync(path.join(dir, 'accessibility/unsupported-attributes.json')))
  assert.deepEqual(unsupported.advertisedButNeverRead.map(a => a.attribute), ['AXFilename'])
  assert.deepEqual(unsupported.parameterizedNeverEvaluated.map(a => a.attribute), ['AXMystery'])
  for (const file of ['session-manifest.json', 'summary.md', 'diagnostics/data-discovery-report.md', 'diagnostics/capture-coverage.json', 'accessibility/element-catalog.json', 'accessibility/parameterized-attributes.json', 'browser/device-hierarchy.jsonl', 'browser/playlist-hierarchy.jsonl', 'browser/browser-state.jsonl']) {
    assert.ok(fs.existsSync(path.join(dir, file)), file)
  }
})

// ── the compiled reader against a real application ──────────────────────────────────────────────────────────────────────────────────
// Compiles the reader and a small stand-in app and reads it through macOS Accessibility. Skipped off macOS, without the Swift compiler,
// or when this process has no Accessibility permission. The stand-in's windows appear on screen for a few seconds.
const live = (() => {
  if (process.platform !== 'darwin') return 'not macOS'
  if (/<key>CGSSessionScreenIsLocked<\/key>\s*<true\/>/.test(spawnSync('ioreg', ['-n', 'Root', '-d1', '-a']).stdout?.toString() ?? '')) return 'the screen is locked'
  if (spawnSync('swiftc', ['--version']).status !== 0) return 'no swiftc'
  return null
})()

let built = null
function build() {
  if (built) return built
  const dir = temp('bin')
  const compile = (sources, out, flags = []) => execFileSync('swiftc', [...flags, ...sources.map(source => path.join(__dirname, 'link', source)), '-o', path.join(dir, out)], { stdio: 'pipe' })
  compile(['rbaxDiscover.swift', 'rbaxDiscoverMax.swift'], 'discover', ['-parse-as-library']); compile(['testHost.swift'], 'host'); compile(['rbax.swift'], 'rbax')
  const check = JSON.parse(execFileSync(path.join(dir, 'rbax'), ['check']).toString())
  built = { discover: path.join(dir, 'discover'), host: path.join(dir, 'host'), trusted: check.accessibility === true }
  return built
}

async function withHost(bin, run) {
  const host = spawn(bin.host, [], { stdio: ['pipe', 'pipe', 'inherit'] })
  try {
    await new Promise((resolve, reject) => { host.stdout.once('data', resolve); host.once('error', reject); setTimeout(() => reject(new Error('the stand-in app did not start')), 15000).unref() })
    await wait(700)
    return await run(host.pid)
  } finally { host.stdin.end(); host.kill() }
}
const exited = proc => new Promise((resolve, reject) => { proc.once('exit', resolve); setTimeout(() => { proc.kill('SIGKILL'); reject(new Error('the reader did not exit')) }, 20000).unref() })
const valuesOf = (element, out = []) => { const visit = v => { if (!v || typeof v !== 'object') return; if (v.ty === 'string') out.push(v.v); else if (Array.isArray(v.v)) v.v.forEach(visit) }; Object.values(element.attributes).forEach(visit); return out }

test('reads every role, attribute, relationship and window of a real app, with parameterized reads, hit tests and notifications', { skip: live ?? false, timeout: 180000 }, async t => {
  const bin = build()
  if (!bin.trusted) return t.skip('no Accessibility permission')
  const out = temp('live')
  await withHost(bin, async pid => {
    const proc = spawn(bin.discover, ['--out', out, '--pid', String(pid), '--interval-ms', '2500', '--min-gap-ms', '500', '--grid-step', '60', '--max-grid-points', '120'], { stdio: ['pipe', 'pipe', 'pipe'] })
    const done = exited(proc)
    await wait(6500)
    proc.stdin.write('snapshot test\n'); await wait(3000)
    proc.stdin.end() // closing its input is how STAGELESS stops it
    assert.equal(await done, 0)
  })
  const lines = readLines(path.join(out, 'accessibility/full-snapshots.jsonl'))
  assert.ok(lines.every(line => ['snapshot-start', 'element', 'snapshot-end'].includes(line.kind) && Number.isInteger(line.snapshot)), 'schema')
  const first = lines.filter(line => line.snapshot === 1)
  const elements = first.filter(line => line.kind === 'element')
  const roles = new Set(elements.map(e => e.role))
  for (const role of ['AXApplication', 'AXWindow', 'AXOutline', 'AXTable', 'AXRow', 'AXColumn', 'AXCell', 'AXImage', 'AXScrollArea']) assert.ok(roles.has(role), `role ${role}`)
  assert.equal(new Set(elements.map(e => e.id)).size, elements.length, 'no element serialized twice (cycles and repeats are followed once)')
  assert.ok(first[0].windows.length >= 2, 'both windows')
  assert.ok(elements.some(e => valuesOf(e).some(v => v.length > 700 && v.endsWith('END-OF-LONG-TEXT'))), 'long text uncut')
  assert.ok(elements.some(e => valuesOf(e).includes('second window text')))
  const types = new Set(elements.flatMap(e => Object.values(e.attributes).map(v => v.ty)))
  for (const type of ['string', 'int', 'bool', 'point', 'size', 'rect', 'element', 'array']) assert.ok(types.has(type), `type ${type}`)
  const table = elements.find(e => e.role === 'AXTable')
  assert.ok(table.attributes.AXRows.count >= 40 && table.parameterized.includes('AXCellForColumnAndRow'))
  const rowId = table.attributes.AXRows.v[2].id
  assert.ok(table.attributes.AXChildren.v.some(ref => ref.id === rowId), 'the same element keeps one id across relationships')
  assert.equal(elements.find(e => e.id === rowId).attributes.AXParent.id, table.id, 'parent reference (a cycle) recorded')
  const parameterized = readLines(path.join(out, 'accessibility/parameterized.jsonl'))
  assert.ok(parameterized.some(p => p.attribute === 'AXCellForColumnAndRow' && p.code === 0 && p.value.ty === 'element'))
  assert.ok(parameterized.some(p => p.evaluated === false && p.reason))
  const notifications = readLines(path.join(out, 'accessibility/notifications.jsonl'))
  assert.ok(notifications.some(n => n.kind === 'registration' && n.ok))
  assert.ok(notifications.some(n => n.kind === 'notification' && n.name === 'AXSelectedRowsChanged'))
  assert.ok(readLines(path.join(out, 'accessibility/hit-test-results.jsonl')).some(h => h.kind === 'grid' && h.result === 'element'))
  assert.ok(readLines(path.join(out, 'accessibility/element-changes.jsonl')).length > 0)
  assert.ok(lines.some(l => l.kind === 'snapshot-start' && /test|notification/.test(l.reason)), 'a requested or notified scan ran')
  const { availability } = await generateDiscoveryReport(out)
  const status = Object.fromEntries(availability.map(row => [row.item, row.status]))
  for (const item of ['Track row', 'Filename', 'Selected row']) assert.equal(status[item], CLASSES.ok, item)
})

test('safeguards cut a scan short and say so, and a missing target ends cleanly', { skip: live ?? false, timeout: 180000 }, async t => {
  const bin = build()
  if (!bin.trusted) return t.skip('no Accessibility permission')
  const out = temp('capped')
  await withHost(bin, async pid => {
    const proc = spawn(bin.discover, ['--out', out, '--pid', String(pid), '--once', '--interval-ms', '100', '--max-elements', '25', '--max-array', '5', '--max-grid-points', '10'], { stdio: ['pipe', 'pipe', 'pipe'] })
    assert.equal(await exited(proc), 0)
  })
  const end = readLines(path.join(out, 'diagnostics/capture-performance.jsonl')).find(line => line.kind === 'snapshot-end')
  assert.deepEqual([end.complete, end.cappedByMaxElements, end.elements], [false, true, 25])
  assert.ok(end.queuedUnread > 0 && end.truncatedLists > 0, 'what was left unread is counted')
  assert.ok(readLines(path.join(out, 'accessibility/full-snapshots.jsonl')).some(l => l.truncated?.some(x => x.reason === 'max-array' && x.count > x.read)))
  const none = temp('none')
  const proc = spawn(bin.discover, ['--out', none, '--pid', '999999', '--once'], { stdio: ['pipe', 'pipe', 'pipe'] })
  assert.equal(await exited(proc), 0)
})

const jsonLines = file => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).flatMap(line => { try { return [JSON.parse(line)] } catch { return [] } }) : [])
async function until(check, ms = 90000) {
  const end = Date.now() + ms
  while (Date.now() < end) { const found = check(); if (found) return found; await wait(250) }
  throw new Error('timed out waiting for the reader')
}
const maximumArgs = (out, pid) => ['--out', out, '--pid', String(pid), '--max', '--stabilize-ms', '300', '--interval-ms', '600000', '--min-gap-ms', '600000', '--rest-ms', '20', '--fine-step', '20', '--max-fine-points', '600', '--max-grid-points', '60']
function commandsFor(out) {
  const send = command => fs.appendFileSync(path.join(out, 'control/commands.jsonl'), `${JSON.stringify(command)}\n`)
  const done = id => until(() => jsonLines(path.join(out, 'control/status.jsonl')).find(s => s.event === 'done' && s.id === id))
  return async command => { send(command); return done(command.id) }
}

test('maximum mode: activation is verified and restored, every question has an outcome, and each mechanism leaves evidence', { skip: live ?? false, timeout: 240000 }, async t => {
  const bin = build()
  if (!bin.trusted) return t.skip('no Accessibility permission')
  const parent = temp('max-live'), out = path.join(parent, 'session')
  await withHost(bin, async pid => {
    const proc = spawn(bin.discover, [...maximumArgs(out, pid), '--allow-activation'], { stdio: ['pipe', 'pipe', 'pipe'] })
    await until(() => jsonLines(path.join(out, 'diagnostics/capture-performance.jsonl')).some(r => r.kind === 'snapshot-end'))
    const run = commandsFor(out)
    await run({ id: 'x', cmd: 'experiment' })
    await run({ id: 'g', cmd: 'note', kind: 'ground-truth:visible-track', text: 'Fixture Track 7.wav', config: 'baseline' })
    assert.equal((await run({ id: 'a', cmd: 'arm', attribute: 'AXEnhancedUserInterface' })).armed.length, 1)
    assert.equal((await run({ id: 'e', cmd: 'enable', attribute: 'AXEnhancedUserInterface', config: 'held' })).active, true)
    assert.equal((await run({ id: 'm', cmd: 'enable', attribute: 'AXManualAccessibility' })).active, false)
    assert.equal((await run({ id: 't', cmd: 'enable', attribute: 'AXTitle' })).active, false)
    const exit = exited(proc) // its 20 s limit starts when it is told to stop
    proc.stdin.end() // STAGELESS quitting while an attribute is held on
    assert.equal(await exit, 0)
  })
  const read = name => jsonLines(path.join(out, name))
  const activation = read('accessibility/activation.jsonl')
  const plan = activation.find(r => r.kind === 'plan')
  assert.deepEqual([plan.applicable, plan.notApplicable, plan.phases], [['AXEnhancedUserInterface'], ['AXManualAccessibility'], ['enhanced-only']])
  assert.equal(activation.find(r => r.kind === 'state' && r.attribute === 'AXManualAccessibility').classification, 'unsupported')
  const enables = activation.filter(r => r.kind === 'enable'), restores = activation.filter(r => r.kind === 'restore')
  assert.ok(enables.length === 2 && enables.every(r => r.readBack === true && r.verified === true))
  assert.deepEqual(restores.map(r => [r.verified, r.reason]), [[true, 'end-of-enhanced-only'], [true, 'input-closed']])
  assert.ok(!fs.existsSync(path.join(parent, '.stageless-activation-pending.json')), 'no restore note left behind')

  const elements = read('accessibility/full-snapshots.jsonl').filter(r => r.kind === 'element')
  const configs = new Set(elements.map(e => e.config))
  for (const config of ['baseline', 'activation-baseline', 'enhanced-only', 'activation-restored']) assert.ok(configs.has(config), config)
  assert.ok(elements.some(e => e.explicit?.unsupported?.includes('AXManualAccessibility')))
  const parameterized = read('accessibility/parameterized.jsonl')
  assert.ok(parameterized.some(p => p.evaluated && /^result of /.test(p.derivation)), 'a query chained from an earlier result')
  assert.ok(parameterized.some(p => p.evaluated && /count from AXNumberOfCharacters|count from length of/.test(p.derivation)))
  assert.ok(parameterized.filter(p => p.attribute === 'AXReplaceRangeWithText').every(p => p.evaluated === false))
  const recovery = read('accessibility/element-recovery.jsonl')
  assert.ok(recovery.some(r => r.kind === 'attempt') && recovery.some(r => r.kind === 'outcome'), 'destroyed elements were followed up')
  const notifications = read('accessibility/notifications.jsonl')
  const watched = new Set(notifications.filter(n => n.kind === 'registration' && n.scope === 'element' && n.ok).map(n => n.element))
  assert.ok(watched.size > 10, 'registrations on individual elements')
  assert.ok(notifications.some(n => n.kind === 'notification' && n.full), 'a notification source was inspected')
  const hits = read('accessibility/hit-test-results.jsonl')
  assert.ok(hits.some(h => h.kind === 'fine' && h.systemWide), 'both scopes at each fine point')
  assert.ok(hits.some(h => h.kind === 'fine-complete' || h.kind === 'fine-incomplete'))
  for (const h of hits.filter(h => h.systemWide?.result === 'other-process-ignored')) assert.deepEqual(Object.keys(h.systemWide), ['result'], 'nothing of another application is kept')
  assert.ok(read('accessibility/focus.jsonl').length > 0)
  const registered = new Set(notifications.filter(n => n.kind === 'registration').map(n => n.element))
  const focusedIds = read('accessibility/focus.jsonl').map(f => f.applicationFocusedElement?.id).filter(Boolean)
  assert.deepEqual(focusedIds.filter(id => !registered.has(id)), [], 'every element seen with focus is watched')
  t.diagnostic(`focused elements seen: ${focusedIds.length}`)
  // geometry: every fine point lies in a window of the target, and what is returned for a point contains it
  const windows = read('accessibility/full-snapshots.jsonl').filter(r => r.kind === 'snapshot-start').flatMap(r => r.windows.map(w => w.frame))
  const inside = (p, f) => p[0] >= f[0] - 1 && p[0] <= f[0] + f[2] + 1 && p[1] >= f[1] - 1 && p[1] <= f[1] + f[3] + 1
  assert.ok(hits.filter(h => h.kind === 'fine').every(h => windows.some(f => inside(h.point, f))))
  const framed = hits.filter(h => h.kind === 'fine' && h.element?.frame)
  assert.ok(framed.length > 5 && framed.filter(h => inside(h.point, h.element.frame)).length / framed.length > 0.9, 'hit-test coordinates agree with element frames')
  assert.ok(hits.filter(h => h.kind === 'fine').every(h => ['same', 'different', 'other-process-ignored', 'error'].includes(h.systemWide.result)))
  const state = read('diagnostics/configuration.jsonl')
  assert.ok(state.some(r => r.kind === 'process' && r.identity.accessibilityTrusted === true && r.identity.parents.length > 0))
  assert.ok(state.some(r => r.kind === 'state' && typeof r.system.voiceOverRunning === 'boolean'))

  const check = await checkCoverage(out)
  assert.deepEqual(check.failures, [])
  const { matrix, summary } = await generateCoverageReport(out)
  assert.equal(matrix.find(r => r.item === 'Track titles').status, STATUS.unconsumed)
  assert.ok(summary.every(c => c.explicit.timeout === 0))
})

test('without --allow-activation nothing is ever written to the other application', { skip: live ?? false, timeout: 120000 }, async t => {
  const bin = build()
  if (!bin.trusted) return t.skip('no Accessibility permission')
  const out = path.join(temp('no-activation'), 'session')
  await withHost(bin, async pid => {
    const proc = spawn(bin.discover, maximumArgs(out, pid), { stdio: ['pipe', 'pipe', 'pipe'] })
    await until(() => jsonLines(path.join(out, 'diagnostics/capture-performance.jsonl')).some(r => r.kind === 'snapshot-end'))
    assert.equal((await commandsFor(out)({ id: 'e', cmd: 'enable', attribute: 'AXEnhancedUserInterface' })).active, false)
    const exit = exited(proc)
    proc.stdin.end()
    assert.equal(await exit, 0)
  })
  const activation = jsonLines(path.join(out, 'accessibility/activation.jsonl'))
  assert.ok(activation.some(r => r.kind === 'refused'))
  assert.ok(!activation.some(r => r.kind === 'enable' || r.kind === 'restore'))
})
