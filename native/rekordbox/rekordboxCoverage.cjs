'use strict'

/**
 * Coverage reports for a Maximum Accessibility Discovery session, built from its raw files (which are only read):
 *   reports/coverage-report.md            what was asked, answered, refused and left out, per configuration
 *   reports/configuration-differences.md  what each configuration showed that its baseline did not, and the reverse
 *   reports/data-matrix.md                every missing Rekordbox data item, per mechanism
 *   reports/text-values.jsonl             every distinct piece of text captured, with where and how
 *   coverage/<configuration>.json         the numbers behind them
 * checkCoverage() separately verifies that no element has a question without a recorded outcome (reports/coverage-check.md).
 */

const fs = require('node:fs')
const path = require('node:path')
const { records, strings } = require('./rekordboxDiscoveryReport.cjs')
const { STEPS } = require('./rekordboxMaxSteps.cjs')

const STATUS = Object.freeze({
  extracted: 'Successfully extracted', unconsumed: 'Exposed but not consumed', unreadable: 'Advertised but unreadable', unsupported: 'Explicitly unsupported',
  absent: 'Not exposed under this configuration', incomplete: 'Incompletely investigated', unexercised: 'Not exercised', unknown: 'Unknown',
})
const MECHANISMS = ['advertised', 'explicit', 'parameterized', 'notification', 'hit-test', 'system-wide', 'focus']
const TEXT_KEYS = ['title', 'description', 'help', 'identifier']
const NUMERIC = /^[-−+±]?[\d\s:.,%/]+$/
const BROWSER_ROLES = ['AXTable', 'AXOutline', 'AXList', 'AXBrowser', 'AXRow', 'AXColumn', 'AXCell', 'AXTextField', 'AXSearchField']
const OUTCOMES = ['value', 'unsupported', 'noValue', 'invalid', 'timeout', 'failed']

const bump = (object, key, by = 1) => { object[key] = (object[key] ?? 0) + by }
const roundFrame = frame => (Array.isArray(frame) ? frame.map(value => Math.round(value)).join(',') : '')
const signature = element => [element.role, element.subrole ?? '', element.attributes?.AXTitle?.v ?? '', roundFrame(element.attributes?.AXFrame?.v ?? [...(element.attributes?.AXPosition?.v ?? []), ...(element.attributes?.AXSize?.v ?? [])])].join('|')

function emptyConfig() {
  return {
    elements: new Set(), signatures: new Set(), roles: new Set(), attributes: new Set(), texts: new Set(),
    inspected: 0, invalid: 0, recovered: 0, recoveryOutcomes: {}, advertisedReads: { ok: 0, error: 0 }, explicit: Object.fromEntries(OUTCOMES.map(name => [name, 0])), explicitAnswered: new Set(),
    parameterized: { advertised: new Set(), evaluated: 0, succeeded: 0, failed: 0, skipped: {} },
    notifications: { attempted: 0, accepted: 0, received: {}, limitReached: false },
    hits: { kinds: {}, results: {}, systemWide: {}, incomplete: 0, insideFrame: 0, outsideFrame: 0 },
    snapshots: { total: 0, complete: 0, inspectionComplete: 0, incomplete: [], durations: [] },
    changes: 0, rowShaped: new Set(), measured: [],
  }
}

