/**
 * The pure half of stage transitions (docs/preset-transitions.md): how long a transition lasts, and how each style draws one frame of the blend. The half that owns the
 * canvases and the timing is lib/stageTransitionController.ts.
 */
import type { PresetTransitionStyle } from './presetTransitions'

/** How many beats each style lasts at a trusted tempo. */
export const STAGE_TRANSITION_BEATS: Readonly<Record<PresetTransitionStyle, number>> = Object.freeze({ dissolve: 2, flash: 1, dip: 2, shockwave: 1, spectrumGate: 2, shardBreak: 1, kaleidoscope: 2, lightLeak: 2 })
/** With no trusted tempo a beat is taken to last as it does at this tempo (600 ms), so a one-beat style is about 600 ms. */
export const STAGE_TRANSITION_FALLBACK_BPM = 100
export const STAGE_TRANSITION_MIN_MS = 150
export const STAGE_TRANSITION_MAX_MS = 2500
/** A bright flash (and the light leak, which is a soft flash) is never shorter than this: a quick strobe is the one thing a transition must not become. */
export const STAGE_TRANSITION_FLASH_MIN_MS = 300

export interface TransitionTempo {
  /** The tempo from the music analysis (BPM, 0-1 confidence, where it came from). */
  bpm: number
  confidence: number
  source: 'offline_analysis' | 'live_analysis' | 'manual_override' | 'rekordbox' | null | undefined
  /** The audio is live input (no track): the analysis has to be trusted on its confidence alone. */
  liveInput: boolean
  /** The tempo of the loaded track, used when the analysis frame cannot be trusted and the audio is not live input. */
  trackBpm?: number | null
}

const validBpm = (bpm: unknown): bpm is number => typeof bpm === 'number' && Number.isFinite(bpm) && bpm >= 40 && bpm <= 220

/** The tempo to use, or null when none can be trusted: live analysis needs real confidence; a grid from a track, Rekordbox or the user is trusted much sooner. */
export function trustedTransitionBpm(tempo: TransitionTempo): number | null {
  const gridSource = tempo.source === 'rekordbox' || tempo.source === 'manual_override' || tempo.source === 'offline_analysis'
  if (validBpm(tempo.bpm)) {
    if (gridSource && (tempo.source !== 'offline_analysis' || tempo.confidence >= 0.3)) return tempo.bpm
    if (tempo.source === 'live_analysis' && tempo.confidence >= 0.6) return tempo.bpm
    if (!tempo.liveInput && tempo.source == null && tempo.confidence >= 0.6) return tempo.bpm
  }
  if (!tempo.liveInput && validBpm(tempo.trackBpm)) return tempo.trackBpm
  return null
}

export function resolveTransitionDurationMs(style: PresetTransitionStyle, tempo: TransitionTempo): number {
  const beats = STAGE_TRANSITION_BEATS[style]
  const bpm = trustedTransitionBpm(tempo) ?? STAGE_TRANSITION_FALLBACK_BPM
  const ms = (beats * 60_000) / bpm
  const floor = style === 'flash' || style === 'lightLeak' ? STAGE_TRANSITION_FLASH_MIN_MS : STAGE_TRANSITION_MIN_MS
  return Math.round(Math.min(STAGE_TRANSITION_MAX_MS, Math.max(floor, ms)))
}

export const easeInOut = (t: number): number => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x) }

/** The drawing surface a transition needs; a canvas 2D context satisfies it, and a test can record calls on a stand-in. */
export interface TransitionContext {
  save(): void
  restore(): void
  drawImage(image: CanvasImageSource, dx: number, dy: number, dw: number, dh: number): void
  fillRect(x: number, y: number, w: number, h: number): void
  beginPath(): void
  rect(x: number, y: number, w: number, h: number): void
  moveTo(x: number, y: number): void
  lineTo(x: number, y: number): void
  closePath(): void
  arc(x: number, y: number, radius: number, start: number, end: number): void
  clip(): void
  fill(): void
  stroke(): void
  translate(x: number, y: number): void
  scale(x: number, y: number): void
  rotate(angle: number): void
  globalAlpha: number
  globalCompositeOperation: string
  fillStyle: string | CanvasGradient | CanvasPattern
  strokeStyle: string | CanvasGradient | CanvasPattern
  lineWidth: number
}

