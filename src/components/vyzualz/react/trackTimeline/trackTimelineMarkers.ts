import { resolveSectionColor } from '../../../../features/appearance/sectionColors'
import type { TrackTimelineEvent, TrackTimelineSection } from './trackTimelineModel'
import { MOMENT_COLORS } from './trackTimelineSources'
import { TTV, fitLabel } from './trackTimelineStyle'
import type { TrackTimelineViewport } from './trackTimelineViewport'

/**
 * The Timeline group's markers. Each event type belongs to one of seven shapes, so a row can be recognised without
 * reading its name. Every marker is placed from its event's own time.
 */
export type MarkerFamily = 'bounds' | 'tick' | 'block' | 'phrase' | 'section' | 'measure' | 'badge'

export function markerFamily(type: string): MarkerFamily {
  if (type === 'track_start' || type === 'track_end') return 'bounds'
  if (type === 'beat' || type === 'downbeat') return 'tick'
  if (type === 'bar_start' || /^\d+_bar_block_start$/.test(type)) return 'block'
  if (type === 'phrase_boundary') return 'phrase'
  if (type === 'section_start' || type === 'section_end') return 'section'
  if (['global_maximum', 'global_minimum', 'local_peak', 'top_bar', 'rgb_bin_peak'].includes(type)) return 'measure'
  return 'badge'
}

const ROW_HEIGHTS: Record<MarkerFamily, number> = { bounds: 36, tick: 28, block: 32, phrase: 36, section: 36, measure: 36, badge: 36 }
export function markerRowHeight(type: string): number {
  return ROW_HEIGHTS[markerFamily(type)]
}

const INK = '#202329'
const SLATE = '#a0aebb'
const PURPLE = '#aa94b9'
const BLUE = '#849faf'
const GOLD = '#b8a273'
const ROSE = '#c69193'
const GREEN = '#88aa9e'

type Glyph = '↑' | '↓' | '◆' | '#' | 'bolt'
const BADGES: Record<string, { color: string; glyph: Glyph; name: string }> = {
  global_maximum: { color: ROSE, glyph: '↑', name: 'MAX' },
  global_minimum: { color: BLUE, glyph: '↓', name: 'MIN' },
  local_peak: { color: GOLD, glyph: '◆', name: 'PEAK' },
  top_bar: { color: GOLD, glyph: '#', name: '' },
  rgb_bin_peak: { color: GOLD, glyph: '◆', name: 'PEAK' },
  build_start: { color: GOLD, glyph: 'bolt', name: 'BUILD' },
  pre_drop_start: { color: GOLD, glyph: 'bolt', name: 'PRE-DROP' },
  drop_impact: { color: ROSE, glyph: 'bolt', name: 'DROP' },
  major_impact: { color: ROSE, glyph: 'bolt', name: 'HIT' },
  breakdown_entry: { color: GREEN, glyph: 'bolt', name: 'BREAK' },
  energy_release: { color: GOLD, glyph: 'bolt', name: 'RELEASE' },
  fakeout_candidate: { color: PURPLE, glyph: 'bolt', name: 'FAKEOUT' },
  silence_or_stop: { color: BLUE, glyph: 'bolt', name: 'STOP' },
  selected_boundary: { color: BLUE, glyph: 'bolt', name: 'BOUNDARY' },
  boundary_candidate: { color: SLATE, glyph: 'bolt', name: 'CANDIDATE' },
  alternative_boundary: { color: SLATE, glyph: 'bolt', name: 'ALTERNATE' },
  ranked_boundary_alternative: { color: PURPLE, glyph: 'bolt', name: 'RANKED' },
}

/** The section named by an event such as "Build 2 starts" or "Intro 1 exit". */
export function eventSectionName(label: string): string {
  return label.replace(/ (starts|ends|entry|exit)$/i, '')
}

/** A section's colour is the one chosen for it in Settings. */
export function eventSectionColor(event: TrackTimelineEvent, sections: readonly TrackTimelineSection[]): string {
  const name = eventSectionName(event.label)
  const section = sections.find(item => item.label === name && (Math.abs(item.start - event.time) < .05 || Math.abs(item.end - event.time) < .05))
    ?? sections.find(item => item.label === name)
  return resolveSectionColor(section ?? { type: name, label: name })
}

export function momentColor(event: TrackTimelineEvent, sections: readonly TrackTimelineSection[]): string {
  if (event.type === 'section_entry' || event.type === 'section_exit') return eventSectionColor(event, sections)
  return MOMENT_COLORS[event.type] ?? TTV.muted
}

