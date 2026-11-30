import { cinema2StableId, type Cinema2ModuleTypeId } from '../contracts/Cinema2NativePresetManifest'
import { Cinema2MediaSlotRuntime } from '../media/Cinema2MediaSlotRuntime'
import { Cinema2CorridorPerformance } from './Cinema2CorridorNativeModule'
import { Cinema2CorridorRenderer, type CorridorLook } from './corridor/Cinema2CorridorRenderer'
import { Cinema2EverywherePool, EVERYWHERE_POOL_SLOTS } from './everywhere/Cinema2EverywherePool'
import { TRANSIT_PATTERNS, TRANSIT_DEFAULTS, transitPoolTrigger, transitTravelGain } from './transit/TransitDesign'
import type { Cinema2ModuleTypeDefinition } from './Cinema2ModuleContracts'

export const CINEMA2_TRANSIT_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('transit-native')
export const cinema2TransitNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = {
  typeId: CINEMA2_TRANSIT_MODULE_TYPE_ID, version: 1,
  create(context) {
    const performance = new Cinema2CorridorPerformance(i=>context.randomness.sample('transit-program-order',i),true,{
      patterns: TRANSIT_PATTERNS, initialPattern: 'arrival-wave', poolTrigger: transitPoolTrigger, travelGain: transitTravelGain,
    })
    const renderer = context.resources.acquire('transit:installation','TransitDisplayFins',gl=>new Cinema2CorridorRenderer(gl,'transit'),r=>r.dispose())
    const source = context.mediaPoolSource
    const pool = source ? context.resources.acquire('transit:pool','TransitMediaPool',gl=>new Cinema2EverywherePool(source,new Cinema2MediaSlotRuntime(gl,EVERYWHERE_POOL_SLOTS)),p=>p.dispose()) : null
    let look: Readonly<CorridorLook> | null = null, reported = -1
    return {
      lifecycle: {
        update(update) {
          const state = performance.update(update)
          const read = (key: string, fallback: number, max: number) => { const v=update.parameters.get(key); return typeof v==='number'&&Number.isFinite(v)?Math.min(max,Math.max(0,v)):fallback }
          look = {...state,transit:{
            angle:read('angle',TRANSIT_DEFAULTS.angle,1),reveal:read('reveal',TRANSIT_DEFAULTS.reveal,1)*read('motion',.75,1),
            edge:read('edge',TRANSIT_DEFAULTS.edge,2.5),guide:read('guide',TRANSIT_DEFAULTS.guide,2.5),status:read('status',TRANSIT_DEFAULTS.status,2),
            screenPower:update.parameters.get('screenPower')!==false,readability:update.parameters.get('readability')!==false,
          }}
          const p=performance.poolFrame;pool?.update(p.identity,p.event,p.reset,p.paused,p.patternChanged)
        },
        dispose() { look=null },
      },
      render: {providers:[{id:`${context.module.id}:passage`,moduleId:context.module.id,intent:'world',execute(execution){
        if(!look)return
        const feeds=source?.getSelection()!=null?(pool?.getResources()??[]).slice(0,Math.min(3,pool?.count??0)):[context.media.get('panelMedia')]
        renderer.draw(execution,look,feeds,pool?.step??0)
        const bytes=renderer.bytes+feeds.reduce((sum,f)=>sum+(f?f.width*f.height*4:0),0)
        if(bytes!==reported){reported=bytes;context.resources.reportGpuBytes(bytes)}
      }}]},
      inspect:()=>({...performance.inspect(),renderReady:look!==null,displayLayout:'cantilever-fins',userMedia:context.media.get('panelMedia')!=null,poolMediaCount:pool?.count??0,poolStep:pool?.step??0,poolReadyChannels:pool?.getResources().filter(Boolean).length??0}),
    }
  },
}
