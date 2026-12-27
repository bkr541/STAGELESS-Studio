import type { Track } from '../../../types'
import { boundTrackAnalysisForStorage } from '../trackAnalysisStorage'
import { MOTIF_VERSION, type MotifInput } from './types'

/** JSON with object keys in a fixed order: an analysis read back from the database does not keep the order it was written in. */
const canonical = (value: unknown) => JSON.stringify(value, (_key, v: unknown) =>
  v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, (v as Record<string, unknown>)[k]])) : v)

/**
 * What a saved motif result is looked up by. Everything here must be the same the next time this audio and analysis are loaded, so the
 * runtime track id, the playback URL (blob or signed) and the analysis timestamps are left out, and the analysis is taken as it is stored.
 */
export function motifIdentity(track: Track, input: MotifInput): string {
  const { trackId: _trackId, revision: _revision, analysis, ...rest } = input
  const { createdAt: _createdAt, lastGridRebuiltAt: _lastGridRebuiltAt, ...stored } = boundTrackAnalysisForStorage(analysis)
  return canonical({
    version: MOTIF_VERSION, input: { ...rest, analysis: stored },
    audio: { key: track.analysisRuntime.analysisKey, storage: track.storagePath, size: track.sourceFile?.size, modified: track.sourceFile?.lastModified },
  })
}