/** What the music is doing, for the styles that draw from it. Both are 0-1. */
export interface TransitionAudio {
  /** The bass level now. */
  bass: number
  /** The spectrum from low to high pitch in TRANSITION_COLUMNS slices, taken when the blend starts. */
  columns: readonly number[]
}
export const TRANSITION_COLUMNS = 16
const NEUTRAL_AUDIO: TransitionAudio = { bass: 0.4, columns: Array.from({ length: TRANSITION_COLUMNS }, () => 0.5) }

const unit = (value: number): number => (Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0)

/** The music facts a transition draws from, taken from an audio analysis frame (any frame with a bass level and the raw spectrum). */
export function transitionAudioFromFrame(frame: { bands: { bass: number }; raw: { freqData: ArrayLike<number> | null } }): TransitionAudio {
  const data = frame.raw.freqData
  const columns: number[] = []
  for (let column = 0; column < TRANSITION_COLUMNS; column += 1) {
    if (!data || data.length < TRANSITION_COLUMNS) { columns.push(0.5); continue }
    // Music sits low in the spectrum, so the slices widen toward the top instead of splitting the bins evenly.
    const from = Math.floor(data.length * 0.6 * (column / TRANSITION_COLUMNS) ** 2)
    const to = Math.max(from + 1, Math.floor(data.length * 0.6 * ((column + 1) / TRANSITION_COLUMNS) ** 2))
    let sum = 0
    for (let bin = from; bin < to; bin += 1) sum += data[bin] ?? 0
    columns.push(unit(sum / (to - from) / 255))
  }
  return { bass: unit(frame.bands.bass), columns }
}

const FLASH_PEAK_ALPHA = 0.85
const FLASH_RISE = 0.25
/** The light leak is a soft glow: it never gets near full white. */
const LEAK_PEAK_ALPHA = 0.6

/** A repeatable number from 0 to 1 for a shape and a seed, so a shard or a column behaves the same every time. */
function noise(a: number, b: number): number {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return x - Math.floor(x)
}

/** The picture the shard, gate and leak styles show behind what they draw. */
const place = (ctx: TransitionContext, image: CanvasImageSource, width: number, height: number): void => { ctx.drawImage(image, 0, 0, width, height) }

function drawShockwave(ctx: TransitionContext, p: number, from: CanvasImageSource, to: CanvasImageSource, width: number, height: number, audio: TransitionAudio): void {
  const e = easeInOut(p)
  const cx = width / 2
  const cy = height / 2
  const ring = Math.min(width, height) * (0.02 + 0.05 * audio.bass)
  const radius = e * (Math.hypot(cx, cy) + ring * 3)
  place(ctx, from, width, height)
  // The bent band just outside the ring: the old picture, magnified a little, as a lens would show it.
  ctx.save()
  ctx.beginPath(); ctx.arc(cx, cy, radius + ring * 2, 0, Math.PI * 2); ctx.clip()
  ctx.translate(cx, cy); ctx.scale(1 + 0.05 + 0.05 * audio.bass, 1 + 0.05 + 0.05 * audio.bass); ctx.translate(-cx, -cy)
  place(ctx, from, width, height)
  ctx.restore()
  // Inside the ring: the new picture.
  ctx.save()
  ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.clip()
  place(ctx, to, width, height)
  ctx.restore()
  // The ring itself, fading as it leaves the screen.
  const fade = 1 - p ** 3
  ctx.save()
  ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.globalAlpha = 0.55 * fade; ctx.strokeStyle = '#bfefff'; ctx.lineWidth = Math.max(1, ring * 0.5); ctx.stroke()
  ctx.beginPath(); ctx.arc(cx, cy, radius + ring, 0, Math.PI * 2)
  ctx.globalAlpha = 0.22 * fade; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1, ring * 0.25); ctx.stroke()
  ctx.restore()
}

const GATE_SPAN = 0.45

function drawSpectrumGate(ctx: TransitionContext, p: number, from: CanvasImageSource, to: CanvasImageSource, width: number, height: number, audio: TransitionAudio): void {
  place(ctx, from, width, height)
  const count = TRANSITION_COLUMNS
  for (let column = 0; column < count; column += 1) {
    // Low columns open first, and a column with more energy in it opens a little sooner than its neighbours.
    const energy = unit(audio.columns[column] ?? 0.5)
    const delay = (1 - GATE_SPAN) * (column / (count - 1)) * (1 - 0.6 * energy)
    const open = easeInOut((p - delay) / GATE_SPAN)
    if (open <= 0) continue
    const left = Math.round((column * width) / count)
    const right = Math.round(((column + 1) * width) / count)
    const rise = Math.round(open * height)
    ctx.save()
    ctx.beginPath(); ctx.rect(left, height - rise, right - left, rise); ctx.clip()
    place(ctx, to, width, height)
    ctx.restore()
    if (open < 1) {
      // A soft cap on the rising edge, like the top of an equalizer bar.
      ctx.save()
      ctx.globalAlpha = 0.45 * (1 - open)
      ctx.fillStyle = '#9ff4ff'
      ctx.fillRect(left, height - rise - 2, right - left - 1, 3)
      ctx.restore()
    }
  }
}

