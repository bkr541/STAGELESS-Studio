import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { AcceleratorScene } from '../modules/accelerator/AcceleratorScene'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'
import { bindMelodicArtifact, clearMelodicBinding, sampleMelodicAt } from '../../../../features/musicIntelligence/melodic/runtime'
import { melodicFixture } from '../../../../features/musicIntelligence/melodic/__tests__/fixtures'
import { Cinema2AudioIntelligenceBridge } from '../audio/Cinema2AudioIntelligenceBridge'
import { selectCinema2MelodicAudio } from '../audio/Cinema2MelodicAudioDelivery'
import { DEFAULT_MI_FRAME } from '../../../../features/musicIntelligence/constants'
import { afterEach, describe, expect, it } from 'vitest'
import type { MelodicFrame, MelodicNote, MelodicActiveNote } from '../../../../features/musicIntelligence/melodic/types'
import { acceleratorLane, projectAcceleratorNotes, ACCELERATOR_NOTE_LIMIT, ACCELERATOR_FLIGHT_SEC, type AcceleratorCartridge } from '../modules/accelerator/AcceleratorNotes'
import { CINEMA2_ACCELERATOR_PRESET_MANIFEST as manifest } from '../presets/Cinema2AcceleratorPreset'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { AcceleratorPerformance, ACCELERATOR_PATTERNS, ACCELERATOR_SIGNALS, acceleratorPatternLevel } from '../modules/accelerator/AcceleratorPerformance'
import { ACCELERATOR_MUSICAL_AUTHORING } from '../modules/accelerator/AcceleratorMusicalAuthoring'
import { validMusicalAuthoring } from '../choreography/musical/MusicalChoreography'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'

function note(id: string, midi: number, startSec: number, endSec: number): MelodicNote {
  return { id, midi, startSec, endSec, strength: .8, pitchConfidence: null, roleConfidence: null, role: 'unknown', evidence: 'mix-polyphonic', streamId: 'mix' }
}
function snapshot(timeSec: number, notes: MelodicNote[], epoch = 1): MelodicFrame {
  const active: MelodicActiveNote[] = notes.filter(n => n.startSec <= timeSec && n.endSec > timeSec).map(n => ({ ...n, progress: (timeSec-n.startSec)/(n.endSec-n.startSec), elapsedSec:timeSec-n.startSec, remainingSec:n.endSec-timeSec, currentCents:null }))
  return { trackId:'track',sourceId:'file',revision:'r',contentKey:'c',timeSec,mode:'polyphonic',epoch,playing:true,zeroOnsetsEmitted:false,active,recent:notes.filter(n=>n.endSec<=timeSec),upcoming:notes.filter(n=>n.startSec>timeSec),events:[],window:{historySec:2,lookaheadSec:4,complete:true,overflow:false},roles:{} as MelodicFrame['roles'],polyphony:active.length,pitchRange:null,discontinuity:false,coverageComplete:true }
}
afterEach(clearMelodicBinding)
describe('ACCELERATOR', () => {
  it('compiles the authored and catalog-covered native manifests with six patterns and five palette roles', () => {
    expect(compileCinema2NativePreset(manifest).diagnostics).toEqual([])
    expect(compileCinema2NativePreset(withCinema2AutoCoverage(manifest)).diagnostics).toEqual([])
    expect(validateCinema2PresetAuthoringConventions({role:'reference',manifest}).diagnostics).toEqual([])
    expect(manifest.parameters?.find(p=>p.label==='Pattern')?.options).toHaveLength(6)
    expect(manifest.parameters?.filter(p=>p.designParentGroup==='palette')).toHaveLength(5)
  })
  it('maps ordered MIDI into fixed lanes and preserves chord identities and duration', () => {
    const out: AcceleratorCartridge[]=[]
    projectAcceleratorNotes(snapshot(1.05,[note('short',45,1,1.12),note('held',64,1,2.5),note('overlap',64,1,2)]),out)
    expect(out.map(n=>n.id)).toEqual(['short','held','overlap'])
    expect(out[1]!.length).toBeGreaterThan(out[0]!.length*5)
    expect(out[1]!.lane).toBe(out[2]!.lane)
    expect([out[1]!.x,out[1]!.y]).not.toEqual([out[2]!.x,out[2]!.y])
    expect(acceleratorLane(21)).toBe(0);expect(acceleratorLane(108)).toBe(5)
    expect(acceleratorLane(64)).toBeGreaterThan(acceleratorLane(45))
  })
  it('reconstructs held state on seek, projects real lookahead, releases and clears on absent data', () => {
    const out: AcceleratorCartridge[]=[];const notes=[note('held',60,1,3),note('next',67,3,3.1)]
    projectAcceleratorNotes(snapshot(2,notes),out);const first=out.map(n=>({...n}))
    projectAcceleratorNotes(snapshot(2,notes,5),out);expect(out).toEqual(first)
    expect(out.find(n=>n.id==='next')?.active).toBe(false)
    projectAcceleratorNotes(snapshot(3.1,notes),out);expect(out.find(n=>n.id==='held')?.active).toBe(false)
    projectAcceleratorNotes(snapshot(3.5,notes),out);expect(out.find(n=>n.id==='held')?.state).toBe('transit')
    projectAcceleratorNotes(snapshot(3.5+ACCELERATOR_FLIGHT_SEC,notes),out);expect(out).toHaveLength(0)
    projectAcceleratorNotes(null,out);expect(out).toHaveLength(0)
  })
  it('keeps all six architectural fields distinct without fabricating notes', () => {
    const fields = ACCELERATOR_PATTERNS.map(pattern => {
      const performance = new AcceleratorPerformance(() => .5)
      const context: Cinema2ModuleUpdateContext = {
        frame: { frameId: 1, timestampMs: 1300, elapsedTimeSec: 1.3, deltaTimeSec: .1, contextGeneration: 1, viewport: {width:1600,height:900,dpr:1}, audio: null, director: null, transport:{sourcePresent:true,playing:true,paused:false,analysisActive:true,animationActive:true,timeSec:1.3,trackId:'test'} },
        parameters: { get: name => name === 'pattern' ? pattern.value : undefined, getAuthored: () => undefined, resolve: () => null },
        targets: {} as Cinema2ModuleUpdateContext['targets'],
      }
      performance.update(context)
      expect(performance.notes).toHaveLength(0)
      return Array.from(performance.portal).map(n=>n.toFixed(4)).join(',')
    })
    expect(new Set(fields).size).toBe(6)
  })
  it('bounds dense windows and prioritizes active notes, with reusable records',()=>{
    const out:AcceleratorCartridge[]=[],pool:AcceleratorCartridge[]=[]
    const n=[note('active',60,0,5),...Array.from({length:180},(_,i)=>note(`next${i}`,30+i%70,2,2.1))]
    projectAcceleratorNotes(snapshot(1,n),out,pool);expect(out).toHaveLength(ACCELERATOR_NOTE_LIMIT);expect(out[0]!.id).toBe('active')
    const first=out[0];projectAcceleratorNotes(snapshot(1.1,n),out,pool);expect(out[0]).toBe(first)
  })
})

