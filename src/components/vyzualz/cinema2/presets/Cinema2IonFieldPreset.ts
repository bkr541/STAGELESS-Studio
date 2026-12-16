import { CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId, type Cinema2CameraId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath, type Cinema2ChoreographyRuleId, type Cinema2ChoreographyRuleManifest, type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2LayerId, type Cinema2LightId, type Cinema2ModuleId, type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId, type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId } from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID } from '../effects/Cinema2CinematicFinishEffect'
import { CINEMA2_VOLUMETRIC_ATMOSPHERE_EFFECT_TYPE_ID } from '../effects/Cinema2VolumetricAtmosphereEffect'
import { createCinema2UserModelParameter } from '../model/Cinema2UserModelBaseEnvironment'
import { createCinema2TypedModelParameters } from '../model/Cinema2TypedModelContent'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'
import { CINEMA2_ION_FIELD_MODULE_TYPE_ID, ION_FIELD_CAMERA, ION_FIELD_PALETTE } from '../modules/ionField/IonFieldDomain'
import { ION_FIELD_PATTERNS } from '../modules/ionField/IonFieldPatterns'

export const CINEMA2_ION_FIELD_PRESET_ID=cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.ion-field')
const id=(name:string)=>cinema2StableId<Cinema2ParameterId>(`ion-field-${name}`)
const bind=(name:string)=>cinema2Ref(id(name))
const moduleId=cinema2StableId<Cinema2ModuleId>('ion-field-stage')
const root=cinema2StableId<Cinema2SceneNodeId>('ion-field-root'), node=cinema2StableId<Cinema2SceneNodeId>('ion-field-world')
const layer=cinema2StableId<Cinema2LayerId>('ion-field-layer'), camera=cinema2StableId<Cinema2CameraId>('ion-field-camera')
const effectId=(name:string)=>cinema2StableId<Cinema2EffectId>(`ion-field-${name}`)
const bloom=effectId('bloom'), atmosphere=effectId('atmosphere'), finish=effectId('finish')
const base=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,description:string)=>({id:id(name),label,description,section:'Design' as const,designParentGroup:parent,group,order,exposure:'primary' as const,persistence:'preset' as const,reset:'authored-default' as const})
const slider=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:number,min:number,max:number,description:string,manual=false,step=.01):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'float',defaultValue,min,max,step,modulatable:!manual,choreographable:!manual})
const toggle=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:boolean,description:string):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'boolean',defaultValue})
const choice=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:string,options:readonly {value:string;label:string}[],description:string):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'enum',defaultValue,options})
const parameters:readonly Cinema2ParameterManifest[]=[
  CINEMA2_QUALITY_MODE_PARAMETER,
  toggle('auto-performance','Auto Performance','master-controls','Playback',1,false,'Use shared musical mood and pattern authority.'),
  toggle('bpm-sync','BPM Sync','master-controls','Playback',2,true,'Synchronize to the shared clock when enabled by the Audio Dock.'),
  slider('intensity','Master Intensity','master-controls','Playback',3,.75,0,1,'Scales filament, arc and light levels.'),
  slider('reactivity','Music Reactivity','master-controls','Playback',4,.75,0,1,'Strength of musical modulation.',true),
  {...choice('motion-safety','Motion Safety','master-controls','Playback',5,'full',[{value:'full',label:'Full Motion'},{value:'reduced',label:'Reduced Motion'},{value:'lockoff',label:'Lock Off'}],'Reduced softens and halves arcs and motion; Lock Off removes arcs and freezes motion. Arcs never exceed three per second in any setting.'),exposure:'hidden' as const},
  choice('pattern','Pattern','design','Pattern',1,'drift',ION_FIELD_PATTERNS,'Select an authored filament, arc and lighting program.'),
  toggle('pattern-change','Pattern Change','design','Pattern',2,false,'Advance on a fresh shared musical event.'),
  {...choice('trigger','Trigger','design','Pattern',3,'bar4',CINEMA2_AFTERHOURS_TRIGGER_OPTIONS,'Select the event that advances patterns.'),visibleWhen:[{kind:'parameter-equals',parameterId:id('pattern-change'),value:true}]},
  toggle('camera-motion','Camera Motion','design','Camera',1,true,'Authorize a full orbit around the model.'),
  slider('camera-amount','Camera Amount','design','Camera',2,.7,0,1,'Speed of the steady orbit; no camera shake, weave or musical offsets.'),
  {...createCinema2UserModelParameter(id('model')),exposure:'hidden'},
  slider('model-scale','Model Scale','design','Model',1,1,.5,1.2,'Scale relative to the automatic fit (about 55% of the frame).',true),
  slider('model-yaw','Model Yaw','design','Model',2,0,-180,180,'Authored yaw in degrees.',true,1),
  {...slider('hero-motion','Model Motion','design','Model',3,0,0,1,'Legacy model motion setting.',true),exposure:'hidden'},
  slider('filament-density','Channel Density','design','Environment',1,.6,.1,1,'Density of the ZIP-sourced lightning chains.'),
  slider('filament-speed','Evolution Speed','design','Environment',2,1,0,2,'Shared-clock evolution of lightning and clouds.'),
  slider('arc-rate','Arc Rate','design','Environment',3,.5,0,1,'How often arcs strike the model (never above three per second).'),
  slider('arc-intensity','Arc Intensity','design','Environment',4,1.5,0,1.5,'Brightness of arcs and their light on the model.'),
  slider('lightning-chains','Chains','design','Lightning Geometry',1,2,1,3,'Independent node-to-node lightning chains.',true,1),
  slider('lightning-hops','Hops per Chain','design','Lightning Geometry',2,2,1,3,'Connected arcs in each chain.',true,1),
  slider('lightning-radius','Bolt Thickness','design','Lightning Geometry',3,.009,.003,.04,'World-space radius of the actual lightning tube.'),
  slider('lightning-branches','Branching','design','Lightning Geometry',4,3,1,4,'Recursive branch ramification.',true,1),
  slider('lightning-roughness','Roughness','design','Lightning Geometry',5,.85,.1,1,'Recursive displacement of lightning segments.',true),
  slider('lightning-straightness','Straightness','design','Lightning Geometry',6,.68,.1,1,'Directional bias of the main channel.',true),
  slider('lightning-glow','Core Glow','effects','Lightning',1,5,0,12,'Saturating core heat from the supplied lightning shader.'),
  slider('cloud-light','Cloud Illumination','design','Cloud Volume',7,.3,0,3,'Neutral illumination reveals cloud banks without coloring the background.'),
  slider('cloud-extinction','Extinction','design','Cloud Volume',1,.7,0,2,'Light absorption through the raymarched cloud volume.'),
  slider('cloud-scale','Cloud Scale','design','Cloud Volume',2,1.15,.3,3,'Spatial frequency of the three-dimensional density field.'),
  slider('cloud-erosion','Density Cutoff','design','Cloud Volume',3,.45,.1,.65,'Erode low-density cloud regions and expose dark gaps.'),
  slider('cloud-wind','Wind Speed','design','Cloud Volume',4,1,0,3,'Advection of the volume density; shared pause and motion safety apply.'),
  slider('cloud-radius','Volume Radius','design','Cloud Volume',5,6,3,10,'World-space horizontal extent of the volume.'),
  slider('cloud-height','Volume Height','design','Cloud Volume',6,8,3,12,'World-space vertical extent of the volume.'),
  slider('fog','Fog','design','Lighting',1,.7,0,1,'Density of the dark fog the light shafts show in.'),
  slider('key-light','Key Light','design','Lighting',2,.7,0,1,'Ice-white key from above.'),
  slider('rim-light','Rim Lights','design','Lighting',3,.8,0,1,'Electric-blue rim lights from behind.'),
  slider('under-light','Underlight','design','Lighting',4,.4,0,1,'Faint blue light from below.'),
  slider('bloom','Bloom','effects','Finish',1,.45,0,1,'HDR halo around filaments, arcs and edges.'),
  slider('atmosphere','Atmosphere','effects','Finish',2,.08,0,1,'Depth-aware atmospheric mix.'),
  slider('reflection','Reflection Strength','effects','Lighting',1,.6,0,1,'Environment reflection on the model.'),
  slider('finish','Cinematic Finish','effects','Finish',3,.25,0,1,'Cinematic grading mix.'),
  ...Object.entries({background:'Background',primary:'Electric Blue',secondary:'Ice White',accent:'Arc Core'}).map(([key,label],i):Cinema2ParameterManifest=>({...base(key,label,'palette','Colors',i+1,`Independent ${label.toLowerCase()} color.`),type:'color',defaultValue:ION_FIELD_PALETTE[key as keyof typeof ION_FIELD_PALETTE]})),
 ...createCinema2TypedModelParameters(property=>id(property==='contentType'?'content-type':property==='line2'?'line-2':property),'The scene treats it like a model.'),
]
const moduleKeys=['cloud-light','lightning-chains','lightning-hops','lightning-radius','lightning-branches','lightning-roughness','lightning-straightness','lightning-glow','cloud-extinction','cloud-scale','cloud-erosion','cloud-wind','cloud-radius','cloud-height','auto-performance','bpm-sync','intensity','reactivity','motion-safety','pattern','pattern-change','trigger','model-scale','model-yaw','hero-motion','filament-density','filament-speed','arc-rate','arc-intensity','fog','key-light','rim-light','under-light','reflection','background','primary','secondary','accent']
const bindings={...Object.fromEntries(moduleKeys.map(key=>[key,bind(key)])),userModel:bind('model'),contentType:bind('content-type'),text:bind('text'),line2:bind('line-2'),font:bind('font'),bpmSync:bind('bpm-sync')}
const continuous=(name:string,path:Cinema2ChoreographyContinuousSourcePath,capability:'audio.features'|'audio.bands'|'visual-director.significance',smoothingMs:number):Cinema2ChoreographyRuleManifest=>({id:cinema2StableId<Cinema2ChoreographyRuleId>(`ion-field-${name}-rule`),priority:12,strengthParameter:bind('reactivity'),source:{signal:'continuous',path,capability,clamp:[0,1],smoothingMs},conditions:[{kind:'not-silent'}],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>(`ion-field-${name}-read`),target:{kind:'module',ref:cinema2Ref(moduleId),property:name},operation:'replace',value:1}]})
const event=(name:'kick'|'snare'|'downbeat'|'drop'|'phrase',attack:number,hold:number,release:number):Cinema2ChoreographyRuleManifest=>({id:cinema2StableId<Cinema2ChoreographyRuleId>(`ion-field-${name}-rule`),priority:30,strengthParameter:bind('reactivity'),source:{signal:name,capability:name==='drop'?'music.drop':name==='phrase'?'music.phrase':name==='downbeat'?'music.downbeat':'music.rhythm-events'},conditions:[{kind:'once-per-event'},...(name==='drop'?[]:[{kind:'not-silent' as const}])],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>(`ion-field-${name}-pulse`),target:{kind:'module',ref:cinema2Ref(moduleId),property:name},operation:'envelope',composition:'replace',value:1,envelope:{attack,hold,release,unit:'seconds'},retrigger:'restart'}]})
const rules=[continuous('sub','audio.bands.sub','audio.bands',160),continuous('bass','audio.bands.bass','audio.bands',120),continuous('mid','audio.bands.mid','audio.bands',150),continuous('high','audio.bands.high','audio.bands',100),continuous('air','audio.bands.air','audio.bands',125),continuous('energy','audio.features.overallEnergy','audio.features',180),continuous('vocal','audio.features.vocalPresence','audio.features',220),continuous('build','director.build','visual-director.significance',200),continuous('impact','director.impact','visual-director.significance',150),event('kick',.03,.025,.24),event('snare',.02,.02,.18),event('downbeat',.055,.05,.38),event('phrase',.15,.1,.8),event('drop',.17,.1,1.23)]
const targetId=(name:string)=>cinema2StableId<Cinema2RenderTargetId>(`ion-field-${name}-target`)
const passId=(name:string)=>cinema2StableId<Cinema2RenderPassId>(`ion-field-${name}-pass`)
const slotId=(name:string)=>cinema2StableId<Cinema2RenderSlotId>(`ion-field-${name}`)
const viewportTarget=(name:string,depth=false)=>({id:targetId(name),descriptor:{size:{kind:'viewport' as const},colorFormat:'rgba16f' as const,fallbackColorFormat:'rgba8' as const,...(depth?{depthFormat:'depth24' as const}:{})},ownership:'transient' as const})
const effectPass=(name:string,after:string,withDepth:boolean,output:boolean)=>({id:passId(name),kind:'fullscreen' as const,dependsOn:[cinema2Ref(passId(after))],effect:cinema2Ref(effectId(name)),inputs:[{id:slotId(`${name}-color-input`),source:{pass:cinema2Ref(passId(after)),output:slotId(`${after}-color`)},attachment:'color' as const},...(withDepth?[{id:slotId(`${name}-depth-input`),source:{pass:cinema2Ref(passId('scene')),output:slotId('scene-depth')},attachment:'depth' as const}]:[])],...(output?{outputs:[{id:slotId(`${name}-color`),target:cinema2Ref(targetId(name)),attachment:'color' as const}]}:{})})
const manifest:Cinema2NativePresetManifest={
 schemaId:CINEMA2_NATIVE_PRESET_SCHEMA_ID,schemaVersion:CINEMA2_NATIVE_PRESET_SCHEMA_VERSION,id:CINEMA2_ION_FIELD_PRESET_ID,revision:3,
 metadata:{name:'ION FIELD',author:'STAGELESS',category:'Environment',description:'Your model in a dark field of thin electrical filaments; arcs strike and light its metal on the beat. Shows a model or up to two lines of typed 3D text.',tags:['reference','3d','model','electric','audio-reactive']},
 capabilities:[...(['render.webgl2','render.depth','scene.3d','camera.world','lighting'] as const).map(id=>({id,requirement:'required' as const,purpose:'Native world-space filaments, arcs and stage lighting.'})),...(['render.hdr','audio.transport','audio.features','audio.bands','music.beat','music.rhythm-events','music.downbeat','music.bar','music.phrase','music.section','music.drop','visual-director.significance'] as const).map(id=>({id,requirement:'optional' as const,purpose:'Shared visual, musical and transport services.'}))],
 parameters,
 modules:[{id:moduleId,typeId:CINEMA2_ION_FIELD_MODULE_TYPE_ID,version:1,config:{userModel:{node:null,neutralFloor:false,spin:false,typed:true}},parameters:{...Object.fromEntries(Object.entries(bindings).map(([key,ref])=>[key,parameters.find(p=>p.id===ref.$ref)!.defaultValue!])),...Object.fromEntries(['sub','bass','mid','high','air','energy','vocal','build','impact','kick','snare','downbeat','phrase','drop'].map(key=>[key,0]))},parameterBindings:bindings}],
 scene:{roots:[cinema2Ref(root)],nodes:[{id:root,kind:'group',coordinateSpace:'world'},{id:node,kind:'module',parent:cinema2Ref(root),module:cinema2Ref(moduleId)}]},
 layers:[{id:layer,label:'Ion field',source:cinema2Ref(root),role:'world',depthPolicy:'read-write',order:0}],
 cameras:[{id:camera,label:'Ion field hero',projection:'perspective',fovDegrees:ION_FIELD_CAMERA.fovDegrees,minAspect:16/9,near:.12,far:80,transform:{position:[...ION_FIELD_CAMERA.position]},target:[...ION_FIELD_CAMERA.target],rig:{kind:'orbit',radius:5.8,azimuthDegrees:0,elevationDegrees:3.5,angularVelocityDegreesPerSecond:0},motion:{idleMotion:true,orbit:{angularSpeedDegreesPerSecond:6,center:[0,0,0]}},smoothingMs:0,controls:{motionEnabled:bind('camera-motion'),motionAmount:bind('camera-amount'),masterMotionAmount:bind('camera-amount'),motionSafety:bind('motion-safety')},safety:{minPosition:[-6.4,-1.2,-6.4],maxPosition:[6.4,1.2,6.4],maxTargetOffset:[.08,.08,.08],minFovDegrees:37.9,maxFovDegrees:38.1}}],
 defaults:{camera:cinema2Ref(camera)},environment:{backgroundColor:ION_FIELD_PALETTE.background,exposure:1,controls:{backgroundColor:bind('background')}},
 lighting:{lights:[{id:cinema2StableId<Cinema2LightId>('ion-field-fill'),type:'ambient',color:[.5,.7,1,1],intensity:.05}]},
 effects:[{id:atmosphere,typeId:CINEMA2_VOLUMETRIC_ATMOSPHERE_EFFECT_TYPE_ID,version:1,enabled:true,order:0,scope:'output',parameters:{mix:.08,density:.014,beamIntensity:.4,mistAmount:.02,mistHeight:.4,mistFloor:-3,floorY:-3,floorReflection:0,anisotropy:.35,occlusion:.8,ambientHaze:.02,noiseScale:.3,noiseStrength:.12,drift:.025,maxDistance:40,reactivity:0},parameterBindings:{mix:bind('atmosphere')}},{id:bloom,typeId:CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID,version:1,enabled:true,order:1,scope:'output',parameters:{mix:1,threshold:1.1,knee:.3,intensity:.45,spread:.4,levels:4,clampMax:10},parameterBindings:{intensity:bind('bloom')}},{id:finish,typeId:CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID,version:1,enabled:true,order:2,scope:'output',parameters:{mix:.25,exposure:1,contrast:1.1,saturation:1.03,vignette:.14,grain:0,aberration:0},parameterBindings:{mix:bind('finish')}}],
 choreography:{tempoSyncParameter:bind('bpm-sync'),rules},
 render:{targets:[viewportTarget('scene',true),viewportTarget('atmosphere'),viewportTarget('bloom')],passes:[{id:passId('scene'),kind:'scene',layers:[cinema2Ref(layer)],outputs:[{id:slotId('scene-color'),target:cinema2Ref(targetId('scene')),attachment:'color'},{id:slotId('scene-depth'),target:cinema2Ref(targetId('scene')),attachment:'depth'}]},effectPass('atmosphere','scene',true,true),effectPass('bloom','atmosphere',false,true),effectPass('finish','bloom',false,false)],outputPass:cinema2Ref(passId('finish'))},output:{renderPass:cinema2Ref(passId('finish')),colorSpace:'srgb',alphaMode:'opaque'},
}
const mod=(key:string)=>cinema2AutoTargets.module(moduleId,key)
export const CINEMA2_ION_FIELD_PRESET_MANIFEST=withCinema2MoodDrives(manifest,{idPrefix:'ion-field-auto',enabledParameter:id('auto-performance'),strengthParameter:id('reactivity'),patternControls:{patternChange:id('pattern-change'),trigger:id('trigger')},drives:[
 {id:'density',target:mod('filament-density'),source:'mood.energy',operation:'add',value:.2},
 {id:'speed',target:mod('filament-speed'),source:'mood.momentum',operation:'multiply',value:1.3},
 {id:'arcs',target:mod('arc-rate'),source:'mood.peak',operation:'add',value:.2},
 {id:'fog',target:mod('fog'),source:'mood.tension',operation:'add',value:.15},
 {id:'rim',target:mod('rim-light'),source:'mood.shock',operation:'add',value:.12},
 {id:'bloom',target:cinema2AutoTargets.effect(bloom,'intensity'),source:'mood.peak',operation:'add',value:.08},
 {id:'atmosphere',target:cinema2AutoTargets.effect(atmosphere,'mix'),source:'mood.tension',operation:'add',value:.06},
 {id:'silence',target:mod('intensity'),source:'mood.silence',operation:'add',value:-.35},
]})
