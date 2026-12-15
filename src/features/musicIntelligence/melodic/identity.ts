import { BASIC_PITCH, MELODIC_CONFIG } from './config'
import { MELODIC_ALGORITHM_VERSION } from './types'
export async function sha256(bytes: BufferSource): Promise<string> {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), n => n.toString(16).padStart(2, '0')).join('')
}
export const hashText = (text: string) => sha256(new TextEncoder().encode(text))
export const melodicConfigHash = () => hashText(JSON.stringify(MELODIC_CONFIG))
export const MELODIC_PCM_CHUNK_SECONDS = 8
export function createMelodicContentHasher(sampleRate: number, samples: number, channelCount: number) {
  const hashes: string[][] = Array.from({ length: channelCount }, () => [])
  return {
    async add(channels: readonly Float32Array[]) {
      if (channels.length !== channelCount) throw new Error('Melodic hash channel mismatch.')
      for (let ch = 0; ch < channelCount; ch++) hashes[ch].push(await sha256(channels[ch] as Float32Array<ArrayBuffer>))
    },
    finish: () => hashText(JSON.stringify({ schema: 'decoded-pcm-chunks-v2', sampleRate, samples, channels: hashes })),
  }
}
/** Hash exact decoded PCM, including channel order and sample rate. Never use a URL, grid, or runtime ID as content identity. */
export async function melodicContentKey(channels: readonly Float32Array[], sampleRate: number): Promise<string> {
  const samples = channels[0]?.length ?? 0, hasher = createMelodicContentHasher(sampleRate, samples, channels.length), chunk = sampleRate * MELODIC_PCM_CHUNK_SECONDS
  for (let i = 0; i < samples; i += chunk) await hasher.add(channels.map(c => c.subarray(i, Math.min(samples, i + chunk))))
  return hasher.finish()
}
export async function melodicRevision(contentKey: string): Promise<string> {
  return hashText([contentKey, MELODIC_ALGORITHM_VERSION, BASIC_PITCH.sha256, await melodicConfigHash()].join(':'))
}
