import {cinema2NamespacedId,cinema2Ref,cinema2StableId,type Cinema2NativePresetManifest,type Cinema2PresetId,type Cinema2ParameterId,type Cinema2ParameterManifest} from '../contracts/Cinema2NativePresetManifest'
import {CINEMA2_CONDUIT_PRESET_MANIFEST} from './Cinema2ConduitPreset'
import {CINEMA2_CENTRIFUGE_MODULE_TYPE_ID} from '../modules/Cinema2CentrifugeNativeModule'
import {CENTRIFUGE_PATTERNS} from '../modules/centrifuge/CentrifugePerformance'
import {CINEMA2_WET_CONCRETE_TEXTURE_ASSET_ID} from '../assets/Cinema2TextureAssetManifest'
import {CINEMA2_QUALITY_MODE_PARAMETER} from '../parameters/Cinema2PerformanceParameters'
import {CINEMA2_AFTERHOURS_TRIGGER_OPTIONS} from './Cinema2AfterhoursPreset'
import {withCinema2MoodDrives} from './Cinema2MoodConductorAuthoring'
import {cinema2AutoTargets} from './Cinema2AutoPerformanceAuthoring'
import {cinema2CinematicMotion} from './Cinema2CameraMotionAuthoring'

export const CINEMA2_CENTRIFUGE_PRESET_ID=cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.centrifuge')
export const CINEMA2_CENTRIFUGE_ASSET_ID='cinema2-centrifuge'
const id=(name:string)=>cinema2StableId<Cinema2ParameterId>(`centrifuge-${name}`)
const ref=(name:string)=>cinema2Ref(id(name))
// Reuse CONDUIT's established HDR world/floor/haze graph and light-rig scaffold,
// never its models, material topology, private entitlement or pattern evaluator.
function namespace(v:unknown):unknown{
 if(typeof v==='string')return v.replaceAll('conduit','centrifuge').replaceAll('wordmark','hub').replaceAll('logo','hub')
 if(Array.isArray(v))return v.map(namespace)
 if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,namespace(x)]))
 return v
}
const base=namespace(CINEMA2_CONDUIT_PRESET_MANIFEST) as Cinema2NativePresetManifest
const common={section:'Design' as const,exposure:'primary' as const,persistence:'preset' as const,reset:'authored-default' as const}
const parameter=(name:string,label:string,parent:'master-controls'|'design'|'effects'|'palette',order:number,description:string)=>({...common,id:id(name),label,designParentGroup:parent,order,description})
const slider=(name:string,label:string,parent:'master-controls'|'design'|'effects',order:number,value:number,description:string):Cinema2ParameterManifest=>({...parameter(name,label,parent,order,description),type:'float',defaultValue:value,min:0,max:1,step:.01,modulatable:true,choreographable:true})
const toggle=(name:string,label:string,parent:'master-controls'|'design',order:number,value:boolean,description:string):Cinema2ParameterManifest=>({...parameter(name,label,parent,order,description),type:'boolean',defaultValue:value})
const parameters:readonly Cinema2ParameterManifest[]=[
 CINEMA2_QUALITY_MODE_PARAMETER,
 toggle('auto-performance','Auto Performance','master-controls',1,true,'Shared mood chooses effective pattern/trigger; build alignment and bounded drop programs never replace saved settings.'),
 slider('master-intensity','Master Intensity','master-controls',2,1,'Musical response gain; zero holds the machine with steady low light. Camera permissions remain independent.'),
 toggle('bpm-sync','BPM Sync','master-controls',3,true,'Shared tempo/grid timing; off uses the established 120 BPM reference for motion and chases, never synthetic events.'),
 {...slider('camera-movement','Camera Movement','design',4,.5,'Restrained frontal parallax and lens breathing; kick zoom has its own toggle.'),group:'Camera'},
 {...toggle('zoom-on-kick','Zoom on Kick','design',5,true,'Small shared kick zoom, subordinate to Camera Enabled and Motion Safety.'),group:'Camera'},
 {...toggle('camera-enabled','Camera Enabled','design',6,true,'Hard shared permission for every camera-motion domain.'),group:'Camera'},
 {...parameter('motion-safety','Motion Safety','design',7,'Shared full, reduced or locked-off camera safety.'),group:'Camera',type:'enum',defaultValue:'full',options:[{value:'full',label:'Full'},{value:'reduced',label:'Reduced'},{value:'lockoff',label:'Locked Off'}], exposure: 'hidden' as const },
 {...parameter('pattern','Pattern','design',1,'Six distinct articulated and spatial lighting programs. Manual choice establishes the base; only a fresh qualifying Trigger may advance it.'),group:'Pattern',type:'enum',defaultValue:'counter-rotation',options:CENTRIFUGE_PATTERNS},
 {...toggle('pattern-change','Pattern Change','design',2,false,'Advance on a fresh canonical Trigger, preserving manual Pattern selections until that event.'),group:'Pattern'},
 {...parameter('trigger','Trigger','design',3,'Canonical event advancing Pattern Change; Auto uses the shared effective policy without writing this saved value.'),group:'Pattern',type:'enum',defaultValue:'bar4',options:CINEMA2_AFTERHOURS_TRIGGER_OPTIONS,visibleWhen:[{kind:'parameter-equals',parameterId:id('pattern-change'),value:true}]},
 slider('route-density','Route Density','effects',1,.55,'Number of neighboring sectors recruited into angular and radial fronts.'),
 slider('pulse-width','Pulse Width','effects',2,.45,'Physical angular/radial length of each traveling front.'),
 slider('drop-intensity','Drop Intensity','effects',3,1,'Scale the hub-to-ring-to-room discharge and afterglow. Zero disables it.'),
 slider('flicker','Flicker','effects',4,.12,'Local bounded segment flutter; zero disables flutter.'),
 slider('rotation-speed','Rotation Speed','effects',5,.45,'Bounded angular speed and torque; zero holds all spin without disabling lighting.'),
 slider('axis-movement','Axis Movement','effects',6,.55,'Bounded Y/X/Y gimbal tilt. Zero eases to neutral; lighting and spin remain independent.'),
 {...parameter('energy-color','Energy Color','palette',1,'Mint energy in all machine/floor emitters, localized spill and haze. Utility LEDs and key/fill stay neutral white.'),type:'color',defaultValue:[112/255,235/255,195/255,1]},
 {id:id('musical-cue'),label:'Musical Cue',type:'trigger',section:'React',group:'Runtime',order:999,exposure:'hidden',persistence:'runtime-only',reset:'none'},
]
const module=base.modules![0]!,root=base.scene!.nodes[0]!,sceneNode=base.scene!.nodes[1]!
const bindings={master:ref('master-intensity'),auto:ref('auto-performance'),bpmSync:ref('bpm-sync'),pattern:ref('pattern'),patternChange:ref('pattern-change'),trigger:ref('trigger'),routeDensity:ref('route-density'),pulseWidth:ref('pulse-width'),dropIntensity:ref('drop-intensity'),flicker:ref('flicker'),rotationSpeed:ref('rotation-speed'),axisMovement:ref('axis-movement'),energyColor:ref('energy-color')}
const authored:Cinema2NativePresetManifest={
 ...base,id:CINEMA2_CENTRIFUGE_PRESET_ID,
 metadata:{name:'CENTRIFUGE',author:'STAGELESS',category:'Architecture',description:'Three articulated titanium rotors around a sixteen-blade turbine. Mint energy, neutral stator windows and six topology-aware musical programs in a reflective industrial chamber.',tags:['cinematic','3d','mechanical','gyroscope','led','audio-reactive']},
 parameters,
 modules:[{...module,typeId:CINEMA2_CENTRIFUGE_MODULE_TYPE_ID,parameters:{environmentIntensity:.65,...Object.fromEntries(Object.entries(bindings).map(([key,r])=>[key,parameters.find(p=>p.id===r.$ref)!.defaultValue]))},parameterBindings:bindings,actionBindings:{musicalCue:ref('musical-cue')},config:{
  instances:[{asset:CINEMA2_CENTRIFUGE_ASSET_ID,node:sceneNode.id,preserveMaterials:true}],hdr:true,parts:['titanium','chrome','cavity','steel','bolts','energy','utility'],
  environment:'cinema2-studio-environment-neutral',
  panels:[{position:[-5,9,6],target:[0,5,0],size:[4,2],color:[.95,.97,1],intensity:.50},{position:[5,6,4],target:[0,5,0],size:[2,4],color:[.82,.9,1],intensity:.30}],
  shadows:{cast:['titanium','chrome','steel'],receive:['steel','cavity','titanium']},
 }}],
 scene:{nodes:[root,sceneNode,...base.scene!.nodes.filter(n=>n.kind==='group'&&n.id!==root.id).map(n=>({...n,transform:{position:(String(n.id).includes('left')?[-4,5.6,-1.7]:String(n.id).includes('right')?[4,5.6,-1.7]:String(n.id).includes('wall')?[0,5.6,-1.7]:[0,5.6,1.25]) as readonly [number,number,number]}}))],roots:base.scene!.roots},
 cameras:base.cameras?.map(c=>({...c,label:'CENTRIFUGE Front',fovDegrees:48,minAspect:16/9,transform:{position:[0,1.85,12.8]},target:[0,4.85,0],motion:cinema2CinematicMotion('gentle',{overrides:{drift:{position:.10,target:.035,rollDegrees:.12,fovDegrees:.3,speed:.05},tempo:{referenceBpm:120,flightSpeed:false,weave:.25,bob:.025,roll:.25,fov:.55,punch:1}}}),controls:{motionAmount:ref('camera-movement'),tempoSync:ref('bpm-sync'),kickZoom:ref('zoom-on-kick'),motionEnabled:ref('camera-enabled'),motionSafety:ref('motion-safety')}})),
 layers:base.layers?.map(l=>({...l,label:'CENTRIFUGE World'})),
 lighting:base.lighting?{...base.lighting,lights:base.lighting.lights.map((l,index)=>{
  if(l.type==='ambient')return{...l,color:[.9,.95,1,1],intensity:.06}
  if(index===0)return{...l,transform:{position:[-5,10,7]},intensity:.85,config:{coneAngleDegrees:50,penumbra:.7,range:25,threeShadow:true}}
  if(index===1)return{...l,transform:{position:[5,7,7]},intensity:.25,config:{coneAngleDegrees:65,penumbra:.9,range:26}}
  if(l.type==='point')return{...l,transform:{position:index===6?[0,.5,1]:[index===4?-4:4,4.5,2]},color:[112/255,235/255,195/255,1],config:{range:9}}
  return{...l,transform:{position:[index===2?-6:6,8,3]},intensity:.10}
 })}:undefined,
 effects:base.effects?.map(e=>({...e,...(String(e.id).endsWith('-haze')?{parameterBindings:{...e.parameterBindings,reactivity:ref('master-intensity')}}:{}),parameters:{...e.parameters,...(String(e.id).endsWith('-floor')?{floorY:0,reflectivity:.42,mediumReflectivity:.3,lowReflectivity:.14,roughness:.3,baseColor:[.022,.027,.031,1],albedo:.22,poolIntensity:.55,streak:.22,skyColor:[.012,.017,.022,1],grit:.8,gritScale:2.4,surfaceTexture:CINEMA2_WET_CONCRETE_TEXTURE_ASSET_ID,surfaceTextureScale:4,surfaceTextureStrength:.32}:String(e.id).endsWith('-haze')?{density:.0035,mistAmount:.16,mistHeight:.65,ambientHaze:.004}:String(e.id).endsWith('-bloom')?{intensity:.95,threshold:1.12,spread:.70}:{exposure:1,grain:0,aberration:0,vignette:.14})}})),
 choreography:{...base.choreography,rules:[{id:cinema2StableId<import('../contracts/Cinema2NativePresetManifest').Cinema2ChoreographyRuleId>('centrifuge-camera-build'),priority:30,strengthParameter:ref('camera-movement'),source:{signal:'continuous',path:'director.build',capability:'visual-director.significance',smoothingMs:700},conditions:[{kind:'not-silent'}],actions:[{id:cinema2StableId<import('../contracts/Cinema2NativePresetManifest').Cinema2ChoreographyActionId>('centrifuge-camera-build-lens'),target:{kind:'camera',ref:cinema2Ref(base.cameras![0]!.id),property:'fovDegrees'},operation:'add',value:-1.4}]},{id:cinema2StableId<import('../contracts/Cinema2NativePresetManifest').Cinema2ChoreographyRuleId>('centrifuge-camera-drop'),priority:55,strengthParameter:ref('camera-movement'),source:{signal:'drop',capability:'music.drop'},conditions:[{kind:'once-per-event'}],actions:[{id:cinema2StableId<import('../contracts/Cinema2NativePresetManifest').Cinema2ChoreographyActionId>('centrifuge-camera-drop-lens'),target:{kind:'camera',ref:cinema2Ref(base.cameras![0]!.id),property:'fovDegrees'},operation:'envelope',composition:'add',value:1.7,envelope:{attack:.12,hold:.2,release:2,unit:'seconds'},retrigger:'restart'}]},...base.choreography!.rules.filter(r=>!String(r.id).startsWith('centrifuge-auto-')&&!String(r.id).startsWith('centrifuge-energy-drop')).map(r=>({...r,actions:r.actions.map(a=>({...a,...(r.source.signal==='bar'&&a.operation==='spawn'?{id:cinema2StableId<import('../contracts/Cinema2NativePresetManifest').Cinema2ChoreographyActionId>('centrifuge-four-beat-cue')}: {})})),conditions:[...(r.conditions??[]),...(r.source.signal==='continuous'?[]:[{kind:'once-per-event' as const}]),...(r.source.signal==='drop'?[]:[{kind:'not-silent' as const}])]}))]},
}
const target=(property:string)=>cinema2AutoTargets.module(module.id,property)
export const CINEMA2_CENTRIFUGE_PRESET_MANIFEST=withCinema2MoodDrives(authored,{
 idPrefix:'centrifuge-auto',enabledParameter:id('auto-performance'),strengthParameter:id('master-intensity'),patternControls:{patternChange:id('pattern-change'),trigger:id('trigger')},
 drives:[
  {id:'density-activity',target:target('routeDensity'),source:'mood.activity',operation:'add',value:.2},
  {id:'density-silence',target:target('routeDensity'),source:'mood.silence',operation:'add',value:-.3},
  {id:'width-peak',target:target('pulseWidth'),source:'mood.peak',operation:'add',value:.15},
  {id:'speed-activity',target:target('rotationSpeed'),source:'mood.activity',operation:'multiply',value:1.25},
  {id:'axis-build',target:target('axisMovement'),source:'mood.build',operation:'multiply',value:.7},
  {id:'drop-peak',target:target('dropIntensity'),source:'mood.peak',operation:'multiply',value:1.1},
  {id:'flicker-tense',target:target('flicker'),source:'mood.tense',operation:'multiply',value:1.15},
 ],
})
