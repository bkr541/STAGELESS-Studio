import { resolveSectionColor } from '../../../../features/appearance/sectionColors'
import type {
  TrackTimelineBeat,
  TrackTimelineEvent,
  TrackTimelineModel,
  TrackTimelinePoint,
  TrackTimelineSection,
  TrackTimelineWaveformBin,
} from './trackTimelineModel'
import type { TrackTimelineViewport } from './trackTimelineViewport'
import { TAG_HEIGHT, TTV, barStep, drawCueStem, drawCueTag, drawMarker, drawMomentTag, drawStem, fitLabel, tagWidth } from './trackTimelineStyle'
import { drawTimelineMarkers, momentColor } from './trackTimelineMarkers'
import { cueTagName } from './trackTimelineSources'

export interface TrackTimelineHitRegion {
  x1: number
  x2: number
  y1: number
  y2: number
  text: string
}

type WithViewport<T> = T & { viewport?: TrackTimelineViewport }

export type TrackTimelineCanvasSpec =
  | WithViewport<{ kind: 'waveform' }>
  | WithViewport<{ kind: 'beatGrid' }>
  | WithViewport<{ kind: 'timeRuler' }>
  | WithViewport<{ kind: 'cues'; cues: ReadonlyArray<{ time: number; label: string; color?: string }> }>
  | WithViewport<{ kind: 'detailRuler' }>
  | WithViewport<{ kind: 'sections'; sections: TrackTimelineSection[] }>
  | WithViewport<{ kind: 'line'; points: TrackTimelinePoint[]; color: string; curveName: string; label: string }>
  | WithViewport<{ kind: 'heat'; points: TrackTimelinePoint[]; color: string; metric: string }>
  | WithViewport<{ kind: 'events'; events: TrackTimelineEvent[]; eventType: string; marker: 'moment' | 'event' }>
  | WithViewport<{ kind: 'extrema'; points: TrackTimelinePoint[]; metric: string; style: 'line' | 'heat' }>

interface CanvasFonts {
  ui: string
  data: string
}

interface DrawContext {
  ctx: CanvasRenderingContext2D
  width: number
  height: number
  model: TrackTimelineModel
  fonts: CanvasFonts
  hits: TrackTimelineHitRegion[]
  viewport: TrackTimelineViewport
}

/** The overview beat grid's three colours: cyan beats, green downbeats, red every-fourth-downbeat boundaries. */
const GRID_BEAT_RGB = 'rgb(74, 199, 219)'
const GRID_DOWNBEAT_RGB = 'rgb(97, 214, 170)'
const GRID_FOUR_BAR_RGB = 'rgb(192, 49, 74)'

function cssVar(canvas: HTMLCanvasElement, name: string, fallback: string): string {
  const value = getComputedStyle(canvas).getPropertyValue(name).trim()
  return value || fallback
}

function resolveFonts(canvas: HTMLCanvasElement): CanvasFonts {
  return {
    ui: cssVar(canvas, '--az-font', "'Space Grotesk', system-ui, sans-serif"),
    data: cssVar(canvas, '--az-font-data', "'Manrope', sans-serif"),
  }
}

function parseColor(color: string): [number, number, number] | null {
  const value = color.trim()
  if (value.startsWith('#')) {
    const hex = value.slice(1)
    const full = hex.length === 3 ? hex.split('').map(part => part + part).join('') : hex.slice(0, 6)
    if (!/^[0-9a-f]{6}$/i.test(full)) return null
    return [
      Number.parseInt(full.slice(0, 2), 16),
      Number.parseInt(full.slice(2, 4), 16),
      Number.parseInt(full.slice(4, 6), 16),
    ]
  }
  const rgb = value.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i)
  if (!rgb) return null
  return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])]
}

function rgba(color: string, alpha: number): string {
  const parsed = parseColor(color)
  if (!parsed) return color
  return `rgba(${parsed[0]}, ${parsed[1]}, ${parsed[2]}, ${alpha})`
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function finite(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function prepareCanvas(canvas: HTMLCanvasElement, cssHeight: number) {
  const width = canvas.getBoundingClientRect().width
  if (!width || width < 2) return null
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const pixelWidth = Math.max(1, Math.round(width * dpr))
  const pixelHeight = Math.max(1, Math.round(cssHeight * dpr))
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth
    canvas.height = pixelHeight
  }
  canvas.style.height = `${cssHeight}px`
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, width, cssHeight)
  return { ctx, width, height: cssHeight }
}