function delivery(timeSec:number,paused=false,transportTime=timeSec){
 const melodic=sampleMelodicAt('track','file',timeSec,!paused)
 const bridge=new Cinema2AudioIntelligenceBridge({getFrame:()=>({...DEFAULT_MI_FRAME,frameId:1,timeSec,trackId:'track',sourceId:'file',melodic,capabilities:{...DEFAULT_MI_FRAME.capabilities!,melodicNotes:!!melodic}}),getPublicationMeta:()=>({sequence:1,publishedAtMs:timeSec*1000,publisherId:'accelerator-test',kind:'frame'})})
 const audio=bridge.capture(1)
 const transport={sourcePresent:true,playing:!paused,paused,analysisActive:!paused,animationActive:!paused,timeSec:transportTime,trackId:'track'}
 return {audio,transport}
}
it('delivers real shared notes through the bridge, retains released payloads and reconstructs them after a seek',async()=>{
 bindMelodicArtifact(await melodicFixture([note('short',45,.3,.45),note('held',64,.3,2.8)]),'track','file')
 const performance=new AcceleratorPerformance(()=>.5)
 const update=(time:number,paused=false)=>{
  const {audio,transport}=delivery(time,paused)
  performance.update({frame:{frameId:1,timestampMs:time*1000,elapsedTimeSec:time,deltaTimeSec:.1,contextGeneration:1,viewport:{width:1600,height:900,dpr:1},audio,transport,director:null},parameters:{get:key=>key==='masterIntensity'?.85:undefined,getAuthored:()=>undefined,resolve:()=>null},targets:{} as Cinema2ModuleUpdateContext['targets']} as Cinema2ModuleUpdateContext)
 }
 update(.4);expect(performance.notes.map(n=>n.id)).toContain('short')
 update(3.5);const short=performance.notes.find(n=>n.id==='short')!;expect(short.state).toBe('transit');expect(short.active).toBe(false)
 const position=short.z;update(4);expect(performance.notes.find(n=>n.id==='short')!.z).toBeLessThan(position)
 update(3.5,true);expect(performance.notes.find(n=>n.id==='short')!.z).toBe(position)
 expect(performance.melodicAvailable).toBe(true)
 update(.3+ACCELERATOR_FLIGHT_SEC+.03);expect(performance.notes.find(n=>n.id==='short')!.arriving).toBe(true);expect(performance.aperture).toBeGreaterThan(0)
 update(9);expect(performance.notes).toHaveLength(0)
})
it('accepts paused note snapshots while rejecting stopped, stale or wrong-track evidence',async()=>{
 bindMelodicArtifact(await melodicFixture(),'track','file')
 const {audio,transport}=delivery(.4,true)
 expect(selectCinema2MelodicAudio(audio,transport)).toBe(audio)
 expect(selectCinema2MelodicAudio(audio,{...transport,sourcePresent:false})).toBeNull()
 expect(selectCinema2MelodicAudio(audio,{...transport,paused:false,playing:false})).toBeNull()
 expect(selectCinema2MelodicAudio(audio,{...transport,trackId:'another'})).toBeNull()
 expect(selectCinema2MelodicAudio(audio,{...transport,timeSec:5})).toBeNull()
})
it('honors a bounded canonical history query without changing legacy unbounded reads',async()=>{
 const {queryMelodicRange}=await import('../../../../features/musicIntelligence/melodic/runtime')
 bindMelodicArtifact(await melodicFixture(Array.from({length:20},(_,i)=>note(`n${i}`,45+i,0,1))),'track','file')
 expect(queryMelodicRange('track','file',0,1,5)).toHaveLength(5)
 expect(queryMelodicRange('track','file',0,1)).toHaveLength(20)
})

