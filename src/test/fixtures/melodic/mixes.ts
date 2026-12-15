/** Original procedural arrangements, generated at runtime. All note/role truth is independent of inference. */
export interface MixTruth { midi: number; startSec: number; endSec: number; role: 'bass' | 'lead' | 'harmony' }
export interface MelodicMix { id: string; sampleRate: number; channels: Float32Array[]; durationSec: number; truth: MixTruth[] }
/** Challenge set kept separate from the arrangement acceptance targets. */
export function melodicChallenge(sampleRate = 22050): MelodicMix {
  const durationSec = 15, pcm = new Float32Array(sampleRate * durationSec), truth: MixTruth[] = []
  const note = (midi: number, startSec: number, endSec: number, timbre: 'sine' | 'saw' | 'distorted' = 'sine') => {
    truth.push({ midi, startSec, endSec, role: midi < 53 ? 'bass' : 'lead' })
    for (let i = Math.round(startSec * sampleRate); i < Math.round(endSec * sampleRate); i++) {
      const t = i / sampleRate - startSec, phase = 2 * Math.PI * 440 * 2 ** ((midi - 69) / 12) * t
      let voice = Math.sin(phase)
      if (timbre === 'saw') for (let harmonic = 2; harmonic <= 8; harmonic++) voice += Math.sin(phase * harmonic) / harmonic
      if (timbre === 'distorted') voice = Math.tanh(voice * 5)
      pcm[i] += .25 * voice * Math.max(0, Math.min(1, t / .008, (endSec - i / sampleRate) / .025))
    }
  }
  note(29, .3, 1.5); note(33, 1.9, 3.2)
  note(33, 3.6, 4.8); note(45, 3.6, 4.8)
  note(64, 5.2, 5.45); note(64, 5.65, 5.9); note(64, 6.1, 6.35)
  note(45, 7.2, 9.3, 'saw'); note(38, 9.7, 11.1, 'distorted')
  return { id: 'sub-octave-retrigger-saw-distortion', sampleRate, channels: [pcm], durationSec, truth }
}
export function controlledMelodicMix(bpm = 150, sampleRate = 22050, drumsOnly = false): MelodicMix {
  const beat = 60 / bpm, durationSec = 24 * beat + 1, length = Math.round(durationSec * sampleRate)
  const channels = [new Float32Array(length), new Float32Array(length)], truth: MixTruth[] = []
  const pitch = (midi: number, startSec: number, duration: number, role: MixTruth['role'], gain: number, pan: number) => {
    const endSec = startSec + duration
    truth.push({ midi, startSec, endSec, role })
    for (let i = Math.round(startSec * sampleRate); i < Math.min(length, Math.round(endSec * sampleRate)); i++) {
      const t = i / sampleRate - startSec, envelope = Math.max(0, Math.min(1, t / .008, (duration - t) / .025))
      const phase = 2 * Math.PI * 440 * 2 ** ((midi - 69) / 12) * t
      const voice = gain * envelope * (Math.sin(phase) + .25 * Math.sin(phase * 2) + .1 * Math.sin(phase * 3))
      channels[0][i] += voice * Math.sqrt((1 - pan) / 2); channels[1][i] += voice * Math.sqrt((1 + pan) / 2)
    }
  }
  if (!drumsOnly) {
    for (let bar = 0; bar < 6; bar++) {
      pitch([33, 40, 45][bar % 3], .4 + bar * 4 * beat, 3.5 * beat, 'bass', .24, 0)
      // A clean chord plus an independently moving upper voice; overlapping notes coexist.
      for (const midi of [60, 64, 67]) pitch(midi, .4 + bar * 4 * beat, 1.4 * beat, 'harmony', .095, (midi - 64) / 8)
      for (let step = 0; step < 4; step++) pitch([76, 79, 81, 79, 76, 74, 72, 74][(bar * 4 + step) % 8], .4 + (bar * 4 + step) * beat, step === 1 ? .1 : .7 * beat, 'lead', .24, .25)
    }
  }
  let seed = 74923
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 0xffffffff * 2 - 1 }
  for (let step = 0; step < 48; step++) {
    const start = .4 + step * beat / 2, snare = step % 8 === 2 || step % 8 === 6, kick = step % 4 === 0
    for (let i = Math.round(start * sampleRate); i < Math.min(length, Math.round((start + .16) * sampleRate)); i++) {
      const t = i / sampleRate - start, noise = random()
      const drum = .035 * noise * Math.exp(-t * 70) + (snare ? .14 * noise * Math.exp(-t * 24) : 0)
        + (kick ? .17 * Math.sin(2 * Math.PI * (48 * t + 82 * .02 * (1 - Math.exp(-t / .02)))) * Math.exp(-t * 28) : 0)
      channels[0][i] += drum; channels[1][i] += drum
    }
  }
  // Deterministic bus saturation/peak limiting, shared gain across the entire mix.
  for (const c of channels) for (let i = 0; i < length; i++) c[i] = Math.tanh(c[i] * 1.1)
  truth.sort((a, b) => a.startSec - b.startSec || a.endSec - b.endSec || a.midi - b.midi)
  return { id: `${drumsOnly ? 'drums' : 'arrangement'}-${bpm}`, sampleRate, channels, durationSec: length / sampleRate, truth }
}