async function collect(sessionDir) {
  const accessibility = path.join(sessionDir, 'accessibility')
  const diagnostics = path.join(sessionDir, 'diagnostics')
  const bad = { count: 0 }
  const configs = new Map()
  const of = name => { let c = configs.get(name ?? 'baseline'); if (!c) configs.set(name ?? 'baseline', c = emptyConfig()); return c }
  const texts = new Map()
  const addText = (text, record, mechanism, role) => {
    if (typeof text !== 'string' || text === '') return
    const config = record.config ?? 'baseline'
    of(config).texts.add(text)
    let entry = texts.get(text)
    if (!entry) texts.set(text, entry = { text, configs: new Set(), mechanisms: new Set(), roles: new Set(), steps: new Set(), element: record.element?.id ?? record.element ?? record.id ?? null })
    entry.configs.add(config); entry.mechanisms.add(mechanism); if (role) entry.roles.add(role); if (record.step) entry.steps.add(record.step)
  }
  const addElementTexts = (element, record, mechanism) => {
    if (!element) return
    const unadvertised = new Set(element.unadvertised ?? [])
    for (const [name, value] of Object.entries(element.attributes ?? {})) for (const text of strings(value)) addText(text, record, mechanism === 'advertised' && unadvertised.has(name) ? 'explicit' : mechanism, element.role)
  }
  const addBrief = (brief, record, mechanism) => {
    if (!brief) return
    for (const key of TEXT_KEYS) addText(brief[key], record, mechanism, brief.role)
    for (const text of strings(brief.value)) addText(text, record, mechanism, brief.role)
  }

  for await (const record of records(accessibility, 'full-snapshots', bad)) {
    const config = of(record.config)
    if (record.kind === 'element') {
      const key = `${record.run}:${record.id}`
      config.inspected += 1
      config.elements.add(key); config.signatures.add(signature(record)); config.roles.add(record.role)
      const unadvertised = new Set(record.unadvertised ?? [])
      for (const [name, value] of Object.entries(record.attributes ?? {})) {
        if (value?.ty !== 'error' && strings(value).length) config.attributes.add(`${record.role}|${name}`)
        if (unadvertised.has(name)) config.explicitAnswered.add(`${record.role}|${name}`)
        else bump(config.advertisedReads, value?.ty === 'error' ? 'error' : 'ok')
      }
      for (const name of OUTCOMES) config.explicit[name] += record.explicit?.[name]?.length ?? 0
      for (const name of record.parameterized ?? []) config.parameterized.advertised.add(`${key}|${name}`)
      const size = record.attributes?.AXSize?.v
      if (record.role === 'AXGroup' && size && size[0] >= 200 && size[1] >= 15 && size[1] <= 60) config.rowShaped.add(key)
      addElementTexts(record, record, 'advertised')
    } else if (record.kind === 'snapshot-end') {
      config.snapshots.total += 1
      config.snapshots.durations.push(record.durationMs ?? 0)
      if (record.complete) config.snapshots.complete += 1
      else config.snapshots.incomplete.push({ snapshot: record.snapshot, reason: record.reason, cancelled: record.cancelled, cappedByMaxElements: record.cappedByMaxElements, depthSkipped: record.depthSkipped, truncatedLists: record.truncatedLists, queuedUnread: record.queuedUnread })
      if (record.inspectionComplete) config.snapshots.inspectionComplete += 1
      config.invalid += record.invalidElements ?? 0
      config.recovered += record.recoveredElements ?? 0
    }
  }
  for await (const record of records(accessibility, 'element-recovery', bad)) if (record.kind === 'outcome') bump(of(record.config).recoveryOutcomes, record.outcome)
  for await (const record of records(accessibility, 'parameterized', bad)) {
    const config = of(record.config)
    if (!record.evaluated) { bump(config.parameterized.skipped, `${record.attribute}: ${record.reason}`); continue }
    config.parameterized.evaluated += 1
    if (record.code === 0) config.parameterized.succeeded += 1; else config.parameterized.failed += 1
    for (const text of strings(record.value)) addText(text, record, 'parameterized', record.role)
  }
  for await (const record of records(accessibility, 'notifications', bad)) {
    const config = of(record.config)
    if (record.kind === 'registration') { config.notifications.attempted += 1; if (record.ok) config.notifications.accepted += 1 }
    else if (record.kind === 'registration-limit') config.notifications.limitReached = true
    else if (record.kind === 'notification') { bump(config.notifications.received, record.name); addBrief(record, record, 'notification'); addElementTexts(record.full, record, 'notification') }
  }
  for await (const record of records(accessibility, 'hit-test-results', bad)) {
    const config = of(record.config)
    if (/-(complete|incomplete)$/.test(record.kind)) { if (record.kind.endsWith('-incomplete')) config.hits.incomplete += 1; continue }
    bump(config.hits.kinds, record.kind)
    if (record.result) bump(config.hits.results, record.result)
    if (record.systemWide) bump(config.hits.systemWide, record.systemWide.result)
    // The coordinate check: an element returned for a point should contain that point.
    const frame = record.element?.frame, at = record.point
    if (frame && at) config.hits[at[0] >= frame[0] - 1 && at[0] <= frame[0] + frame[2] + 1 && at[1] >= frame[1] - 1 && at[1] <= frame[1] + frame[3] + 1 ? 'insideFrame' : 'outsideFrame'] += 1
    addBrief(typeof record.element === 'object' ? record.element : null, record, 'hit-test')
    addElementTexts(record.full, record, 'hit-test')
    addBrief(record.systemWide?.element, record, 'system-wide')
  }
  for await (const record of records(accessibility, 'focus', bad)) {
    for (const name of ['applicationFocusedElement', 'applicationFocusedWindow']) addBrief(record[name], record, 'focus')
    for (const name of ['systemFocusedApplication', 'systemFocusedElement']) addBrief(record[name], record, 'system-wide')
    addElementTexts(record.full, record, 'focus')
  }
  const changesByStep = new Map()
  for await (const record of records(accessibility, 'element-changes', bad)) {
    of(record.config).changes += 1
    if (!record.step || !record.attribute) continue
    const set = changesByStep.get(record.step) ?? new Set()
    if (set.size < 60) set.add(`${record.role} ${record.attribute}`)
    changesByStep.set(record.step, set)
  }

  const activation = [], truths = [], findings = [], states = []
  for await (const record of records(accessibility, 'activation', bad)) activation.push(record)
  for await (const record of records(diagnostics, 'manual-findings', bad)) (String(record.kind).startsWith('ground-truth:') ? truths : findings).push(record)
  for await (const record of records(diagnostics, 'configuration', bad)) if (record.kind === 'state') { states.push(record); of(record.config).measured.push(record.system) }
  const performance = { sizeCap: false, stopped: [] }
  for await (const record of records(diagnostics, 'capture-performance', bad)) {
    if (record.kind === 'size-cap') performance.sizeCap = record.reason
    if (record.kind === 'stopped') { performance.stopped.push(record); if (record.sizeCapReached) performance.sizeCap ||= 'size cap' }
  }

  const progressFile = path.join(sessionDir, 'control', 'guide-progress.json')
  const progress = fs.existsSync(progressFile) ? JSON.parse(fs.readFileSync(progressFile, 'utf8')).steps ?? {} : {}

  // What the production reader parsed: the only items STAGELESS itself uses.
  const decks = { title: new Set(), artist: new Set() }
  for await (const record of records(path.join(sessionDir, 'link-log'), 'parsed-deck-state', bad)) {
    for (const deck of record.decks ?? []) if (deck.loaded) { if (deck.title) decks.title.add(deck.title); if (deck.artist) decks.artist.add(deck.artist) }
  }
  return { configs, texts, changesByStep, activation, truths, findings, states, performance, progress, decks, unreadableLines: bad.count }
}