const SHARD_COLUMNS = 7
const SHARD_ROWS = 4
const SHARD_CRACK = 0.12
const SHARD_DELAY_SPREAD = 0.4

function shardPoint(column: number, row: number): { x: number; y: number } {
  const edge = column === 0 || column === SHARD_COLUMNS || row === 0 || row === SHARD_ROWS
  const jitterX = edge ? 0 : (noise(column, row) - 0.5) * 0.6
  const jitterY = edge ? 0 : (noise(row + 17, column + 3) - 0.5) * 0.6
  return { x: (column + (column === 0 || column === SHARD_COLUMNS ? 0 : jitterX)) / SHARD_COLUMNS, y: (row + (row === 0 || row === SHARD_ROWS ? 0 : jitterY)) / SHARD_ROWS }
}

function drawShardBreak(ctx: TransitionContext, p: number, from: CanvasImageSource, to: CanvasImageSource, width: number, height: number): void {
  place(ctx, to, width, height)
  const reach = Math.hypot(0.5, 0.5)
  let index = 0
  for (let row = 0; row < SHARD_ROWS; row += 1) {
    for (let column = 0; column < SHARD_COLUMNS; column += 1) {
      const a = shardPoint(column, row), b = shardPoint(column + 1, row), c = shardPoint(column + 1, row + 1), d = shardPoint(column, row + 1)
      const flip = noise(column, row + 40) > 0.5
      const triangles = flip ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]
      for (const [t0, t1, t2] of triangles) {
        index += 1
        const mx = (t0.x + t1.x + t2.x) / 3, my = (t0.y + t1.y + t2.y) / 3
        const dx = mx - 0.5, dy = my - 0.5
        const delay = SHARD_CRACK + SHARD_DELAY_SPREAD * Math.min(1, Math.hypot(dx, dy) / reach) + 0.02 * noise(index, 5)
        const q = easeInOut((p - delay) / (1 - delay))
        if (q >= 1) continue
        const length = Math.hypot(dx, dy) || 1
        const cx = mx * width, cy = my * height
        const scale = 1 + q * 0.35
        ctx.save()
        ctx.translate(cx + (dx / length) * q * width * 0.12, cy + q * q * height * 0.8 + (dy / length) * q * height * 0.1)
        ctx.rotate((noise(index, 9) - 0.5) * q * 1.2)
        ctx.scale(scale, scale)
        ctx.translate(-cx, -cy)
        ctx.beginPath()
        ctx.moveTo(t0.x * width, t0.y * height); ctx.lineTo(t1.x * width, t1.y * height); ctx.lineTo(t2.x * width, t2.y * height); ctx.closePath()
        ctx.clip()
        ctx.globalAlpha = 1 - q * q
        place(ctx, from, width, height)
        // The crack lines show before the pieces move and fade as they leave.
        ctx.globalAlpha = 0.6 * Math.min(1, p / SHARD_CRACK) * (1 - q)
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5
        ctx.stroke()
        ctx.restore()
      }
    }
  }
}

/** How many mirror segments the pattern has: 2, 4, 8 then 16 as the picture folds toward its middle point (`depth` 0-1). */
function kaleidoscopeSegments(depth: number): number { return depth < 0.2 ? 2 : depth < 0.45 ? 4 : depth < 0.7 ? 8 : 16 }

function drawKaleidoscopeFold(ctx: TransitionContext, p: number, from: CanvasImageSource, to: CanvasImageSource, width: number, height: number): void {
  const folding = p < 0.5
  const image = folding ? from : to
  // 0 at the start and the end, 1 in the middle, where the pattern is tightest.
  const depth = 1 - Math.abs(p - 0.5) * 2
  place(ctx, image, width, height)
  const strength = Math.min(1, depth / 0.12)
  if (strength <= 0) return
  const segments = kaleidoscopeSegments(depth)
  const wedge = (Math.PI * 2) / segments
  const spin = Math.sin(p * Math.PI) * 0.7
  const radius = (Math.hypot(width, height) / 2) * 1.05
  for (let k = 0; k < segments; k += 1) {
    ctx.save()
    ctx.globalAlpha = strength
    ctx.translate(width / 2, height / 2)
    ctx.rotate(k * wedge)
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, radius, 0, wedge); ctx.closePath(); ctx.clip()
    // Every other segment is a mirror image, so neighbouring segments meet along their edge without a seam.
    if (k % 2 === 1) { ctx.rotate(wedge); ctx.scale(1, -1) }
    ctx.rotate(spin)
    ctx.drawImage(image, -width / 2, -height / 2, width, height)
    ctx.restore()
  }
}

