import { describe, expect, it } from 'vitest'
import { resolveMusicalGrid } from '../musicalGridAnalysis'
import { estimateOnsetBeatGrid, resolveAcousticDownbeat } from '../onsetBeatGrid'
import type { FeatureCurve } from '../types'

const FRAME_SEC = 1024 / 44100
const DURATION_SEC = 120

function frames(valueAt: (timeSec: number, index: number) => number): FeatureCurve {
  return Array.from({ length: Math.floor(DURATION_SEC / FRAME_SEC) }, (_, index) => ({
    timeSec: index * FRAME_SEC,
    value: valueAt(index * FRAME_SEC, index),
  }))
}

/** One attack on every beat, on the analysis frame that covers it. */
function pulses(bpm: number, offsetSec: number): FeatureCurve {
  const hits = new Set<number>()
  for (let time = offsetSec; time < DURATION_SEC; time += 60 / bpm) hits.add(Math.round(time / FRAME_SEC))
  return frames((_, index) => hits.has(index) ? 1 : 0.02)
}

function noise(seed: number): FeatureCurve {
  let state = seed
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647
  return frames(() => random() < 0.08 ? random() : 0)
}

/** Band level that changes every two bars, on bar lines starting at the given beat. */
function sectionedLevel(bpm: number, offsetSec: number, barStartBeat: number): FeatureCurve {
  return frames(time => {
    const beat = Math.floor((time - offsetSec) / (60 / bpm) + 0.05)
    return Math.floor((beat - barStartBeat) / 8) % 2 === 0 ? 0.2 : 0.9
  })
}

describe('onset beat grid', () => {
  it('places the beats where the attacks repeat', () => {
    const grid = estimateOnsetBeatGrid([pulses(128, 0.2)], 128, 0)

    expect(grid!.beatOffsetSec).toBeCloseTo(0.2, 2)
    expect(grid!.confidence).toBeGreaterThanOrEqual(0.6)
  })

  it('follows the signal that repeats most clearly', () => {
    const grid = estimateOnsetBeatGrid([noise(3), pulses(140, 0.1)], 140, 0)

    expect(grid!.beatOffsetSec).toBeCloseTo(0.1, 2)
  })

  it.each([127, 128.6, 130, 128 * 2 / 3, 128 * 3 / 4, 128 * 4 / 3, 128 * 3 / 2])('rejects %s BPM for a 128 BPM track', bpm => {
    expect(estimateOnsetBeatGrid([pulses(128, 0.2)], bpm, 0)).toBeNull()
  })

  it('rejects onsets with no steady pulse', () => {
    expect(estimateOnsetBeatGrid([noise(1), noise(2)], 128, 0)).toBeNull()
  })
})

describe('acoustic downbeat', () => {
  const input = { bpm: 120, beatOffsetSec: 0.1, durationSec: DURATION_SEC, keptBarStartSec: 0.1 + 0.5 }

  it('starts the bar where the levels change', () => {
    const result = resolveAcousticDownbeat({ ...input, bandLevels: [sectionedLevel(120, 0.1, 2)] })

    expect(result.phase).toBe(2)
    expect(result.fallbackReason).toBeNull()
    expect(result.confidence).toBeGreaterThanOrEqual(0.6)
  })

  it('keeps the existing bar start when the levels never change', () => {
    const result = resolveAcousticDownbeat({ ...input, bandLevels: [frames(() => 0.5)] })

    expect(result.phase).toBe(1)
    expect(result.confidence).toBe(0.4)
    expect(result.fallbackReason).toBe('downbeat_phase_low_confidence')
  })

  it('gives a grid the section analyzer accepts, even with the bar start in doubt', () => {
    const flat = frames(() => 0.5)
    const acousticDownbeat = resolveAcousticDownbeat({ ...input, bandLevels: [flat] })
    const grid = resolveMusicalGrid({
      durationSec: DURATION_SEC,
      bpm: 120,
      bpmConfidence: 0.9,
      beatPhaseConfidence: 0.9,
      beatOffsetSec: 0.1,
      source: 'automatic',
      acousticDownbeat,
      features: { energy: flat, transient: flat, lowFrequencyOnset: flat, highFrequencyOnset: flat },
    })

    expect(grid.info.confidence.barGrid).toBe(0.4)
    expect(grid.downbeats[0]!.timeSec).toBeCloseTo(0.6, 6)
  })
})