export interface MarkerHit { x1: number; x2: number; y1: number; y2: number; event: TrackTimelineEvent }

export function drawTimelineMarkers(ctx: CanvasRenderingContext2D, { width, height, events, eventType, viewport, durationSec, sections, family }: {
  width: number; height: number; events: readonly TrackTimelineEvent[]; eventType: string; viewport: TrackTimelineViewport
  durationSec: number; sections: readonly TrackTimelineSection[]; family: string
}): MarkerHit[] {
  const hits: MarkerHit[] = []
  const shape = markerFamily(eventType)
  const span = Math.max(.001, viewport.endSec - viewport.startSec)
  const x = (time: number) => (time - viewport.startSec) / span * width
  const inView = (event: TrackTimelineEvent) => event.time >= viewport.startSec - .00001 && event.time <= viewport.endSec + .00001
  const at = (event: TrackTimelineEvent) => Math.max(0, Math.min(width - 1, x(event.time)))
  const visible = events.filter(inView)
  const hit = (event: TrackTimelineEvent, x1: number, x2: number, y1 = 0, y2 = height) => hits.push({ x1: Math.max(0, x1), x2: Math.min(width, x2), y1, y2, event })
  const stem = (left: number, top: number, color: string) => { ctx.fillStyle = color; ctx.fillRect(Math.round(left), top, 1, Math.max(0, height - 3 - top)) }
  const write = (text: string, left: number, y: number, room: number, color: string, { align = 'left' as CanvasTextAlign, weight = 700, size = 11 } = {}) => {
    ctx.font = `${weight} ${size}px ${family}`
    const fitted = fitLabel(ctx, text, room)
    if (!fitted) return
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.textBaseline = 'middle'
    ctx.fillText(fitted, left, y)
    ctx.textAlign = 'left'
  }

  ctx.save()
  if (shape === 'bounds') {
    ctx.strokeStyle = '#61666e'
    ctx.setLineDash([2, 5])
    ctx.beginPath(); ctx.moveTo(0, height / 2); ctx.lineTo(width, height / 2); ctx.stroke()
    ctx.setLineDash([])
    for (const event of visible) {
      const tag = 64, left = event.type === 'track_end' ? Math.max(0, at(event) - tag + 1) : Math.min(at(event), Math.max(0, width - tag))
      const top = (height - 22) / 2
      ctx.fillStyle = SLATE
      ctx.fillRect(left, top, tag, 22)
      write(event.type === 'track_start' ? 'START' : 'END', left + tag / 2, height / 2 + .5, tag - 8, INK, { align: 'center', weight: 800 })
      hit(event, left, left + tag, top, top + 22)
    }
  } else if (shape === 'tick') {
    const major = eventType === 'downbeat'
    const gap = visible.length > 1 ? (x(visible[visible.length - 1]!.time) - x(visible[0]!.time)) / (visible.length - 1) : width
    const tick = Math.max(1, Math.min(major ? 3 : 2, gap * .58)), tall = major ? 20 : 11
    ctx.fillStyle = major ? '#aab4c0' : '#6c747f'
    for (const event of visible) {
      const centre = x(event.time)
      ctx.fillRect(Math.max(0, Math.min(width - tick, centre - tick / 2)), Math.round((height - tall) / 2), tick, tall)
      hit(event, centre - Math.max(2, tick / 2), centre + Math.max(2, tick / 2))
    }
  } else if (shape === 'block') {
    const size = eventType === 'bar_start' ? 1 : Number(eventType.split('_')[0])
    events.forEach((event, index) => {
      const end = events[index + 1]?.time ?? durationSec
      if (event.time >= viewport.endSec || end <= viewport.startSec) return
      const left = Math.max(0, x(event.time)), right = Math.min(width, x(end)), room = right - left
      if (room <= 0) return
      // The number in the event's name is its bar, or its place among blocks of this size.
      const order = Number(event.label.match(size === 1 ? /bar (\d+)/i : /block (\d+)/i)?.[1]) || index + 1
      const bar = size === 1 ? order : 1 + (order - 1) * size
      const strong = (bar - 1) % (size === 1 ? 8 : 32) === 0
      ctx.fillStyle = strong ? '#82919f' : '#333d46'
      ctx.fillRect(left + Math.min(1, room / 4), 4, Math.max(.5, room - Math.min(2, room / 2)), height - 8)
      if (room >= 18) write(String(bar), left + room / 2, height / 2 + .5, room - 4, strong ? INK : '#b6c0c9', { align: 'center', weight: 600 })
      hit(event, left, right, 4, height - 4)
    })
  } else if (shape === 'phrase' || shape === 'section') {
    const pointed = shape === 'phrase'
    visible.forEach((event, index) => {
      const color = pointed ? PURPLE : eventSectionColor(event, sections)
      const text = pointed ? `P${events.indexOf(event) + 1}` : eventSectionName(event.label).toUpperCase()
      ctx.font = `800 11px ${family}`
      const wanted = pointed ? 43 : Math.max(49, ctx.measureText(text).width + 18)
      const next = visible[index + 1] ? at(visible[index + 1]!) : width
      let left = at(event), flag = Math.max(5, Math.min(wanted, next - left - 2, width - left))
      if (width - left < 5) { left = Math.max(0, left - 5); flag = 5 }
      const top = 4, bottom = 26, point = Math.min(7, flag / 3)
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(left, top)
      if (pointed) {
        ctx.lineTo(left + flag - point, top)
        ctx.lineTo(left + flag, (top + bottom) / 2)
        ctx.lineTo(left + flag - point, bottom)
        ctx.lineTo(left, bottom)
      } else {
        ctx.lineTo(left + flag, top)
        ctx.lineTo(left + flag, bottom)
        ctx.lineTo(left + point, bottom)
        ctx.lineTo(left, bottom + 6)
      }
      ctx.closePath()
      ctx.fill()
      if (pointed) stem(left, bottom, color)
      if (flag >= 17) write(text, left + 5, (top + bottom) / 2 + .5, flag - (pointed ? point : 2) - 7, INK, { weight: 800 })
      hit(event, left, left + flag, top, height)
    })
  } else {
    const measured = shape === 'measure'
    const badge = BADGES[eventType]
    const iconWidth = 21, iconHeight = 22, top = 3
    visible.forEach((event, index) => {
      const sectionNamed = event.type === 'section_entry' || event.type === 'section_exit'
      const color = sectionNamed ? eventSectionColor(event, sections) : badge?.color ?? SLATE
      const name = sectionNamed ? eventSectionName(event.label).toUpperCase()
        : event.type === 'top_bar' ? (event.label.match(/#(\d+)/)?.[1] ?? '').padStart(2, '0')
          : badge?.name ?? 'EVENT'
      const centre = at(event)
      const next = visible[index + 1] ? at(visible[index + 1]!) : Infinity
      const previous = index ? at(visible[index - 1]!) : -Infinity
      const spacing = Math.min(next - centre, centre - previous)
      if (spacing < iconWidth) {
        // Crowded markers become small colour-coded pins, staggered in three heights, still at their own times.
        const pinTop = 3 + (index % 3) * 8, pin = Math.max(3, Math.min(8, spacing - 1))
        const left = Math.max(0, Math.min(width - pin, centre - pin / 2))
        stem(centre, pinTop + pin, color)
        ctx.fillStyle = color
        ctx.fillRect(left, pinTop, pin, pin)
        hit(event, left, left + pin, pinTop, height)
        return
      }
      const left = Math.max(0, Math.min(width - iconWidth, centre - iconWidth / 2))
      stem(centre, top + iconHeight, color)
      ctx.fillStyle = color
      ctx.fillRect(left, top, iconWidth, iconHeight)
      const glyph = badge?.glyph ?? 'bolt'
      if (glyph === 'bolt') {
        ctx.fillStyle = INK
        ctx.beginPath()
        ctx.moveTo(left + 12, top + 3); ctx.lineTo(left + 5, top + 12); ctx.lineTo(left + 10, top + 12)
        ctx.lineTo(left + 8, top + 19); ctx.lineTo(left + 16, top + 9); ctx.lineTo(left + 11, top + 9)
        ctx.closePath()
        ctx.fill()
      } else write(glyph, left + iconWidth / 2, top + iconHeight / 2 + .5, iconWidth - 3, INK, { align: 'center', weight: 800, size: 15 })
      // The name sits beside the icon when there is room before the next marker.
      ctx.font = `600 11px ${family}`
      const plate = Math.max(0, Math.min(ctx.measureText(name).width + 13, Math.min(width, next - iconWidth / 2 - 2) - (left + iconWidth)))
      if (plate > 18) {
        if (measured) { ctx.save(); ctx.globalAlpha = .16; ctx.fillStyle = color; ctx.fillRect(left + iconWidth, top, plate, iconHeight); ctx.restore() }
        write(name, left + iconWidth + 6, top + iconHeight / 2 + .5, plate - 8, color, { weight: 600 })
      }
      hit(event, left, left + iconWidth + (plate > 18 ? plate : 0), top, height)
    })
  }
  ctx.restore()
  return hits
}
