import { describe, expect, it } from 'vitest'
import { PRESET_TRANSITION_STYLES } from './presetTransitions'
import {
  STAGE_TRANSITION_FALLBACK_BPM, STAGE_TRANSITION_FLASH_MIN_MS, STAGE_TRANSITION_MAX_MS, STAGE_TRANSITION_MIN_MS,
  TRANSITION_COLUMNS, drawTransitionFrame, easeInOut, resolveTransitionDurationMs, transitionAudioFromFrame, trustedTransitionBpm, type TransitionContext, type TransitionTempo,
} from './stageTransition'

const tempo = (patch: Partial<TransitionTempo> = {}): TransitionTempo => ({ bpm: 120, confidence: 0.9, source: 'offline_analysis', liveInput: false, ...patch })

describe('transition length follows the tempo', () => {
  it('is a number of beats at a trusted tempo: two beats of a dissolve at 120 BPM is a second', () => {
    expect(resolveTransitionDurationMs('dissolve', tempo({ bpm: 120 }))).toBe(1000)
    expect(resolveTransitionDurationMs('shockwave', tempo({ bpm: 120 }))).toBe(500)
    expect(resolveTransitionDurationMs('shockwave', tempo({ bpm: 150, source: 'rekordbox' }))).toBe(400)
    expect(resolveTransitionDurationMs('kaleidoscope', tempo({ bpm: 120 }))).toBe(1000)
  })

  it('is clamped, and a flash is never a strobe', () => {
    expect(resolveTransitionDurationMs('dissolve', tempo({ bpm: 40 }))).toBe(STAGE_TRANSITION_MAX_MS)
    expect(resolveTransitionDurationMs('shockwave', tempo({ bpm: 220 }))).toBe(Math.max(STAGE_TRANSITION_MIN_MS, Math.round(60000 / 220)))
    expect(resolveTransitionDurationMs('flash', tempo({ bpm: 220 }))).toBe(STAGE_TRANSITION_FLASH_MIN_MS)
    expect(resolveTransitionDurationMs('lightLeak', tempo({ bpm: 220 }))).toBeGreaterThanOrEqual(STAGE_TRANSITION_FLASH_MIN_MS)
  })

  it('uses a fixed length (a beat of 600 ms) when no tempo can be trusted, as with live input that has not found the beat', () => {
    const live = tempo({ source: 'live_analysis', confidence: 0.2, liveInput: true })
    expect(trustedTransitionBpm(live)).toBeNull()
    expect(resolveTransitionDurationMs('shockwave', live)).toBe(Math.round(60000 / STAGE_TRANSITION_FALLBACK_BPM))
    expect(resolveTransitionDurationMs('dissolve', live)).toBe(1200)
  })

  it('trusts live input only on real confidence, and a track grid, Rekordbox or a manual tempo much sooner', () => {
    expect(trustedTransitionBpm(tempo({ source: 'live_analysis', confidence: 0.7, liveInput: true, bpm: 128 }))).toBe(128)
    expect(trustedTransitionBpm(tempo({ source: 'live_analysis', confidence: 0.5, liveInput: true }))).toBeNull()
    expect(trustedTransitionBpm(tempo({ source: 'rekordbox', confidence: 0 }))).toBe(120)
    expect(trustedTransitionBpm(tempo({ source: 'manual_override', confidence: 0 }))).toBe(120)
    expect(trustedTransitionBpm(tempo({ source: 'offline_analysis', confidence: 0.1 }))).toBeNull()
  })

  it('falls back to the loaded track\'s tempo, but never for live input, and ignores nonsense tempos', () => {
    expect(trustedTransitionBpm(tempo({ confidence: 0.05, trackBpm: 140 }))).toBe(140)
    expect(trustedTransitionBpm(tempo({ confidence: 0.05, trackBpm: 140, liveInput: true, source: 'live_analysis' }))).toBeNull()
    expect(trustedTransitionBpm(tempo({ bpm: 0, trackBpm: null }))).toBeNull()
    expect(trustedTransitionBpm(tempo({ bpm: 900, source: 'rekordbox' }))).toBeNull()
    expect(trustedTransitionBpm(tempo({ bpm: Number.NaN, source: 'rekordbox' }))).toBeNull()
  })
})

describe('easing', () => {
  it('runs 0 to 1 smoothly and clamps outside', () => {
    expect(easeInOut(0)).toBe(0); expect(easeInOut(1)).toBe(1); expect(easeInOut(0.5)).toBe(0.5)
    expect(easeInOut(-3)).toBe(0); expect(easeInOut(9)).toBe(1)
    expect(easeInOut(0.25)).toBeLessThan(0.25)
  })
})

