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

/** Motif ids carry their lane in the first letter: B low tonal, D percussive, T tonal, M recurring passage, Q ordered. */
export function motifColor(id: string | null | undefined): string {
  switch (id?.charAt(0)) {
    case 'B': return TTV.low
    case 'D': return TTV.percussive
    case 'T': return TTV.tonal
    case 'M': return TTV.passage
    case 'Q': return TTV.ordered
    default: return TTV.rest
  }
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
export function drawChip(ctx: CanvasRenderingContext2D, { x, y, width, height, color, label, alpha = 1, family }: Box & { color: string; label: string }) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  rounded(ctx, x + .5, y, Math.max(1, width - 1), height, 3)
  ctx.fill()
  ctx.font = `700 12px ${family}`
  if (label && ctx.measureText(label).width <= width - 6) {
    ctx.fillStyle = TTV.ink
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

export const MOMENT_CHIP_HEIGHT = 24
export function momentChipWidth(ctx: CanvasRenderingContext2D, label: string, family: string): number {
  ctx.font = `700 12px ${family}`
  return ctx.measureText(label).width + 32
}

/** A moment: a chip with a diamond and name, standing on a short stem over the row's baseline. */
export function drawMomentChip(ctx: CanvasRenderingContext2D, { x, chipX, width, baseline, color, label, family }: {
  x: number; chipX: number; width: number; baseline: number; color: string; label: string; family: string
}) {
  const y = baseline - 9 - MOMENT_CHIP_HEIGHT
  ctx.save()
  rounded(ctx, chipX + .5, y + .5, width - 1, MOMENT_CHIP_HEIGHT - 1, 3)
  ctx.fillStyle = TTV.chip
  ctx.fill()
  ctx.strokeStyle = TTV.borderStrong
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.clip()
  ctx.fillStyle = color
  ctx.globalAlpha = .65
  ctx.fillRect(chipX, y + MOMENT_CHIP_HEIGHT - 1, width, 1)
  ctx.globalAlpha = 1
  const cy = y + MOMENT_CHIP_HEIGHT / 2
  ctx.beginPath()
  ctx.moveTo(chipX + 12, cy - 4); ctx.lineTo(chipX + 16, cy); ctx.lineTo(chipX + 12, cy + 4); ctx.lineTo(chipX + 8, cy)
  ctx.fill()
  ctx.font = `700 12px ${family}`
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.fillText(label, chipX + 22, cy + .5)
  ctx.restore()
  drawStem(ctx, x, baseline, color)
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
export function drawPhrase(ctx: CanvasRenderingContext2D, { x, y, width, height, label, detail, segments, alpha = 1, family }: Box & { label: string; detail: string; segments: number }) {
  const w = Math.max(2, width - 2)
  ctx.save()
  ctx.globalAlpha = alpha
  rounded(ctx, x + 1.5, y + .5, w - 1, height - 1, 3)
  ctx.fillStyle = TTV.chip
  ctx.fill()
  ctx.strokeStyle = TTV.borderStrong
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.clip()
  ctx.textBaseline = 'middle'
  const textY = y + (height - 6) / 2 + .5
  ctx.font = `500 11px ${family}`
  const detailWidth = ctx.measureText(detail).width
  ctx.font = `700 12px ${family}`
  const labelWidth = ctx.measureText(label).width
  if (w > labelWidth + 8) {
    ctx.fillStyle = TTV.text
    ctx.textAlign = 'center'
    ctx.fillText(label, x + 1 + w / 2, textY)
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
  ctx.fillStyle = TTV.segment
  if (segment >= 1) for (let i = 0; i < count; i += 1) ctx.fillRect(x + 5 + i * (segment + gap), y + height - 6, segment, 3)
  else ctx.fillRect(x + 5, y + height - 6, Math.max(0, inner), 3)
  ctx.restore()
}

/** The framed plot behind curves and frequency bars: a rounded panel, upright grid lines and a dashed midline. */
export function drawPlotFrame(ctx: CanvasRenderingContext2D, width: number, height: number, gridXs: readonly number[], midline = true) {
  ctx.save()
  rounded(ctx, .5, 3.5, width - 1, height - 7, 4)
  ctx.fillStyle = TTV.panel
  ctx.fill()
  ctx.strokeStyle = TTV.border
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.beginPath()
  for (const x of gridXs) {
    if (x < 2 || x > width - 2) continue
    ctx.moveTo(Math.floor(x) + .5, 4)
    ctx.lineTo(Math.floor(x) + .5, height - 4)
  }
  ctx.stroke()
  if (midline) {
    ctx.setLineDash([5, 6])
    ctx.beginPath()
    ctx.moveTo(1, Math.round(height / 2) + .5)
    ctx.lineTo(width - 1, Math.round(height / 2) + .5)
    ctx.stroke()
  }
  ctx.restore()
}

/** How many bars apart the ruler and grid lines sit so that their labels stay readable. */
export function barStep(pixelsPerBar: number): number {
  return [1, 2, 4, 8, 16, 32, 64, 128].find(step => step * pixelsPerBar >= 72) ?? 256
}
