'use strict'

/**
 * Turns one snapshot from the STAGELESS Link reader (rbax) into the two decks' values.
 *
 * Rekordbox's accessibility tree has no stable ids, so an element is recognised by what its help text names ("Key:", "Deck BPM display:",
 * "Beat Sync:" ...) or, for the track and the time, by its shape and place on the deck. Values are read only from what the window shows:
 * master deck, bar counter and phrases are not shown there and are never guessed. Play/pause is not shown either; the reader's state
 * (rekordboxLinkReader.cjs) infers it from the time moving.
 *
 * Observed on Rekordbox 7.2.17 in Performance mode, "2Deck Horizontal" layout (2026-12-01). Other layouts are reported as unsupported.
 */

const SUPPORTED_LAYOUT = '2Deck Horizontal'
const helpName = el => (typeof el.h === 'string' ? el.h.split('\n')[0].trim().replace(/\s*:$/, '') : '')
const num = value => { const n = Number.parseFloat(String(value).trim()); return Number.isFinite(n) ? n : null }
const texts = els => els.filter(el => el.r === 'AXStaticText' && typeof el.v === 'string' && typeof el.x === 'number')
const centerX = el => el.x + (el.w ?? 0) / 2

/** "-01:44" + ".5" -> seconds (the sign is dropped; the caller knows which is elapsed and which remaining). */
function readClock(els, pattern, main = null) {
  const candidates = texts(els).filter(el => el.hh >= 14 && el.hh <= 18 && el.w >= 38 && pattern.test(el.v.trim()))
  main = main ?? candidates.sort((a, b) => a.y - b.y || a.x - b.x)[0]
  if (!main) return null
  const [minutes, seconds] = main.v.trim().replace('-', '').split(':').map(Number)
  const fraction = texts(els).find(el => /^\.\d$/.test(el.v.trim()) && Math.abs(el.y - main.y) <= 2 && el.x >= main.x + main.w - 2 && el.x <= main.x + main.w + 8)
  return minutes * 60 + seconds + (fraction ? Number(fraction.v.trim().slice(1)) / 10 : 0)
}

function parseDeck(els, number) {
  const byHelp = name => els.filter(el => helpName(el) === name)
  const key = byHelp('Key')[0]
  const currentBpm = byHelp('Deck BPM display')[0]
  const sync = byHelp('Beat Sync')[0]
  const range = byHelp('Tempo Range')[0]
  const speed = byHelp('Playing speed display')[0]
  const longTexts = texts(els).filter(el => el.w >= 300 && el.hh >= 16 && el.v.trim() !== '').sort((a, b) => a.y - b.y)
  const title = longTexts[0] ?? null
  const artist = title
    ? texts(els).filter(el => el.y > title.y && el.y <= title.y + 40 && el.w >= 60 && el.h === undefined && !/^[\s\d.:+-]+$/.test(el.v) && el.v.trim() !== '').sort((a, b) => a.x - b.x)[0] ?? null
    : null
  const trackBpm = key
    ? texts(els).filter(el => el.h === undefined && Math.abs(el.y - key.y) <= 4 && el.x < key.x && /^\s*\d+\.\d\d\s*$/.test(el.v)).sort((a, b) => b.x - a.x)[0] ?? null
    : null
  const remaining = readClock(els, /^-\d\d:\d\d$/)
  const elapsed = readClock(els, /^\d\d:\d\d$/)
  let pitchPercent = null
  if (speed) {
    const shown = texts(els).find(el => el.h === undefined && Math.abs(el.x - speed.x) <= 2 && Math.abs(el.y - speed.y) <= 2 && /^[+-]?\d+\.\d$/.test(el.v.trim()))
    const percent = shown && texts(els).some(el => el.v.trim() === '%' && Math.abs(el.y - shown.y) <= 2 && el.x >= shown.x + shown.w - 2 && el.x <= shown.x + shown.w + 8)
    if (shown && percent) pitchPercent = num(shown.v)
  }
  const trackBpmValue = trackBpm ? num(trackBpm.v) : null
  const currentBpmValue = currentBpm ? num(currentBpm.v) : null
  if (pitchPercent === null && trackBpmValue && currentBpmValue) pitchPercent = Math.round((currentBpmValue / trackBpmValue - 1) * 10000) / 100
  return {
    deck: number,
    loaded: Boolean(title),
    title: title ? title.v.trim() : '',
    artist: artist ? artist.v.trim() : '',
    elapsed,
    remaining,
    trackBpm: trackBpmValue,
    currentBpm: currentBpmValue,
    key: key && key.v ? key.v.trim() : '',
    pitchPercent,
    pitchRange: range && range.v ? range.v.trim() : '',
    beatSync: sync ? sync.v === 'On' : null,
  }
}

function parseRekordboxSnapshot(snapshot) {
  const els = Array.isArray(snapshot?.elements) ? snapshot.elements : []
  const frame = snapshot?.window
  const split = frame && frame.w > 0 ? frame.x + frame.w / 2 : null
  const layout = els.find(el => el.r === 'AXPopUpButton' && helpName(el) === 'Change layout')?.v ?? ''
  const mode = els.find(el => el.r === 'AXPopUpButton' && (el.v === 'PERFORMANCE' || el.v === 'EXPORT'))?.v ?? ''
  const layoutSupported = layout === SUPPORTED_LAYOUT
  if (split === null) return { layout, mode, layoutSupported, decks: [] }
  const left = els.filter(el => typeof el.x === 'number' && centerX(el) < split)
  const right = els.filter(el => typeof el.x === 'number' && centerX(el) >= split)
  return { layout, mode, layoutSupported, decks: [parseDeck(left, 1), parseDeck(right, 2)] }
}

module.exports = { parseRekordboxSnapshot, SUPPORTED_LAYOUT }