function recorder() {
  const calls: Array<{ op: string; args: unknown[]; alpha: number }> = []
  const ctx: TransitionContext & { calls: typeof calls } = {
    calls, globalAlpha: 1, fillStyle: '#000',
    save() { calls.push({ op: 'save', args: [], alpha: this.globalAlpha }) }, restore() { calls.push({ op: 'restore', args: [], alpha: this.globalAlpha }) },
    drawImage(image, ...rest) { calls.push({ op: 'draw', args: [image, ...rest], alpha: this.globalAlpha }) },
    fillRect(...args) { calls.push({ op: 'fill', args: [this.fillStyle, ...args], alpha: this.globalAlpha }) },
    beginPath() {}, rect(...args) { calls.push({ op: 'rect', args, alpha: this.globalAlpha }) }, clip() { calls.push({ op: 'clip', args: [], alpha: this.globalAlpha }) },
    translate() {}, scale(...args) { calls.push({ op: 'scale', args, alpha: this.globalAlpha }) }, rotate() {},
    moveTo() {}, lineTo() {}, closePath() {}, arc(...args) { calls.push({ op: 'arc', args, alpha: this.globalAlpha }) }, fill() {}, stroke() { calls.push({ op: 'stroke', args: [], alpha: this.globalAlpha }) },
    globalCompositeOperation: 'source-over', strokeStyle: '#000', lineWidth: 1,
  }
  return ctx
}
const FROM = { id: 'old' } as unknown as CanvasImageSource
const TO = { id: 'new' } as unknown as CanvasImageSource
const draws = (ctx: ReturnType<typeof recorder>) => ctx.calls.filter(call => call.op === 'draw').map(call => ({ image: (call.args[0] as { id: string }).id, alpha: call.alpha }))

