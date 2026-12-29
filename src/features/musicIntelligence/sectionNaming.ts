// Names the sections of audio STAGELESS analyzes itself from the order things
// happen in: what was held back, what came back, and what was taken away.
// Rekordbox phrases keep their own names and do not pass through here.

import { ANALYSIS_TUNING } from './analysisTuning'
import type { ReactSectionType } from '../../components/vyzualz/react/ReactTypes'
import type { BarMusicalFeatures } from './types'

const TUNING = ANALYSIS_TUNING.naming

/** A Down is shown under its own name but behaves as a Verse everywhere else. */
export type SectionName = ReactSectionType | 'down'

export interface SectionNaming {
  /** One name per bar. */
  names: SectionName[]
  /** Every bar a section starts on, plus the bar count. */
  cuts: number[]
}

const FEATURES = {
  bass: 'bassAverage',
  mids: 'midAverage',
  highs: 'highAverage',
  energy: 'meanEnergy',
  spread: 'spectralComplexity',
} as const

type Feature = keyof typeof FEATURES
type Levels = Record<Feature, number>

/** Each feature against the track's own loud end, so quiet and loud masters read alike. */
function normalize(bars: BarMusicalFeatures[]): Record<Feature, number[]> {
  return Object.fromEntries(Object.entries(FEATURES).map(([name, key]) => {
    const sorted = bars.map(bar => bar[key]).sort((a, b) => a - b)
    const top = sorted[Math.floor(0.9 * (sorted.length - 1))] || 1
    return [name, bars.map(bar => Math.min(1.5, bar[key] / top))]
  })) as Record<Feature, number[]>
}

