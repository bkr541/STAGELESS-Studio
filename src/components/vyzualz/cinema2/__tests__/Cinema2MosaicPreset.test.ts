import { describe, expect, it } from 'vitest'
import { CINEMA2_QUALITY_MODE_PARAMETER_ID } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_MOSAIC_PRESET_MANIFEST as manifest } from '../presets/Cinema2MosaicPreset'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { CINEMA2_AUTO_COVERAGE_EXEMPT } from '../presets/Cinema2AutoCoverageExemptions'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { CANVAS_POOL_AUTOMATION_TRIGGER_OPTIONS } from '../../react/canvasPerformance/CanvasPerformanceTypes'
import { MOSAIC_PATTERNS, MOSAIC_CAPACITY, mosaicBand, mosaicChannel, mosaicReferenceUv, mosaicPose, mosaicTileTilt, mosaicBlend, mosaicPattern, type MosaicMotion } from '../modules/mosaic/MosaicDomain'
import { migrateCinema2PresetDefaults } from '../parameters/Cinema2PresetDefaultsMigration'
import { MosaicPerformance } from '../modules/Cinema2MosaicNativeModule'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
const parameter=(name:string)=>manifest.parameters!.find(p=>p.id===`mosaic-${name}`)!
const motion:MosaicMotion={pattern:'uncoil',phase:1.8,extrusion:.45,rotation:33,scatter:1,intensity:.75,safe:true,locked:false,readability:true,vocal:0,kick:0,snare:0,drop:0,bass:0,mid:0,build:0,downbeat:0,phrase:0,impact:0,high:0,energy:0,beat:0,frameEmission:.35,groups:16,bands:3,radius:4.6,opening:.28,gap:.10,frameWidth:.055,helix:11,height:0,vertical:.65,torsion:.7,structuralRotation:.75,pendulum:.7,depthSeparation:3.1,motionRange:.85,momentum:0,bar:0,section:0,transitionProgress:.6,reactivity:.75}

