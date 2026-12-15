/** Generated sine mixtures; no third-party recordings. Deliberately includes a 100-ms note under a held bass. */
export const melodicGroundTruth = [
  { midi: 45, startSec: .3, endSec: 1.9 }, { midi: 64, startSec: .7, endSec: .8 },
  { midi: 60, startSec: 2.2, endSec: 3.2 }, { midi: 64, startSec: 2.2, endSec: 3.2 }, { midi: 67, startSec: 2.2, endSec: 3.2 },
] as const
export function melodicSyntheticPcm(sampleRate = 22050): Float32Array {
  const pcm = new Float32Array(sampleRate * 4)
  for (const n of melodicGroundTruth) for (let i = Math.round(n.startSec * sampleRate); i < Math.round(n.endSec * sampleRate); i++) {
    const t = i / sampleRate, envelope = Math.max(0, Math.min(1, (t - n.startSec) / .005, (n.endSec - t) / .005))
    pcm[i] += .22 * envelope * Math.sin(2 * Math.PI * 440 * 2 ** ((n.midi - 69) / 12) * t)
  }
  return pcm
}
/** Float WAV keeps the fixture sample values reviewable and generated at runtime. */
export function melodicFixtureWav(pcm: Float32Array, sampleRate = 22050): ArrayBuffer {
  const buffer = new ArrayBuffer(44 + pcm.byteLength), view = new DataView(buffer)
  const text = (offset: number, value: string) => Array.from(value).forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)))
  text(0, 'RIFF'); view.setUint32(4, buffer.byteLength - 8, true); text(8, 'WAVE'); text(12, 'fmt '); view.setUint32(16, 16, true)
  view.setUint16(20, 3, true); view.setUint16(22, 1, true); view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 4, true); view.setUint16(32, 4, true); view.setUint16(34, 32, true)
  text(36, 'data'); view.setUint32(40, pcm.byteLength, true); new Float32Array(buffer, 44).set(pcm)
  return buffer
}
