import { BASIC_PITCH } from '../config'
import { melodicConfigHash, melodicRevision } from '../identity'
import type { MelodicArtifact, MelodicNote } from '../types'
import { MELODIC_ALGORITHM_VERSION } from '../types'
export const note = (id: string, midi: number, startSec: number, endSec: number): MelodicNote => ({ id, midi, startSec, endSec, strength: .8, pitchConfidence: null, role: 'unknown', roleConfidence: null, evidence: 'mix-polyphonic', streamId: 'mix' })
export async function melodicFixture(notes: readonly MelodicNote[] = [note('bass', 45, 0, 1.6), note('short', 64, .3, .4), note('retrigger', 45, 1.6, 2)]): Promise<MelodicArtifact> {
  const contentKey = 'a'.repeat(64), pitches = notes.map(n => n.midi)
  return { schemaVersion: 1, algorithmVersion: MELODIC_ALGORITHM_VERSION, revision: await melodicRevision(contentKey), contentKey, createdAt: new Date(0).toISOString(), durationSec: 10,
    model: { id: BASIC_PITCH.id, version: BASIC_PITCH.version, sha256: BASIC_PITCH.sha256, backend: 'onnx-wasm', configHash: await melodicConfigHash() }, mode: 'polyphonic', streams: [{ id: 'mix', evidence: 'mix-polyphonic' }], notes,
    coverage: { startSec: 0, endSec: 10, complete: true }, diagnostics: { warningCodes: [], rejectedNotes: 0, mergedNotes: 0, noteCount: notes.length, processingMs: 1, pitchMin: notes.length ? Math.min(...pitches) : null, pitchMax: notes.length ? Math.max(...pitches) : null, roleMethod: 'test', truncated: false, timingResolutionSec: .01 } }
}