export function drawTrackTimelineCanvas(
  canvas: HTMLCanvasElement,
  spec: TrackTimelineCanvasSpec,
  model: TrackTimelineModel,
  cssHeight: number,
): TrackTimelineHitRegion[] {
  const prepared = prepareCanvas(canvas, cssHeight)
  if (!prepared) return []
  const draw: DrawContext = {
    ...prepared,
    model,
    fonts: resolveFonts(canvas),
    hits: [],
    viewport: resolveViewport(spec.viewport, model.durationSec),
  }

  switch (spec.kind) {
    case 'waveform':
      drawWaveform(draw)
      break
    case 'beatGrid':
      drawBeatGrid(draw)
      break
    case 'cues':
      drawCueRow(draw, spec.cues)
      break
    case 'timeRuler':
      drawTimeRuler(draw)
      break
    case 'detailRuler':
      drawDetailRuler(draw)
      break
    case 'sections':
      drawSections(draw, spec.sections)
      break
    case 'line':
      drawLineRow(draw, spec)
      break
    case 'heat':
      drawHeatRow(draw, spec)
      break
    case 'events':
      drawEventRow(draw, spec)
      break
    case 'extrema':
      drawExtremaRow(draw, spec)
      break
  }

  return draw.hits
}

/** Flat row background. */
function drawBackground(draw: DrawContext) {
  const { ctx, width, height } = draw
  ctx.fillStyle = TTV.panel
  ctx.fillRect(0, 0, width, height)
}

function resolveViewport(viewport: TrackTimelineViewport | undefined, durationSec: number): TrackTimelineViewport {
  const duration = Math.max(0, finite(durationSec))
  if (!viewport || duration <= 0) return { startSec: 0, endSec: duration }
  const startSec = clamp(finite(viewport.startSec), 0, duration)
  const endSec = clamp(finite(viewport.endSec, duration), startSec, duration)
  if (endSec - startSec < 0.001) return { startSec: 0, endSec: duration }
  return { startSec, endSec }
}

function timeToX(time: number, width: number, viewport: TrackTimelineViewport): number {
  const duration = Math.max(viewport.endSec - viewport.startSec, 0.001)
  return clamp(((finite(time) - viewport.startSec) / duration) * width, 0, width)
}

function overlapsViewport(startSec: number, endSec: number, viewport: TrackTimelineViewport): boolean {
  return endSec >= viewport.startSec && startSec <= viewport.endSec
}

function pointsInViewport(points: TrackTimelinePoint[], viewport: TrackTimelineViewport): TrackTimelinePoint[] {
  if (!points.length) return []
  const firstVisible = points.findIndex(point => point.time >= viewport.startSec)
  if (firstVisible === -1) return []
  if (points[firstVisible]!.time > viewport.endSec) {
    return firstVisible > 0 ? points.slice(firstVisible - 1, firstVisible + 1) : []
  }
  let lastVisible = firstVisible
  while (lastVisible < points.length && points[lastVisible]!.time <= viewport.endSec) lastVisible += 1
  const start = Math.max(0, firstVisible - 1)
  const end = Math.min(points.length, lastVisible + 1)
  return points.slice(start, end)
}

export interface TrackTimelineLineHoverValue {
  time: number
  value: number
  x: number
  y: number
}

/** Resolve the interpolated curve value only when the pointer is close to the rendered line. */
export function resolveTrackTimelineLineHoverValue(input: {
  points: TrackTimelinePoint[]
  viewport: TrackTimelineViewport
  width: number
  height: number
  x: number
  y: number
  tolerance?: number
}): TrackTimelineLineHoverValue | null {
  const { points, viewport, width, height, x, y, tolerance = 8 } = input
  if (width <= 0 || height <= 0 || x < 0 || x > width || y < 0 || y > height) return null

  const visiblePoints = pointsInViewport(points, viewport)
  if (!visiblePoints.length) return null
  const time = viewport.startSec + (x / width) * (viewport.endSec - viewport.startSec)
  let rightIndex = visiblePoints.findIndex(point => point.time >= time)
  if (rightIndex === -1) rightIndex = visiblePoints.length - 1
  const right = visiblePoints[rightIndex]!
  const left = visiblePoints[Math.max(0, rightIndex - 1)] ?? right
  const span = right.time - left.time
  const ratio = span > 0 ? clamp((time - left.time) / span, 0, 1) : 0
  const value = left.value + (right.value - left.value) * ratio
  const lineY = valueToY(value, valueRange(visiblePoints), LINE_INSET.top, height - LINE_INSET.bottom)
  if (Math.abs(y - lineY) > tolerance) return null
  return { time, value, x, y: lineY }
}

/** Bar positions for the ruler and the grid lines behind curves: every 1, 2, 4… bars, whichever still reads at this zoom. */
function visibleRulerBars(draw: DrawContext) {
  const { model, viewport, width } = draw
  const visible = model.bars.filter(bar => overlapsViewport(bar.start, bar.end, viewport))
  if (!visible.length) return []
  const barSeconds = visible.reduce((total, bar) => total + Math.max(0, bar.end - bar.start), 0) / visible.length
  const step = barStep(barSeconds / Math.max(viewport.endSec - viewport.startSec, 0.001) * width)
  return visible.filter(bar => (bar.barNumber - 1) % step === 0 && bar.start >= viewport.startSec - 0.01)
}

