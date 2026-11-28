import { describe, expect, it } from 'vitest'
import { analyzeMotifs, trustedPhrases } from '../analyzeMotifs'
import { completeLink, Spectrum, unit } from '../numeric'
import { sourceSnapshot } from '../sourceSnapshot'
import { validMotif } from '../storage'
import type { MotifInput } from '../types'
import type { TrackIntelligenceAnalysis } from '../../types'
import type { Track } from '../../../../types'
function input(): MotifInput {
  return { trackId: 'synthetic', revision: 'one', durationSec: 2, effectiveGrid: [], effectiveBpm: null, originalGrid: [], phrases: [], sections: [], curves: {}, analysis: {
    analysisVersion: 'test', durationMs: 2000, bpm: null, barFeatures: [], beatGrid: [], downbeats: [], phrases: [], sections: [], semanticMoments: [],
    energyCurves: { instant: [], shortTerm: [], bass: [], mid: [], high: [] }, spectralCurves: { centroid: [], flux: [], complexity: [] },
  } as unknown as TrackIntelligenceAnalysis }
}
describe('motif numerical and source contracts', () => {
  it('complete-link refuses a non-transitive family', () => {
    const s = new Float64Array([1,.97,.80,.97,1,.96,.80,.96,1])
    expect(completeLink(s, 3, .94)).toEqual([[0,1],[2]])
  })
  it('windowed FFT resolves a known sinusoid without changing the samples', () => {
    const y = Float32Array.from({ length: 2048 }, (_, i) => Math.sin(2 * Math.PI * 125 * i / 16000)), before = y.slice()
    const spectrum = new Spectrum(2048).magnitude(y, 0)
    expect(spectrum.indexOf(Math.max(...spectrum))).toBe(16)
    expect(y).toEqual(before)
    expect(unit([3,4])).toEqual([.59999999988,.79999999984])
  })
  it('retains null-grid silence without fabricated beat counts or recurrence', () => {
    const source = input(), before = JSON.stringify(source)
    const result = analyzeMotifs(source, [new Float32Array(32000)], 16000)
    expect(result.passages).toHaveLength(1)
    expect(result.passages[0]).toMatchObject({ startSec: 0, endSec: 2, role: 'rest', durationBeats: null, familyId: null })
    expect(result.low).toEqual([]); expect(result.percussion).toEqual([]); expect(result.tonal).toEqual([])
    expect(result.gridReference.source).toBe('fallback'); expect(validMotif(result)).toBe(true)
    expect(JSON.stringify(source)).toBe(before)
    const corrupt = structuredClone(result); corrupt.passages[0].endSec = 1
    expect(validMotif(corrupt)).toBe(false)
  })
  it('preserves distinct exact PSSI anchors less than four milliseconds apart', () => {
    const source = input()
    source.phrases = [{ phraseIndex: 0, startBeat: 1, endBeat: 3, startTimeSec: 0, endTimeSec: 1, sourceLabel: 'Up 3', rekordboxKind: 'up' }, { phraseIndex: 1, startBeat: 3, endBeat: 5, startTimeSec: 1, endTimeSec: 2, fillStartTimeSec: 1.002, sourceLabel: 'Chorus 1', rekordboxKind: 'chorus' }] as MotifInput['phrases']
    source.integrity = { detected: true, version: 0, entrySize: 24, declaredEntryCount: 2, readableEntryCount: 2, complete: true, masked: false, supported: true, warnings: [] }
    const result = analyzeMotifs(source, [new Float32Array(32000)], 16000)
    expect(result.boundaries.map(b=>b.timeSec)).toContain(1)
    expect(result.boundaries.map(b=>b.timeSec)).toContain(1.002)
    expect(result.passages.some(p=>p.startSec===1 && p.endSec===1.002)).toBe(true)
  })
  it('rejects partial source metadata as an authority', () => {
    const source = input()
    source.phrases = [{ startTimeSec: 0, endTimeSec: 2, fillStartTimeSec: 1 }] as MotifInput['phrases']
    source.integrity = { detected: true, complete: false, supported: true, warnings: [] } as unknown as MotifInput['integrity']
    const result = analyzeMotifs(source, [new Float32Array(32000)], 16000)
    expect(result.boundaries).toHaveLength(2)
    expect(result.warnings.join(' ')).toContain('integrity')
    expect(trustedPhrases({ ...source, integrity: { supported: false } as MotifInput['integrity'] })).toBe(false)
  })
  it('recognizes repeated clean tonal attacks while leaving pitch explicitly estimated', () => {
    const source = input(); source.durationSec = 4; source.analysis.durationMs = 4000
    const y = new Float32Array(64000)
    for (const t of [.5, 1, 1.5, 2, 2.5, 3]) for (let i = 0; i < 4800; i++) y[Math.round(t * 16000) + i] = .7 * Math.sin(2 * Math.PI * 130.81278265 * i / 16000) * Math.min(1, i / 80) * Math.exp(-i / 1800)
    const result = analyzeMotifs(source, [y], 16000)
    expect(result.low.filter(e => e.midi === 48).length).toBeGreaterThanOrEqual(3)
    expect(result.low.some(e => e.familyId === 'B01')).toBe(true)
    expect(result.passages.every(p => p.durationBeats === null && p.familyId === null)).toBe(true)
  })
  it('keeps an imported reference grid separate from an effective override', () => {
    const a = input().analysis
    a.rekordboxSourceData = { phrases: [{ sourceLabel: 'Chorus 2' }] } as unknown as TrackIntelligenceAnalysis['rekordboxSourceData']
    const track = { id:'track', importedRekordboxPhrases: [], importedAnalysisSeed: { beatGrid: [{ timeSec:.2 }], rekordboxPhrases:[] }, analysisRuntime: { effectiveBeatGrid:[{timeSec:.4}], bpmOverride:100, gridStale:true } } as unknown as Track
    const snapshot = sourceSnapshot(track, a, [])
    expect(snapshot.originalGrid[0].timeSec).toBe(.2)
    expect(snapshot.effectiveGrid[0].timeSec).toBe(.4)
    expect(snapshot.phrases[0].sourceLabel).toBe('Chorus 2')
    expect(snapshot.originalGrid).not.toBe(snapshot.effectiveGrid)
    expect(snapshot.gridStale).toBe(true)
  })
})
