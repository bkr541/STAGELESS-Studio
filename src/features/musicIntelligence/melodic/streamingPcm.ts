import { BASIC_PITCH } from './config'
import { createMelodicContentHasher, MELODIC_PCM_CHUNK_SECONDS } from './identity'
import { resampleMelodicPcm, validateMelodicPcm, validateMelodicSource } from './pcm'
/** At most one eight-second source window plus a model-rate mono buffer is retained.
 * Original-sample context keeps the sinc filter continuous at every boundary. */
export async function prepareStreamingMelodicPcm(input: { sampleRate: number; samples: number; channelCount: number; durationSec: number },
  read: (start: number, end: number, channel: number | null) => Promise<Float32Array[]>, progress: (value: number) => void = () => {}) {
  const { sampleRate, samples, channelCount, durationSec } = input
  validateMelodicSource(sampleRate, samples, channelCount, durationSec)
  const targetRate = BASIC_PITCH.sampleRate, chunkSize = sampleRate * MELODIC_PCM_CHUNK_SECONDS
  const context = Math.ceil(16 / (Math.min(1, targetRate / sampleRate) * .94)) + 2
  const output = new Float32Array(Math.round(samples * targetRate / sampleRate)), energies = new Float64Array(channelCount)
  const hasher = createMelodicContentHasher(sampleRate, samples, channelCount)
  let mixedEnergy = 0
  const pass = async (selectedChannel: number | null) => {
    for (let coreStart = 0; coreStart < samples; coreStart += chunkSize) {
      const coreEnd = Math.min(samples, coreStart + chunkSize), left = Math.max(0, coreStart - context), right = Math.min(samples, coreEnd + context)
      const channels = await read(left, right, selectedChannel)
      if (channels.length !== (selectedChannel === null ? channelCount : 1)) throw new Error('Invalid melodic stream channels.')
      validateMelodicPcm(channels, sampleRate, (right - left) / sampleRate)
      if (channels[0].length !== right - left) throw new Error('Invalid melodic stream window.')
      const mixed = new Float32Array(right - left)
      for (let i = 0; i < mixed.length; i++) {
        let sum = 0
        for (let ch = 0; ch < channels.length; ch++) {
          const v = Math.max(-1, Math.min(1, channels[ch][i])); sum += v
          if (selectedChannel === null && i >= coreStart - left && i < coreEnd - left) energies[ch] += v * v
        }
        mixed[i] = sum / channels.length
        if (selectedChannel === null && i >= coreStart - left && i < coreEnd - left) mixedEnergy += mixed[i] * mixed[i]
      }
      if (selectedChannel === null) await hasher.add(channels.map(c => c.subarray(coreStart - left, coreEnd - left)))
      const targetStart = Math.round(coreStart * targetRate / sampleRate), targetEnd = Math.round(coreEnd * targetRate / sampleRate)
      output.set(resampleMelodicPcm(mixed, sampleRate, targetRate, left, targetStart, targetEnd - targetStart), targetStart)
      progress(coreEnd / samples)
    }
  }
  await pass(null)
  let loudest = 0
  energies.forEach((value, ch) => { if (value > energies[loudest]) loudest = ch })
  const channelFallback = channelCount > 1 && mixedEnergy < energies[loudest] * .02
  if (channelFallback) await pass(loudest)
  return { pcm: output, contentKey: await hasher.finish(), channelFallback }
}
