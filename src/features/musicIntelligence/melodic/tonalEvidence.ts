import { midiToHz } from './noteEvents'
import type { MelodicNote } from './types'
import { MELODIC_CONFIG } from './config'
const config = MELODIC_CONFIG.pcmEvidence
const windows = new Map<number, { weights: Float64Array; sum: number }>()
/** PCM corroboration at the estimated absolute pitch. A spectral-energy ratio, never a probability or instrument label. */
function fundamental(pcm: Float32Array, sampleRate: number, midi: number, start: number, end: number, linePower = false) {
  const frequency = midiToHz(midi), length = Math.max(16, Math.min(Math.floor((end - start) * sampleRate), Math.ceil(Math.max(.025, 8 / frequency) * sampleRate)))
  let window = windows.get(length)
  if (!window) {
    const weights = Float64Array.from({ length }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / Math.max(1, length - 1)))
    window = { weights, sum: weights.reduce((a, b) => a + b, 0) }
    if (windows.size >= 64) windows.delete(windows.keys().next().value!)
    windows.set(length, window)
  }
  const offset = Math.max(0, Math.min(pcm.length - length, Math.round((start + end) * .5 * sampleRate - length / 2)))
  const coefficient = 2 * Math.cos(2 * Math.PI * frequency / sampleRate)
  let previous = 0, before = 0, energy = 0
  for (let i = 0; i < length; i++) {
    const value = pcm[offset + i] ?? 0, weight = window.weights[i]
    const current = value * weight + coefficient * previous - before
    before = previous; previous = current; energy += value * value * weight
  }
  const power = Math.max(0, previous * previous + before * before - coefficient * previous * before)
  return linePower ? 2 * power / (window.sum * window.sum) : energy < 1e-10 ? 0 : Math.max(0, Math.min(1, 2 * power / (window.sum * energy)))
}
export function refineMelodicNotes(notes: readonly MelodicNote[], pcm: Float32Array, sampleRate: number) {
  let rejectedNotes = 0, mergedNotes = 0
  const qualified: MelodicNote[] = []
  const measure = (n: MelodicNote) => {
    const duration = n.endSec - n.startSec
    const ratios = [.25, .5, .75].map(center => {
      const width = Math.min(duration * .75, Math.max(.025, 8 / midiToHz(n.midi)))
      const middle = Math.max(n.startSec + width / 2, Math.min(n.endSec - width / 2, n.startSec + duration * center))
      return fundamental(pcm, sampleRate, n.midi, middle - width / 2, middle + width / 2)
    }).sort((a, b) => a - b)
    const width = Math.min(duration * .45, Math.max(.025, 8 / midiToHz(n.midi)))
    const tuning = [.25, .75].map(center => {
      const middle = n.startSec + duration * center
      const bins = [-1.5, -.75, 0, .75, 1.5].map(offset => ({ offset, power: fundamental(pcm, sampleRate, n.midi + offset, middle - width / 2, middle + width / 2, true) }))
      return bins.sort((a, b) => b.power - a.power)[0].offset
    })
    return { fundamentalRatio: ratios[1], stable: ratios[0] >= config.minimumWindowRatio && (n.midi >= 53 || Math.abs(tuning[0] - tuning[1]) <= config.maximumLowTuningDrift), method: 'pcm-fundamental-v1' as const }
  }
  for (const n of notes) {
    const evidence = measure(n)
    if (evidence.fundamentalRatio < (n.midi < 53 ? config.minimumLowFundamentalRatio : config.minimumFundamentalRatio) || !evidence.stable) { rejectedNotes++; continue }
    qualified.push({ ...n, pitchEvidence: evidence })
  }
  // Merge touching fragments only if the measured per-pitch amplitude remains present
  // through the boundary. A real rest/rearticulation creates a band-energy trough.
  const last = new Map<number, number>(), output: MelodicNote[] = []
  for (const n of qualified) {
    const priorIndex = last.get(n.midi), prior = priorIndex === undefined ? null : output[priorIndex]
    if (prior && n.startSec >= prior.endSec - .001 && n.startSec - prior.endSec <= config.fragmentGapSec) {
      const boundary = (n.startSec + prior.endSec) / 2, width = Math.min(.04, (prior.endSec - prior.startSec) / 3, (n.endSec - n.startSec) / 3)
      const trough = fundamental(pcm, sampleRate, n.midi, boundary - width / 2, boundary + width / 2, true)
      const before = fundamental(pcm, sampleRate, n.midi, boundary - width * 2, boundary - width, true)
      const after = fundamental(pcm, sampleRate, n.midi, boundary + width, boundary + width * 2, true)
      if (trough > config.minimumBoundaryPower && trough >= Math.min(before, after) * config.boundaryPowerRatio) {
        output[priorIndex!] = { ...prior, endSec: n.endSec, strength: Math.max(prior.strength, n.strength), pitchEvidence: measure({ ...prior, endSec: n.endSec }) }; mergedNotes++; continue
      }
    }
    last.set(n.midi, output.length); output.push(n)
  }
  output.sort((a, b) => a.startSec - b.startSec || a.endSec - b.endSec || a.midi - b.midi)
  return { notes: output.map((n, i) => ({ ...n, id: `mix:${n.midi}:${Math.round(n.startSec * 1000)}:${Math.round(n.endSec * 1000)}:${i}` })), rejectedNotes, mergedNotes }
}