describe('MOSAIC native preset',()=>{
  it('passes native and first-party authoring validation before and after coverage',()=>{
    for(const m of [manifest,withCinema2AutoCoverage(manifest,{exempt:CINEMA2_AUTO_COVERAGE_EXEMPT.mosaic})]){
      expect(validateCinema2PresetAuthoringConventions({role:'reference',manifest:m}).diagnostics).toEqual([])
      const result=compileCinema2NativePreset(m);expect(result.diagnostics).toEqual([]);expect(result.ok).toBe(true)
    }
    // Every preset control sits in one of the four Design parents; the shared engine-level Quality / Performance control lives in Advanced.
    expect(new Set(manifest.parameters!.filter(p=>p.id!==CINEMA2_QUALITY_MODE_PARAMETER_ID).map(p=>p.designParentGroup))).toEqual(new Set(['master-controls','design','effects','palette']))
    expect(parameter('pattern').options).toEqual(MOSAIC_PATTERNS)
    expect(parameter('trigger').options).toEqual(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS)
    expect(parameter('pool-trigger').options).toEqual(CANVAS_POOL_AUTOMATION_TRIGGER_OPTIONS)
    expect(parameter('pool-automation').defaultValue).toBe(false)
    expect(manifest.mediaSlots?.[0]?.accepts).toEqual(['image','video'])
    expect(manifest.parameters!.filter(p=>p.designParentGroup==='palette'&&p.type==='color')).toHaveLength(5)
  })
  it('keeps the native identity, media slot and bounded 96-cartridge topology',()=>{
    expect(manifest.id).toBe('drmvyz.cinema2.mosaic');expect(manifest.mediaSlots?.[0]?.id).toBe('mosaic-wall-media');expect(manifest.modules?.[0]?.typeId).toBe('mosaic-native')
    expect(parameter('radial-groups').defaultValue).toBe(16);expect(parameter('radial-bands').defaultValue).toBe(3)
    for(let groups=8;groups<=24;groups++)for(let bands=1;bands<=4;bands++){
      expect(groups*bands).toBeLessThanOrEqual(MOSAIC_CAPACITY)
      for(const radius of [3.2,5.1])for(const opening of [.2,.42])for(let j=0;j<bands;j++){
        const band=mosaicBand({...motion,groups,bands,radius,opening,gap:.16,frameWidth:.1},j)
        expect(band.ri).toBeGreaterThan(0);expect(band.ro).toBeGreaterThan(band.ri);expect(band.border).toBeGreaterThan(0)
        const area=band.face.reduce((sum,[x,y],i)=>{const [nx,ny]=band.face[(i+1)%4]!;return sum+x*ny-y*nx},0)/2
        expect(area).toBeGreaterThan(0)
        for(const [x,y] of band.face)for(let i=0;i<groups;i++){
          const uv=mosaicReferenceUv(x,y,band.center,2*Math.PI*(i+.5)/groups,radius)
          expect(uv.every(v=>v>=0&&v<=1)).toBe(true)
        }
      }
    }
  })
  it('assigns stable feed identities and radial UVs independent of pose',()=>{
    const band=mosaicBand(motion,1),uv=mosaicReferenceUv(...band.face[0]!,band.center,.5,motion.radius)
    for(const {value} of MOSAIC_PATTERNS){mosaicPose(2,{...motion,pattern:value});expect(mosaicReferenceUv(...band.face[0]!,band.center,.5,motion.radius)).toEqual(uv)}
    for(const grouping of ['rows','columns','blocks'])for(let i=0;i<16;i++)for(let j=0;j<3;j++)expect(mosaicChannel(i,j,16,grouping,true,3,1)).toBeLessThan(3)
    expect(mosaicChannel(3,2,16,'blocks',false,3,2)).toBe(2)
  })
  it('resolves eight distinct bounded formations and authored geometry without music',()=>{
    const signatures=MOSAIC_PATTERNS.map(({value})=>JSON.stringify(Array.from({length:16},(_,i)=>mosaicPose(i,{...motion,pattern:value}))))
    expect(new Set(signatures).size).toBe(8)
    for(const {value} of MOSAIC_PATTERNS)for(let i=0;i<24;i++){
      const p=mosaicPose(i,{...motion,groups:24,pattern:value,phase:4.2,extrusion:1,rotation:60,scatter:1,kick:1,snare:1,drop:1,bass:1,mid:1,intensity:1})
      expect(Object.values(p).every(Number.isFinite)).toBe(true);expect(p.z).toBeGreaterThanOrEqual(-9.4);expect(p.z).toBeLessThanOrEqual(5.1);expect(p.light).toBeGreaterThanOrEqual(0);expect(p.light).toBeLessThanOrEqual(1)
    }
    const staticMotion={...motion,reactivity:0,intensity:0},front=mosaicPose(0,staticMotion),rear=mosaicPose(15,staticMotion)
    expect(front.z-rear.z).toBeCloseTo(11);expect(mosaicTileTilt(2,3,front,staticMotion)).toBeCloseTo(33*Math.PI/180)
    expect(mosaicTileTilt(2,3,front,{...staticMotion,rotation:0})).toBe(0)
    expect(mosaicPose(0,{...staticMotion,extrusion:1}).extrude).toBeGreaterThan(mosaicPose(0,{...staticMotion,extrusion:0}).extrude)
    expect(mosaicPose(0,{...staticMotion,pattern:'collapse',transitionProgress:1}).z).toBeCloseTo(0)
  })
  it('pauses interpolation, bounds it, and resets it on discontinuity',()=>{
    expect(mosaicBlend(.1,1,true,false)).toBe(0);expect(mosaicBlend(.1,1,false,true)).toBe(1)
    expect(mosaicBlend(.1,.5,false,false)).toBeGreaterThan(mosaicBlend(.1,4,false,false))
  })
  it('migrates old pattern and grid IDs while preserving custom media and palette settings',()=>{
    const old={'mosaic-pattern':'wave','mosaic-columns':8,'mosaic-rows':5,'mosaic-thickness':.1,'mosaic-media-x':.2,'mosaic-primary':[.2,.3,.4,1]}
    const next=migrateCinema2PresetDefaults(manifest.id,1,old,undefined)
    expect(next['mosaic-pattern']).toBe('vortex');expect(next['mosaic-columns']).toBeUndefined();expect(next['mosaic-thickness']).toBe(.44);expect(next['mosaic-media-x']).toBe(.2);expect(next['mosaic-primary']).toEqual(old['mosaic-primary'])
    expect(migrateCinema2PresetDefaults(manifest.id,1,next,1)).toBe(next);expect(mosaicPattern('invalid')).toBe('uncoil')
  })
  it('manual selection and discontinuity reset the native pattern phase without modifying controls',()=>{
    const perf=new MosaicPerformance(i=>(i%7)/7),controls:Record<string,unknown>={pattern:'aperture','pattern-change':false,'bpm-sync':true,'auto-performance':false}
    const update=(t:number,revision:number)=>perf.update({parameters:{get:(key:string)=>controls[key]},frame:{contextGeneration:1,elapsedTimeSec:t,deltaTimeSec:.05,transport:{trackId:'track',timeSec:t,playing:true,paused:false,animationActive:true,bpmSync:true,bpm:120,sourcePresent:true},audio:{upstream:{sourceId:'track',publisherId:'test',analysisRevision:1,timelineRevision:revision},rhythm:{fixedClocks:{4:{boundary:null}}},structure:{section:{value:null},semanticMoments:{available:false,value:null},analyzedPhrases:{available:false,value:null}},discontinuity:{generation:0}}}} as unknown as Cinema2ModuleUpdateContext)
    update(0,1);update(.05,1);expect(perf.look?.phase).toBeGreaterThan(0);controls.pattern='vortex';update(.1,1);expect(perf.look?.pattern).toBe('vortex');update(.15,2);expect(perf.look?.phase).toBe(0);expect(controls.pattern).toBe('vortex')
  })
})
