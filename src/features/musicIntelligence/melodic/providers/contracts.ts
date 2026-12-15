export interface PitchActivations { frames: Float32Array; onsets: Float32Array; frameCount: number }
export interface TranscriptionProvider {
  infer(pcm: Float32Array, progress: (value: number) => void, signal?: AbortSignal): Promise<PitchActivations>
  release(): Promise<void>
}
/** Optional future evidence; energy curves never satisfy this PCM contract. */
export interface StemPcmProvider {
  read(contentKey: string, signal?: AbortSignal): Promise<{
    contentKey: string; sampleRate: number; channels: readonly Float32Array[]; offsetSec: number
    stem: 'bass' | 'vocals' | 'other'; model: string; version: string; provenance: string
  } | null>
}
