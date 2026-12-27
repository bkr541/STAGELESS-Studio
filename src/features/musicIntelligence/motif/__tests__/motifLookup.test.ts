// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import type { Track } from '../../../../types'
import type { TrackIntelligenceAnalysis } from '../../types'
import { motifIdentity } from '../identity'
import { medianAt, middleOf, slidingMedian } from '../numeric'
import { sourceSnapshot } from '../sourceSnapshot'

const analysis = (createdAt: string): TrackIntelligenceAnalysis => ({
  analysisVersion: 'test', createdAt, durationMs: 2000, bpm: 128, barFeatures: [], beatGrid: [], downbeats: [], phrases: [], sections: [], semanticMoments: [],
  energyCurves: { instant: [], shortTerm: [{ timeSec: 0, value: .4 }], bass: [], mid: [], high: [] }, spectralCurves: { centroid: [], flux: [], complexity: [] },
} as unknown as TrackIntelligenceAnalysis)
const track = (id: string, url: string, extra: Partial<Track> = {}) =>
  ({ id, url, storagePath: 'user/track.wav', analysisRuntime: { analysisKey: 'u:https://host/track.wav:v1', effectiveBeatGrid: null, bpmOverride: null, gridStale: false }, ...extra }) as unknown as Track
const identity = (t: Track, a: TrackIntelligenceAnalysis) => motifIdentity(t, sourceSnapshot(t, a, []))
/** What a database column does to an object: same values, different key order. */
const reordered = (value: unknown): unknown => Array.isArray(value) ? value.map(reordered)
  : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).reverse().map(([k, v]) => [k, reordered(v)])) : value

describe('saved motif lookup', () => {
  it('is the same after a reload: new runtime id, re-signed URL, new analysis timestamp and reordered keys', () => {
    const first = identity(track('runtime-1', 'https://host/track.wav?token=aaa'), analysis('2026-01-01T00:00:00Z'))
    const later = identity(track('runtime-2', 'https://host/track.wav?token=bbb'), reordered(analysis('2026-02-02T00:00:00Z')) as TrackIntelligenceAnalysis)
    expect(later).toBe(first)
  })
  it('still changes when the audio or the analysis does', () => {
    const base = identity(track('a', 'blob:1'), analysis('x'))
    const changed = analysis('x'); changed.energyCurves.shortTerm[0]!.value = .5
    expect(identity(track('a', 'blob:1'), changed)).not.toBe(base)
    expect(identity(track('a', 'blob:1', { storagePath: 'user/other.wav' }), analysis('x'))).not.toBe(base)
    expect(identity(track('a', 'blob:1', { sourceFile: { size: 10, lastModified: 1 } as File }), analysis('x'))).not.toBe(base)
  })
})
describe('motif medians', () => {
  it('matches the sorted median for every position, ties and edges included', () => {
    let seed = 11
    const values = Float64Array.from({ length: 300 }, () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) % 9)
    for (const radius of [3, 7, 25]) expect(Array.from(slidingMedian(values, radius))).toEqual(Array.from(values, (_, i) => medianAt(values, i, radius)))
    for (let i = 3; i < 297; i += 7) expect(middleOf(values.slice(i - 3, i + 4))).toBe(medianAt(values, i, 3))
  })
})
