// Places the beat grid for audio STAGELESS analyzes itself, and says how far it
// can be trusted. Imported and manual grids never pass through here.

import type { DownbeatResolution } from './musicalGridAnalysis'
import type { FeatureCurve } from './types'

// Rayleigh statistic an onset signal must reach at the detected tempo. Random
// onsets stayed under 9 across 1000 trials.
const MIN_BEAT_SIGNIFICANCE = 20
// The tempo must beat those that drift this many beats from it over the track.
const NEARBY_BEAT_DRIFTS = [-3, -1.5, 1.5, 3]
const MIN_TEMPO_SHARPNESS = 1.5
// A detector that picked one of these multiples loses to the true tempo.
const RELATED_TEMPO_RATIOS = [2 / 3, 3 / 4, 4 / 3, 3 / 2]
const MIN_BAR_MARGIN = 0.12
// Above the section analyzer's 0.35 grid gate, below the 0.5+ that downbeat
// snapping asks for.
const KEPT_BAR_CONFIDENCE = 0.4

export interface OnsetBeatGrid {
  /** Time of the first beat, within one beat of the track start. */
  beatOffsetSec: number
  confidence: number
}

function pulseAt(onsets: FeatureCurve, bpm: number, attackOffsetSec: number) {
  let x = 0
  let y = 0
  let noise = 0
  for (const point of onsets) {
    const weight = point.value * point.value
    if (!(weight > 0)) continue
    const angle = 2 * Math.PI * (point.timeSec + attackOffsetSec) * bpm / 60
    x += weight * Math.cos(angle)
    y += weight * Math.sin(angle)
    noise += weight * weight
  }
  return { significance: noise > 0 ? (x * x + y * y) / noise : 0, angle: Math.atan2(y, x) }
}

/**
 * Finds where the beats fall at a known tempo. Each signal is tried and the one
 * that repeats most clearly wins: a syncopated bass line can hide the beat from
 * the low band while the broadband attacks still show it, and the reverse.
 * Returns null when the onsets do not support this tempo.
 */
export function estimateOnsetBeatGrid(
  signals: readonly FeatureCurve[],
  bpm: number,
  attackOffsetSec: number,
): OnsetBeatGrid | null {
  if (!Number.isFinite(bpm) || bpm <= 0) return null
  const strongestAt = (tempo: number) => signals
    .map(signal => pulseAt(signal, tempo, attackOffsetSec))
    .reduce((best, pulse) => pulse.significance > best.significance ? pulse : best, { significance: 0, angle: 0 })

  const detected = strongestAt(bpm)
  if (detected.significance < MIN_BEAT_SIGNIFICANCE) return null

  const trackBeats = Math.max(...signals.map(signal => signal[signal.length - 1]?.timeSec ?? 0)) * bpm / 60
  const nearby = Math.max(...NEARBY_BEAT_DRIFTS.map(drift => strongestAt(bpm * (1 + drift / trackBeats)).significance))
  const related = Math.max(...RELATED_TEMPO_RATIOS.map(ratio => strongestAt(bpm * ratio).significance))
  if (detected.significance < nearby * MIN_TEMPO_SHARPNESS || detected.significance <= related) return null

  const beatSec = 60 / bpm
  return {
    beatOffsetSec: ((detected.angle / (2 * Math.PI)) * beatSec + beatSec) % beatSec,
    confidence: 0.6 + 0.35 * Math.min(1, Math.log10(detected.significance / MIN_BEAT_SIGNIFICANCE)),
  }
}

function meanPerBeat(curve: FeatureCurve, firstBeatSec: number, beatSec: number, beatCount: number): number[] {
  const sums = new Array<number>(beatCount).fill(0)
  const counts = new Array<number>(beatCount).fill(0)
  for (const point of curve) {
    const beat = Math.floor((point.timeSec - firstBeatSec + 0.02) / beatSec)
    if (beat < 0 || beat >= beatCount) continue
    sums[beat]! += point.value
    counts[beat]!++
  }
  return sums.map((sum, beat) => counts[beat] ? sum / counts[beat]! : 0)
}

const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length

/**
 * Picks which beat starts the bar from where the band levels change: parts
 * enter and leave on bar lines. When no position stands out, the bar start the
 * grid already had is kept at a modest confidence.
 */
export function resolveAcousticDownbeat(input: {
  bpm: number
  beatOffsetSec: number
  durationSec: number
  bandLevels: readonly FeatureCurve[]
  keptBarStartSec: number
  timeSignature?: number
}): DownbeatResolution {
  const meter = input.timeSignature ?? 4
  const beatSec = 60 / input.bpm
  const beatCount = Math.max(0, Math.ceil((input.durationSec - input.beatOffsetSec) / beatSec))
  const levels = input.bandLevels.map(curve => meanPerBeat(curve, input.beatOffsetSec, beatSec, beatCount))
  const change = Array.from({ length: beatCount }, (_, beat) => (
    beat < meter || beat > beatCount - meter
      ? 0
      : levels.reduce((total, level) => total + Math.abs(
        average(level.slice(beat, beat + meter)) - average(level.slice(beat - meter, beat)),
      ), 0)
  ))

  const scores = new Array<number>(meter).fill(0)
  change.forEach((value, beat) => {
    if (value > 0 && value >= (change[beat - 1] ?? 0) && value >= (change[beat + 1] ?? 0)) {
      scores[beat % meter]! += value * value
    }
  })
  const total = scores.reduce((sum, score) => sum + score, 0)
  const phaseScores = scores.map(score => total > 0 ? score / total : 0)
  const [best = 0, second = 0] = [...phaseScores].sort((a, b) => b - a)
  const margin = best - second

  if (margin >= MIN_BAR_MARGIN) {
    return {
      phase: phaseScores.indexOf(best),
      confidence: Math.min(0.9, 0.6 + 0.5 * margin),
      phaseScores,
      fallbackReason: null,
      authoritative: false,
    }
  }
  const kept = Math.round((input.keptBarStartSec - input.beatOffsetSec) / beatSec)
  return {
    phase: ((kept % meter) + meter) % meter,
    confidence: KEPT_BAR_CONFIDENCE,
    phaseScores,
    fallbackReason: 'downbeat_phase_low_confidence',
    authoritative: false,
  }
}
