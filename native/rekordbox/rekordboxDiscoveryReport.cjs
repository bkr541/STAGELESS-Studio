'use strict'

/**
 * Builds the catalogs, browser files, coverage matrix and reports of a discovery session from its raw files. It only reads the raw capture
 * (which stays as it was) and can be run again at any time: node scripts/rekordbox-discovery-report.mjs <session dir>.
 *
 * Everything under browser/ and the availability matrix is DERIVED: a classification of what was captured, by element roles and text
 * patterns. The raw files under accessibility/ are the evidence.
 */

const fs = require('node:fs')
const path = require('node:path')
const readline = require('node:readline')

const REPORT_SCHEMA = 'stageless.rekordbox-discovery-report/1'
const CLASSES = Object.freeze({ ok: 'Successfully extracted', partial: 'Partially extracted', unreadable: 'Advertised but unreadable', absent: 'Not exposed', unexercised: 'Not exercised during testing', unknown: 'Unknown' })
const AUDIO_FILE = /\.(wav|mp3|aiff?|m4a|flac|ogg|aac|alac)$/i
const FILE_PATH = /^(file:\/\/|\/Volumes\/|\/Users\/)|\/Contents\/.+\.\w{2,4}$/

/** Every part of a stream, in order: name.jsonl, name.002.jsonl, ... */
function parts(dir, name) {
  if (!fs.existsSync(dir)) return []
  const pattern = new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\.\\d{3})?\\.jsonl$`)
  return fs.readdirSync(dir).filter(file => pattern.test(file)).sort((a, b) => (a === `${name}.jsonl` ? -1 : b === `${name}.jsonl` ? 1 : a.localeCompare(b))).map(file => path.join(dir, file))
}

async function* records(dir, name, bad) {
  for (const file of parts(dir, name)) {
    for await (const line of readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity })) {
      if (!line) continue
      try { yield JSON.parse(line) } catch { if (bad) bad.count += 1 } // a line cut off by a killed process is counted, not hidden
    }
  }
}

/** All strings inside a typed value (element references have none). */
function strings(value, out = []) {
  if (!value || typeof value !== 'object') return out
  if (value.ty === 'string' || value.ty === 'url' || value.ty === 'attributedString') { if (value.v !== '') out.push(value.v); return out }
  if (value.ty === 'array') for (const item of value.v ?? []) strings(item, out)
  else if (value.ty === 'dict') for (const item of Object.values(value.v ?? {})) strings(item, out)
  return out
}
const plain = value => (value && typeof value === 'object' && 'v' in value ? value.v : undefined)
const attr = (element, name) => plain(element.attributes?.[name])
const TEXT_ATTRIBUTES = ['AXValue', 'AXTitle', 'AXDescription', 'AXLabel', 'AXFilename', 'AXURL', 'AXDocument']
const ownText = element => TEXT_ATTRIBUTES.flatMap(name => strings(element.attributes?.[name]))
const clip = (value, max = 200) => { const text = JSON.stringify(value); return text.length > max ? { exampleShortened: true, preview: text.slice(0, max) } : value }

const jsonl = file => { const lines = []; return { add: record => lines.push(JSON.stringify(record)), save: () => fs.writeFileSync(file, lines.length ? `${lines.join('\n')}\n` : ''), get size() { return lines.length } } }
const writeJson = (file, value) => fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`)

