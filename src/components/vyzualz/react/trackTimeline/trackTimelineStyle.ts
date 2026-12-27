/**
 * The Track Timeline's component styles, taken from the "Track Timeline UI" component reference sheet. The DOM side of the
 * same palette lives in trackTimeline.css (--ttv-*); these are the values and shapes the canvases draw with.
 */
export const TTV = {
  panel: '#14181c',
  raised: '#1b1f23',
  chip: '#20262b',
  border: '#2b3036',
  borderStrong: '#343d43',
  text: '#e6e9ec',
  label: '#b6bdc4',
  muted: '#848d96',
  ink: '#14181c',
  /** Motif and arrangement lanes. */
  low: '#c5a55e',
  percussive: '#7e92c0',
  tonal: '#629fbf',
  passage: '#9e80c9',
  ordered: '#a18bd7',
  change: '#68b6a8',
  rest: '#77828d',
  /** A sound that matched no family. */
  unmatched: '#353e45',
  unmatchedText: '#c5cdd3',
  /** Markers and curves. */
  red: '#d96070',
  gold: '#d8ba78',
  impact: '#d98374',
  event: '#a18bd7',
  extremum: '#d983a7',
  curve: '#6fb6cf',
  segment: '#8295a1',
  /** The waveform's low, mid and high bands. */
  waveLow: '#a89692',
  waveMid: '#62a0ae',
  waveHigh: '#7896b4',
} as const

/** One colour per motif family, so repeats of a family read as the same thing wherever they appear. */
const FAMILY_COLORS = [TTV.low, TTV.passage, TTV.tonal, TTV.change, TTV.red, TTV.percussive, '#b38c76', '#98a76f'] as const
export function motifColor(id: string | null | undefined): string {
  if (!id) return TTV.rest
  let hash = 0
  for (let index = 0; index < id.length; index++) hash = (hash * 31 + id.charCodeAt(index)) >>> 0
  return FAMILY_COLORS[hash % FAMILY_COLORS.length]!
}

export type MarkerHead = 'diamond' | 'triangle' | 'dot'

function rounded(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2))
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + width, y, x + width, y + height, r)
  ctx.arcTo(x + width, y + height, x, y + height, r)
  ctx.arcTo(x, y + height, x, y, r)
  ctx.arcTo(x, y, x + width, y, r)
  ctx.closePath()
}

export function fitLabel(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (maxWidth <= 0) return ''
  if (ctx.measureText(text).width <= maxWidth) return text
  let clipped = text
  while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) clipped = clipped.slice(0, -1)
  return ctx.measureText(`${clipped}…`).width <= maxWidth ? `${clipped}…` : ''
}

interface Box { x: number; y: number; width: number; height: number; alpha?: number; family: string }

/** A solid motif chip: the lane's colour with the id centred in dark ink. */
export function drawChip(ctx: CanvasRenderingContext2D, { x, y, width, height, color, label, alpha = 1, family, ink = TTV.ink }: Box & { color: string; label: string; ink?: string }) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  rounded(ctx, x + .5, y, Math.max(1, width - 1), height, 3)
  ctx.fill()
  ctx.font = `700 11px ${family}`
  if (label && ctx.measureText(label).width <= width - 6) {
    ctx.fillStyle = ink
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, x + width / 2, y + height / 2 + .5)
  }
  ctx.restore()
}

/** A tinted region with a coloured left edge; `band` adds the heavier bottom rule used by sections, roles and rests. */
export function drawBlock(ctx: CanvasRenderingContext2D, { x, y, width, height, color, label, band = false, alpha = 1, family }: Box & { color: string; label: string; band?: boolean }) {
  const w = Math.max(2, width - 1)
  ctx.save()
  rounded(ctx, x + .5, y + .5, w - 1, height - 1, 3)
  ctx.globalAlpha = alpha * .17
  ctx.fillStyle = color
  ctx.fill()
  ctx.globalAlpha = alpha * .34
  ctx.strokeStyle = color
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.clip()
  ctx.globalAlpha = alpha
  ctx.fillRect(x + .5, y, 2, height)
  if (band) {
    ctx.globalAlpha = alpha * .62
    ctx.fillRect(x + .5, y + height - 3, w, 3)
  }
  ctx.globalAlpha = alpha
  if (w > 26) {
    ctx.font = `700 12px ${family}`
    ctx.fillStyle = band ? TTV.text : color
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    ctx.fillText(fitLabel(ctx, label, w - 16), Math.max(x, 0) + 10, y + (height - (band ? 3 : 0)) / 2 + .5)
  }
  ctx.restore()
}

/** A small tinted block for packed lanes, where several motifs sound at once. Its name is drawn only when it fits. */
export function drawPackedBlock(ctx: CanvasRenderingContext2D, { x, y, width, height, color, label, alpha = 1, family }: Box & { color: string; label: string }) {
  const w = Math.max(1, width - 1)
  ctx.save()
  rounded(ctx, x + .5, y + .5, w, height - 1, 2)
  ctx.globalAlpha = alpha * .17
  ctx.fillStyle = color
  ctx.fill()
  ctx.globalAlpha = alpha * .4
  ctx.strokeStyle = color
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  ctx.fillRect(x + .5, y + 1, Math.min(2, w), height - 2)
  ctx.font = `700 11px ${family}`
  if (label && ctx.measureText(label).width <= w - 8) {
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    ctx.fillText(label, x + 6, y + height / 2 + .5)
  }
  ctx.restore()
}