function drawWaveform(draw: DrawContext) {
  const { ctx, width, height, model, hits, viewport } = draw
  drawBackground(draw)
  const center = height / 2

  if (!model.waveform.length) {
    drawCenteredMessage(draw, 'Waveform data unavailable')
    return
  }

  const visibleWaveform = model.waveform.filter(bin => overlapsViewport(bin.start, bin.end, viewport))
  const columns = aggregateWaveformToPixels(visibleWaveform, width)
  columns.forEach((column, x) => {
    if (!column) return
    const top = center - clamp(column.positive, 0, 1) * (center - 5)
    const bottom = center + clamp(column.negative, 0, 1) * (center - 5)
    ctx.fillStyle = dominantBandColor(column.low, column.mid, column.high)
    ctx.fillRect(x, top, 1, Math.max(1, bottom - top))
  })

  hits.push({
    x1: 0,
    x2: width,
    y1: 0,
    y2: height,
    text: `Waveform\n${visibleWaveform.length.toLocaleString()} visible bins · ${formatTime(viewport.startSec)} → ${formatTime(viewport.endSec)}`,
  })
}

interface AggregatedWaveform {
  positive: number
  negative: number
  rms: number
  low: number
  mid: number
  high: number
}

function aggregateWaveformToPixels(items: TrackTimelineWaveformBin[], width: number): Array<AggregatedWaveform | null> {
  const result = Array.from({ length: Math.max(1, Math.floor(width)) }, () => null as AggregatedWaveform | null)
  if (!items.length) return result
  for (let x = 0; x < result.length; x += 1) {
    const start = Math.floor((x / result.length) * items.length)
    const end = Math.max(start + 1, Math.floor(((x + 1) / result.length) * items.length))
    let aggregate: AggregatedWaveform = { positive: 0, negative: 0, rms: 0, low: 0, mid: 0, high: 0 }
    let count = 0
    for (let index = start; index < Math.min(end, items.length); index += 1) {
      const item = items[index]!
      aggregate.positive = Math.max(aggregate.positive, item.positive)
      aggregate.negative = Math.max(aggregate.negative, item.negative)
      aggregate.rms += item.rms
      aggregate.low += item.low
      aggregate.mid += item.mid
      aggregate.high += item.high
      count += 1
    }
    if (count) {
      aggregate = {
        ...aggregate,
        rms: aggregate.rms / count,
        low: aggregate.low / count,
        mid: aggregate.mid / count,
        high: aggregate.high / count,
      }
      result[x] = aggregate
    }
  }
  return result
}

function dominantBandColor(low: number, mid: number, high: number): string {
  const values = [finite(low), finite(mid), finite(high)]
  const maxIndex = values.indexOf(Math.max(...values))
  return maxIndex === 0 ? TTV.waveLow : maxIndex === 1 ? TTV.waveMid : TTV.waveHigh
}

// ── React Track Map beat-grid treatment ────────────────────────────────────
// Mirrors drawBeatGridCanvas in ReactTrackMapStrip: three top-anchored tiers —
// short cyan regular beats, taller green downbeats, tallest red every-fourth-
// downbeat markers — with no bar or time labels, and density reduction so
// regular ticks never crowd below ~3px apart.
const TRACK_MAP_BEAT_COLOR = rgba(GRID_BEAT_RGB, 0.45)
const TRACK_MAP_DOWNBEAT_COLOR = rgba(GRID_DOWNBEAT_RGB, 0.85)
const TRACK_MAP_FOUR_BAR_COLOR = rgba(GRID_FOUR_BAR_RGB, 0.96)

/** Promotes every fourth downbeat to a four-bar marker, counted across the full grid so panning/zooming never resets the cadence. */
function findFourBarBeats(model: TrackTimelineModel): Set<TrackTimelineBeat> {
  const fourBarBeats = new Set<TrackTimelineBeat>()
  let downbeatCount = 0
  model.beats.forEach(beat => {
    if (!beat.isDownbeat) return
    downbeatCount += 1
    if (downbeatCount % 4 === 0) fourBarBeats.add(beat)
  })
  return fourBarBeats
}
const TRACK_MAP_BEAT_TICK_H = 5
const TRACK_MAP_DOWNBEAT_TICK_H = 13
const TRACK_MAP_FOUR_BAR_TICK_H = 20

