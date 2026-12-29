import { describe, expect, it } from 'vitest'
import { buildSharedPerformanceContext, createSharedPerformanceFallbackContext } from '../../../../features/performanceCore'
import { DEFAULT_MI_FRAME } from '../../../../features/musicIntelligence/constants'
import { resolvePixGridTempoSource } from '../pixGrid/PixGridFixedTempo'
import { resolveCanvasTempoRate } from '../renderers/canvasTempoRate'
import { SingularityPerformance } from '../renderers/singularity/SingularityPerformance'
import { DEFAULT_CANVAS_SINGULARITY_SETTINGS } from '../renderers/singularity/SingularitySettings'

const context = (bpm: number) => {
  const base = createSharedPerformanceFallbackContext(0)
  return { ...base, bpm, capabilities: { ...base.capabilities, beatGrid: true }, confidence: { ...base.confidence, grid: 1 } }
}

describe('BPM Sync on the scenes that gained it', () => {
  it('PIX GRID follows the track tempo when on and keeps a steady 120 BPM when off', () => {
    const frame = { ...DEFAULT_MI_FRAME, rhythm: { ...DEFAULT_MI_FRAME.rhythm, bpm: 170 } }
    const beat = (bpmSync: boolean) => {
      const tempo = resolvePixGridTempoSource(bpmSync, frame, null)
      const resolved = buildSharedPerformanceContext({ audioTimeSec: 10, frame: tempo.frame, analysis: tempo.analysis })
      return { bpm: resolved.bpm, beatIndex: resolved.beatIndex }
    }
    expect(beat(true).bpm).toBe(170)
    expect(beat(false)).toEqual({ bpm: 120, beatIndex: 20 })
  })

  it('CANVAS free-running scenes change speed with the track tempo only with a usable beat grid', () => {
    expect(resolveCanvasTempoRate(context(150))).toBe(1.25)
    expect(resolveCanvasTempoRate(createSharedPerformanceFallbackContext(0))).toBe(1)
    expect(resolveCanvasTempoRate(null)).toBe(1)
  })

  it('SINGULARITY moves faster on a faster track only while BPM Sync is on', () => {
    const motion = (bpmSync: boolean) => {
      const performance = new SingularityPerformance()
      const settings = { ...DEFAULT_CANVAS_SINGULARITY_SETTINGS, bpmSync, autoPerformance: false }
      performance.update(settings, context(180), 0, .05, false, true)
      return performance.update(settings, context(180), .05, .05, false, true).motion
    }
    expect(motion(true) / motion(false)).toBeCloseTo(1.5)
  })
})