/** A vertical stem with a head at its top, and an optional quiet label beside it. */
export function drawMarker(ctx: CanvasRenderingContext2D, { x, top, bottom, color, head, label, alpha = 1, family }: {
  x: number; top: number; bottom: number; color: string; head: MarkerHead; label?: string; alpha?: number; family: string
}) {
  ctx.save()
  ctx.globalAlpha = alpha * .65
  ctx.fillStyle = color
  ctx.fillRect(x, top, 1, bottom - top)
  ctx.globalAlpha = alpha
  const cx = x + .5, cy = top + 7
  ctx.beginPath()
  if (head === 'dot') ctx.arc(cx, cy, 4, 0, Math.PI * 2)
  else if (head === 'triangle') { ctx.moveTo(cx - 5, top); ctx.lineTo(cx + 5, top); ctx.lineTo(cx, top + 8) }
  else { ctx.moveTo(cx, cy - 5); ctx.lineTo(cx + 5, cy); ctx.lineTo(cx, cy + 5); ctx.lineTo(cx - 5, cy) }
  ctx.closePath()
  ctx.fill()
  if (label) {
    ctx.font = `500 12px ${family}`
    ctx.fillStyle = TTV.label
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    ctx.fillText(label, x + 12, (top + bottom) / 2 + .5)
  }
  ctx.restore()
}

