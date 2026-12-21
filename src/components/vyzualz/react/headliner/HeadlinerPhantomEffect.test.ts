// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resolveHeadlinerParameters } from './HeadlinerEffectCatalog'
import { createPhantomProcessor, clampPhantomCrop, resolvePhantomBands, resolvePhantomPose, resolvePhantomWorkSize, tonePhantomPixels } from './HeadlinerPhantomEffect'
import { HEADLINER_IDLE_TIMING } from './HeadlinerTiming'
import { buildRampTable } from './HeadlinerToneEffects'
import type { HeadlinerFaceSource, HeadlinerFaceSample } from './HeadlinerFaceTracking'
import type { HeadlinerSegmentSource } from './HeadlinerSegmentation'
import type { HeadlinerEffectRenderArgs } from './HeadlinerEffectKit'

describe('PHANTOM visual domain', () => {
  it('bounds both dimensions for landscape and portrait output', () => {
    expect(resolvePhantomWorkSize(1920, 1080)).toEqual({ width: 720, height: 405 })
    expect(resolvePhantomWorkSize(1080, 1920)).toEqual({ width: 405, height: 720 })
  })
  it('opens real gaps, maintains stable musical poses and interpolates continuously across boundaries', () => {
    const bands = resolvePhantomBands(10, 6, 0.5, 0.7)
    expect(bands).toEqual(resolvePhantomBands(10, 6, 0.5, 0.7))
    expect(bands.every(b => b.height > 0 && b.height < 0.1)).toBe(true)
    expect(bands.some(b => Math.abs(b.dx) > 0.01)).toBe(true)
    const before = resolvePhantomBands(10, 7.99999, 0.5, 0.7)
    const after = resolvePhantomBands(10, 8.00001, 0.5, 0.7)
    expect(Math.max(...before.map((b, i) => Math.abs(b.dx - after[i].dx)))).toBeLessThan(0.00001)
  })
  it('phrases fragmentation and recovers, with manual control and gated music reactions', () => {
    const p = resolveHeadlinerParameters('phantom')
    const pose = (beat: number) => resolvePhantomPose(p, { ...HEADLINER_IDLE_TIMING, beat })
    expect(pose(13.5).fragmentation).toBeGreaterThan(0.85)
    expect(pose(16).fragmentation).toBe(0.08)
    expect(pose(8).separation).toBeGreaterThan(pose(0).separation)
    const manual = resolveHeadlinerParameters('phantom', { autoPerformance: false, fragmentation: 0.2, musicReactivity: 0, kickReactivity: 0 })
    expect(resolvePhantomPose(manual, { ...HEADLINER_IDLE_TIMING, beat: 13, build: 1, kick: 1, energy: 1 })).toEqual(resolvePhantomPose(manual, HEADLINER_IDLE_TIMING))
  })
  it('maps shadows away and retains transparent pixels while colouring visible highlights icy white', () => {
    const data = new Uint8ClampedArray([0, 0, 0, 255, 128, 128, 128, 0, 255, 255, 255, 255])
    const table = buildRampTable([[2, 3, 11], [57, 121, 199], [203, 248, 255]])
    tonePhantomPixels(data, table, 0.12, 0.48, 0)
    expect(data[3]).toBe(0)
    expect(data[7]).toBe(0)
    expect([...data.slice(8)]).toEqual([203, 248, 255, 255])
  })
  it('keeps head crops inside the source even at the edges', () => {
    expect(clampPhantomCrop({ x: -20, y: -10, width: 100, height: 70 }, 200, 100)).toEqual({ x: 0, y: 0, width: 80, height: 60 })
    expect(clampPhantomCrop({ x: 190, y: 90, width: 100, height: 70 }, 200, 100)).toEqual({ x: 190, y: 90, width: 10, height: 10 })
  })
})

const contexts = new WeakMap<HTMLCanvasElement, CanvasRenderingContext2D>()
let allocated: HTMLCanvasElement[]
beforeEach(() => {
  allocated = []
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    if (contexts.has(this)) return contexts.get(this) as never
    allocated.push(this)
    const context = {
      canvas: this, globalAlpha: 1, globalCompositeOperation: 'source-over', filter: 'none',
      save: vi.fn(), restore: vi.fn(), clearRect: vi.fn(), fillRect: vi.fn(), drawImage: vi.fn(), putImageData: vi.fn(),
      getImageData: (_x: number, _y: number, w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4).fill(255) }),
    } as unknown as CanvasRenderingContext2D
    contexts.set(this, context)
    return context as never
  })
})
afterEach(() => vi.restoreAllMocks())