function drawLightLeak(ctx: TransitionContext, p: number, from: CanvasImageSource, to: CanvasImageSource, width: number, height: number): void {
  const e = easeInOut(p)
  // The picture changes at the brightest point.
  place(ctx, p < 0.5 ? from : to, width, height)
  const glow = Math.sin(p * Math.PI) ** 1.5
  const x = (-0.2 + 1.4 * e) * width
  const y = height / 2
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = LEAK_PEAK_ALPHA * 0.5 * glow
  ctx.fillStyle = 'rgb(255, 150, 70)'
  ctx.fillRect(0, 0, width, height)
  // The warm bloom travelling across, built from stacked soft discs.
  ctx.fillStyle = 'rgb(255, 190, 110)'
  for (let layer = 0; layer < 5; layer += 1) {
    ctx.save()
    ctx.globalAlpha = LEAK_PEAK_ALPHA * 0.18 * glow
    ctx.translate(x, y); ctx.scale(2.2, 1)
    ctx.beginPath(); ctx.arc(0, 0, Math.max(width, height) * (0.12 + 0.07 * layer), 0, Math.PI * 2); ctx.fill()
    ctx.restore()
  }
  // The thin horizontal streak a film burn leaves, widest layer faintest.
  ctx.fillStyle = 'rgb(255, 225, 170)'
  for (const [layer, thickness] of [0.012, 0.03, 0.06, 0.1].entries()) {
    ctx.globalAlpha = LEAK_PEAK_ALPHA * (0.34 - layer * 0.06) * glow
    ctx.fillRect(0, y - (height * thickness) / 2, width, height * thickness)
  }
  ctx.restore()
}

/**
 * One frame of the blend at `progress` (0 = the old picture, 1 = the new one). `to` is null until the new picture has a frame: the old picture is held.
 * Every style ends on the new picture alone at progress 1. `audio` is what the music is doing; the styles that draw from it fall back to a neutral reading without it.
 */
export function drawTransitionFrame(
  ctx: TransitionContext,
  style: PresetTransitionStyle,
  progress: number,
  from: CanvasImageSource,
  to: CanvasImageSource | null,
  width: number,
  height: number,
  audio: TransitionAudio = NEUTRAL_AUDIO,
): void {
  const p = Math.min(1, Math.max(0, progress))
  ctx.save()
  ctx.globalAlpha = 1
  if (!to) {
    ctx.drawImage(from, 0, 0, width, height)
    ctx.restore()
    return
  }
  if (p >= 1) {
    ctx.drawImage(to, 0, 0, width, height)
    ctx.restore()
    return
  }
  const e = easeInOut(p)
  switch (style) {
    case 'dissolve': {
      ctx.drawImage(to, 0, 0, width, height)
      ctx.globalAlpha = 1 - e
      ctx.drawImage(from, 0, 0, width, height)
      break
    }
    case 'flash': {
      ctx.drawImage(p < FLASH_RISE ? from : to, 0, 0, width, height)
      const level = p < FLASH_RISE ? p / FLASH_RISE : (1 - (p - FLASH_RISE) / (1 - FLASH_RISE)) ** 2
      ctx.globalAlpha = FLASH_PEAK_ALPHA * level
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, width, height)
      break
    }
    case 'dip': {
      const first = p < 0.5
      ctx.drawImage(first ? from : to, 0, 0, width, height)
      ctx.globalAlpha = first ? easeInOut(p * 2) : 1 - easeInOut((p - 0.5) * 2)
      ctx.fillStyle = '#000000'
      ctx.fillRect(0, 0, width, height)
      break
    }
    case 'shockwave': drawShockwave(ctx, p, from, to, width, height, audio); break
    case 'spectrumGate': drawSpectrumGate(ctx, p, from, to, width, height, audio); break
    case 'shardBreak': drawShardBreak(ctx, p, from, to, width, height); break
    case 'kaleidoscope': drawKaleidoscopeFold(ctx, p, from, to, width, height); break
    case 'lightLeak': drawLightLeak(ctx, p, from, to, width, height); break
  }
  ctx.restore()
}