describe('each style draws the blend', () => {
  it('holds the old picture until the new one has a frame', () => {
    for (const style of PRESET_TRANSITION_STYLES) {
      const ctx = recorder(); drawTransitionFrame(ctx, style, 0.5, FROM, null, 100, 50)
      expect(draws(ctx)).toEqual([{ image: 'old', alpha: 1 }])
    }
  })

  it('every style ends on the new picture alone, and starts on the old one', () => {
    for (const style of PRESET_TRANSITION_STYLES) {
      const end = recorder(); drawTransitionFrame(end, style, 1, FROM, TO, 100, 50)
      expect(draws(end)).toEqual([{ image: 'new', alpha: 1 }])
      expect(end.calls.some(call => call.op === 'fill' || call.op === 'stroke')).toBe(false)
      const start = recorder(); drawTransitionFrame(start, style, 0, FROM, TO, 100, 50)
      const picture = start.calls.filter(call => call.op === 'draw')
      // Whatever the style, the old picture is what is showing at the start: the first picture drawn for the styles that draw the new one over it last, and the last for the rest.
      const ids = picture.map(call => (call.args[0] as { id: string }).id)
      expect(ids.includes('old'), style).toBe(true)
      if (style === 'dissolve') expect(ids.at(-1)).toBe('old')
    }
  })

  it('dissolve fades the old picture out over the new one', () => {
    const ctx = recorder(); drawTransitionFrame(ctx, 'dissolve', 0.5, FROM, TO, 100, 50)
    expect(draws(ctx)).toEqual([{ image: 'new', alpha: 1 }, { image: 'old', alpha: 0.5 }])
  })

  it('flash covers the change with white that peaks below full strength, then clears', () => {
    const alphaAt = (p: number) => { const ctx = recorder(); drawTransitionFrame(ctx, 'flash', p, FROM, TO, 100, 50); const f = ctx.calls.find(call => call.op === 'fill')!; return { color: f.args[0], alpha: f.alpha, image: draws(ctx)[0].image } }
    expect(alphaAt(0.25)).toEqual({ color: '#ffffff', alpha: 0.85, image: 'new' })
    expect(alphaAt(0.1).image).toBe('old')
    expect(alphaAt(0.9).alpha).toBeLessThan(alphaAt(0.4).alpha)
    for (let p = 0; p < 1; p += 0.05) expect(alphaAt(p).alpha).toBeLessThanOrEqual(0.85)
  })

  it('shockwave opens the new picture inside a ring that grows with progress and is thicker with more bass', () => {
    const radius = (p: number, bass = 0.4) => { const ctx = recorder(); drawTransitionFrame(ctx, 'shockwave', p, FROM, TO, 200, 100, { bass, columns: [] }); return ctx.calls.filter(call => call.op === 'arc').map(call => call.args[2] as number) }
    expect(radius(0.75)[0]).toBeGreaterThan(radius(0.25)[0])
    const ctx = recorder(); drawTransitionFrame(ctx, 'shockwave', 0.5, FROM, TO, 200, 100)
    expect(draws(ctx).map(d => d.image)).toEqual(['old', 'old', 'new'])        // the picture, the bent band, then the inside of the ring
    expect(radius(0.5, 1)[0] - radius(0.5, 0)[0]).toBeGreaterThan(0)            // a thicker ring reaches further out
    expect(ctx.calls.filter(call => call.op === 'stroke').length).toBe(2)
  })

  it('spectrum gate opens the low columns before the high ones, and louder columns sooner', () => {
    const opened = (p: number, columns: number[] = Array.from({ length: TRANSITION_COLUMNS }, () => 0.5)) => { const ctx = recorder(); drawTransitionFrame(ctx, 'spectrumGate', p, FROM, TO, 160, 80, { bass: 0.4, columns }); return ctx.calls.filter(call => call.op === 'rect').map(call => (call.args as number[])[0]) }
    const early = opened(0.3)
    expect(early.length).toBeGreaterThan(0)
    expect(early.length).toBeLessThan(TRANSITION_COLUMNS)
    expect(early[0]).toBe(0)                                                  // the lowest column is among the first open
    expect(Math.max(...early)).toBeLessThan(160 * 0.75)
    const loud = Array.from({ length: TRANSITION_COLUMNS }, (_, i) => (i === TRANSITION_COLUMNS - 1 ? 1 : 0))
    expect(opened(0.3).includes(150)).toBe(false)                              // the top column, at a neutral level, is still closed
    expect(opened(0.3, loud).includes(150)).toBe(true)                         // with real energy in it, it is already open
    expect(opened(0.95).length).toBe(TRANSITION_COLUMNS)
  })

  it('shard break cracks the old picture, then drops pieces of it away over the new one', () => {
    const at = (p: number) => { const ctx = recorder(); drawTransitionFrame(ctx, 'shardBreak', p, FROM, TO, 200, 100); return ctx }
    expect(draws(at(0.05))[0].image).toBe('new')
    const early = draws(at(0.05)).filter(d => d.image === 'old').length
    expect(early).toBeGreaterThan(20)                                          // every shard is still in place
    const alphas = (p: number) => draws(at(p)).filter(d => d.image === 'old').map(d => d.alpha)
    expect(Math.min(...alphas(0.7))).toBeLessThan(0.8)                         // pieces on their way fade
    expect(Math.max(...alphas(0.999))).toBeLessThan(0.05)                      // and are gone by the end
    expect(at(0.05).calls.filter(call => call.op === 'stroke').length).toBe(early)
    for (const d of draws(at(0.6)).filter(item => item.image === 'old')) expect(d.alpha).toBeLessThanOrEqual(1)
  })

  it('kaleidoscope folds the old picture in more mirror segments toward the middle, then unfolds the new one', () => {
    const segments = (p: number) => { const ctx = recorder(); drawTransitionFrame(ctx, 'kaleidoscope', p, FROM, TO, 200, 100); return { arcs: ctx.calls.filter(call => call.op === 'arc').length, images: draws(ctx).map(d => d.image) } }
    expect(segments(0.1).arcs).toBeLessThan(segments(0.4).arcs)
    expect(segments(0.4).arcs).toBeGreaterThan(segments(0.9).arcs)
    expect(segments(0.49).arcs).toBe(16)
    expect(new Set(segments(0.3).images)).toEqual(new Set(['old']))
    expect(new Set(segments(0.7).images)).toEqual(new Set(['new']))
  })

  it('light leak changes the picture at its brightest, and the glow stays well below full white', () => {
    const at = (p: number) => { const ctx = recorder(); drawTransitionFrame(ctx, 'lightLeak', p, FROM, TO, 200, 100); return ctx }
    expect(draws(at(0.4))[0].image).toBe('old'); expect(draws(at(0.6))[0].image).toBe('new')
    const peak = (p: number) => Math.max(...at(p).calls.filter(call => call.op === 'fill').map(call => call.alpha))
    expect(peak(0.5)).toBeGreaterThan(peak(0.1))
    for (let p = 0.05; p < 1; p += 0.05) expect(peak(p)).toBeLessThanOrEqual(0.6)
  })

  it('reads the music: bass from the analysis frame, and the spectrum as sixteen slices from low to high', () => {
    const data = new Uint8Array(512).fill(0)
    data.fill(255, 0, 10)
    const audio = transitionAudioFromFrame({ bands: { bass: 0.7 }, raw: { freqData: data } })
    expect(audio.bass).toBe(0.7)
    expect(audio.columns).toHaveLength(TRANSITION_COLUMNS)
    expect(audio.columns[0]).toBeGreaterThan(audio.columns[TRANSITION_COLUMNS - 1])
    expect(transitionAudioFromFrame({ bands: { bass: Number.NaN }, raw: { freqData: null } })).toEqual({ bass: 0, columns: Array.from({ length: TRANSITION_COLUMNS }, () => 0.5) })
  })

  it('dip goes down to black on the old picture and up from black on the new one', () => {
    const at = (p: number) => { const ctx = recorder(); drawTransitionFrame(ctx, 'dip', p, FROM, TO, 100, 50); const f = ctx.calls.find(call => call.op === 'fill')!; return { image: draws(ctx)[0].image, black: f.alpha } }
    expect(at(0.25).image).toBe('old'); expect(at(0.75).image).toBe('new')
    expect(at(0.499).black).toBeGreaterThan(0.95); expect(at(0.501).black).toBeGreaterThan(0.95)
    expect(at(0.1).black).toBeLessThan(at(0.4).black); expect(at(0.9).black).toBeLessThan(at(0.6).black)
  })
})

