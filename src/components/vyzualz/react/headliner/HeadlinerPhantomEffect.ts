// PHANTOM: current-frame portrait slices and an elevated head repeat. No temporal history or feedback.
import { getHeadlinerBoolean, getHeadlinerNumber, getHeadlinerString, type HeadlinerParameterValues } from './HeadlinerEffectCatalog'
import { ReadSurface, WorkSurface, applyMask, clamp01, drawLive, hexToRgb, lerp, type HeadlinerEffectProcessor, type HeadlinerEffectRenderArgs } from './HeadlinerEffectKit'
import { HeadlinerFaceFilter, getHeadlinerFaceTracker, mapHeadlinerFaceToCanvas, type HeadlinerFaceSource } from './HeadlinerFaceTracking'
import { HeadlinerSilhouetteSource, type HeadlinerSegmentSource } from './HeadlinerSegmentation'
import { buildRampTable } from './HeadlinerToneEffects'
import type { HeadlinerEffectTiming } from './HeadlinerTiming'

export const PHANTOM_WORK_MAX_SIDE = 720
export const PHANTOM_MAX_FRAGMENTS = 96
const smooth = (value: number) => { const t = clamp01(value); return t * t * (3 - 2 * t) }
const noise = (seed: number) => { const n = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n) }

export function resolvePhantomWorkSize(width: number, height: number) {
  const scale = Math.min(1, PHANTOM_WORK_MAX_SIDE / Math.max(1, width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

/** Pure, seek-reconstructible poses. Randomness is seeded by musical position, never by render count. */
export function resolvePhantomPose(parameters: HeadlinerParameterValues, timing: HeadlinerEffectTiming) {
  const auto = getHeadlinerBoolean(parameters, 'autoPerformance', true)
  const phase = ((timing.beat % 16) + 16) % 16
  const split = auto ? smooth(phase / 4) * (1 - smooth((phase - 14) / 2)) : 1
  const energy = (timing.energy - 0.5) * getHeadlinerNumber(parameters, 'musicReactivity', 0.5)
  const kick = timing.kick * getHeadlinerNumber(parameters, 'kickReactivity', 0.5)
  const burst = auto ? smooth((phase - 11) / 2) * (1 - smooth((phase - 14) / 2)) : 0
  return {
    separation: clamp01(getHeadlinerNumber(parameters, 'separation', 0.38) * (0.55 + split * 0.65 + energy + kick * 0.35)),
    displacement: clamp01(getHeadlinerNumber(parameters, 'displacement', 0.28) * (0.6 + split * 0.6 + energy + kick)),
    fragmentation: clamp01(getHeadlinerNumber(parameters, 'fragmentation', 0.08) + burst * 0.82 + (auto ? timing.build * 0.35 : 0)),
    accent: kick * getHeadlinerNumber(parameters, 'accentStrength', 0.4),
  }
}

/** Retains source alpha: segmentation and dark-stage suppression survive the colour transformation. */
export function tonePhantomPixels(data: Uint8ClampedArray, table: Uint8ClampedArray, blackPoint: number, contrast: number, accent: number): void {
  for (let i = 0; i < data.length; i += 4) {
    const luma = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) / 255
    const normalized = clamp01((luma - blackPoint) / Math.max(0.01, 1 - blackPoint))
    const value = clamp01(Math.pow(normalized, lerp(1.25, 0.65, contrast)) * (1 + accent * 0.8))
    const index = Math.round(value * 255) * 3
    data[i] = table[index]; data[i + 1] = table[index + 1]; data[i + 2] = table[index + 2]
    data[i + 3] *= smooth(normalized / 0.09)
  }
}

export interface PhantomCrop { x: number; y: number; width: number; height: number }
export function clampPhantomCrop(crop: PhantomCrop, width: number, height: number): PhantomCrop {
  const x = Math.max(0, Math.min(width - 1, crop.x))
  const y = Math.max(0, Math.min(height - 1, crop.y))
  return { x, y, width: Math.max(1, Math.min(width, crop.x + crop.width) - x), height: Math.max(1, Math.min(height, crop.y + crop.height) - y) }
}

interface PhantomBand { y: number; height: number; dx: number; dy: number }
export function resolvePhantomBands(count: number, beat: number, separation: number, displacement: number): PhantomBand[] {
  count = Math.max(4, Math.min(20, Math.round(count)))
  const slot = Math.floor(beat / 4)
  const blend = smooth((beat / 4) - slot)
  return Array.from({ length: Math.max(4, Math.min(20, Math.round(count))) }, (_, i) => {
    const random = lerp(noise(i * 17 + slot), noise(i * 17 + slot + 1), blend)
    return {
      y: i / count,
      height: (1 - separation * (0.25 + noise(i + 71) * 0.6)) / count,
      dx: (random - 0.5) * displacement * 0.36,
      dy: (noise(i + 19) - 0.5) * separation * 0.075,
    }
  })
}

export interface HeadlinerPhantomDeps {
  tracker?: () => HeadlinerFaceSource
  segmenter?: () => HeadlinerSegmentSource
}

class PhantomProcessor implements HeadlinerEffectProcessor {
  readonly presetId = 'phantom' as const
  private readonly image = new ReadSurface()
  private readonly portrait = new WorkSurface()
  private readonly scene = new WorkSurface()
  private readonly silhouette: HeadlinerSilhouetteSource
  private readonly face = new HeadlinerFaceFilter()
  private tracker: HeadlinerFaceSource | null = null
  private tracked = false
  private source: unknown = null
  private sourceGeometry = ''
  private tableKey = ''
  private table: Uint8ClampedArray = new Uint8ClampedArray(0)
  private readonly fragmentSources: number[] = []

  constructor(private readonly deps: HeadlinerPhantomDeps) {
    this.silhouette = new HeadlinerSilhouetteSource(deps.segmenter)
  }

  render(args: HeadlinerEffectRenderArgs): void {
    drawLive(args)
    const { video, sourceRect, parameters: p, timing, canvas, context } = args
    const intensity = clamp01(getHeadlinerNumber(p, 'masterIntensity', 1))
    if (intensity <= 0.001) { this.releaseTracking(); return }
    const geometry = `${sourceRect.sx},${sourceRect.sy},${sourceRect.sw},${sourceRect.sh}`
    const source = video.srcObject ?? video
    if (source !== this.source || geometry !== this.sourceGeometry) {
      this.releaseTracking(); this.source = source; this.sourceGeometry = geometry
    }
    const size = resolvePhantomWorkSize(canvas.width, canvas.height)
    const { width: w, height: h } = size
    this.image.resize(w, h); this.portrait.resize(w, h); this.scene.resize(w, h)
    const target = this.scene.context
    if (!target || !this.portrait.context || !this.image.canvas || !this.portrait.canvas || !this.scene.canvas) return
    this.portrait.clear()
    this.portrait.context.drawImage(video, sourceRect.sx, sourceRect.sy, sourceRect.sw, sourceRect.sh, 0, 0, w, h)
    if (getHeadlinerString(p, 'isolation', 'person') === 'person') {
      const mask = this.silhouette.update(video, sourceRect, timing.timeSec).mask
      if (mask) applyMask(this.portrait, mask, 0.8)
    } else this.silhouette.release()
    const image = this.image.readImage(this.portrait.canvas)
    if (!image) return

    const colors = ['shadowColor', 'midtoneColor', 'highlightColor'].map((id, i) => getHeadlinerString(p, id, ['#02030b', '#3979c7', '#cbf8ff'][i]))
    const tableKey = colors.join(':')
    if (this.tableKey !== tableKey) { this.table = buildRampTable(colors.map(hexToRgb)); this.tableKey = tableKey }
    const pose = resolvePhantomPose(p, timing)
    tonePhantomPixels(image.data, this.table, getHeadlinerNumber(p, 'blackPoint', 0.12), getHeadlinerNumber(p, 'contrast', 0.48), pose.accent)
    this.image.put(image)
    this.portrait.clear()
    this.portrait.context.drawImage(this.image.canvas, 0, 0)
    const head = this.resolveHead(args, w, h)
    this.scene.clear()
    const zoom = getHeadlinerNumber(p, 'portraitZoom', 1.25)
    const px = getHeadlinerNumber(p, 'portraitX', 0.46) * w
    const py = getHeadlinerNumber(p, 'portraitY', 0.72) * h
    const bands = resolvePhantomBands(getHeadlinerNumber(p, 'sliceCount', 10), timing.beat, pose.separation, pose.displacement)
    target.save()
    target.globalAlpha = 1 - smooth(pose.fragmentation)
    for (const band of bands) {
      // Three sub-strips add a gentle curved shear within each broad, clearly separated band.
      for (let s = 0; s < 3; s += 1) {
        const sy = (band.y + s * band.height / 3) * h
        const sh = band.height * h / 3
        const curve = Math.sin((band.y + s / 30) * 12 + timing.beat * 0.15) * pose.displacement * w * 0.014
        target.drawImage(this.portrait.canvas, 0, sy, w, sh,
          px - w * zoom / 2 + band.dx * w + curve,
          py - h * zoom / 2 + (sy + band.dy * h) * zoom, w * zoom, sh * zoom + 0.5)
      }
    }
    target.restore()
    if (head && getHeadlinerNumber(p, 'headRepeat', 0.9) > 0) {
      const scale = zoom * getHeadlinerNumber(p, 'headScale', 1.2)
      target.save()
      target.globalAlpha = getHeadlinerNumber(p, 'headRepeat', 0.9) * head.presence * (1 - smooth(pose.fragmentation))
      const x = getHeadlinerNumber(p, 'headX', 0.64) * w - head.width * scale / 2
      const y = getHeadlinerNumber(p, 'headY', 0.12) * h - head.height * scale / 2
      // A narrow gap across the duplicate echoes the reference's severed, floating head.
      for (let i = 0; i < 2; i += 1) {
        const offset = i * 0.52
        target.drawImage(this.portrait.canvas, head.x, head.y + head.height * offset, head.width, head.height * 0.48,
          x + (i ? pose.displacement * w * 0.02 : 0), y + head.height * scale * offset, head.width * scale, head.height * scale * 0.48)
      }
      target.restore()
    }
    if (pose.fragmentation > 0.001) this.drawFragments(target, image, timing.beat, pose.fragmentation, zoom, px, py)

    // Mix the entire authored composition (black background included) once, so partial intensity is continuous.
    context.save()
    context.globalAlpha = intensity
    context.fillStyle = '#000000'
    // Composite through an opaque surface to avoid applying intensity twice to the portrait.
    this.image.context?.clearRect(0, 0, w, h)
    if (this.image.context) {
      this.image.context.fillStyle = '#000000'; this.image.context.fillRect(0, 0, w, h)
      this.image.context.drawImage(this.scene.canvas, 0, 0)
      const glow = getHeadlinerNumber(p, 'glow', 0.22)
      if (glow > 0) {
        this.image.context.save()
        this.image.context.globalCompositeOperation = 'screen'
        this.image.context.globalAlpha = glow * 0.65
        this.image.context.filter = `blur(${Math.max(1, Math.min(w, h) * 0.009)}px)`
        this.image.context.drawImage(this.scene.canvas, 0, 0)
        this.image.context.restore()
      }
      context.drawImage(this.image.canvas, 0, 0, w, h, 0, 0, canvas.width, canvas.height)
    }
    context.restore()
  }

  private resolveHead(args: HeadlinerEffectRenderArgs, w: number, h: number): (PhantomCrop & { presence: number }) | null {
    const { parameters: p, timing, video, sourceRect } = args
    if (getHeadlinerBoolean(p, 'headTracking', true) && getHeadlinerNumber(p, 'headRepeat', 0.9) > 0) {
      this.tracker ??= this.acquireTracker()
      const sample = this.tracker.sample(video, timing.timeSec)
      const follow = this.face.update(sample, timing.timeSec, 0.12)
      if (follow.pose && follow.presence > 0) {
        this.tracked = true
        const box = mapHeadlinerFaceToCanvas(follow.pose, video.videoWidth, video.videoHeight, sourceRect, w, h)
        return { ...clampPhantomCrop({ x: box.cx - box.width * 0.78, y: box.cy - box.height * 0.85, width: box.width * 1.56, height: box.height * 1.6 }, w, h), presence: follow.presence }
      }
      if (this.tracked && sample.status !== 'unavailable') return null
    } else this.releaseFace()
    const height = getHeadlinerNumber(p, 'headCropSize', 0.34) * h
    return { ...clampPhantomCrop({ x: getHeadlinerNumber(p, 'headCropX', 0.5) * w - height * 0.43, y: getHeadlinerNumber(p, 'headCropY', 0.23) * h - height / 2, width: height * 0.86, height }, w, h), presence: 1 }
  }

  private drawFragments(target: CanvasRenderingContext2D, image: ImageData, beat: number, amount: number, zoom: number, px: number, py: number): void {
    const { width: w, height: h, data } = image
    // Sample actual visible highlights, rather than mostly empty camera background. Reuse this bounded list.
    this.fragmentSources.length = 0
    for (let y = 4; y < h - 8; y += 8) {
      for (let x = 4; x < w - 8; x += 8) {
        const i = (y * w + x) * 4
        if (data[i + 3] > 96 && Math.max(data[i], data[i + 1], data[i + 2]) > 100) this.fragmentSources.push(y * w + x)
      }
    }
    if (this.fragmentSources.length === 0) return
    target.save(); target.globalAlpha = smooth(amount)
    for (let i = 0; i < PHANTOM_MAX_FRAGMENTS; i += 1) {
      const pixel = this.fragmentSources[Math.floor(noise(i * 7 + 13) * this.fragmentSources.length)]
      const sx = pixel % w, sy = Math.floor(pixel / w)
      const sw = Math.min(w - sx, w * (0.007 + noise(i + 27) * 0.016))
      const sh = Math.min(h - sy, h * (0.009 + noise(i + 43) * 0.022))
      const scatter = smooth(amount)
      const tx = ((i % 12) + 0.2 + noise(i + 9) * 0.6) / 12 * w
      const ty = (Math.floor(i / 12) + 0.2 + noise(i + 31) * 0.6) / 8 * h
      const dx = lerp(px + (sx - w / 2) * zoom, tx, scatter) + Math.sin(beat * 0.3 + i * 17) * w * scatter * 0.015
      const dy = lerp(py + (sy - h / 2) * zoom, ty, scatter) + Math.cos(beat * 0.23 + i * 9) * h * scatter * 0.02
      target.drawImage(this.portrait.canvas as HTMLCanvasElement, sx, sy, sw, sh, dx, dy, sw * zoom, sh * zoom)
    }
    target.restore()
  }

  private acquireTracker(): HeadlinerFaceSource {
    const tracker = (this.deps.tracker ?? getHeadlinerFaceTracker)(); tracker.acquire(); return tracker
  }
  private releaseFace(): void { this.tracker?.release(); this.tracker = null; this.face.reset(); this.tracked = false }
  private releaseTracking(): void { this.releaseFace(); this.silhouette.release() }
  dispose(): void {
    this.releaseFace(); this.silhouette.dispose()
    this.image.dispose(); this.portrait.dispose(); this.scene.dispose()
    this.fragmentSources.length = 0
  }
}

export function createPhantomProcessor(deps: HeadlinerPhantomDeps = {}): HeadlinerEffectProcessor { return new PhantomProcessor(deps) }
