import { describe, expect, it, afterEach } from 'vitest'
import { analyzeArrangement, compareSequences, coordinate } from '../analyzeArrangement'
import { getArrangementArtifact, publishArrangement, sampleArrangement } from '../runtime'
import { validArrangement } from '../storage'
import { sound, syntheticArrangement } from './fixtures'

afterEach(()=>publishArrangement(null))
describe('ordered musical arrangement',()=>{
  it('uses actual adjacent grid timestamps through tempo changes',()=>{
    expect(coordinate([{timeSec:0,beat:0},{timeSec:.5,beat:1},{timeSec:1.25,beat:2}],.875)).toBe(1.5)
    expect(coordinate([],1)).toBeNull()
  })
  it('distinguishes timing, timbre and transposition with one bounded edit',()=>{
    const a=[0,.5,1,1.5].map(t=>sound(t)),b=[4,4.5,5,5.5].map(t=>sound(t,'B02',55))
    expect(compareSequences(a,b).score).toBeCloseTo(1);expect(compareSequences(a,b).variant).toBe(true)
    expect(compareSequences(a,b.map(e=>({...e,timbreDescriptor:[0,1]}))).score).toBeLessThan(.85)
    expect(compareSequences(a,[b[0],b[2],b[3]]).score).toBeGreaterThanOrEqual(.85)
    expect(compareSequences(a,[4,4.7,5.4,6.1].map(t=>sound(t))).score).toBeLessThan(.85)
  })
  it('retains concurrent lanes, independent returns, boundaries and explicit semantic authority',()=>{
    const {artifact,input,motif}=syntheticArrangement(),before=JSON.stringify({input,motif})
    expect(artifact.motifs.length).toBeGreaterThan(0)
    expect(new Set(artifact.occurrences.map(o=>o.lane)).size).toBe(3)
    expect(artifact.activity.some(a=>a.state==='return')).toBe(true)
    expect(artifact.impacts.filter(i=>i.eligible).map(i=>i.id)).toEqual(['impact'])
    expect(artifact.impacts.find(i=>i.id==='candidate')?.eligible).toBe(false)
    expect(artifact.occurrences.every(o=>o.endSec<=motif.passages[o.passageIndex].endSec)).toBe(true)
    expect(validArrangement(artifact)).toBe(true)
    expect(JSON.stringify({input,motif})).toBe(before)
    expect(analyzeArrangement(input,motif).occurrences).toEqual(artifact.occurrences)
  })
  it('publishes only matching tracks/revisions and reconstructs without replaying attacks',()=>{
    const {artifact}=syntheticArrangement();publishArrangement(artifact)
    expect(getArrangementArtifact('other')).toBeNull();expect(getArrangementArtifact('synthetic','other')).toBeNull()
    expect(sampleArrangement(artifact,9.8).activeRestIds).toContain('stop')
    const first=sampleArrangement(artifact,4.55);sampleArrangement(artifact,11);expect(sampleArrangement(artifact,4.55)).toEqual(first)
    const corrupt=structuredClone(artifact);corrupt.sounds[0].startSec=NaN;expect(validArrangement(corrupt)).toBe(false)
    const missingEvents=structuredClone(artifact);missingEvents.occurrences[0].soundEventIds=['missing'];expect(validArrangement(missingEvents)).toBe(false)
  })
})
