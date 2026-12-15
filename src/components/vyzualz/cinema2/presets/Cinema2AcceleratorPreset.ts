import {
  CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId,
  type Cinema2CameraId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyRuleId, type Cinema2ChoreographyRuleManifest,
  type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2EffectTypeId, type Cinema2LayerId, type Cinema2LightId,
  type Cinema2ModuleId, type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest,
  type Cinema2PresetId, type Cinema2RenderPassId, type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId, type Cinema2Vector3,
} from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_ACCELERATOR_MODULE_TYPE_ID, CINEMA2_ACCELERATOR_MODULE_VERSION } from '../modules/Cinema2AcceleratorNativeModule'
import { ACCELERATOR_COLORS, ACCELERATOR_PATTERNS } from '../modules/accelerator/AcceleratorPerformance'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { cinema2CinematicMotion } from './Cinema2CameraMotionAuthoring'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'

export const CINEMA2_ACCELERATOR_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.accelerator')
export const CINEMA2_ACCELERATOR_MODULE_ID = cinema2StableId<Cinema2ModuleId>('accelerator-chamber')
export const CINEMA2_ACCELERATOR_CAMERA_ID = cinema2StableId<Cinema2CameraId>('accelerator-camera')
const id = (name: string) => cinema2StableId<Cinema2ParameterId>(`accelerator-${name}`)
const ref = (name: string) => cinema2Ref(id(name))
const ROOT = cinema2StableId<Cinema2SceneNodeId>('accelerator-root')
const WORLD = cinema2StableId<Cinema2SceneNodeId>('accelerator-world-node')
const AIM = cinema2StableId<Cinema2SceneNodeId>('accelerator-aim')
const LAYER = cinema2StableId<Cinema2LayerId>('accelerator-world')
const KEY = cinema2StableId<Cinema2LightId>('accelerator-key')
const AMBIENT = cinema2StableId<Cinema2LightId>('accelerator-ambient')
const effect = (name: string) => cinema2StableId<Cinema2EffectId>(`accelerator-${name}`)
const BLOOM = effect('bloom'), FINISH = effect('finish')
const vec3 = (x: number, y: number, z: number): Cinema2Vector3 => [x,y,z]
const base = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, description: string) => ({
  id: id(name), label, description, section: 'Design', designParentGroup: parent, group, order,
  exposure: 'primary' as const, persistence: 'preset' as const, reset: 'authored-default' as const,
  modulatable: false, choreographable: false, automatable: false,
})
const amount = (name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,value:number,description:string):Cinema2ParameterManifest => ({...base(name,label,parent,group,order,description),type:'float',defaultValue:value,min:0,max:1,step:.01})
export const CINEMA2_ACCELERATOR_PARAMETERS: readonly Cinema2ParameterManifest[] = [
  CINEMA2_QUALITY_MODE_PARAMETER,
  {...base('auto-performance','Auto Performance','master-controls','Playback',1,'Let the shared Mood Conductor select effective pattern cadence and illuminate portal banks.'),type:'boolean',defaultValue:false},
  amount('master-intensity','Master Intensity','master-controls','Playback',2,0.85,'Strength of the architectural accents and cartridge emission; note facts are unchanged.'),
  {...base('bpm-sync','BPM Sync','master-controls','Playback',3,'Synchronize architectural light waves and camera motion to the shared beat clock. Note time always uses file seconds.'),type:'boolean',defaultValue:true},
  amount('camera-movement','Camera Movement','master-controls','Playback',4,0.65,'Camera dolly and rail-side drift. Set zero for the reference composition.'),
  {...base('camera-mode','Camera View','master-controls','Playback',6,'Hero reference, rail-side tracking, or terminal reveal using shared camera paths.'),type:'enum',defaultValue:'hero',options:[{value:'hero',label:'Reference Hero'},{value:'rail',label:'Rail-side Tracking'},{value:'terminal',label:'Terminal Reveal'}]},
  {...base('zoom-on-kick','Zoom on Kick','master-controls','Playback',5,'Allow the shared camera rig to accent kicks.'),type:'boolean',defaultValue:false},
  {...base('pattern','Pattern','design','Pattern',1,'Select an independent architectural choreography; physical note lanes remain fixed.'),type:'enum',defaultValue:'throughput',options:ACCELERATOR_PATTERNS},
  {...base('pattern-change','Pattern Change','design','Pattern',2,'Advance on new canonical trigger events.'),type:'boolean',defaultValue:false},
  {...base('trigger','Trigger','design','Pattern',3,'Select the shared musical boundary for pattern changes.'),type:'enum',defaultValue:'bar4',options:CINEMA2_AFTERHOURS_TRIGGER_OPTIONS,visibleWhen:[{kind:'parameter-equals',parameterId:id('pattern-change'),value:true}]},
  amount('reach','Light Reach','design','Architecture',1,.3,'Distance over which a real active cartridge energizes adjacent portal fixtures.'),
  amount('bloom','Bloom','effects','Optical',1,.32,'Restrained HDR bloom around the practical fixtures.'),
  ...([['metal','Structural Metal'],['panel','Recessed Panels'],['cyan','Lower Pitch Bands'],['amber','Upper Pitch Bands / Safety'],['ice','Utility Ice']] as const).map(([name,label],i):Cinema2ParameterManifest=>({...base(name,label,'palette','Chamber',i+1,`Color of ${label.toLowerCase()}.`),type:'color',defaultValue:ACCELERATOR_COLORS[name]})),
]
const bindings = { autoPerformance:ref('auto-performance'), masterIntensity:ref('master-intensity'), bpmSync:ref('bpm-sync'), pattern:ref('pattern'),patternChange:ref('pattern-change'),trigger:ref('trigger'),reach:ref('reach'),metal:ref('metal'),panel:ref('panel'),cyan:ref('cyan'),amber:ref('amber'),ice:ref('ice') }
const defaults=Object.fromEntries(Object.entries(bindings).map(([name,binding])=>[name,CINEMA2_ACCELERATOR_PARAMETERS.find(p=>p.id===binding.$ref)!.defaultValue!]))
const camera=cinema2Ref(CINEMA2_ACCELERATOR_CAMERA_ID)
const ruleId=(name:string)=>cinema2StableId<Cinema2ChoreographyRuleId>(`accelerator-${name}`)
const actionId=(name:string)=>cinema2StableId<Cinema2ChoreographyActionId>(`accelerator-${name}`)
const rules: Cinema2ChoreographyRuleManifest[] = [
  {id:ruleId('build'),priority:20,enabledParameter:ref('auto-performance'),source:{signal:'continuous',path:'director.build',capability:'visual-director.significance',clamp:[0,1],smoothingMs:180},conditions:[{kind:'not-silent'}],actions:[{id:actionId('build'),target:{kind:'module',ref:cinema2Ref(CINEMA2_ACCELERATOR_MODULE_ID),property:'build'},operation:'replace'}]},
  {id:ruleId('camera-build'),priority:40,enabledParameter:ref('auto-performance'),strengthParameter:ref('camera-movement'),source:{signal:'continuous',path:'director.build',capability:'visual-director.significance',clamp:[0,1],smoothingMs:700},conditions:[{kind:'not-silent'}],actions:[{id:actionId('camera-build'),target:{kind:'camera',ref:camera,property:'transform.position'},operation:'add',value:[-2.1,-1.0,-8]}]},
  {id:ruleId('camera-drop'),priority:85,enabledParameter:ref('auto-performance'),strengthParameter:ref('camera-movement'),source:{signal:'drop',capability:'music.drop'},conditions:[{kind:'once-per-event'}],actions:[{id:actionId('camera-drop'),target:{kind:'camera',ref:camera,property:'transform.position'},operation:'envelope',composition:'add',value:[-0.7,0.25,-13],envelope:{attack:.7,hold:1.0,release:3.2,unit:'seconds'},retrigger:'restart'}]},
  ...(['beat','downbeat','drop'] as const).map((signal):Cinema2ChoreographyRuleManifest=>({id:ruleId(signal),priority:signal==='drop'?70:signal==='downbeat'?50:30,source:{signal,capability:signal==='drop'?'music.drop':signal==='beat'?'music.beat':'music.downbeat'},conditions:[{kind:'once-per-event'},...(signal==='drop'?[]:[{kind:'not-silent' as const}])],actions:[{id:actionId(signal),target:{kind:'module',ref:cinema2Ref(CINEMA2_ACCELERATOR_MODULE_ID),property:'accent'},operation:'envelope',value:signal==='drop'?1:signal==='downbeat'?.75:.35,envelope:{attack:.025,hold:.04,release:signal==='drop'?1.2:.25,unit:'seconds'},retrigger:'restart'}]})),
]
const target=(name:string)=>cinema2StableId<Cinema2RenderTargetId>(`accelerator-${name}-target`)
const pass=(name:string)=>cinema2StableId<Cinema2RenderPassId>(`accelerator-${name}-pass`)
const slot=(name:string)=>cinema2StableId<Cinema2RenderSlotId>(`accelerator-${name}`)
const viewport=(name:string,depth=false)=>({id:target(name),ownership:'transient' as const,descriptor:{size:{kind:'viewport' as const},colorFormat:'rgba16f' as const,fallbackColorFormat:'rgba8' as const,...(depth?{depthFormat:'depth24' as const}:{})}})
const fx=(name:string)=>cinema2StableId<Cinema2EffectTypeId>(name)
const authored: Cinema2NativePresetManifest = {
  schemaId:CINEMA2_NATIVE_PRESET_SCHEMA_ID,schemaVersion:CINEMA2_NATIVE_PRESET_SCHEMA_VERSION,id:CINEMA2_ACCELERATOR_PRESET_ID,revision:1,
  metadata:{name:'ACCELERATOR',author:'STAGELESS',category:'Architecture',description:'An enclosed industrial accelerator chamber. Real estimated pitched notes travel in six longitudinal conduit bands toward a concentric terminal aperture.',tags:['3d','industrial','melodic','architecture','audio-reactive']},
  capabilities:[
    {id:'render.webgl2',requirement:'required',purpose:'Native world geometry.'},{id:'render.depth',requirement:'required',purpose:'Occlusion and enclosed chamber depth.'},{id:'scene.3d',requirement:'required',purpose:'Physical rails and machinery.'},{id:'camera.world',requirement:'required',purpose:'Hero perspective and bounded dolly.'},{id:'lighting',requirement:'required',purpose:'Practical illumination.'},
    {id:'audio.melodic',requirement:'optional',purpose:'Canonical loaded-file notes, including paused seek reconstruction.'},{id:'audio.transport',requirement:'optional',purpose:'Canonical file time, independent of BPM.'},{id:'music.beat',requirement:'optional',purpose:'Portal chase.'},{id:'music.downbeat',requirement:'optional',purpose:'Terminal accent.'},{id:'music.bar',requirement:'optional',purpose:'Pattern trigger.'},{id:'music.phrase',requirement:'optional',purpose:'Pattern trigger.'},{id:'music.section',requirement:'optional',purpose:'Structural pattern cadence.'},{id:'music.drop',requirement:'optional',purpose:'Terminal accent and reveal.'},{id:'music.rhythm-events',requirement:'optional',purpose:'Shared trigger events.'},{id:'visual-director.significance',requirement:'optional',purpose:'Build camera progression and mood.'},
  ],
  parameters:CINEMA2_ACCELERATOR_PARAMETERS,
  modules:[{id:CINEMA2_ACCELERATOR_MODULE_ID,typeId:CINEMA2_ACCELERATOR_MODULE_TYPE_ID,version:CINEMA2_ACCELERATOR_MODULE_VERSION,enabled:true,parameters:{...defaults,build:0,accent:0},parameterBindings:bindings}],
  scene:{nodes:[{id:ROOT,kind:'group',coordinateSpace:'world'},{id:WORLD,kind:'module',parent:cinema2Ref(ROOT),module:cinema2Ref(CINEMA2_ACCELERATOR_MODULE_ID)},{id:AIM,kind:'group',parent:cinema2Ref(ROOT),transform:{position:vec3(0,3.6,-25)}}],roots:[cinema2Ref(ROOT)]},
  layers:[{id:LAYER,label:'Accelerator World',source:cinema2Ref(ROOT),role:'world',depthPolicy:'read-write',order:0}],
  cameras:[{id:CINEMA2_ACCELERATOR_CAMERA_ID,label:'Accelerator Hero',projection:'perspective',fovDegrees:57,minAspect:16/9,near:.1,far:110,transform:{position:vec3(2.8,3.25,8.4)},target:vec3(-.6,5,-28),rig:{kind:'static'},rigVariants:{hero:{kind:'static'},rail:{kind:'path',durationSeconds:26,loop:true,points:[{position:[3.7,2.0,8.4],target:[0,4.5,-28]},{position:[4.5,1.9,-3.5],target:[0,4.4,-45]},{position:[3.3,2.3,-12],target:[0,4.9,-54]},{position:[3.7,2.0,8.4],target:[0,4.5,-28]}]},terminal:{kind:'path',durationSeconds:22,loop:true,points:[{position:[2.4,3.1,-12],target:[0,4.9,-54]},{position:[2.0,3.3,-24],target:[0,4.9,-54]},{position:[.4,3.1,-32],target:[0,4.9,-54]},{position:[2.4,3.1,-12],target:[0,4.9,-54]}]}},smoothingMs:180,motion:cinema2CinematicMotion('gentle',{overrides:{drift:{position:.34,target:.10,rollDegrees:.22,fovDegrees:.35,speed:.07,seed:1927},tempo:{referenceBpm:120,flightSpeed:false,weave:.16,bob:.04,roll:.10,fov:.5,punch:1}}}),controls:{rigMode:ref('camera-mode'),motionAmount:ref('camera-movement'),tempoSync:ref('bpm-sync'),kickZoom:ref('zoom-on-kick')},safety:{minPosition:vec3(-2.8,1.55,-37),maxPosition:vec3(4.8,5.5,13),maxTargetOffset:vec3(.65,.55,1),minFovDegrees:53,maxFovDegrees:62}}],
  defaults:{camera},
  lighting:{lights:[{id:KEY,type:'spot',color:[.83,.91,1,1],intensity:2.2,transform:{position:vec3(1,9.8,13)},node:cinema2Ref(ROOT),targetNode:cinema2Ref(AIM),config:{coneAngleDegrees:65,penumbra:.8,range:75}},{id:AMBIENT,type:'ambient',color:[.76,.85,1,1],intensity:.35}]},
  environment:{backgroundColor:[.01,.015,.022,1],exposure:1},
  effects:[{id:BLOOM,typeId:fx('hdr-bloom'),version:1,enabled:true,order:0,scope:'output',parameters:{mix:1,threshold:1.15,knee:.35,intensity:.32,spread:.42,levels:5},parameterBindings:{intensity:ref('bloom')}},{id:FINISH,typeId:fx('cinematic-finish'),version:1,enabled:true,order:1,scope:'output',parameters:{mix:1,toneMap:1,exposure:1,temperature:-.025,vignette:.08,grain:0,aberration:0,contrast:1.04,saturation:1}}],
  choreography:{tempoSyncParameter:ref('bpm-sync'),rules},
  render:{targets:[viewport('scene',true),viewport('bloom')],passes:[{id:pass('scene'),kind:'scene',layers:[cinema2Ref(LAYER)],outputs:[{id:slot('scene-color'),target:cinema2Ref(target('scene')),attachment:'color'},{id:slot('scene-depth'),target:cinema2Ref(target('scene')),attachment:'depth'}]},{id:pass('bloom'),kind:'fullscreen',dependsOn:[cinema2Ref(pass('scene'))],effect:cinema2Ref(BLOOM),inputs:[{id:slot('bloom-input'),source:{pass:cinema2Ref(pass('scene')),output:slot('scene-color')},attachment:'color'}],outputs:[{id:slot('bloom-output'),target:cinema2Ref(target('bloom')),attachment:'color'}]},{id:pass('finish'),kind:'fullscreen',dependsOn:[cinema2Ref(pass('bloom'))],effect:cinema2Ref(FINISH),inputs:[{id:slot('finish-input'),source:{pass:cinema2Ref(pass('bloom')),output:slot('bloom-output')},attachment:'color'}]}],outputPass:cinema2Ref(pass('finish'))},
  output:{renderPass:cinema2Ref(pass('finish')),colorSpace:'srgb',alphaMode:'opaque'},
}
export const CINEMA2_ACCELERATOR_PRESET_MANIFEST = withCinema2MoodDrives(authored,{idPrefix:'accelerator-auto',enabledParameter:id('auto-performance'),strengthParameter:id('master-intensity'),patternControls:{patternChange:id('pattern-change'),trigger:id('trigger')},drives:[{id:'reach-activity',target:cinema2AutoTargets.module(CINEMA2_ACCELERATOR_MODULE_ID,'reach'),source:'mood.activity',operation:'add',value:.35},{id:'reach-calm',target:cinema2AutoTargets.module(CINEMA2_ACCELERATOR_MODULE_ID,'reach'),source:'mood.calm',operation:'add',value:-.15}]})