function setup() {
  let sample: HeadlinerFaceSample = { status: 'ready', pose: { cx: 0.5, cy: 0.23, width: 0.15, height: 0.25, roll: 0 }, sequence: 1 }
  const tracker: HeadlinerFaceSource = { acquire: vi.fn(), release: vi.fn(), sample: vi.fn(() => sample) }
  const mask = document.createElement('canvas')
  const segmenter: HeadlinerSegmentSource = { acquire: vi.fn(), release: vi.fn(), sample: vi.fn(() => ({ status: 'ready' as const, mask, sequence: 1 })) }
  const processor = createPhantomProcessor({ tracker: () => tracker, segmenter: () => segmenter })
  const canvas = document.createElement('canvas'); canvas.width = 1280; canvas.height = 720
  const video = document.createElement('video')
  Object.defineProperties(video, { videoWidth: { value: 1280 }, videoHeight: { value: 720 } })
  const args: HeadlinerEffectRenderArgs = { canvas, context: canvas.getContext('2d')!, video, sourceRect: { sx: 0, sy: 0, sw: 1280, sh: 720 }, parameters: resolveHeadlinerParameters('phantom'), timing: { ...HEADLINER_IDLE_TIMING } }
  return { processor, args, tracker, segmenter, loseFace: () => { sample = { status: 'ready', pose: null, sequence: sample.sequence + 1 } } }
}

describe('PHANTOM renderer lifecycle', () => {
  it('reuses bounded surfaces, releases models at zero intensity and frees all surfaces on scene disposal', () => {
    const { processor, args, tracker, segmenter } = setup()
    processor.render(args)
    const initial = allocated.length
    for (let i = 0; i < 40; i++) processor.render({ ...args, timing: { ...args.timing, beat: i / 3, timeSec: i / 60 } })
    expect(allocated).toHaveLength(initial)
    expect(tracker.acquire).toHaveBeenCalledTimes(1)
    expect(segmenter.acquire).toHaveBeenCalledTimes(1)
    const draw = vi.mocked(args.context.drawImage); draw.mockClear()
    processor.render({ ...args, parameters: resolveHeadlinerParameters('phantom', { masterIntensity: 0 }) })
    expect(draw).toHaveBeenCalledTimes(1)
    expect(draw.mock.calls[0][0]).toBe(args.video)
    expect(tracker.release).toHaveBeenCalledTimes(1)
    expect(segmenter.release).toHaveBeenCalledTimes(1)
    processor.dispose()
    expect(allocated.filter(c => c !== args.canvas).every(c => c.width === 0 && c.height === 0)).toBe(true)
  })
  it('fades the repeated head after loss, keeps the portrait rendering and resets on camera replacement', () => {
    const { processor, args, tracker, segmenter, loseFace } = setup()
    processor.render(args)
    const scene = allocated.find(c => c !== args.canvas && c.width === 720 && contexts.get(c)?.drawImage && vi.mocked(contexts.get(c)!.drawImage).mock.calls.length > 10)!
    const draw = vi.mocked(contexts.get(scene)!.drawImage)
    draw.mockClear(); processor.render(args)
    const withHead = draw.mock.calls.length
    loseFace()
    for (let i = 1; i <= 5; i++) processor.render({ ...args, timing: { ...args.timing, timeSec: i * 0.2 } })
    draw.mockClear(); processor.render({ ...args, timing: { ...args.timing, timeSec: 1.2 } })
    expect(draw.mock.calls.length).toBe(withHead - 2)
    expect(vi.mocked(args.context.drawImage).mock.calls.length).toBeGreaterThan(2)
    Object.defineProperty(args.video, 'srcObject', { value: {}, configurable: true })
    processor.render(args)
    expect(tracker.release).toHaveBeenCalledTimes(1)
    expect(segmenter.release).toHaveBeenCalledTimes(1)
    expect(tracker.acquire).toHaveBeenCalledTimes(2)
    processor.dispose()
  })
  it('uses manual framing and dark-stage isolation without acquiring either model', () => {
    const { processor, args, tracker, segmenter } = setup()
    processor.render({ ...args, parameters: resolveHeadlinerParameters('phantom', { headTracking: false, isolation: 'luminance' }) })
    expect(tracker.acquire).not.toHaveBeenCalled()
    expect(segmenter.acquire).not.toHaveBeenCalled()
    expect(vi.mocked(args.context.drawImage)).toHaveBeenCalledTimes(2)
    processor.dispose()
  })
})