/** The short stem and dot that pins a moment to its time. */
export function drawStem(ctx: CanvasRenderingContext2D, x: number, baseline: number, color: string) {
  ctx.save()
  ctx.fillStyle = color
  ctx.fillRect(x, baseline - 8, 1, 8)
  ctx.beginPath()
  ctx.arc(x + .5, baseline - 1.5, 2.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/** A phrase: its number in the middle, its length at the right, and one segment per bar along the bottom. */
export function drawPhrase(ctx: CanvasRenderingContext2D, { x, y, width, height, label, detail, segments, derived = false, alpha = 1, family }: Box & { label: string; detail: string; segments: number; derived?: boolean }) {
  const w = Math.max(2, width - 2)
  ctx.save()
  ctx.globalAlpha = alpha
  rounded(ctx, x + 1.5, y + .5, w - 1, height - 1, 3)
  ctx.fillStyle = derived ? TTV.raised : TTV.chip
  ctx.fill()
  ctx.strokeStyle = TTV.borderStrong
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.clip()
  ctx.textBaseline = 'middle'
  const name = derived && w > 105 ? `${label} · GRID` : label
  const textY = y + (height - 6) / 2 + .5
  ctx.font = `500 11px ${family}`
  const detailWidth = ctx.measureText(detail).width
  ctx.font = `700 12px ${family}`
  const labelWidth = ctx.measureText(name).width
  if (w > labelWidth + 8) {
    ctx.fillStyle = derived ? TTV.label : TTV.text
    ctx.textAlign = 'center'
    ctx.fillText(name, x + 1 + w / 2, textY)
  }
  if (w / 2 > labelWidth / 2 + detailWidth + 16) {
    ctx.font = `500 11px ${family}`
    ctx.fillStyle = TTV.muted
    ctx.textAlign = 'right'
    ctx.fillText(detail, x + w - 8, textY)
  }
  const count = Math.max(1, Math.min(32, Math.round(segments)))
  const gap = 2, inner = w - 8
  const segment = (inner - gap * (count - 1)) / count
  ctx.fillStyle = derived ? '#566773' : TTV.segment
  if (segment >= 1) for (let i = 0; i < count; i += 1) ctx.fillRect(x + 5 + i * (segment + gap), y + height - 6, segment, 3)
  else ctx.fillRect(x + 5, y + height - 6, Math.max(0, inner), 3)
  ctx.restore()
}

/** How many bars apart the ruler and grid lines sit so that their labels stay readable. */
export function barStep(pixelsPerBar: number): number {
  return [1, 2, 4, 8, 16, 32, 64, 128].find(step => step * pixelsPerBar >= 72) ?? 256
}

/** A STAGELESS section: its name centred in the section colour over a bar spanning it. */
export function drawSectionBar(ctx: CanvasRenderingContext2D, { x, y, width, height, color, label, alpha = 1, family }: Box & { color: string; label: string }) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  if (width > 19) {
    ctx.font = `700 10px ${family}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(fitLabel(ctx, label.toUpperCase(), width - 6), x + width / 2, y + height - 16)
  }
  rounded(ctx, x + Math.min(2, width / 4), y + height - 8, Math.max(1, width - 4), 5, 1.5)
  ctx.fill()
  ctx.restore()
}

/** A Rekordbox PSSI phrase: a flat card in a faint tint of its section colour, with the colour as a bottom stripe. */
export function drawPssiCard(ctx: CanvasRenderingContext2D, { x, y, width, height, color, label, detail, alpha = 1, family }: Box & { color: string; label: string; detail: string }) {
  const left = x + Math.min(1.5, width * .15), cardWidth = Math.max(1, width - Math.min(3, width * .3))
  ctx.save()
  rounded(ctx, left, y, cardWidth, height, 3)
  ctx.fillStyle = TTV.raised
  ctx.globalAlpha = alpha
  ctx.fill()
  ctx.clip()
  ctx.fillStyle = color
  ctx.globalAlpha = alpha * .1
  ctx.fillRect(left, y, cardWidth, height)
  ctx.globalAlpha = alpha
  ctx.fillRect(left, y + height - 4, cardWidth, 4)
  if (cardWidth >= 25) {
    const pad = Math.min(7, Math.max(3, cardWidth * .08))
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.font = `700 12px ${family}`
    ctx.fillText(fitLabel(ctx, label.toUpperCase(), cardWidth - 2 * pad), left + pad, y + 12)
    ctx.font = `500 10px ${family}`
    ctx.fillStyle = TTV.label
    ctx.fillText(fitLabel(ctx, detail, cardWidth - 2 * pad), left + pad, y + 29)
  }
  ctx.restore()
}

export const FILL_FLAG = { width: 42, height: 19, color: '#917c55' } as const

/** A PSSI fill: a "FILL" flag whose tail points at the moment the fill starts. Returns the flag's left edge. */
export function drawFillFlag(ctx: CanvasRenderingContext2D, x: number, laneWidth: number, laneHeight: number, family: string): number {
  const { width, height, color } = FILL_FLAG
  const left = Math.max(0, Math.min(x, laneWidth - width)), top = laneHeight - height - 9
  ctx.save()
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(left, top)
  ctx.lineTo(left + width, top)
  ctx.lineTo(left + width, top + height)
  ctx.lineTo(Math.min(left + width, x + 8), top + height)
  ctx.lineTo(x, laneHeight - 2)
  ctx.lineTo(left, top + height)
  ctx.closePath()
  ctx.fill()
  ctx.font = `600 11px ${family}`
  ctx.fillStyle = TTV.ink
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('FILL', left + width / 2, top + height / 2 + .5)
  ctx.restore()
  return left
}

export const TAG_HEIGHT = 19

export function tagWidth(ctx: CanvasRenderingContext2D, text: string, family: string, extra = 18): number {
  ctx.font = `700 10px ${family}`
  return Math.min(155, ctx.measureText(text).width + extra)
}

function tagBody(ctx: CanvasRenderingContext2D, left: number, top: number, width: number, color: string) {
  rounded(ctx, left + .5, top + .5, Math.max(1, width - 1), TAG_HEIGHT - 1, 2)
  ctx.fillStyle = TTV.chip
  ctx.fill()
  ctx.strokeStyle = color
  ctx.lineWidth = 1
  const alpha = ctx.globalAlpha
  ctx.globalAlpha = alpha * .42
  ctx.stroke()
  ctx.globalAlpha = alpha
}

/** A cue point: a tinted tag with a stem and dot down to the lane's baseline. */
export function drawCueTag(ctx: CanvasRenderingContext2D, { x, left, top, width, laneHeight, color, label, family }: {
  x: number; left: number; top: number; width: number; laneHeight: number; color: string; label: string; family: string
}) {
  ctx.save()
  tagBody(ctx, left, top, width, color)
  ctx.fillStyle = color
  ctx.globalAlpha = .1
  ctx.fillRect(left, top, width, TAG_HEIGHT)
  ctx.globalAlpha = 1
  ctx.font = `700 10px ${family}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(fitLabel(ctx, label, width - 10), left + 6, top + TAG_HEIGHT / 2 + .5)
  drawCueStem(ctx, x, top + TAG_HEIGHT, laneHeight, color)
  ctx.restore()
}

export function drawCueStem(ctx: CanvasRenderingContext2D, x: number, top: number, laneHeight: number, color: string) {
  ctx.save()
  ctx.fillStyle = color
  ctx.fillRect(x, top, 1, Math.max(1, laneHeight - top - 2))
  ctx.beginPath()
  ctx.arc(x + .5, laneHeight - 3, 1.8, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/** A moment: a tag with a small diamond before its name. */
export function drawMomentTag(ctx: CanvasRenderingContext2D, { left, top, width, color, label, family }: {
  left: number; top: number; width: number; color: string; label: string; family: string
}) {
  ctx.save()
  tagBody(ctx, left, top, width, color)
  ctx.fillStyle = color
  const cy = top + TAG_HEIGHT / 2
  ctx.beginPath()
  ctx.moveTo(left + 6, cy - 3); ctx.lineTo(left + 9, cy); ctx.lineTo(left + 6, cy + 3); ctx.lineTo(left + 3, cy)
  ctx.fill()
  ctx.font = `700 10px ${family}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(fitLabel(ctx, label, width - 14), left + 12, cy + .5)
  ctx.restore()
}