// ── the data matrix ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
const any = pattern => entry => pattern.test(entry.text)
const TRACK_STEPS = ['base-browser', 'base-point', 'vo-browser', 'vo-point']
const ITEMS = [
  { label: 'USB device names', truth: 'usb-name', steps: TRACK_STEPS },
  { label: 'Device hierarchy', truth: 'usb-name', steps: [...TRACK_STEPS, 'fka-hierarchy'] },
  { label: 'Library type', detect: any(/^(onelibrary|device library)$/i), steps: ['layout-onelibrary', 'layout-device-library'] },
  { label: 'OneLibrary identity', detect: any(/onelibrary/i), steps: ['layout-onelibrary'] },
  { label: 'Selected playlist', truth: 'playlist-name', steps: ['base-browser', 'vo-select'] },
  { label: 'Playlist names', truth: 'playlist-name', steps: [...TRACK_STEPS, 'fka-hierarchy'] },
  { label: 'Playlist hierarchy', truth: 'playlist-name', steps: ['layout-playlist-folders', 'base-point'] },
  { label: 'Track rows', truth: 'visible-track', steps: [...TRACK_STEPS, 'fka-tracks'] },
  { label: 'Track titles', truth: 'visible-track', production: 'title', steps: TRACK_STEPS },
  { label: 'Track artists', production: 'artist', steps: TRACK_STEPS },
  { label: 'Track filenames', truth: 'filename', detect: any(/\.(wav|mp3|aiff?|m4a|flac|ogg|aac|alac)$/i), steps: ['base-track-info', 'base-point', 'vo-track-info'] },
  { label: 'Physical file paths', truth: 'file-path', detect: any(/^(file:\/\/|\/Volumes\/|\/Users\/)|\/Contents\/.+\.\w{2,4}$/), steps: ['base-track-info', 'base-info-point', 'vo-track-info'] },
  { label: 'Track IDs', detect: entry => entry.roles.has('AXRow') && /^\d{4,}$/.test(entry.text), steps: TRACK_STEPS },
  { label: 'Content IDs', detect: any(/content ?id/i), steps: ['base-track-info'] },
  { label: 'Browser row numbers', steps: ['base-point'] },
  { label: 'Selected track', truth: 'visible-track', steps: ['vo-select', 'fka-tracks'] },
  { label: 'Loaded track', production: 'title', truth: 'loaded-track', steps: ['base-load-drag', 'base-load-other'] },
  { label: 'Deck assignment', production: 'title', steps: ['base-load-drag', 'base-load-other', 'base-point'] },
  { label: 'Search contents', truth: 'search-text', steps: ['base-search'] },
  { label: 'Browser sorting', changes: ['base-sort'], steps: ['base-sort'] },
  { label: 'Browser filtering', changes: ['base-filter'], steps: ['base-filter'] },
  { label: 'Master deck state', changes: ['base-toggles'], steps: ['base-toggles'] },
  { label: 'Play/pause state', changes: ['base-transport'], steps: ['base-transport'] },
  { label: 'Cue state', changes: ['base-transport'], steps: ['base-transport'] },
  { label: 'Active loop state', changes: ['base-transport'], steps: ['base-transport'] },
  { label: 'Loop boundaries', changes: ['base-transport'], steps: ['base-transport'] },
  { label: 'Stem state', changes: ['base-toggles'], steps: ['base-toggles'] },
  { label: 'Master Tempo state', changes: ['base-toggles'], steps: ['base-toggles'] },
  { label: 'Quantize state', changes: ['base-toggles'], steps: ['base-toggles'] },
  { label: 'Beat position', changes: ['base-transport'], steps: ['base-transport'] },
  { label: 'Bar position', changes: ['base-transport'], steps: ['base-transport'] },
  { label: 'Waveform information', changes: ['base-transport'], steps: ['base-transport'] },
  { label: 'Level meters', changes: ['base-transport'], steps: ['base-transport'] },
]

