import { BASIC_PITCH, MELODIC_LIMITS } from './config'
export function validateMelodicSource(sampleRate: number, length: number, channelCount: number, durationSec: number): void {
  if (!Number.isInteger(sampleRate) || sampleRate < 8000 || sampleRate > 192000 || !Number.isInteger(length) || length <= 0 || !Number.isInteger(channelCount) || channelCount < 1 || channelCount > 8
    || !Number.isFinite(durationSec) || durationSec <= 0 || Math.abs(length / sampleRate - durationSec) > 1 / sampleRate
    || durationSec > MELODIC_LIMITS.durationSec || channelCount * length * 4 > MELODIC_LIMITS.sourceBytes) throw new Error('Unsupported melodic source size, duration, or sample rate.')
}
export function validateMelodicPcm(channels: readonly Float32Array[], sampleRate: number, durationSec: number): void {
  const length = channels[0]?.length ?? 0
  validateMelodicSource(sampleRate, length, channels.length, durationSec)
  if (!channels.every(c => c instanceof Float32Array && c.length === length)) throw new Error('Unequal melodic channel lengths.')
  for (const channel of channels) for (const value of channel) if (!Number.isFinite(value)) throw new Error('Nonfinite melodic PCM.')
}
/** Average mix, with deterministic loudest-channel fallback for near antiphase cancellation. No chunk normalization. */
export function mixMelodicPcm(channels: readonly Float32Array[]): { mono: Float32Array; channelFallback: boolean } {
  const length = channels[0].length, energy = new Float64Array(channels.length)
  const mono = new Float32Array(length)
  let mixed = 0
  for (let i = 0; i < length; i++) {
    let sum = 0
    channels.forEach((c, ch) => { const v = Math.max(-1, Math.min(1, c[i])); energy[ch] += v * v; sum += v })
    mono[i] = sum / channels.length; mixed += mono[i] * mono[i]
  }
  let loudest = 0
  energy.forEach((e, i) => { if (e > energy[loudest]) loudest = i })
  const channelFallback = channels.length > 1 && mixed < energy[loudest] * .02
  if (channelFallback) for (let i = 0; i < length; i++) mono[i] = Math.max(-1, Math.min(1, channels[loudest][i]))
  return { mono, channelFallback }
}
/** Windowed-sinc low-pass resampler, in the worker. Sample positions always derive from the original index. */
export function resampleMelodicPcm(input: Float32Array, sourceRate: number, targetRate = BASIC_PITCH.sampleRate, sourceOffset = 0, targetOffset = 0, targetLength = Math.round(input.length * targetRate / sourceRate)): Float32Array {
  if (sourceRate === targetRate) return input.subarray(targetOffset - sourceOffset, targetOffset - sourceOffset + targetLength)
  const result = new Float32Array(targetLength)
  const cutoff = Math.min(1, targetRate / sourceRate) * .94, radius = Math.ceil(16 / cutoff)
  const gcd = (a: number, b: number): number => b ? gcd(b, a % b) : a
  const phases = targetRate / gcd(sourceRate, targetRate)
  // Standard audio rates have only 1/147/441 rational phases. Reuse exact filter
  // coefficients rather than evaluating trigonometry hundreds of millions of times.
  const kernels = phases <= 1024 ? Array.from({ length: phases }, (_, phase) => {
    const fraction = phase * sourceRate / targetRate % 1
    const weights = Float64Array.from({ length: radius * 2 + 1 }, (_, index) => {
      const d = index - radius - fraction, x = Math.PI * d * cutoff
      return (x === 0 ? cutoff : Math.sin(x) / (Math.PI * d)) * (.5 + .5 * Math.cos(Math.PI * d / radius))
    })
    return weights
  }) : null
  for (let i = 0; i < result.length; i++) {
    const position = (i + targetOffset) * sourceRate / targetRate - sourceOffset, center = Math.floor(position)
    let sum = 0, weight = 0
    const kernel = kernels?.[(i + targetOffset) % phases]
    for (let j = Math.max(0, center - radius); j <= Math.min(input.length - 1, center + radius); j++) {
      const d = j - position, x = Math.PI * d * cutoff
      const w = kernel ? kernel[j - center + radius] : (x === 0 ? cutoff : Math.sin(x) / (Math.PI * d)) * (.5 + .5 * Math.cos(Math.PI * d / radius))
      sum += input[j] * w; weight += w
    }
    result[i] = weight ? sum / weight : 0
  }
  return result
}