async function generateDiscoveryReport(sessionDir, { appVersion = null } = {}) {
  const accessibility = path.join(sessionDir, 'accessibility')
  const diagnostics = path.join(sessionDir, 'diagnostics')
  const browser = path.join(sessionDir, 'browser')
  const linkLog = path.join(sessionDir, 'link-log')
  for (const dir of [accessibility, diagnostics, browser]) fs.mkdirSync(dir, { recursive: true })
  const bad = { count: 0 }

  // --- performance and target notes
  const perf = { targets: [], snapshots: [], stopped: [], permissionMissing: false, errorTotals: {} }
  for await (const record of records(diagnostics, 'capture-performance', bad)) {
    if (record.kind === 'target') perf.targets.push(record)
    else if (record.kind === 'snapshot-end') { perf.snapshots.push(record); Object.assign(perf.errorTotals, record.errorTotals) }
    else if (record.kind === 'stopped') { perf.stopped.push(record); Object.assign(perf.errorTotals, record.errorTotals) }
    else if (record.kind === 'permission-missing') perf.permissionMissing = true
  }
  const volumes = new Set(perf.targets.flatMap(target => target.volumes ?? []))

  // --- parsed deck values from the production reader, to look for them in the browser
  const deckTitles = new Set(), deckArtists = new Set(), deckChanges = []
  let lastDecks = null
  for await (const record of records(linkLog, 'parsed-deck-state', bad)) {
    if (record.kind !== 'state' || !Array.isArray(record.decks)) continue
    for (const deck of record.decks) if (deck.loaded) { if (deck.title) deckTitles.add(deck.title); if (deck.artist) deckArtists.add(deck.artist) }
    const key = JSON.stringify(record.decks.map(deck => [deck.loaded, deck.title]))
    if (lastDecks !== null && key !== lastDecks) deckChanges.push(record.t)
    lastDecks = key
  }

  // --- settable flags
  const settable = new Map()
  for await (const record of records(accessibility, 'attribute-settable', bad)) {
    if (record.code === 0) { const set = settable.get(record.attribute) ?? new Set(); set.add(record.settable); settable.set(record.attribute, set) }
  }

  // --- changes
  const changed = new Set(), tableChangeTimes = []
  let changeCount = 0
  for await (const record of records(accessibility, 'element-changes', bad)) {
    changeCount += 1
    if (record.attribute) changed.add(record.attribute)
    if (['AXRow', 'AXCell', 'AXStaticText', 'AXTable', 'AXOutline', 'AXList'].includes(record.role)) tableChangeTimes.push(record.t)
  }

  // --- the snapshots: catalogs and browser classification
  const catalog = new Map()
  const attributes = new Map()
  const roles = new Set(), parameterizedNames = new Set()
  const windows = new Map()
  const found = {} // item -> Set of evidence strings
  const note = (item, evidence) => { const set = (found[item] ??= new Set()); if (set.size < 8) set.add(String(evidence).slice(0, 200)) }
  const files = {
    device: jsonl(path.join(browser, 'device-hierarchy.jsonl')),
    playlist: jsonl(path.join(browser, 'playlist-hierarchy.jsonl')),
    tracks: jsonl(path.join(browser, 'track-rows.jsonl')),
    state: jsonl(path.join(browser, 'browser-state.jsonl')),
  }
  const lastWritten = new Map()
  const selections = new Set()
  let elementCount = 0, snapshotStarts = 0, truncations = 0
  let current = null

  // An element can be reached by several routes (a cell through its row and through its column), so the tree is read from each element's own
  // child list, not from the route the scan happened to take first.
  const childrenOf = (snapshot, id) => {
    const own = snapshot.byId.get(id)?.attributes?.AXChildren?.v
    return own?.length ? own.filter(item => item?.ty === 'element').map(item => item.id) : snapshot.children.get(id) ?? []
  }
  function textOf(snapshot, id, depth = 0, seen = new Set()) {
    if (depth > 6 || seen.has(id)) return []
    seen.add(id)
    const element = snapshot.byId.get(id)
    if (!element) return []
    return [...ownText(element), ...childrenOf(snapshot, id).flatMap(child => textOf(snapshot, child, depth + 1, seen))]
  }
  const refs = (element, name) => (element.attributes?.[name]?.v ?? []).filter(item => item?.ty === 'element').map(item => item.id)
  const writeIfChanged = (file, key, record) => {
    const body = JSON.stringify({ ...record, t: undefined, snapshot: undefined })
    if (lastWritten.get(key) === body) return
    lastWritten.set(key, body)
    file.add(record)
  }

  let rowShaped = 0, rowShapedSize = ''
  /** The browser as one complete (or cut short) snapshot shows it. */
  function classify(snapshot) {
    const elements = [...snapshot.byId.values()]
    const outlines = elements.filter(element => element.role === 'AXOutline')
    const tables = elements.filter(element => element.role === 'AXTable' || element.role === 'AXList' || element.role === 'AXBrowser')
    const state = { t: snapshot.t, snapshot: snapshot.number, complete: snapshot.complete, selectedTreeRows: [], selectedTableRows: [], searchFields: [], sortDirections: [], trackCounts: [] }

    for (const outline of outlines) {
      const selected = new Set(refs(outline, 'AXSelectedRows'))
      let playlistsLevel = null
      const rows = []
      for (const id of refs(outline, 'AXRows')) {
        const row = snapshot.byId.get(id)
        if (!row) continue
        const text = [...new Set(textOf(snapshot, id))]
        const level = attr(row, 'AXDisclosureLevel') ?? null
        const isSelected = selected.has(id) || attr(row, 'AXSelected') === true
        const entry = { element: id, level, text, selected: isSelected, expanded: attr(row, 'AXDisclosing') ?? null }
        rows.push(entry)
        if (isSelected && text.length) { state.selectedTreeRows.push(text.join(' | ')); note('selectedPlaylist', text.join(' | ')); selections.add(`tree:${text.join('|')}`) }
        if (text.some(value => volumes.has(value))) note('usbSource', text.join(' | '))
        if (playlistsLevel !== null && level !== null && level <= playlistsLevel) playlistsLevel = null
        if (playlistsLevel !== null && text.length) note('playlistHierarchy', text.join(' | '))
        if (text.some(value => /^playlists$/i.test(value))) playlistsLevel = level ?? 0
        entry.underPlaylists = playlistsLevel !== null
      }
      if (rows.length) {
        writeIfChanged(files.device, `device:${outline.id}`, { t: snapshot.t, snapshot: snapshot.number, outline: outline.id, window: outline.window ?? null, rows })
        const playlists = rows.filter(row => row.underPlaylists)
        if (playlists.length) writeIfChanged(files.playlist, `playlist:${outline.id}`, { t: snapshot.t, snapshot: snapshot.number, outline: outline.id, rows: playlists })
      }
    }

    for (const table of tables) {
      const selected = new Set(refs(table, 'AXSelectedRows'))
      const visible = new Set(refs(table, 'AXVisibleRows'))
      const headings = refs(table, 'AXColumns').map(id => {
        const column = snapshot.byId.get(id)
        if (!column) return null
        const header = column.attributes?.AXHeader
        const headerText = header?.ty === 'element' ? textOf(snapshot, header.id) : []
        return headerText[0] ?? attr(column, 'AXTitle') ?? attr(column, 'AXDescription') ?? null
      })
      const headerRow = table.attributes?.AXHeader?.ty === 'element' ? textOf(snapshot, table.attributes.AXHeader.id) : []
      const names = headings.some(Boolean) ? headings : headerRow
      const rowIds = refs(table, 'AXRows').length ? refs(table, 'AXRows') : childrenOf(snapshot, table.id).filter(id => snapshot.byId.get(id)?.role === 'AXRow')
      for (const [position, id] of rowIds.entries()) {
        const row = snapshot.byId.get(id)
        if (!row) continue
        const cells = childrenOf(snapshot, id).map(child => [...new Set(textOf(snapshot, child))].join(' '))
        const text = cells.length ? cells : ownText(row)
        if (!text.some(Boolean)) continue
        const isSelected = selected.has(id) || attr(row, 'AXSelected') === true
        const entry = { t: snapshot.t, snapshot: snapshot.number, table: table.id, element: id, position, cells: text, headings: names, selected: isSelected, visibility: visible.size === 0 ? 'unknown' : visible.has(id) ? 'visible' : 'offscreen' }
        writeIfChanged(files.tracks, `row:${table.id}:${position}`, entry)
        if (text.filter(Boolean).length >= 2) note('trackRow', text.join(' | '))
        if (isSelected) { state.selectedTableRows.push(text.join(' | ')); note('selectedRow', text.join(' | ')); selections.add(`table:${text.join('|')}`) }
        const matched = [...deckTitles].find(title => text.some(value => value.includes(title)))
        if (matched) { note('trackTitle', matched); if (/^[12]$/.test((text.find(Boolean) ?? '').trim())) note('loadedDeckNumber', text.join(' | ')) }
        for (const artist of deckArtists) if (text.includes(artist)) note('artist', artist)
      }
    }

    for (const element of elements) {
      // Menu commands name drives and libraries too ("Macintosh HD" is a menu item): they are not the browser.
      if (/^AXMenu/.test(element.role)) continue
      for (const value of ownText(element)) {
        if (AUDIO_FILE.test(value)) note('filename', value)
        if (FILE_PATH.test(value)) note('fullFilePath', value)
        if (/^(onelibrary|device library)$/i.test(value)) note('libraryType', value)
        if (volumes.has(value)) note('usbSource', value)
        const count = value.match(/\((\d[\d,]*) tracks?\)/i)
        if (count) { note('playlistTrackCount', value); state.trackCounts.push(value) }
      }
      if (element.subrole === 'AXSearchField') state.searchFields.push(attr(element, 'AXValue') ?? '')
      if (element.attributes?.AXSortDirection && attr(element, 'AXSortDirection') !== undefined) { state.sortDirections.push({ element: element.id, direction: attr(element, 'AXSortDirection') }); note('sortingAndFiltering', `sort ${attr(element, 'AXSortDirection')}`) }
      if (element.subrole === 'AXSearchField') note('sortingAndFiltering', `search field "${attr(element, 'AXValue') ?? ''}"`)
      if (['AXRow', 'AXCell'].includes(element.role)) {
        const identifier = attr(element, 'AXIdentifier')
        if (identifier) note('trackIdentifiers', `${element.role} AXIdentifier ${identifier}`)
      }
    }
    writeIfChanged(files.state, 'state', state)

    // Rows can be exposed as plain groups with no text: a stack of equally sized, row-shaped groups.
    const sizes = new Map()
    for (const element of elements) {
      const size = element.attributes?.AXSize?.v
      if (element.role === 'AXGroup' && size && size[0] >= 200 && size[1] >= 15 && size[1] <= 60 && !textOf(snapshot, element.id).length) sizes.set(size.join('x'), (sizes.get(size.join('x')) ?? 0) + 1)
    }
    for (const [size, count] of sizes) if (count >= 5) rowShaped = Math.max(rowShaped, count), rowShapedSize = size
  }

  function finishSnapshot(end) {
    if (!current) return
    current.complete = end?.complete === true
    classify(current)
    current = null
  }

  for await (const record of records(accessibility, 'full-snapshots', bad)) {
    if (record.kind === 'snapshot-start') {
      finishSnapshot(null)
      snapshotStarts += 1
      current = { number: record.snapshot, t: record.t, pid: record.pid ?? null, byId: new Map(), children: new Map() }
      for (const window of record.windows ?? []) windows.set(`${record.pid}:${window.id}`, window)
    } else if (record.kind === 'snapshot-end') finishSnapshot(record)
    else if (record.kind === 'element' && current) {
      elementCount += 1
      current.byId.set(record.id, record)
      if (record.parent != null) { const list = current.children.get(record.parent) ?? []; list.push(record.id); current.children.set(record.parent, list) }
      truncations += record.truncated?.length ?? 0
      roles.add(record.role)
      for (const name of record.parameterized ?? []) parameterizedNames.add(name)
      const key = `${current.pid}:${record.id}`
      const known = catalog.get(key)
      if (known) { known.lastSnapshot = current.number; known.seen += 1 }
      else {
        catalog.set(key, { pid: current.pid, id: record.id, role: record.role, subrole: record.subrole ?? null, parent: record.parent ?? null, via: record.via, window: record.window ?? null, text: ownText(record).slice(0, 4).map(value => value.slice(0, 120)), attributes: Object.keys(record.attributes ?? {}), firstSnapshot: current.number, lastSnapshot: current.number, seen: 1 })
      }
      for (const [name, value] of Object.entries(record.attributes ?? {})) {
        let item = attributes.get(name)
        if (!item) attributes.set(name, item = { roles: new Set(), types: new Set(), examples: [], seenExamples: new Set(), occurrences: 0, readOk: 0, readFailed: 0, errorCodes: new Set(), unadvertised: false })
        item.occurrences += 1
        item.roles.add(record.role)
        if (record.unadvertised?.includes(name)) item.unadvertised = true
        if (value?.ty === 'error') { item.readFailed += 1; item.errorCodes.add(value.code) }
        else {
          item.readOk += 1; item.types.add(value?.ty ?? 'unknown')
          if (item.examples.length < 5) { const text = JSON.stringify(value).slice(0, 300); if (!item.seenExamples.has(text)) { item.seenExamples.add(text); item.examples.push(clip(value)) } }
        }
      }
    }
  }
  finishSnapshot(null)
  for (const file of Object.values(files)) file.save()

  // --- parameterized attributes
  const parameterized = new Map()
  for await (const record of records(accessibility, 'parameterized', bad)) {
    let item = parameterized.get(record.attribute)
    if (!item) parameterized.set(record.attribute, item = { roles: new Set(), evaluated: 0, succeeded: 0, errorCodes: new Set(), notEvaluated: new Set(), examples: [] })
    parameterizedNames.add(record.attribute)
    item.roles.add(record.role)
    if (!record.evaluated) { item.notEvaluated.add(record.reason); continue }
    item.evaluated += 1
    if (record.code === 0) { item.succeeded += 1; if (item.examples.length < 5) item.examples.push({ parameter: record.parameter, value: clip(record.value ?? null) }) }
    else item.errorCodes.add(record.code)
  }

  // --- notifications and hit tests
  const notifications = { registrationsOk: 0, registrationsFailed: 0, failedNames: new Set(), received: {}, rateLimited: {} }
  for await (const record of records(accessibility, 'notifications', bad)) {
    if (record.kind === 'registration') { if (record.ok) notifications.registrationsOk += 1; else { notifications.registrationsFailed += 1; notifications.failedNames.add(`${record.name} (${record.code})`) } }
    else if (record.kind === 'notification') notifications.received[record.name] = (notifications.received[record.name] ?? 0) + 1
    else if (record.kind === 'totals') for (const [name, count] of Object.entries(record.rateLimited ?? {})) notifications.rateLimited[name] = (notifications.rateLimited[name] ?? 0) + count
  }
  const hits = { total: 0, byResult: {}, gridRuns: 0, gridIncomplete: 0, pointer: 0 }
  for await (const record of records(accessibility, 'hit-test-results', bad)) {
    if (record.kind === 'grid-complete') { hits.gridRuns += 1; continue }
    if (record.kind === 'grid-incomplete') { hits.gridIncomplete += 1; continue }
    hits.total += 1
    if (record.kind === 'pointer') hits.pointer += 1
    hits.byResult[record.result] = (hits.byResult[record.result] ?? 0) + 1
  }

  // --- catalogs
  const attributeCatalog = [...attributes].sort(([a], [b]) => a.localeCompare(b)).map(([name, item]) => ({
    attribute: name, roles: [...item.roles], types: [...item.types], examples: item.examples, occurrences: item.occurrences, readOk: item.readOk, readFailed: item.readFailed,
    errorCodes: [...item.errorCodes], changedDuringTest: changed.has(name), settable: settable.has(name) ? ([...settable.get(name)].length > 1 ? 'mixed' : [...settable.get(name)][0]) : null, notAdvertised: item.unadvertised,
  }))
  const parameterizedCatalog = [...parameterized].map(([name, item]) => ({ attribute: name, roles: [...item.roles], evaluated: item.evaluated, succeeded: item.succeeded, errorCodes: [...item.errorCodes], notEvaluated: [...item.notEvaluated], examples: item.examples }))
  writeJson(path.join(accessibility, 'element-catalog.json'), { schema: REPORT_SCHEMA, elements: [...catalog.values()] })
  writeJson(path.join(accessibility, 'attribute-catalog.json'), { schema: REPORT_SCHEMA, attributes: attributeCatalog })
  writeJson(path.join(accessibility, 'parameterized-attributes.json'), { schema: REPORT_SCHEMA, attributes: parameterizedCatalog })
  writeJson(path.join(accessibility, 'unsupported-attributes.json'), {
    schema: REPORT_SCHEMA,
    advertisedButNeverRead: attributeCatalog.filter(item => item.readOk === 0).map(item => ({ attribute: item.attribute, roles: item.roles, errorCodes: item.errorCodes })),
    parameterizedNeverEvaluated: parameterizedCatalog.filter(item => item.evaluated === 0).map(item => ({ attribute: item.attribute, roles: item.roles, reasons: item.notEvaluated })),
  })

  // --- availability matrix
  const completeSnapshots = perf.snapshots.filter(snapshot => snapshot.complete).length
  const lockedSnapshots = perf.snapshots.filter(snapshot => snapshot.screenLocked).length
  // A complete scan that actually saw window content, with the screen unlocked: only then does an absence mean anything.
  const sawContent = completeSnapshots > lockedSnapshots && catalog.size > 10 && roles.has('AXWindow')
  const hasCollections = ['AXTable', 'AXOutline', 'AXList', 'AXBrowser', 'AXRow'].some(role => roles.has(role))
  // "No value" (-25212) and "unsupported" (-25205) mean there is nothing there; other failures mean something is advertised but cannot be read.
  const unreadable = names => attributeCatalog.some(item => names.includes(item.attribute) && item.readOk === 0 && item.errorCodes.some(code => code !== -25212 && code !== -25205))
  const absentOrUnknown = names => {
    if (elementCount === 0) return { status: CLASSES.unexercised, note: 'No elements were captured.' }
    if (!sawContent) return { status: CLASSES.unknown, note: lockedSnapshots ? 'The screen was locked, so window content could not be read.' : 'No scan captured the contents of a window.' }
    if (names && unreadable(names)) return { status: CLASSES.unreadable, note: `${names.join(', ')} advertised, every read failed.` }
    if (!hasCollections && !rowShaped && sawContent) return { status: CLASSES.absent, note: 'No table, outline, list or row element appeared in any complete snapshot. This holds only if the browser was on screen.' }
    return { status: CLASSES.unknown, note: 'Nothing matched. It may not have been on screen, or may be exposed in a form the patterns do not recognise: check the raw files.' }
  }
  const items = [
    ['usbSource', 'USB source', 'explicit'], ['libraryType', 'Library type', 'explicit'], ['playlistHierarchy', 'Playlist hierarchy', 'inferred from outline order'],
    ['selectedPlaylist', 'Selected playlist', 'explicit selection'], ['playlistTrackCount', 'Playlist track count', 'explicit text'], ['trackRow', 'Track row', 'explicit'],
    ['trackTitle', 'Track title', 'inferred: a row contains a title the deck reader reported'], ['artist', 'Artist', 'inferred: a row contains a deck artist'],
    ['filename', 'Filename', 'inferred from a file extension', ['AXFilename']], ['fullFilePath', 'Full file path', 'inferred from path form', ['AXURL', 'AXDocument', 'AXFilename']],
    ['trackIdentifiers', 'Track identifiers', 'explicit identifiers; their meaning is not verified', ['AXIdentifier']], ['loadedDeckNumber', 'Loaded deck number', 'inferred: first cell 1 or 2 on a loaded title'],
    ['selectedRow', 'Selected row', 'explicit selection'], ['trackLoadChanges', 'Track-load changes', 'inferred: row changes within 20 s of a deck change'],
    ['browserNavigationChanges', 'Browser navigation changes', 'explicit: the selection differed between snapshots'], ['sortingAndFiltering', 'Sorting and filtering', 'explicit'],
  ]
  if (deckChanges.length) {
    const near = deckChanges.filter(t => tableChangeTimes.some(change => change >= t && change - t < 20000)).length
    if (near) note('trackLoadChanges', `${near} of ${deckChanges.length} deck changes were followed by browser element changes`)
  }
  const treeSelections = [...selections].filter(item => item.startsWith('tree:')), rowSelections = [...selections].filter(item => item.startsWith('table:'))
  if (treeSelections.length > 1 || rowSelections.length > 1) note('browserNavigationChanges', `${treeSelections.length} tree selections and ${rowSelections.length} row selections seen`)
  const availability = items.map(([key, label, basis, names]) => {
    const evidence = [...(found[key] ?? [])]
    if (evidence.length) {
      const partial = ['trackIdentifiers', 'playlistHierarchy', 'loadedDeckNumber'].includes(key)
      return { item: label, status: partial ? CLASSES.partial : CLASSES.ok, basis, evidence }
    }
    if (key === 'trackLoadChanges' && deckChanges.length === 0) return { item: label, status: CLASSES.unexercised, basis, evidence, note: 'The deck reader recorded no track change.' }
    if ((key === 'trackTitle' || key === 'artist' || key === 'loadedDeckNumber') && (key === 'artist' ? deckArtists.size : deckTitles.size) === 0) return { item: label, status: CLASSES.unexercised, basis, evidence, note: 'No loaded deck to look for.' }
    if (key === 'browserNavigationChanges' && selections.size === 1) return { item: label, status: CLASSES.unexercised, basis, evidence, note: 'One selection only was seen.' }
    if (key === 'trackRow' && rowShaped) return { item: label, status: CLASSES.partial, basis: 'row-shaped groups', evidence: [`${rowShaped} groups of ${rowShapedSize} points with no text: rows are exposed, their contents are not`] }
    return { item: label, basis, evidence, ...absentOrUnknown(names) }
  })

  const durations = perf.snapshots.map(snapshot => snapshot.durationMs)
  const gaps = perf.snapshots.slice(1).map((snapshot, index) => snapshot.startedAt - perf.snapshots[index].t)
  const times = [...perf.targets.map(target => target.t), ...perf.snapshots.map(snapshot => snapshot.t), ...perf.stopped.map(stop => stop.t)]
  const sessionNote = readKeyValues(path.join(sessionDir, 'session.txt'))
  const statistics = {
    rekordboxVersion: perf.targets.at(-1)?.version ?? sessionNote.rekordbox_version ?? null,
    macOS: perf.targets.at(-1)?.macos ?? sessionNote.macos ?? null,
    stagelessVersion: appVersion,
    gitCommit: sessionNote.git_commit ?? null,
    start: times.length ? new Date(Math.min(...times)).toISOString() : null,
    end: times.length ? new Date(Math.max(...times)).toISOString() : null,
    snapshotsStarted: snapshotStarts,
    snapshotsFinished: perf.snapshots.length,
    completeSnapshots,
    incompleteSnapshots: snapshotStarts - completeSnapshots,
    screenLockedSnapshots: lockedSnapshots,
    elementRecords: elementCount,
    uniqueElements: catalog.size,
    uniqueRoles: roles.size,
    roles: [...roles].sort(),
    uniqueAttributes: attributes.size,
    uniqueParameterizedAttributes: parameterizedNames.size,
    notificationsReceived: Object.values(notifications.received).reduce((a, b) => a + b, 0),
    windowsDiscovered: windows.size,
    averageCaptureMs: durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : null,
    maxCaptureMs: durations.length ? Math.max(...durations) : null,
    longestGapBetweenSnapshotsMs: gaps.length ? Math.max(...gaps) : null,
    captureErrorsByKind: perf.errorTotals,
    truncatedLists: truncations,
    unreadableLines: bad.count,
    sizeCapReached: perf.stopped.some(stop => stop.sizeCapReached),
    permissionMissing: perf.permissionMissing,
    elementChanges: changeCount,
    deckChangesSeen: deckChanges.length,
  }
  writeJson(path.join(diagnostics, 'capture-coverage.json'), { schema: REPORT_SCHEMA, statistics, availability, hitTests: hits, notifications: { ...notifications, failedNames: [...notifications.failedNames] }, windows: [...windows.values()] })
  writeJson(path.join(sessionDir, 'session-manifest.json'), {
    schema: REPORT_SCHEMA, generatedAt: new Date().toISOString(), session: sessionNote, statistics: { ...statistics, roles: undefined, captureErrorsByKind: undefined }, targets: perf.targets,
    files: { screenshots: 'shots/', rawTelemetry: 'link-log/raw-telemetry*.jsonl', parsedDeckState: 'link-log/parsed-deck-state*.jsonl', fullSnapshots: 'accessibility/full-snapshots*.jsonl', browser: 'browser/', coverage: 'diagnostics/capture-coverage.json', report: 'diagnostics/data-discovery-report.md' },
  })

  const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map(row => `| ${row.map(cell => String(cell ?? '').replace(/\|/g, '\\|').replace(/\s+/g, ' ')).join(' | ')} |`)].join('\n')
  const matrix = table(['Information', 'Status', 'Basis', 'Evidence or note'], availability.map(row => [row.item, row.status, row.basis, row.evidence[0] ?? row.note ?? '']))
  const report = `# Rekordbox accessibility discovery report

Generated ${new Date().toISOString()} from the raw files in this folder. The availability matrix is derived by role and text patterns; check the evidence in the raw files before relying on a row.

## Session
${table(['Measure', 'Value'], Object.entries(statistics).filter(([key]) => !['roles', 'captureErrorsByKind'].includes(key)))}

## Browser data availability
${matrix}

## Roles seen
${[...roles].sort().map(role => role || '(blank: element destroyed while being read)').join(', ') || 'none'}

## Windows
${table(['Title', 'Role', 'Subrole', 'Frame'], [...windows.values()].map(window => [window.title, window.role, window.subrole, (window.frame ?? []).map(Math.round).join(', ')]))}

## Attributes (${attributeCatalog.length})
${table(['Attribute', 'Roles', 'Types', 'Seen', 'Failed', 'Changed', 'Settable'], attributeCatalog.map(item => [item.attribute, item.roles.slice(0, 5).join(' '), item.types.join(' '), item.occurrences, item.readFailed, item.changedDuringTest ? 'yes' : 'no', item.settable]))}

## Parameterized attributes
${table(['Attribute', 'Evaluated', 'Succeeded', 'Errors', 'Not evaluated because'], parameterizedCatalog.map(item => [item.attribute, item.evaluated, item.succeeded, item.errorCodes.join(' '), item.notEvaluated.join('; ')]))}

## Notifications
Registrations: ${notifications.registrationsOk} succeeded, ${notifications.registrationsFailed} failed.${notifications.failedNames.size ? ` Failed: ${[...notifications.failedNames].join(', ')}.` : ''}

${table(['Notification', 'Recorded', 'Counted but not recorded (rate limit)'], [...new Set([...Object.keys(notifications.received), ...Object.keys(notifications.rateLimited)])].map(name => [name, notifications.received[name] ?? 0, notifications.rateLimited[name] ?? 0]))}

## Hit tests
${hits.total} points (${hits.pointer} from the pointer), ${hits.gridRuns} complete grid runs, ${hits.gridIncomplete} cut short.
${table(['Result', 'Points'], Object.entries(hits.byResult))}

## Capture errors
Codes are macOS AXError values (-25202 element destroyed, -25204 cannot complete or timed out, -25205 attribute unsupported, -25212 no value).
${table(['Operation | role | attribute | code', 'Times'], Object.entries(perf.errorTotals).sort((a, b) => b[1] - a[1]).slice(0, 60))}
`
  fs.writeFileSync(path.join(diagnostics, 'data-discovery-report.md'), report)
  fs.writeFileSync(path.join(sessionDir, 'summary.md'), `# STAGELESS Link test session

- Rekordbox ${statistics.rekordboxVersion ?? 'unknown'}, ${statistics.macOS ?? ''}
- ${statistics.start ?? 'no capture'} to ${statistics.end ?? ''}
- ${statistics.completeSnapshots} complete of ${statistics.snapshotsStarted} snapshots, ${statistics.uniqueElements} unique elements, ${statistics.uniqueRoles} roles, ${statistics.uniqueAttributes} attributes
- ${statistics.notificationsReceived} notifications, ${hits.total} hit-test points, ${statistics.deckChangesSeen} deck changes

${matrix}

Full report: diagnostics/data-discovery-report.md
`)
  return { statistics, availability }
}

function readKeyValues(file) {
  if (!fs.existsSync(file)) return {}
  return Object.fromEntries(fs.readFileSync(file, 'utf8').split('\n').filter(line => line.includes('=')).map(line => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]))
}

module.exports = { generateDiscoveryReport, records, strings, CLASSES, REPORT_SCHEMA }