function drawBeatGrid(draw: DrawContext) {
  const { ctx, width, height, model, hits, viewport } = draw
  drawBackground(draw)
  if (!model.beats.length) {
    drawCenteredMessage(draw, 'Beat-grid data unavailable')
    return
  }

  const fourBarBeats = findFourBarBeats(model)

  const visibleBeats = model.beats.filter(
    beat => beat.time >= viewport.startSec - 0.01 && beat.time <= viewport.endSec + 0.01,
  )
  const regularCount = visibleBeats.reduce((total, beat) => total + (beat.isDownbeat ? 0 : 1), 0)
  const pxPerBeat = regularCount > 0 ? width / regularCount : width
  const stride = pxPerBeat < 3 ? Math.max(1, Math.ceil(3 / pxPerBeat)) : 1

  const tickX = (time: number) => Math.floor(timeToX(time, width, viewport)) + 0.5

  // Regular beats — short cyan ruler marks, density-reduced.
  ctx.strokeStyle = TRACK_MAP_BEAT_COLOR
  ctx.lineWidth = 1
  ctx.beginPath()
  let regularIndex = 0
  visibleBeats.forEach(beat => {
    if (beat.isDownbeat) return
    if (regularIndex % stride === 0) {
      const x = tickX(beat.time)
      ctx.moveTo(x, 0)
      ctx.lineTo(x, Math.min(height, TRACK_MAP_BEAT_TICK_H))
    }
    regularIndex += 1
  })
  ctx.stroke()

  // Downbeats — taller, thicker, green (four-bar markers excluded here).
  ctx.strokeStyle = TRACK_MAP_DOWNBEAT_COLOR
  ctx.lineWidth = 2
  ctx.beginPath()
  visibleBeats.forEach(beat => {
    if (!beat.isDownbeat || fourBarBeats.has(beat)) return
    const x = tickX(beat.time)
    ctx.moveTo(x, 0)
    ctx.lineTo(x, Math.min(height, TRACK_MAP_DOWNBEAT_TICK_H))
  })
  ctx.stroke()

  // Four-bar boundaries — the tallest, strongest divider.
  ctx.strokeStyle = TRACK_MAP_FOUR_BAR_COLOR
  ctx.lineWidth = 2
  ctx.beginPath()
  visibleBeats.forEach(beat => {
    if (!fourBarBeats.has(beat)) return
    const x = tickX(beat.time)
    ctx.moveTo(x, 0)
    ctx.lineTo(x, Math.min(height, TRACK_MAP_FOUR_BAR_TICK_H))
  })
  ctx.stroke()

  hits.push({
    x1: 0,
    x2: width,
    y1: 0,
    y2: height,
    text: `Beat Grid\n${model.beats.length} beats · ${model.bars.length} bars`,
  })
}

/** The measure / time ruler: a framed strip with a rule every few bars, its bar number and the time under it. */
function drawDetailRuler(draw: DrawContext) {
  const { ctx, width, height, model, fonts, hits, viewport } = draw
  drawBackground(draw)
  ctx.strokeStyle = TTV.border
  ctx.lineWidth = 1
  ctx.strokeRect(0.5, 3.5, width - 1, height - 7)

  if (!model.bars.length) {
    drawTimeLabels(draw, 8)
    drawCenteredMessage(draw, 'Bar ruler unavailable')
    return
  }

  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  visibleRulerBars(draw).forEach(bar => {
    const x = Math.floor(timeToX(bar.start, width, viewport))
    ctx.fillStyle = TTV.borderStrong
    ctx.fillRect(x, 5, 1, height - 10)
    if (width - x < 34) return
    ctx.font = `600 11px ${fonts.data}`
    ctx.fillStyle = TTV.label
    ctx.fillText(String(bar.barNumber), x + 7, 10)
    ctx.font = `500 10px ${fonts.data}`
    ctx.fillStyle = TTV.muted
    ctx.fillText(formatTime(bar.start, false), x + 7, height - 9)
  })
  ctx.textBaseline = 'alphabetic'

  const visibleBars = model.bars.filter(bar => overlapsViewport(bar.start, bar.end, viewport))
  hits.push({
    x1: 0,
    x2: width,
    y1: 0,
    y2: height,
    text: `Detail ruler\n${visibleBars.length} visible bars · ${formatTime(viewport.startSec)} → ${formatTime(viewport.endSec)}`,
  })
}

// ── React Track Map ruler treatment ──────────────────────────────────────
// Mirrors drawTimelineRuler in ReactTrackMapStrip: six even divisions across
// the visible range, a 10px system font, faint cyan 5px ticks, non-padded
// M:SS labels, first/last labels aligned to the edges.
const TRACK_MAP_RULER_DIVISIONS = 6
const TRACK_MAP_RULER_FONT = '10px sans-serif'
const TRACK_MAP_RULER_TEXT = TTV.muted
const TRACK_MAP_RULER_LINE = TTV.borderStrong

function formatRulerTime(seconds: number): string {
  const safe = Math.max(0, finite(seconds))
  const minutes = Math.floor(safe / 60)
  const wholeSeconds = Math.floor(safe % 60)
  return `${minutes}:${String(wholeSeconds).padStart(2, '0')}`
}

