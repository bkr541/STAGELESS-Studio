import { cinema2NamespacedId, cinema2Ref, cinema2StableId, type Cinema2NativePresetManifest, type Cinema2PresetId, type Cinema2MediaSlotId, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2ChoreographyRuleManifest, type Cinema2ChoreographyRuleId, type Cinema2ChoreographyActionId } from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_CORRIDOR_BASE_PRESET_MANIFEST } from './Cinema2CorridorBasePreset'
import { CINEMA2_TRANSIT_MODULE_TYPE_ID } from '../modules/Cinema2TransitNativeModule'
import { TRANSIT_PATTERNS, TRANSIT_DEFAULTS } from '../modules/transit/TransitDesign'

export const CINEMA2_TRANSIT_PRESET_ID=cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.transit')
export const CINEMA2_TRANSIT_MEDIA_SLOT=cinema2StableId<Cinema2MediaSlotId>('transit-panel-media')
// Reuse the established engine graph/authority scaffold, never another preset's
// persisted IDs. All TRANSIT local references are independently namespaced.
function namespace(value: unknown): unknown {
  if(typeof value==='string')return value.replaceAll('corridor-','transit-').replace('drmvyz.cinema2.corridor','drmvyz.cinema2.transit')
  if(Array.isArray(value))return value.map(namespace)
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,namespace(v)]))
  return value
}
const original=namespace(CINEMA2_CORRIDOR_BASE_PRESET_MANIFEST) as Cinema2NativePresetManifest
const id=(name:string)=>cinema2StableId<Cinema2ParameterId>(`transit-${name}`)
const slider=(name:string,label:string,group:string,order:number,value:number,max:number,description:string):Cinema2ParameterManifest=>({
  id:id(name),label,description,section:'Design',designParentGroup:'design',group,order,type:'float',defaultValue:value,min:0,max,step:.01,
  exposure:'primary',persistence:'preset',reset:'authored-default',modulatable:true,choreographable:true,
})
const toggle=(name:string,label:string,order:number,description:string):Cinema2ParameterManifest=>({
  id:id(name),label,description,section:'Design',designParentGroup:'design',group:'Panel Media',order,type:'boolean',defaultValue:true,exposure:'primary',persistence:'preset',reset:'authored-default',
})
const extra={
  angle:slider('fin-angle','Fin Angle','Display Fins',1,TRANSIT_DEFAULTS.angle,1,'Authored yaw toward approaching viewers.'),
  reveal:slider('mechanical-reveal','Mechanical Reveal','Display Fins',2,TRANSIT_DEFAULTS.reveal,1,'Bounded program and musical pivot amplitude; Motion Amount scales movement.'),
  edge:slider('edge-light','Edge Light','Signal Lighting',1,TRANSIT_DEFAULTS.edge,2.5,'Thin display edge prelights approaching content.'),
  guide:slider('guide-light','Guide Light','Signal Lighting',2,TRANSIT_DEFAULTS.guide,2.5,'Independent longitudinal floor guide packets.'),
  status:slider('status-activity','Status Activity','Signal Lighting',3,TRANSIT_DEFAULTS.status,2,'Segmented amber status cues below each display.'),
  screenPower:toggle('screen-power','Screen Power Choreography',3,'Animate display power independently of source exposure; off holds full power.'),
  readability:toggle('hero-readability','Hero Readability',4,'Protect overhead destination displays and hold side displays readable.'),
}
const overrides:Record<string,Partial<Cinema2ParameterManifest>>={
  width:{label:'Passage Width',defaultValue:2.65,min:2.4,max:3.3,description:'Half-width of the clear transit passage.'},
  transit:{label:'Travel Rate',defaultValue:.65,max:2.4,description:'Forward speed; Station Hold eases travel while Express accelerates it.'},
  roll:{defaultValue:.18},density:{label:'Display Recruitment',defaultValue:.55,description:'Recruitment of displays into each directional program.'},
  intensity:{label:'Signal Intensity',defaultValue:1.1,max:2.5,description:'Native station graphics, edges, guides and status cues; source media has independent exposure.'},
  pattern:{defaultValue:'arrival-wave',options:TRANSIT_PATTERNS,description:'Choose a directional display, mechanical and guide-light program.'},
  'panel-media':{label:'Display Media',description:'Choose an image, SVG or video for the display fins and overhead destination boards.'},
  'pool-trigger':{description:'Program follows each transit program’s cadence; explicit canonical triggers override it.'},
  bloom:{defaultValue:.28},haze:{defaultValue:.18},
  void:{defaultValue:[.001,.003,.006,1]},wall:{label:'Structural Metal',defaultValue:[.085,.115,.14,1]},
  amber:{label:'Signal Cyan',defaultValue:[.055,.72,1,1]},hot:{label:'Arrival Ivory',defaultValue:[.8,.94,1,1]},markings:{label:'Status Amber',defaultValue:[1,.39,.055,1]},
}
const parameters=[...(original.parameters??[]).map(p=>({...p,...overrides[String(p.id).replace('transit-','')]} as Cinema2ParameterManifest)),...Object.values(extra)]
const module=original.modules![0]!
const extraRules=(['snare','downbeat','phrase','section-change'] as const).map((signal,i):Cinema2ChoreographyRuleManifest=>({
  id:cinema2StableId<Cinema2ChoreographyRuleId>(`transit-${signal}-accent`),priority:40,enabledParameter:cinema2Ref(id('auto-performance')),
  source:{signal,capability:(['music.rhythm-events','music.downbeat','music.phrase','music.section'] as const)[i]!},
  conditions:[{kind:'once-per-event'},{kind:'not-silent'}],actions:[{
    id:cinema2StableId<Cinema2ChoreographyActionId>(`transit-${signal}-pulse`),target:{kind:'module',ref:cinema2Ref(module.id),property:signal==='section-change'?'section':signal},
    operation:'envelope',value:1,envelope:{attack:.025,hold:.05,release:[.24,.42,1.2,1.5][i]!,unit:'seconds'},retrigger:'restart',
  }],
}))
const bindings={...module.parameterBindings,...Object.fromEntries(Object.entries(extra).map(([key,p])=>[key,cinema2Ref(p.id)]))}
const defaults=Object.fromEntries(Object.entries(bindings).map(([key,ref])=>[key,parameters.find(p=>p.id===ref.$ref)!.defaultValue]))
export const CINEMA2_TRANSIT_PRESET_MANIFEST: Cinema2NativePresetManifest={
  ...original,id:CINEMA2_TRANSIT_PRESET_ID,
  metadata:{name:'TRANSIT',author:'STAGELESS',category:'Architecture',description:'Cantilevered display fins and overhead destination bridges in a graphite transit passage. Eight directional, mechanical and station-light programs with clean user media.',tags:['cinematic','3d','architecture','transit','displays','audio-reactive']},
  capabilities:[...(original.capabilities??[]),{id:'music.downbeat',requirement:'optional',purpose:'Destination-group accents.'},{id:'music.phrase',requirement:'optional',purpose:'Long arrival reveals.'},{id:'music.section',requirement:'optional',purpose:'Departure cues.'}],
  parameters,mediaSlots:[{id:CINEMA2_TRANSIT_MEDIA_SLOT,label:'Display Media',accepts:['image','video','svg']}],
  modules:[{...module,typeId:CINEMA2_TRANSIT_MODULE_TYPE_ID,parameters:{...module.parameters,...defaults,snare:0,downbeat:0,phrase:0,section:0},parameterBindings:bindings}],
  cameras:original.cameras?.map(c=>({...c,label:'Transit Camera',fovDegrees:58})),
  layers:original.layers?.map(l=>({...l,label:'Transit Installation'})),
  effects:original.effects?.map(e=>({...e,parameters:{...e.parameters,...(e.id==='transit-bloom'?{intensity:.28,threshold:.65,tint:[.7,.9,1,1]}:{exposure:.92,saturation:1,vignette:.24})}})),
  choreography:{...original.choreography,rules:[...(original.choreography?.rules??[]),...extraRules]},
}
