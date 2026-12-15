import { describe, expect, it } from 'vitest'
import type { MelodicFrame, MelodicNote, MelodicActiveNote } from '../../../../features/musicIntelligence/melodic/types'
import { acceleratorLane, projectAcceleratorNotes, ACCELERATOR_NOTE_LIMIT, type AcceleratorCartridge } from '../modules/accelerator/AcceleratorNotes'
import { CINEMA2_ACCELERATOR_PRESET_MANIFEST as manifest } from '../presets/Cinema2AcceleratorPreset'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { AcceleratorPerformance, ACCELERATOR_PATTERNS } from '../modules/accelerator/AcceleratorPerformance'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'

function note(id: string, midi: number, startSec: number, endSec: number): MelodicNote {
  return { id, midi, startSec, endSec, strength: .8, pitchConfidence: null, roleConfidence: null, role: 'unknown', evidence: 'mix-polyphonic', streamId: 'mix' }
}
function snapshot(timeSec: number, notes: MelodicNote[], epoch = 1): MelodicFrame {
  const active: MelodicActiveNote[] = notes.filter(n => n.startSec <= timeSec && n.endSec > timeSec).map(n => ({ ...n, progress: (timeSec-n.startSec)/(n.endSec-n.startSec), elapsedSec:timeSec-n.startSec, remainingSec:n.endSec-timeSec, currentCents:null }))
  return { trackId:'track',sourceId:'file',revision:'r',contentKey:'c',timeSec,mode:'polyphonic',epoch,playing:true,zeroOnsetsEmitted:false,active,recent:notes.filter(n=>n.endSec<=timeSec),upcoming:notes.filter(n=>n.startSec>timeSec),events:[],window:{historySec:2,lookaheadSec:4,complete:true,overflow:false},roles:{} as MelodicFrame['roles'],polyphony:active.length,pitchRange:null,discontinuity:false,coverageComplete:true }
}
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
    projectAcceleratorNotes(snapshot(3.5,notes),out);expect(out).toHaveLength(0)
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