function matrixRows(data) {
  const entries = [...data.texts.values()]
  const done = id => data.progress[id]?.result === 'done'
  const limited = data.performance.sizeCap || [...data.configs.values()].some(config => config.snapshots.incomplete.some(item => !item.cancelled))
  return ITEMS.map(item => {
    const truth = item.truth ? data.truths.filter(record => record.kind === `ground-truth:${item.truth}`).map(record => record.text) : []
    const truthHits = truth.length ? entries.filter(entry => truth.some(text => entry.text.toLowerCase().includes(text.toLowerCase()))) : []
    const detected = item.detect ? entries.filter(item.detect) : []
    const production = item.production ? [...data.decks[item.production]] : []
    const hits = [...truthHits, ...detected]
    const mechanisms = Object.fromEntries(MECHANISMS.map(name => [name, !truth.length && !item.detect ? 'review' : hits.some(entry => entry.mechanisms.has(name)) ? 'found' : 'not found']))
    const configsFound = [...new Set(hits.flatMap(entry => [...entry.configs]))]
    const exercised = item.steps.filter(done)
    const changed = (item.changes ?? []).flatMap(step => [...(data.changesByStep.get(step) ?? [])])
    let status, note
    // A deck title is shown on the deck itself; finding it there says nothing about the browser.
    if (item.label === 'Track titles' && production.length && !truthHits.length) { status = STATUS.extracted; note = `Loaded deck titles only (${production.length}). Titles of tracks that are not loaded: not found.` }
    else if (production.length && item.production) { status = STATUS.extracted; note = `From the deck panel: ${production.slice(0, 3).join('; ')}` }
    else if (truthHits.length) { status = STATUS.unconsumed; note = `Your typed value was found (${truthHits[0].roles.size ? [...truthHits[0].roles][0] : 'element'}: "${truthHits[0].text.slice(0, 80)}"). Check it is not the deck panel or a field you typed into.` }
    else if (detected.length) { status = STATUS.unconsumed; note = `Matched by text pattern, not verified: "${detected[0].text.slice(0, 80)}"` }
    else if (!exercised.length) { status = STATUS.unexercised; note = `None of these steps was completed: ${item.steps.join(', ')}.` }
    else if (truth.length && exercised.length === item.steps.length && !limited) { status = STATUS.absent; note = `Typed value not found in any captured text. Applies to: ${[...data.configs.keys()].join(', ')}.` }
    else if (truth.length) { status = STATUS.incomplete; note = `Not found, but ${limited ? 'a scan or the recording was cut short' : `steps not completed: ${item.steps.filter(step => !done(step)).join(', ')}`}.` }
    else { status = STATUS.unknown; note = changed.length ? `No automatic test. Attributes that changed during ${item.changes.join(', ')}: ${[...new Set(changed)].slice(0, 12).join('; ')}` : 'No automatic test for this item: review text-values.jsonl and the configuration differences.' }
    return { item: item.label, status, note, mechanisms, foundUnder: configsFound, exercised, notExercised: item.steps.filter(step => !done(step)) }
  })
}