function drawTimeLabels(draw: DrawContext, y: number) {
  const { ctx, width, viewport } = draw
  const span = viewport.endSec - viewport.startSec
  if (!(span > 0) || width <= 0) return

  ctx.font = TRACK_MAP_RULER_FONT
  ctx.fillStyle = TRACK_MAP_RULER_TEXT
  ctx.strokeStyle = TRACK_MAP_RULER_LINE
  ctx.lineWidth = 1
  ctx.textBaseline = 'top'

  const count = Math.max(2, Math.floor(TRACK_MAP_RULER_DIVISIONS))
  const tickTop = y + 11
  for (let i = 0; i <= count; i += 1) {
    const ratio = i / count
    const x = Math.round(ratio * width) + 0.5
    ctx.beginPath()
    ctx.moveTo(x, tickTop)
    ctx.lineTo(x, tickTop + 5)
    ctx.stroke()

    ctx.textAlign = i === 0 ? 'left' : i === count ? 'right' : 'center'
    ctx.fillText(formatRulerTime(viewport.startSec + ratio * span), clamp(x, 1, width - 1), y)
  }
  ctx.textAlign = 'start'
  ctx.textBaseline = 'alphabetic'
}

/** The overview's time row: a tick and mm:ss every 30 seconds (wider apart when narrow), and the track's end at the right. */
function drawTimeRuler(draw: DrawContext) {
  const { ctx, width, height, viewport, fonts } = draw
  ctx.fillStyle = TTV.panel
  ctx.fillRect(0, 0, width, height)

  const span = viewport.endSec - viewport.startSec
  if (!(span > 0) || width <= 0 || height <= 0) return

  const step = TIME_STEPS_SEC.find(seconds => seconds / span * width >= 100) ?? TIME_STEPS_SEC[TIME_STEPS_SEC.length - 1]!
  ctx.font = `500 10px ${fonts.data}`
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  const endLabel = formatTime(viewport.endSec, false)
  const endRoom = ctx.measureText(endLabel).width * 2 + 12
  for (let time = Math.ceil(viewport.startSec / step) * step; time < viewport.endSec; time += step) {
    const x = Math.round(timeToX(time, width, viewport))
    ctx.fillStyle = TTV.borderStrong
    ctx.fillRect(x, height - 5, 1, 5)
    if (width - x < endRoom) continue
    ctx.fillStyle = TTV.muted
    ctx.fillText(formatTime(time, false), x + 4, height / 2)
  }
  ctx.fillStyle = TTV.muted
  ctx.textAlign = 'right'
  ctx.fillText(endLabel, width - 4, height / 2)
  ctx.textAlign = 'start'
  ctx.textBaseline = 'alphabetic'
}

const TIME_STEPS_SEC = [15, 30, 60, 120, 300, 600]

export const NO_CUES_MESSAGE = 'None available'

/** The overview's cue points. A tag that would cover its neighbour is left as a stem. */
function drawCueRow(draw: DrawContext, cues: ReadonlyArray<{ time: number; label: string; color?: string }>) {
  const { ctx, width, height, fonts, hits, viewport } = draw
  drawBackground(draw)
  if (!cues.length) {
    drawCenteredMessage(draw, NO_CUES_MESSAGE)
    return
  }
  let edge = -Infinity
  for (const cue of [...cues].sort((a, b) => a.time - b.time)) {
    if (cue.time < viewport.startSec || cue.time > viewport.endSec) continue
    const x = Math.max(0, Math.min(width - 1, timeToX(cue.time, width, viewport)))
    const color = cue.color ?? TTV.gold
    const text = `${cueTagName(cue.label)}  ${formatTime(cue.time, false)}`
    const tag = tagWidth(ctx, text, fonts.data)
    const left = Math.max(0, Math.min(x, width - tag - 2))
    if (left < edge + 3) drawCueStem(ctx, x, 3 + TAG_HEIGHT, height, color)
    else {
      drawCueTag(ctx, { x, left, top: 3, width: tag, laneHeight: height, color, label: text, family: fonts.data })
      edge = left + tag
    }
    hits.push({ x1: x - 4, x2: x + 4, y1: 0, y2: height, text: `${cue.label}\n${formatTime(cue.time)}` })
  }
}

