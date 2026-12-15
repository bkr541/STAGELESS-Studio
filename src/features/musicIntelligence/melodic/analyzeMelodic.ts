import { BASIC_PITCH } from './config'
import { melodicConfigHash, melodicRevision } from './identity'
import { decodeBasicPitch } from './noteEvents'
import { inferMelodicRoles } from './roles'
import { refineMelodicNotes } from './tonalEvidence'
import { MELODIC_ALGORITHM_VERSION, type MelodicArtifact } from './types'
import type { TranscriptionProvider } from './providers/contracts'
export async function analyzeMelodic(pcm: Float32Array, durationSec: number, contentKey: string, provider: TranscriptionProvider, progress: (value: number) => void): Promise<MelodicArtifact> {
  const started = performance.now()
  const activations = await provider.infer(pcm, progress)
  const refined = refineMelodicNotes(decodeBasicPitch(activations, durationSec), pcm, BASIC_PITCH.sampleRate)
  const notes = inferMelodicRoles(refined.notes)
  let min = Infinity, max = -Infinity
  notes.forEach(n => { min = Math.min(min, n.midi); max = Math.max(max, n.midi) })
  return {
    schemaVersion: 1, algorithmVersion: MELODIC_ALGORITHM_VERSION, revision: await melodicRevision(contentKey), contentKey,
    createdAt: new Date().toISOString(), durationSec,
    model: { id: BASIC_PITCH.id, version: BASIC_PITCH.version, sha256: BASIC_PITCH.sha256, backend: 'onnx-wasm', configHash: await melodicConfigHash() },
    mode: 'polyphonic', streams: [{ id: 'mix', evidence: 'mix-polyphonic' }], notes,
    coverage: { startSec: 0, endSec: durationSec, complete: true },
    diagnostics: { warningCodes: ['FULL_MIX_ESTIMATES', 'UNCALIBRATED_ACTIVATIONS', 'EXPERIMENTAL_PROVIDER', 'PCM_PITCH_CORROBORATION'], rejectedNotes: refined.rejectedNotes, mergedNotes: refined.mergedNotes, noteCount: notes.length, processingMs: performance.now() - started, pitchMin: notes.length ? min : null, pitchMax: notes.length ? max : null, roleMethod: 'conservative-register-and-bounded-voice-path-v1', truncated: false, timingResolutionSec: 256 / 22050 },
  }
}