// ── differences from the baseline ───────────────────────────────────────────────────────────────────────────────────────────────
function differences(data) {
  const out = []
  for (const [name, config] of data.configs) {
    const baseName = /^(enhanced|manual|combined|activation-restored)/.test(name) && data.configs.has('activation-baseline') ? 'activation-baseline' : 'baseline'
    const base = data.configs.get(baseName)
    if (!base || name === baseName || !config.inspected) continue
    const only = (a, b) => [...a].filter(value => !b.has(value))
    const newTexts = only(config.texts, base.texts), lostTexts = only(base.texts, config.texts)
    const average = list => (list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : null)
    out.push({
      config: name, baseline: baseName, baselineCaptured: base.inspected > 0,
      newElements: only(config.signatures, base.signatures), goneElements: only(base.signatures, config.signatures),
      newRoles: only(config.roles, base.roles), newAttributesWithText: only(config.attributes, base.attributes), goneAttributesWithText: only(base.attributes, config.attributes),
      newValues: newTexts.filter(text => !NUMERIC.test(text)), newNumericValues: newTexts.filter(text => NUMERIC.test(text)).length, goneValues: lostTexts.filter(text => !NUMERIC.test(text)),
      newBrowserStructures: only(config.roles, base.roles).filter(role => BROWSER_ROLES.includes(role)), changes: config.changes,
      rowShapedGroups: [base.rowShaped.size, config.rowShaped.size], averageScanMs: [average(base.snapshots.durations), average(config.snapshots.durations)],
    })
  }
  return out
}

const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map(row => `| ${row.map(cell => String(cell ?? '').replace(/\|/g, '\\|').replace(/\s+/g, ' ')).join(' | ')} |`)].join('\n')
const sum = object => Object.values(object).reduce((a, b) => a + b, 0)