function drawSections(draw: DrawContext, sections: TrackTimelineSection[]) {
  const { ctx, width, height, fonts, hits, viewport } = draw
  drawBackground(draw)
  if (!sections.length) {
    drawCenteredMessage(draw, 'Section data unavailable')
    return
  }

  // Track section: a centred uppercase name over a solid rounded bar spanning the section.
  const barH = 7
  const barY = height - 13
  const labelY = Math.round((height - 11) / 2)

  sections.forEach(section => {
    if (!overlapsViewport(section.start, section.end, viewport)) return
    const x1 = timeToX(section.start, width, viewport)
    const x2 = Math.max(x1 + 1, timeToX(section.end, width, viewport))
    const color = resolveSectionColor(section)
    const spanW = x2 - x1

    ctx.fillStyle = color
    roundedRect(ctx, x1 + 2, barY, Math.max(1, spanW - 4), barH, 2)
    ctx.fill()

    const available = Math.max(0, spanW - 8)
    if (available > 18) {
      ctx.save()
      ctx.font = `700 12px ${fonts.data}`
      ctx.letterSpacing = '0.8px'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = color
      const label = fitLabel(ctx, String(section.label || section.type || 'Section').toUpperCase(), available)
      ctx.fillText(label, (x1 + x2) / 2, labelY)
      ctx.restore()
    }

    hits.push({
      x1,
      x2,
      y1: 0,
      y2: height,
      text: `${section.label}\n${formatTime(section.start)} → ${formatTime(section.end)}\nType: ${section.type} · Intensity: ${formatTrackTimelineValue(section.intensity)}${section.confidence !== null ? ` · Confidence: ${formatTrackTimelineValue(section.confidence)}` : ''}`,
    })
  })
  ctx.textAlign = 'start'
  ctx.textBaseline = 'alphabetic'
}

/** Faint bar lines behind the lower rows, stronger every fourth bar, with beat lines once they are far enough apart. */
function drawBarGrid(draw: DrawContext) {
  const { ctx, width, height, model, viewport } = draw
  const span = Math.max(.001, viewport.endSec - viewport.startSec)
  const beatSec = model.beats.length > 1 ? model.beats[1]!.time - model.beats[0]!.time : 0
  const beats = beatSec > 0 && beatSec / span * width > 10
  if (beats) for (const beat of model.beats) {
    if (beat.isDownbeat || beat.time < viewport.startSec || beat.time > viewport.endSec) continue
    ctx.fillStyle = 'rgba(255, 255, 255, .02)'
    ctx.fillRect(Math.round(timeToX(beat.time, width, viewport)), 0, 1, height)
  }
  for (const bar of model.bars) {
    if (bar.start < viewport.startSec || bar.start > viewport.endSec) continue
    ctx.fillStyle = bar.barNumber % 4 === 1 ? 'rgba(255, 255, 255, .067)' : 'rgba(255, 255, 255, .031)'
    ctx.fillRect(Math.round(timeToX(bar.start, width, viewport)), 0, 1, height)
  }
}

/** Where a curve's maximum and minimum sit, from the top and bottom of its row. */
const LINE_INSET = { top: 7, bottom: 5 }