it('wires the shared signals and its own arrangement score', () => {
  const driven = manifest.choreography!.rules!.flatMap(rule => rule.actions.map(action => 'property' in action.target ? action.target.property : ''))
  for (const signal of ACCELERATOR_SIGNALS) expect(driven, signal).toContain(signal)
  expect(manifest.musicalChoreography).toBe(ACCELERATOR_MUSICAL_AUTHORING)
  expect(validMusicalAuthoring(ACCELERATOR_MUSICAL_AUTHORING)).toBe(true)
})
it('lights each note object from the music and the pattern without moving it', async () => {
  bindMelodicArtifact(await melodicFixture([note('held', 64, .3, 2.8)]), 'track', 'file')
  const run = (signals: Record<string, number>) => {
    const performance = new AcceleratorPerformance(() => .5)
    const { audio, transport } = delivery(1.5)
    performance.update({ frame: { frameId: 1, timestampMs: 1500, elapsedTimeSec: 1.5, deltaTimeSec: .1, contextGeneration: 1, viewport: { width: 1600, height: 900, dpr: 1 }, audio, transport, director: null }, parameters: { get: key => signals[key], getAuthored: () => undefined, resolve: () => null }, targets: {} as Cinema2ModuleUpdateContext['targets'] } as Cinema2ModuleUpdateContext)
    return performance
  }
  const quiet = run({})
  for (const signal of ['bass', 'kick', 'drop', 'energy']) {
    const loud = run({ [signal]: 1 })
    expect(loud.level[0]!, signal).toBeGreaterThan(quiet.level[0]!)
    expect(loud.notes).toEqual(quiet.notes)
  }
  expect(run({ kick: 1 }).size[0]!).toBeGreaterThan(quiet.size[0]!)
  expect(run({ masterIntensity: 0 }).level[0]).toBe(0)
  expect(acceleratorPatternLevel('split-bank', .5, 0, 0)).toBeGreaterThan(acceleratorPatternLevel('split-bank', .5, 1, 0))
  expect(acceleratorPatternLevel('split-bank', .5, 1, 2)).toBeGreaterThan(acceleratorPatternLevel('split-bank', .5, 0, 2))
  expect(acceleratorPatternLevel('aperture-lock', .9, 0, 0)).toBeGreaterThan(acceleratorPatternLevel('aperture-lock', .2, 0, 0))
})

it('gives painted note meshes their colour buffer before any note arrives, so the halo shader can compile', () => {
  const parent = new T.Scene(), scene = new AcceleratorScene({ THREE: T } as Cinema2ThreeLibrary, mergeGeometries, parent)
  const halos: T.InstancedMesh[] = []
  parent.traverse(o => { const mesh = o as T.InstancedMesh; if (mesh.isInstancedMesh && (mesh.material as T.ShaderMaterial).isShaderMaterial) halos.push(mesh) })
  expect(halos).toHaveLength(1)
  expect(halos[0]!.count).toBe(0)
  expect(halos[0]!.instanceColor).not.toBeNull()
  scene.dispose()
})