async function generateCoverageReport(sessionDir) {
  const data = await collect(sessionDir)
  const reports = path.join(sessionDir, 'reports'), coverage = path.join(sessionDir, 'coverage')
  fs.mkdirSync(reports, { recursive: true }); fs.mkdirSync(coverage, { recursive: true })
  const configs = [...data.configs]
  const summary = configs.map(([name, c]) => ({
    config: name,
    elementsDiscovered: c.elements.size, elementInspections: c.inspected, invalidReferences: c.invalid, recovered: c.recovered, recoveryOutcomes: c.recoveryOutcomes,
    advertisedReads: c.advertisedReads, explicit: c.explicit, explicitAnsweredBy: [...c.explicitAnswered],
    parameterized: { advertised: c.parameterized.advertised.size, evaluated: c.parameterized.evaluated, succeeded: c.parameterized.succeeded, failed: c.parameterized.failed, skipped: c.parameterized.skipped },
    notifications: c.notifications, hitTests: c.hits,
    snapshots: { total: c.snapshots.total, complete: c.snapshots.complete, inspectionComplete: c.snapshots.inspectionComplete, incomplete: c.snapshots.incomplete, durations: c.snapshots.durations },
    rowShapedGroups: c.rowShaped.size, distinctTexts: c.texts.size, measuredState: c.measured.at(-1) ?? null,
  }))
  for (const item of summary) fs.writeFileSync(path.join(coverage, `${item.config.replace(/[^\w-]/g, '_')}.json`), `${JSON.stringify(item, null, 2)}\n`)
  fs.writeFileSync(path.join(reports, 'text-values.jsonl'), [...data.texts.values()].map(entry => JSON.stringify({ text: entry.text, configs: [...entry.configs], mechanisms: [...entry.mechanisms], roles: [...entry.roles], steps: [...entry.steps], element: entry.element })).join('\n') + '\n')

  const stepRows = STEPS.map(step => [step.phase, step.id, data.progress[step.id]?.result ?? 'not run', data.progress[step.id]?.reason ?? data.progress[step.id]?.warning ?? ''])
  const activationRows = data.activation.filter(record => ['plan', 'state', 'enable', 'restore', 'not-applicable', 'phase', 'refused'].includes(record.kind))
    .map(record => [record.config, record.kind, record.attribute ?? (record.applicable ?? record.active ?? []).toString(), record.kind === 'state' ? `value=${record.value ?? 'unreadable'} settable=${record.settable} read=${record.readCode}` : record.kind === 'plan' ? `not applicable: ${record.notApplicable}` : `code=${record.code ?? ''} verified=${record.verified ?? ''} ${record.reason ?? ''}`])
  const report = `# Maximum Accessibility Discovery: coverage

Built from the raw files of this session. "Complete" means a traversal reached the end; "inspection complete" also means no unrecovered invalid element and no timeout. Nothing here shows that Accessibility is exhausted: see the steps not run and the queries not evaluated.

${data.performance.sizeCap ? `**Recording was cut short (${data.performance.sizeCap}). Results after that point are missing.**\n` : ''}
## Test steps
${table(['Phase', 'Step', 'Result', 'Note'], stepRows)}

## Per configuration
${table(['Configuration', 'Elements', 'Inspections', 'Invalid', 'Recovered', 'Snapshots complete / inspection complete / total', 'VoiceOver measured'], summary.map(c => [c.config, c.elementsDiscovered, c.elementInspections, c.invalidReferences, c.recovered, `${c.snapshots.complete} / ${c.snapshots.inspectionComplete} / ${c.snapshots.total}`, c.measuredState ? String(c.measuredState.voiceOverRunning) : '']))}

## Attributes
${table(['Configuration', 'Advertised reads ok', 'Advertised reads failed', 'Asked unadvertised: value', 'unsupported', 'no value', 'invalid', 'timeout', 'failed'], summary.map(c => [c.config, c.advertisedReads.ok, c.advertisedReads.error, ...OUTCOMES.map(name => c.explicit[name])]))}

## Parameterized attributes
${table(['Configuration', 'Element-attribute pairs advertised', 'Queries run', 'Succeeded', 'Failed', 'Skipped'], summary.map(c => [c.config, c.parameterized.advertised, c.parameterized.evaluated, c.parameterized.succeeded, c.parameterized.failed, sum(c.parameterized.skipped)]))}

Reasons for skipping:
${table(['Attribute and reason', 'Times'], Object.entries(summary.reduce((all, c) => { for (const [reason, count] of Object.entries(c.parameterized.skipped)) bump(all, reason, count); return all }, {})).sort((a, b) => b[1] - a[1]))}

## Notifications
${table(['Configuration', 'Registrations attempted', 'Accepted', 'Received', 'Limit reached'], summary.map(c => [c.config, c.notifications.attempted, c.notifications.accepted, Object.entries(c.notifications.received).map(([name, count]) => `${name.replace(/^AX/, '')} ${count}`).join(', '), c.notifications.limitReached ? 'yes' : '']))}

## Hit tests
${table(['Configuration', 'Points by kind', 'Results', 'System-wide compared with application', 'Grids cut short', 'Point inside / outside the returned element'], summary.map(c => [c.config, JSON.stringify(c.hitTests.kinds), JSON.stringify(c.hitTests.results), JSON.stringify(c.hitTests.systemWide), c.hitTests.incomplete, `${c.hitTests.insideFrame} / ${c.hitTests.outsideFrame}`]))}

## Activation
${activationRows.length ? table(['Configuration', 'Event', 'Attribute', 'Detail'], activationRows) : 'No activation records.'}

## Incomplete traversals
${summary.some(c => c.snapshots.incomplete.length) ? table(['Configuration', 'Detail'], summary.flatMap(c => c.snapshots.incomplete.map(item => [c.config, JSON.stringify(item)]))) : 'None.'}

## Recorded by the person testing
${data.findings.length ? table(['Kind', 'Configuration', 'Text'], data.findings.map(record => [record.kind, record.config, record.text])) : 'Nothing recorded.'}
`
  fs.writeFileSync(path.join(reports, 'coverage-report.md'), report)

  const diffs = differences(data)
  const list = (title, values, limit = 40) => (values.length ? `- ${title} (${values.length}): ${values.slice(0, limit).map(value => JSON.stringify(value)).join(', ')}${values.length > limit ? ' …' : ''}\n` : `- ${title}: none\n`)
  fs.writeFileSync(path.join(reports, 'configuration-differences.md'), `# Differences from the baseline

Elements are compared by role, title and frame, so a moved or resized element appears as gone and new. A different test step also changes what is on screen: read a difference as something to check, not as proof the configuration caused it.

${diffs.map(d => `## ${d.config} (against ${d.baseline}${d.baselineCaptured ? '' : ': NOT CAPTURED'})
${list('New roles', d.newRoles)}${list('New browser structures', d.newBrowserStructures)}${list('Attributes that now carry text', d.newAttributesWithText)}${list('Attributes that no longer carry text', d.goneAttributesWithText)}${list('New text values', d.newValues)}${list('Text values no longer seen', d.goneValues)}- New numeric values: ${d.newNumericValues}
- Elements new / gone: ${d.newElements.length} / ${d.goneElements.length}
- Row-shaped groups, baseline → here: ${d.rowShapedGroups.join(' → ')}
- Average scan ms, baseline → here: ${d.averageScanMs.join(' → ')}
- Attribute changes between scans here: ${d.changes}
`).join('\n') || 'Only one configuration was captured.\n'}`)

  const rows = matrixRows(data)
  fs.writeFileSync(path.join(reports, 'data-matrix.md'), `# Missing Rekordbox data: coverage

Scope: this session's Rekordbox version, macOS version, configurations (${[...data.configs.keys()].join(', ')}) and mechanisms. "Not exposed under this configuration" is not a claim that it can never be read.

${table(['Item', 'Status', 'Evidence or note'], rows.map(row => [row.item, row.status, row.note]))}

## By mechanism
"found" and "not found" refer to your typed value or the text pattern; "review" means there is no automatic test. Activation, VoiceOver, Full Keyboard Access and Inspector results are configurations: see "Found under".

${table(['Item', ...MECHANISMS, 'Found under', 'Steps not completed'], rows.map(row => [row.item, ...MECHANISMS.map(name => row.mechanisms[name]), row.foundUnder.join(', '), row.notExercised.join(', ')]))}
`)
  fs.writeFileSync(path.join(reports, 'coverage.json'), `${JSON.stringify({ configurations: summary, matrix: rows, steps: data.progress, performance: data.performance, unreadableLines: data.unreadableLines }, null, 2)}\n`)
  return { summary, matrix: rows, differences: diffs }
}