export function nameSections(input: {
  bars: BarMusicalFeatures[]
  /** The classifier's type for each bar. Its Intro, Outro and Drops are kept. */
  baseTypes: ReactSectionType[]
  /** Bars where the structure already changes. */
  cuts: Iterable<number>
}): SectionNaming {
  const count = input.bars.length
  const levels = normalize(input.bars)
  const cuts = new Set<number>([0, count, ...input.cuts])
  const mean = (feature: Feature, start: number, end: number) => {
    const values = levels[feature].slice(start, Math.min(count, end))
    return values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length)
  }
  const span = (start: number, end: number): Levels => ({
    bass: mean('bass', start, end),
    mids: mean('mids', start, end),
    highs: mean('highs', start, end),
    energy: mean('energy', start, end),
    spread: mean('spread', start, end),
  })
  /** Whether a bar has bass, highs or loudness held back against what follows. */
  const held = (bar: number, against: Levels) => levels.bass[bar]! < TUNING.heldBass * against.bass ||
    levels.highs[bar]! < TUNING.heldHighs * against.highs ||
    levels.energy[bar]! < TUNING.heldEnergy * against.energy
  /** Whether bass or loudness is pulled out of a bar. Lighter highs alone are not a build-up. */
  const pulled = (bar: number, against: Levels) => levels.bass[bar]! < TUNING.heldBass * against.bass ||
    levels.energy[bar]! < TUNING.heldEnergy * against.energy
  /**
   * A build-up that never thins out: it climbs, one bar drops both bass and
   * loudness, and the full sound follows.
   */
  const loudBuild = (bar: number, ahead: Levels) => bar - 8 >= introEnd &&
    levels.bass[bar - 1]! < TUNING.heldBass * ahead.bass && levels.energy[bar - 1]! < TUNING.heldEnergy * ahead.energy &&
    !pulled(bar - 2, ahead) && !pulled(bar, ahead) &&
    mean('energy', bar - 3, bar - 1) - mean('energy', bar - 8, bar - 6) >= TUNING.buildClimb
  /** Whether a stretch has moved far enough from a Drop to be something else. */
  const leftDrop = (start: number, drop: Levels) => {
    const now = span(start, start + 4)
    return (['bass', 'highs', 'energy'] as const).some(feature => now[feature] < TUNING.dropEndRatio * drop[feature]) ||
      now.mids < TUNING.dropEndMidRatio * drop.mids ||
      Math.abs(now.spread / Math.max(drop.spread, 0.01) - 1) > TUNING.dropEndSpreadChange
  }

  let introEnd = 0
  while (introEnd < count && input.baseTypes[introEnd] === 'intro') introEnd++
  // A track whose build-ups stay loud is read differently below. Every other
  // track keeps the names it had without these rules.
  let loudTrack = false
  for (let bar = 8; bar < count - 3 && !loudTrack; bar++) {
    const ahead = span(bar, bar + 4)
    loudTrack = ahead.bass >= 0.7 && ahead.energy >= 0.75 && loudBuild(bar, ahead)
  }
  // There, the Intro is over once the bass arrives on a phrase line.
  for (let bar = 8; loudTrack && bar < introEnd; bar += 4) {
    const arrived = mean('bass', bar, bar + 4)
    if (arrived < TUNING.introEndBass || mean('bass', 0, bar) >= TUNING.heldBass * arrived ||
      levels.bass[bar]! < TUNING.heldBass * arrived) continue
    introEnd = bar
    cuts.add(bar)
  }
  let outroStart = count
  while (outroStart > 0 && input.baseTypes[outroStart - 1] === 'outro') outroStart--

  // A Drop needs a build-up before it, and is never straight after the Intro.
  // Once one is running, a short cut and return is the same Drop coming back.
  const entries: number[] = []
  const loudEntries = new Set<number>()
  let running: Levels | null = null
  for (let bar = 2; bar < count - 3; bar++) {
    const last = entries[entries.length - 1]
    if (running && (cuts.has(bar) || (bar - last!) % 4 === 0) && leftDrop(bar, running)) running = null
    const ahead = span(bar, bar + 4)
    if (ahead.bass < 0.7 || ahead.energy < 0.75) continue
    const apart = last == null || bar - last >= 6
    if (!running && apart && loudBuild(bar, ahead)) {
      entries.push(bar)
      loudEntries.add(bar)
      running = span(bar, bar + 8)
      continue
    }
    if (held(bar, ahead)) continue
    const cutBefore = held(bar - 1, ahead)
    let heldBars = 0
    let pulledBars = 0
    for (let before = Math.max(introEnd, bar - 5); before < bar; before++) {
      if (held(before, ahead)) heldBars++
      if (pulled(before, ahead)) pulledBars++
    }
    if (heldBars >= TUNING.buildUpBars && (!loudTrack || pulledBars > 0) && (cuts.has(bar) || cutBefore) && bar > introEnd && apart) {
      entries.push(bar)
      running = span(bar, bar + 8)
    } else if (running && cutBefore && (!loudTrack || pulled(bar - 1, ahead)) && bar - last! >= 4) {
      entries.push(bar)
    }
  }
  for (let bar = 1; bar < count; bar++) {
    if (input.baseTypes[bar] === 'drop' && input.baseTypes[bar - 1] !== 'drop' && bar > introEnd &&
      entries.every(entry => Math.abs(entry - bar) >= 4)) entries.push(bar)
  }
  entries.sort((a, b) => a - b)
  for (const entry of entries) cuts.add(entry)

  const names = new Array<SectionName>(count).fill('verse')
  const fill = (start: number, end: number, name: SectionName) => names.fill(name, start, Math.max(start, end))
  fill(0, introEnd, 'intro')
  fill(outroStart, count, 'outro')

  // A Drop lasts until something is taken away, checked at section and phrase lines.
  for (const entry of entries) {
    const drop = span(entry, entry + 8)
    const checks = new Set([...cuts].filter(cut => cut > entry))
    for (let bar = entry + 4; bar < count; bar += 4) checks.add(bar)
    const end = [...checks].sort((a, b) => a - b)
      .find(bar => bar < count && (entries.includes(bar) || bar >= outroStart || leftDrop(bar, drop))) ?? count
    fill(entry, Math.min(end, outroStart), 'drop')
  }

  // Pre-Drop: the last one or two bars, where more is taken away than just before.
  const preDropBars = new Map<number, number>()
  for (const entry of entries) {
    const ahead = span(entry, entry + 4)
    let length = 0
    for (const candidate of [1, 2]) {
      const start = entry - candidate
      if (start - 4 < introEnd) break
      let allHeld = true
      for (let bar = start; bar < entry; bar++) allHeld &&= held(bar, ahead)
      const falls = (end: number, ratio: number) => (['energy', 'bass', 'highs'] as const).some(feature => (
        mean(feature, start, end) < ratio * mean(feature, start - 4, start)
      ))
      // The earliest bar has to have started the fall, not just sit next to one that did.
      if (allHeld && falls(entry, TUNING.preDropRatio) && falls(start + 1, TUNING.preDropStartRatio)) length = candidate
    }
    preDropBars.set(entry, length)
    fill(entry - length, entry, 'preDrop')
  }

  // Build: up to eight held-back bars leading into that.
  for (const entry of entries) {
    const ahead = span(entry, entry + 4)
    const end = entry - preDropBars.get(entry)!
    if (loudEntries.has(entry)) {
      // Nothing is held back here, so the Build starts at the first boundary within reach.
      const earliest = Math.max(introEnd, end - TUNING.buildMaxBars)
      const boundary = [...cuts].filter(cut => cut >= earliest && cut <= end - 3).sort((a, b) => a - b)[0]
      fill(boundary ?? earliest, end, 'build')
      continue
    }
    let start = end
    while (start > introEnd && end - start < 8 && names[start - 1] !== 'drop' && held(start - 1, ahead)) {
      start--
      if (cuts.has(start) && end - start >= 3) break
    }
    if (end - start >= 2) fill(start, end, 'build')
  }

  for (let bar = 1; bar < count; bar++) if (names[bar] !== names[bar - 1]) cuts.add(bar)
  const ordered = [...cuts].filter(cut => cut >= 0 && cut <= count).sort((a, b) => a - b)
  const spans = ordered.slice(0, -1).map((start, index) => [start, ordered[index + 1]!] as const)

  // Anything else that is held back is a Breakdown. With loud build-ups, only once
  // the track has been full: before that there is nothing to break down from.
  let beenFull = false
  for (const [start, end] of spans) {
    if (names[start] === 'drop') beenFull = true
    if (names[start] !== 'verse') continue
    if (mean('bass', start, end) >= TUNING.breakdownLevel && mean('energy', start, end) >= TUNING.breakdownLevel) beenFull = true
    else if (beenFull || !loudTrack) fill(start, end, 'breakdown')
  }
  // A Breakdown falls to a quietest point. The climb out of it is the Build,
  // whether or not a Drop follows straight away.
  const lowered = (bar: number) => names[bar] === 'breakdown' || names[bar] === 'build'
  for (let bar = 0; bar < count; bar++) {
    if (!lowered(bar)) continue
    let end = bar + 1
    while (end < count && lowered(end)) end++
    const marks = [bar, ...ordered.filter(cut => cut > bar && cut < end)]
    const floor = Math.min(...marks.map(mark => mean('energy', mark, mark + 3)))
    // The latest boundary still about that quiet, so a long flat stretch stays a Breakdown.
    const quietest = marks.filter(mark => mean('energy', mark, mark + 3) <= floor + TUNING.buildClimb / 2).pop()!
    const half = Math.floor((end - quietest) / 2)
    if (end - quietest >= 3 &&
      mean('energy', end - half, end) - mean('energy', quietest, quietest + half) >= TUNING.buildClimb) {
      // A Build is short. A longer climb is the track filling up, and only its
      // last stretch is the Build.
      const earliest = Math.max(quietest, end - TUNING.buildMaxBars)
      const start = marks.find(mark => mark >= earliest && mark <= end - 3) ?? earliest
      fill(bar, quietest, 'breakdown')
      // What lies between is a Verse, unless it is still about as quiet as the floor.
      if (!loudTrack || mean('energy', quietest, start) > floor + TUNING.buildClimb) fill(quietest, start, 'verse')
      else fill(quietest, start, 'breakdown')
      fill(start, end, 'build')
      ordered.push(start)
    }
    bar = end - 1
  }

  // Down: a short stretch straight after a Drop with parts taken out.
  for (const [start, end] of spans) {
    if (start > 0 && names[start - 1] === 'drop' && (names[start] === 'verse' || names[start] === 'breakdown') &&
      end - start <= 4) fill(start, end, 'down')
  }

  // A Pre-Drop is one moment, however many boundaries fell inside it. A sliver of
  // under four bars joins the neighbour that shares its name.
  const boundaries = [...new Set(ordered)].sort((a, b) => a - b)
    .filter(cut => !(names[cut] === 'preDrop' && names[cut - 1] === 'preDrop'))
  const kept: number[] = []
  boundaries.forEach((cut, index) => {
    const next = boundaries[index + 1]
    const sliver = loudTrack && next != null && kept.length > 0 && names[cut] === names[cut - 1] &&
      (cut - kept[kept.length - 1]! < TUNING.minSectionBars || next - cut < TUNING.minSectionBars)
    if (!sliver) kept.push(cut)
  })
  return { names, cuts: kept }
}