function drawLineRow(draw: DrawContext, spec: Extract<TrackTimelineCanvasSpec, { kind: 'line' }>) {
  const { ctx, width, height, viewport } = draw
  drawBackground(draw)
  drawBarGrid(draw)
  ctx.save()
  ctx.strokeStyle = 'rgba(255, 255, 255, .08)'
  ctx.setLineDash([3, 4])
  ctx.beginPath()
  ctx.moveTo(0, Math.round(height / 2) + .5)
  ctx.lineTo(width, Math.round(height / 2) + .5)
  ctx.stroke()
  ctx.restore()
  const points = pointsInViewport(spec.points, viewport)
  if (!points.length) {
    drawCenteredMessage(draw, 'No curve points')
    return
  }
  const range = valueRange(points)
  const trace = () => points.forEach((point, index) => {
    const x = timeToX(point.time, width, viewport)
    const y = valueToY(point.value, range, LINE_INSET.top, height - LINE_INSET.bottom)
    if (index === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  })

  ctx.beginPath()
  trace()
  ctx.lineTo(timeToX(points[points.length - 1]!.time, width, viewport), height - 2)
  ctx.lineTo(timeToX(points[0]!.time, width, viewport), height - 2)
  ctx.closePath()
  ctx.fillStyle = rgba(spec.color, 0.1)
  ctx.fill()

  ctx.beginPath()
  trace()
  ctx.strokeStyle = spec.color
  ctx.lineWidth = 1.25
  ctx.stroke()
  drawRangeLabels(draw, range)
  const rangePoints = calculateExtrema(points)
  addPointHit(draw, rangePoints.min, `Minimum · ${spec.curveName}`)
  addPointHit(draw, rangePoints.max, `Maximum · ${spec.curveName}`)
}

/** Frequency band: a column per pixel, standing on the row's floor. Its height is the band's level, measured from zero. */
function drawHeatRow(draw: DrawContext, spec: Extract<TrackTimelineCanvasSpec, { kind: 'heat' }>) {
  const { ctx, width, height, viewport } = draw
  drawBackground(draw)
  drawBarGrid(draw)
  const points = pointsInViewport(spec.points, viewport)
  if (!points.length) {
    drawCenteredMessage(draw, 'No heat-map points')
    return
  }
  columnPeaks(points, width, viewport).forEach((value, x) => {
    if (value === null) return
    const level = clamp(value, 0, 1)
    const barHeight = level * (height - 6)
    ctx.fillStyle = rgba(spec.color, 0.16 + level * 0.7)
    ctx.fillRect(x, height - 3 - barHeight, 1, barHeight)
  })
  const rangePoints = calculateExtrema(points)
  addPointHit(draw, rangePoints.min, `Minimum · ${spec.metric}`)
  addPointHit(draw, rangePoints.max, `Maximum · ${spec.metric}`)
}

/** Semantic moments are tags that start at their time; the Timeline group's events take one of its marker shapes. */
function drawEventRow(draw: DrawContext, spec: Extract<TrackTimelineCanvasSpec, { kind: 'events' }>) {
  const { ctx, width, height, fonts, hits, viewport, model } = draw
  const describe = (item: TrackTimelineEvent) => `${item.label}\n${formatTime(item.time)}${item.duration ? ` · duration ${item.duration.toFixed(3)}s` : ''}${item.confidence !== null ? `\nConfidence: ${formatTrackTimelineValue(item.confidence)}` : ''}${item.value !== null && item.value !== undefined ? `\nValue: ${formatTrackTimelineValue(item.value)}` : ''}`

  if (spec.marker === 'event') {
    ctx.fillStyle = '#24262b'
    ctx.fillRect(0, 0, width, height)
    ctx.fillStyle = 'rgba(255, 255, 255, .025)'
    for (const bar of model.bars) {
      if (bar.barNumber % 4 === 1 && bar.start >= viewport.startSec && bar.start <= viewport.endSec) ctx.fillRect(Math.round(timeToX(bar.start, width, viewport)), 0, 1, height)
    }
    drawTimelineMarkers(ctx, {
      width, height, events: spec.events, eventType: spec.eventType, viewport,
      durationSec: model.durationSec, sections: model.sections, family: fonts.data,
    }).forEach(({ x1, x2, y1, y2, event }) => hits.push({ x1, x2, y1, y2, text: describe(event) }))
    return
  }

  drawBackground(draw)
  drawBarGrid(draw)
  const visible = spec.events.filter(item => item.time >= viewport.startSec && item.time <= viewport.endSec)
  const labelled = visible.length <= 45
  const top = Math.round((height - TAG_HEIGHT) / 2)
  let edge = -Infinity
  visible.forEach(item => {
    const x = Math.floor(timeToX(item.time, width, viewport))
    const color = momentColor(item, model.sections)
    const tag = tagWidth(ctx, item.label, fonts.data)
    const left = clamp(x, 0, Math.max(0, width - tag - 2))
    if (labelled && left >= edge + 3) {
      drawMomentTag(ctx, { left, top, width: tag, color, label: item.label, family: fonts.data })
      edge = left + tag
      hits.push({ x1: left, x2: left + tag, y1: 0, y2: height, text: describe(item) })
    } else {
      drawStem(ctx, x, height - 1, color)
      hits.push({ x1: x - 5, x2: x + 6, y1: 0, y2: height, text: describe(item) })
    }
  })
}

/** Extremum markers: the row's minimum and maximum in view, each a labelled stem on the baseline. */
function drawExtremaRow(draw: DrawContext, spec: Extract<TrackTimelineCanvasSpec, { kind: 'extrema' }>) {
  const { ctx, width, height, fonts, hits, viewport } = draw
  drawBackground(draw)
  drawBarGrid(draw)
  const points = pointsInViewport(spec.points, viewport)
  if (!points.length) return
  const { min, max } = calculateExtrema(points)
  let labelRight = -100

  ;[{ point: min, name: 'Min', color: TTV.curve }, { point: max, name: 'Max', color: TTV.extremum }]
    .sort((a, b) => a.point.time - b.point.time)
    .forEach(({ point, name, color }) => {
      const x = Math.floor(timeToX(point.time, width, viewport))
      const text = `${name} ${formatTrackTimelineValue(point.value)}`
      ctx.font = `500 11px ${fonts.data}`
      const textWidth = ctx.measureText(text).width
      // Beside the stem; on its other side at the right edge. A label that would run into the previous one is left to the tooltip.
      const left = x + 12 + textWidth <= width ? x + 12 : x - 8 - textWidth
      drawMarker(ctx, { x, top: 4, bottom: height - 4, color, head: 'dot', family: fonts.data })
      if (left > labelRight + 8) {
        ctx.fillStyle = TTV.label
        ctx.textBaseline = 'middle'
        ctx.textAlign = 'left'
        ctx.fillText(text, left, height / 2 + 0.5)
        ctx.textBaseline = 'alphabetic'
        labelRight = left + textWidth
      }
      hits.push({
        x1: x - 7,
        x2: x + 7 + textWidth,
        y1: 0,
        y2: height,
        text: `${name} · ${formatTrackTimelineValue(point.value)}\n${formatTime(point.time)}`,
      })
    })
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  const r = Math.min(radius, width / 2, height / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + width, y, x + width, y + height, r)
  ctx.arcTo(x + width, y + height, x, y + height, r)
  ctx.arcTo(x, y + height, x, y, r)
  ctx.arcTo(x, y, x + width, y, r)
  ctx.closePath()
}

/** The strongest value under each pixel column. A point covers the columns halfway to its neighbours, so no gaps open when zoomed in. */
function columnPeaks(points: TrackTimelinePoint[], width: number, viewport: TrackTimelineViewport) {
  const columns = Array.from({ length: Math.max(1, Math.floor(width)) }, () => null as number | null)
  const span = Math.max(viewport.endSec - viewport.startSec, 0.001)
  points.forEach((point, index) => {
    const previous = points[index - 1]?.time ?? point.time
    const next = points[index + 1]?.time ?? point.time
    const first = Math.max(0, Math.floor(((previous + point.time) / 2 - viewport.startSec) / span * columns.length))
    const end = Math.ceil(((point.time + next) / 2 - viewport.startSec) / span * columns.length)
    for (let x = first; x < Math.min(columns.length, Math.max(end, first + 1)); x += 1) {
      columns[x] = Math.max(columns[x] ?? 0, point.value)
    }
  })
  return columns
}

function valueRange(points: TrackTimelinePoint[]) {
  const values = points.map(point => point.value).filter(Number.isFinite)
  let min = Math.min(...values)
  let max = Math.max(...values)
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { min: 0, max: 1 }
  if (min === max) {
    const padding = Math.abs(min || 1) * 0.1
    min -= padding
    max += padding
  }
  return { min, max }
}

function calculateExtrema(points: TrackTimelinePoint[]) {
  let min = points[0]!
  let max = points[0]!
  points.forEach(point => {
    if (point.value < min.value) min = point
    if (point.value > max.value) max = point
  })
  return { min, max }
}

function valueToY(value: number, range: { min: number; max: number }, top: number, bottom: number): number {
  return bottom - normalizeValue(value, range) * (bottom - top)
}

function normalizeValue(value: number, range: { min: number; max: number }): number {
  return clamp((value - range.min) / Math.max(range.max - range.min, 1e-9), 0, 1)
}

/** The row's max (top-left) and min (bottom-left) values, small and quiet on a plate so they read over the plot. */
function drawRangeLabels(draw: DrawContext, range: { min: number; max: number }) {
  const { ctx, height, fonts } = draw
  ctx.font = `600 10px ${fonts.data}`
  ctx.textBaseline = 'middle'
  const drawLabel = (value: number, y: number) => {
    const text = formatTrackTimelineValue(value)
    roundedRect(ctx, 3, y - 7, ctx.measureText(text).width + 8, 14, 3)
    ctx.fillStyle = rgba(TTV.panel, 0.84)
    ctx.fill()
    ctx.fillStyle = TTV.label
    ctx.fillText(text, 7, y + 0.5)
  }
  drawLabel(range.max, 13)
  drawLabel(range.min, height - 13)
  ctx.textBaseline = 'alphabetic'
}

function addPointHit(draw: DrawContext, point: TrackTimelinePoint, label: string) {
  const x = timeToX(point.time, draw.width, draw.viewport)
  draw.hits.push({
    x1: x - 7,
    x2: x + 7,
    y1: 0,
    y2: draw.height,
    text: `${label}\n${formatTime(point.time)} · ${formatTrackTimelineValue(point.value)}`,
  })
}

function drawCenteredMessage(draw: DrawContext, message: string) {
  const { ctx, width, height, fonts } = draw
  ctx.fillStyle = rgba(TTV.muted, 0.82)
  ctx.font = `11px ${fonts.data}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(message, width / 2, height / 2)
  ctx.textAlign = 'start'
  ctx.textBaseline = 'alphabetic'
}

export function formatTime(seconds: number, milliseconds = true): string {
  const safe = Math.max(0, finite(seconds))
  const minutes = Math.floor(safe / 60)
  const wholeSeconds = Math.floor(safe % 60)
  const ms = Math.round((safe - Math.floor(safe)) * 1000)
  return `${String(minutes).padStart(2, '0')}:${String(wholeSeconds).padStart(2, '0')}${milliseconds ? `.${String(ms).padStart(3, '0')}` : ''}`
}

/** One line naming a selected item and when it happens, for the status bar. */
export function formatSelection(label: string, startSec: number, endSec: number): string {
  return `${label} · ${formatTime(startSec)}${endSec > startSec ? ` — ${formatTime(endSec)}` : ''}`
}

export function formatTrackTimelineValue(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'n/a'
  if (Math.abs(value) >= 100) return value.toFixed(1)
  if (Math.abs(value) >= 10) return value.toFixed(2)
  if (Math.abs(value) >= 1) return value.toFixed(3)
  return value.toFixed(4).replace(/0+$/, '').replace(/\.$/, '')
}