/** Fails if any question the reader should have asked has no recorded outcome, or the recording was cut short, or an attribute stayed on. */
async function checkCoverage(sessionDir) {
  const accessibility = path.join(sessionDir, 'accessibility')
  const bad = { count: 0 }
  const failures = [], examples = {}
  const fail = (kind, detail) => { const list = (examples[kind] ??= []); if (list.length < 5) list.push(detail); bump(counts.failures, kind) }
  const counts = { elements: 0, explicitQuestions: 0, parameterizedPairs: 0, failures: {} }

  const explicitByRun = new Map()
  let cap = null
  for await (const record of records(path.join(sessionDir, 'diagnostics'), 'capture-performance', bad)) {
    if (record.kind === 'target') explicitByRun.set(record.run, record.explicitAttributes ?? [])
    if (record.kind === 'size-cap') cap = record.reason
  }
  const answered = new Set()
  for await (const record of records(accessibility, 'parameterized', bad)) answered.add(`${record.run}|${record.config}|${record.element}|${record.attribute}`)

  const checked = new Set()
  for await (const record of records(accessibility, 'full-snapshots', bad)) {
    if (record.kind !== 'element') continue
    counts.elements += 1
    const explicit = explicitByRun.get(record.run)
    if (!explicit) { fail('no list of expected attributes for this run', record.run); continue }
    const outcomes = new Set(OUTCOMES.flatMap(name => record.explicit?.[name] ?? []))
    for (const name of explicit) {
      counts.explicitQuestions += 1
      if (!(name in (record.attributes ?? {})) && !outcomes.has(name)) fail('attribute without a recorded outcome', `element ${record.id} ${record.role} ${name}`)
    }
    const advertisedRead = Object.keys(record.attributes ?? {}).length - (record.unadvertised?.length ?? 0)
    if (advertisedRead < record.advertised) fail('advertised attribute missing from the record', `element ${record.id} ${record.role}: ${advertisedRead} of ${record.advertised}`)
    for (const name of record.parameterized ?? []) {
      const key = `${record.run}|${record.config}|${record.id}|${name}`
      if (checked.has(key)) continue
      checked.add(key); counts.parameterizedPairs += 1
      if (!answered.has(key)) fail('parameterized attribute without a result or a reason', `${record.config}: element ${record.id} ${record.role} ${name}`)
    }
  }
  if (!counts.elements) fail('no elements were captured', sessionDir)
  if (cap) fail('recording was cut short', cap)
  const on = new Map()
  for await (const record of records(accessibility, 'activation', bad)) {
    if (record.kind === 'enable' && record.verified) on.set(`${record.run}|${record.attribute}`, record)
    if (record.kind === 'restore' && record.verified) for (const key of on.keys()) if (key.endsWith(`|${record.attribute}`)) on.delete(key)
  }
  for (const key of on.keys()) fail('activation attribute not confirmed restored', key.split('|')[1])

  for (const [kind, count] of Object.entries(counts.failures)) failures.push({ kind, count, examples: examples[kind] })
  const result = { pass: failures.length === 0, ...counts, failures, unreadableLines: bad.count }
  fs.mkdirSync(path.join(sessionDir, 'reports'), { recursive: true })
  fs.writeFileSync(path.join(sessionDir, 'reports', 'coverage-check.md'), `# Coverage check: ${result.pass ? 'PASSED' : 'FAILED'}

- Element records checked: ${counts.elements}
- Attribute questions checked: ${counts.explicitQuestions}
- Parameterized element-attribute pairs checked: ${counts.parameterizedPairs}
- Lines cut off in the raw files: ${bad.count}

This checks that what the reader set out to ask has a recorded answer. It does not check that every test step was done (see coverage-report.md) or that every relevant mechanism exists in the reader.

${failures.length ? table(['Problem', 'Times', 'Examples'], failures.map(item => [item.kind, item.count, item.examples.join(' · ')])) : 'No problems found.'}
`)
  return result
}

module.exports = { generateCoverageReport, checkCoverage, STATUS, ITEMS }
