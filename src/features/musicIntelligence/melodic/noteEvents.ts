// Decoder adapted from Spotify Basic Pitch (Apache-2.0), pinned in config.ts.
// Retains the reference onset/backward energy and residual-energy passes.
import { BASIC_PITCH, MELODIC_CONFIG, MELODIC_LIMITS } from './config'
import type { PitchActivations } from './providers/contracts'
import type { MelodicNote } from './types'
export const midiToHz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
export const hzToMidi = (hz: number) => 69 + 12 * Math.log2(hz / 440)
export const melodicNoteLabel = (midi: number) => `${['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'][midi % 12]}${Math.floor(midi / 12) - 1}`
/** Pinned upstream model_frames_to_time, including its published alignment correction. */
export function modelFrameToTime(frame: number): number {
  const offset = BASIC_PITCH.hop / BASIC_PITCH.sampleRate * (172 - BASIC_PITCH.samples / BASIC_PITCH.hop) + .0018
  return frame * BASIC_PITCH.hop / BASIC_PITCH.sampleRate - offset * Math.floor(frame / 172)
}
export function decodeBasicPitch({ frames, onsets, frameCount: n }: PitchActivations, durationSec: number): MelodicNote[] {
  if (frames.length !== n * 88 || onsets.length !== n * 88) throw new Error('Malformed melodic activation dimensions.')
  if (n < 2) return []
  const { frameThreshold, onsetThreshold, minimumFrames, energyTolerance } = MELODIC_CONFIG
  const inferred = MELODIC_CONFIG.inferOnsets ? onsets.slice() : onsets
  if (MELODIC_CONFIG.inferOnsets) {
    const differences = new Float32Array(frames.length)
    let maxOnset = 0, maxDifference = 0
    for (let i = 0; i < onsets.length; i++) maxOnset = Math.max(maxOnset, onsets[i])
    for (let t = 2; t < n; t++) for (let p = 0; p < 88; p++) {
      const i = t * 88 + p, diff = Math.max(0, Math.min(frames[i] - frames[i - 88], frames[i] - frames[i - 176]))
      differences[i] = diff; maxDifference = Math.max(maxDifference, diff)
    }
    if (maxDifference > 0) for (let i = 0; i < inferred.length; i++) inferred[i] = Math.max(inferred[i], differences[i] * maxOnset / maxDifference)
  }
  const remaining = frames.slice(), events: { start: number; end: number; pitch: number; strength: number }[] = []
  const erase = (time: number, pitch: number) => {
    for (let p = Math.max(0, pitch - 1); p <= Math.min(87, pitch + 1); p++) remaining[time * 88 + p] = 0
  }
  const add = (start: number, end: number, pitch: number) => {
    if (end - start <= minimumFrames) return
    if (events.length >= MELODIC_LIMITS.notes) throw new Error('Melodic note count exceeds the local artifact budget.')
    let strength = 0
    for (let t = start; t < end; t++) strength += frames[t * 88 + pitch]
    events.push({ start, end, pitch, strength: strength / (end - start) })
  }
  for (let start = n - 2; start >= 1; start--) for (let pitch = 87; pitch >= 0; pitch--) {
    const i = start * 88 + pitch, value = inferred[i]
    if (value < onsetThreshold || value <= inferred[i - 88] || value <= inferred[i + 88]) continue
    let end = start + 1, below = 0
    while (end < n - 1 && below < energyTolerance) { below = remaining[end * 88 + pitch] < frameThreshold ? below + 1 : 0; end++ }
    end -= below
    if (end - start <= minimumFrames) continue
    for (let t = start; t < end; t++) erase(t, pitch)
    add(start, end, pitch)
  }
  // A sorted peak list replaces the reference repeated global argmax scans.
  const peaks: number[] = []
  for (let i = 0; i < remaining.length; i++) if (remaining[i] > frameThreshold) peaks.push(i)
  peaks.sort((a, b) => remaining[b] - remaining[a] || a - b)
  for (const peak of peaks) {
    if (remaining[peak] <= frameThreshold) continue
    const mid = Math.floor(peak / 88), pitch = peak % 88
    remaining[peak] = 0
    let t = mid + 1, below = 0
    while (t < n - 1 && below < energyTolerance) { below = remaining[t * 88 + pitch] < frameThreshold ? below + 1 : 0; erase(t, pitch); t++ }
    const end = t - 1 - below
    t = mid - 1; below = 0
    while (t > 0 && below < energyTolerance) { below = remaining[t * 88 + pitch] < frameThreshold ? below + 1 : 0; erase(t, pitch); t-- }
    add(t + 1 + below, end, pitch)
  }
  const sorted = events.map(e => ({ startSec: Math.max(0, modelFrameToTime(e.start)), endSec: Math.min(durationSec, modelFrameToTime(e.end)), midi: e.pitch + 21, strength: e.strength }))
    .filter(e => e.endSec > e.startSec && e.endSec - e.startSec >= .06)
    .sort((a, b) => a.startSec - b.startSec || a.endSec - b.endSec || a.midi - b.midi)
  return sorted.map((e, ordinal) => ({ ...e, id: `mix:${e.midi}:${Math.round(e.startSec * 1000)}:${Math.round(e.endSec * 1000)}:${ordinal}`, pitchConfidence: null, role: 'unknown', roleConfidence: null, evidence: 'mix-polyphonic', streamId: 'mix' }))
}
