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
import { CINEMA2_GRAVITY_FIELD_MODULE_TYPE_ID, GRAVITY_FIELD_CAMERA, GRAVITY_FIELD_PALETTE } from '../modules/gravityField/GravityFieldDomain'
import { GRAVITY_FIELD_PATTERNS } from '../modules/gravityField/GravityFieldPatterns'

export const CINEMA2_GRAVITY_FIELD_PRESET_ID=cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.gravity-field')
const id=(name:string)=>cinema2StableId<Cinema2ParameterId>(`gravity-field-${name}`)
const bind=(name:string)=>cinema2Ref(id(name))
const moduleId=cinema2StableId<Cinema2ModuleId>('gravity-field-stage')
const root=cinema2StableId<Cinema2SceneNodeId>('gravity-field-root'), node=cinema2StableId<Cinema2SceneNodeId>('gravity-field-world')
const layer=cinema2StableId<Cinema2LayerId>('gravity-field-layer'), camera=cinema2StableId<Cinema2CameraId>('gravity-field-camera')
const effectId=(name:string)=>cinema2StableId<Cinema2EffectId>(`gravity-field-${name}`)
const bloom=effectId('bloom'), atmosphere=effectId('atmosphere'), finish=effectId('finish')
const base=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,description:string)=>({id:id(name),label,description,section:'Design' as const,designParentGroup:parent,group,order,exposure:'primary' as const,persistence:'preset' as const,reset:'authored-default' as const})
const slider=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:number,min:number,max:number,description:string,manual=false,step=.01):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'float',defaultValue,min,max,step,modulatable:!manual,choreographable:!manual})
const toggle=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:boolean,description:string):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'boolean',defaultValue})
const choice=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:string,options:readonly {value:string;label:string}[],description:string):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'enum',defaultValue,options})
const parameters:readonly Cinema2ParameterManifest[]=[
 CINEMA2_QUALITY_MODE_PARAMETER,
 toggle('auto-performance','Auto Performance','master-controls','Playback',1,false,'Use the shared Mood Conductor for temporary visual performance.'),
 toggle('bpm-sync','BPM Sync','master-controls','Playback',2,true,'Synchronize fragment evolution to the shared Music Synchronizer.'),
 slider('intensity','Master Intensity','master-controls','Playback',3,.8,0,1,'Overall lighting and fragment visibility.'),
 slider('reactivity','Music Reactivity','master-controls','Playback',4,.75,0,1,'Amount of shared musical modulation.',true),
 {...choice('motion-safety','Motion Safety','master-controls','Playback',5,'full',[{value:'full',label:'Full Motion'},{value:'reduced',label:'Reduced Motion'},{value:'lockoff',label:'Lock Off'}],'Reduced slows movement; Lock Off holds the fragment pose.'),exposure:'hidden' as const},
 choice('pattern','Pattern','design','Pattern',1,'drift',GRAVITY_FIELD_PATTERNS,'Six suspended-fragment programs.'),
 toggle('pattern-change','Pattern Change','design','Pattern',2,false,'Change programs on fresh shared musical events.'),
 {...choice('trigger','Trigger','design','Pattern',3,'bar4',CINEMA2_AFTERHOURS_TRIGGER_OPTIONS,'Event used to advance patterns.'),visibleWhen:[{kind:'parameter-equals',parameterId:id('pattern-change'),value:true}]},
 toggle('camera-motion','Camera Motion','design','Camera',1,true,'Enable a steady orbit; no camera bob, shake or lens pumping.'),
 slider('camera-amount','Camera Amount','design','Camera',2,.5,0,1,'Speed of the shared orbit; zero holds the authored view.'),
 createCinema2UserModelParameter(id('model')),
 slider('model-scale','Model Scale','design','Model',1,1,.5,1.2,'Scale relative to the automatic 55% fit.',true),
 slider('model-yaw','Model Yaw','design','Model',2,0,-180,180,'Static orientation of the intact model.',true,1),
 {...slider('fragment-count','Fragment Count','design','Fragments',1,72,12,120,'Number of independently suspended stones; quality limits apply.',true,1),type:'integer'},
 slider('fragment-size','Fragment Size','design','Fragments',2,1,.4,1.8,'Size of the surrounding fragments.'),
 slider('distortion','Facet Distortion','design','Fragments',3,.65,0,1,'Irregularity of the low-poly stone surfaces.'),
 slider('clearance','Model Clearance','design','Fragments',4,.35,.15,1.2,'Minimum clear space between stones and the model bounds.',true),
 slider('movement','Movement','design','Orbit Field',1,.65,0,1,'Fragment motion amount; zero holds the current pose.'),
 slider('orbit-speed','Orbit Speed','design','Orbit Field',2,.65,0,2,'Rate of shared-clock orbital motion.'),
 slider('orbit-spread','Orbit Spread','design','Orbit Field',3,1,.7,1.4,'Width of the suspended field.'),
 slider('orbit-tilt','Orbit Tilt','design','Orbit Field',4,.5,0,1,'Inclination and vertical spread of orbital bands.'),
 slider('gravity-pull','Gravity Pull','design','Orbit Field',5,.8,0,1,'Inward build response, bounded by model clearance.'),
 slider('release-force','Release Force','design','Orbit Field',6,.8,0,1,'Drop dispersal; fragments settle back into orbit.'),
 slider('key-light','Key Light','design','Lighting',1,.7,0,1,'Neutral camera-facing key for model and facet readability.'),
 slider('rim-light','Rim Lights','design','Lighting',2,.8,0,1,'Silver edge lighting on metal and obsidian.'),
 slider('shadow-light','Overhead Light','design','Lighting',3,.3,0,1,'Overhead light and geometry shadows at medium/high quality.'),
 slider('lightning','Lightning Arcs','effects','Lightning',1,.65,0,1,'Intensity of electrical connections between suspended fragments; zero disables the arcs.'),
 {...slider('arc-count','Arc Count','effects','Lightning',2,10,1,14,'Maximum simultaneous lightning connections. Quiet kicks use one; builds add connections up to this limit.',true,1),type:'integer'},
 slider('arc-width','Arc Width','effects','Lightning',3,1,.3,2.5,'Thickness of the electrical arcs.'),
 slider('arc-speed','Arc Speed','effects','Lightning',4,1,0,3,'Speed of fine electrical motion within each bolt. Connections follow the music; zero freezes the lightning.'),
 slider('roughness','Fragment Roughness','effects','Surfaces',1,.35,.08,.9,'Roughness of the surrounding stones; model materials stay original.'),
 slider('reflection','Reflection Strength','effects','Surfaces',2,.25,0,1,'Environment reflection strength.'),
 slider('haze','Depth Haze','effects','Atmosphere',1,.025,0,.06,'Restrained neutral depth falloff, without a foreground veil.'),
 slider('atmosphere','Atmosphere','effects','Atmosphere',2,0,0,1,'Optional shared depth atmosphere effect.'),
 slider('bloom','Bloom','effects','Finish',1,.12,0,1,'Soft HDR highlight spread, without emissive stones.'),
 slider('finish','Cinematic Finish','effects','Finish',2,.3,0,1,'Final contrast and vignette.'),
 ...Object.entries({background:'Background',primary:'Graphite',secondary:'Gunmetal',accent:'Silver','lightning-blue':'Lightning Blue','lightning-amber':'Lightning Amber'}).map(([key,label],i):Cinema2ParameterManifest=>({...base(key,label,'palette','Colors',i+1,`Independent ${label.toLowerCase()} color.`),type:'color',defaultValue:GRAVITY_FIELD_PALETTE[key as keyof typeof GRAVITY_FIELD_PALETTE]})),
 ...createCinema2TypedModelParameters(property=>id(property==='contentType'?'content-type':property==='line2'?'line-2':property),'The scene treats it like a model.'),
]
const moduleKeys=['auto-performance','bpm-sync','intensity','reactivity','motion-safety','pattern','pattern-change','trigger','camera-motion','model-scale','model-yaw','fragment-count','fragment-size','distortion','clearance','movement','orbit-speed','orbit-spread','orbit-tilt','gravity-pull','release-force','key-light','rim-light','roughness','reflection','haze','lightning','arc-count','arc-width','arc-speed','lightning-blue','lightning-amber','background','primary','secondary','accent']
const bindings={...Object.fromEntries(moduleKeys.map(key=>[key,bind(key)])),userModel:bind('model'),contentType:bind('content-type'),text:bind('text'),line2:bind('line-2'),font:bind('font'),bpmSync:bind('bpm-sync')}
const continuous=(name:string,path:Cinema2ChoreographyContinuousSourcePath,capability:'audio.features'|'audio.bands'|'visual-director.significance',smoothingMs:number):Cinema2ChoreographyRuleManifest=>({id:cinema2StableId<Cinema2ChoreographyRuleId>(`gravity-field-${name}-rule`),priority:12,strengthParameter:bind('reactivity'),source:{signal:'continuous',path,capability,clamp:[0,1],smoothingMs},conditions:[{kind:'not-silent'}],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>(`gravity-field-${name}-read`),target:{kind:'module',ref:cinema2Ref(moduleId),property:name},operation:'replace',value:1}]})
const event=(name:'kick'|'snare'|'downbeat'|'drop'|'phrase',attack:number,hold:number,release:number):Cinema2ChoreographyRuleManifest=>({id:cinema2StableId<Cinema2ChoreographyRuleId>(`gravity-field-${name}-rule`),priority:30,strengthParameter:bind('reactivity'),source:{signal:name,capability:name==='drop'?'music.drop':name==='phrase'?'music.phrase':name==='downbeat'?'music.downbeat':'music.rhythm-events'},conditions:[{kind:'once-per-event'},...(name==='drop'?[]:[{kind:'not-silent' as const}])],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>(`gravity-field-${name}-pulse`),target:{kind:'module',ref:cinema2Ref(moduleId),property:name},operation:'envelope',composition:'replace',value:1,envelope:{attack,hold,release,unit:'seconds'},retrigger:'restart'}]})
const rules=[continuous('sub','audio.bands.sub','audio.bands',160),continuous('bass','audio.bands.bass','audio.bands',120),continuous('mid','audio.bands.mid','audio.bands',150),continuous('high','audio.bands.high','audio.bands',100),continuous('air','audio.bands.air','audio.bands',125),continuous('energy','audio.features.overallEnergy','audio.features',180),continuous('vocal','audio.features.vocalPresence','audio.features',220),continuous('build','director.build','visual-director.significance',200),continuous('impact','director.impact','visual-director.significance',150),event('kick',.03,.025,.24),event('snare',.02,.02,.18),event('downbeat',.055,.05,.38),event('phrase',.15,.1,.8),event('drop',.17,.1,1.23)]
const targetId=(name:string)=>cinema2StableId<Cinema2RenderTargetId>(`gravity-field-${name}-target`)
const passId=(name:string)=>cinema2StableId<Cinema2RenderPassId>(`gravity-field-${name}-pass`)
const slotId=(name:string)=>cinema2StableId<Cinema2RenderSlotId>(`gravity-field-${name}`)
const viewportTarget=(name:string,depth=false)=>({id:targetId(name),descriptor:{size:{kind:'viewport' as const},colorFormat:'rgba16f' as const,fallbackColorFormat:'rgba8' as const,...(depth?{depthFormat:'depth24' as const}:{})},ownership:'transient' as const})
const effectPass=(name:string,after:string,withDepth:boolean,output:boolean)=>({id:passId(name),kind:'fullscreen' as const,dependsOn:[cinema2Ref(passId(after))],effect:cinema2Ref(effectId(name)),inputs:[{id:slotId(`${name}-color-input`),source:{pass:cinema2Ref(passId(after)),output:slotId(`${after}-color`)},attachment:'color' as const},...(withDepth?[{id:slotId(`${name}-depth-input`),source:{pass:cinema2Ref(passId('scene')),output:slotId('scene-depth')},attachment:'depth' as const}]:[])],...(output?{outputs:[{id:slotId(`${name}-color`),target:cinema2Ref(targetId(name)),attachment:'color' as const}]}:{})})
const manifest:Cinema2NativePresetManifest={
 schemaId:CINEMA2_NATIVE_PRESET_SCHEMA_ID,schemaVersion:CINEMA2_NATIVE_PRESET_SCHEMA_VERSION,id:CINEMA2_GRAVITY_FIELD_PRESET_ID,revision:2,
 metadata:{name:'GRAVITY FIELD',author:'STAGELESS',category:'Environment',description:'Your intact model surrounded by suspended metal and obsidian fragments that converge, disperse and return to orbit, linked by authored electrical arcs. Shows a model or up to two lines of typed 3D text.',tags:['reference','3d','model','gravity','audio-reactive']},
 capabilities:[...(['render.webgl2','render.depth','scene.3d','camera.world','lighting'] as const).map(id=>({id,requirement:'required' as const,purpose:'Instanced suspended fragments, shared camera and stage lighting.'})),...(['render.hdr','audio.transport','audio.features','audio.bands','music.beat','music.rhythm-events','music.downbeat','music.bar','music.phrase','music.section','music.drop','visual-director.significance'] as const).map(id=>({id,requirement:'optional' as const,purpose:'Shared visual, musical and transport services.'}))],
 parameters,
 modules:[{id:moduleId,typeId:CINEMA2_GRAVITY_FIELD_MODULE_TYPE_ID,version:1,config:{userModel:{node:null,neutralFloor:false,spin:false,typed:true}},parameters:{...Object.fromEntries(Object.entries(bindings).map(([key,ref])=>[key,parameters.find(p=>p.id===ref.$ref)!.defaultValue!])),...Object.fromEntries(['sub','bass','mid','high','air','energy','vocal','build','impact','kick','snare','downbeat','phrase','drop'].map(key=>[key,0]))},parameterBindings:bindings}],
 scene:{roots:[cinema2Ref(root)],nodes:[{id:root,kind:'group',coordinateSpace:'world'},{id:node,kind:'module',parent:cinema2Ref(root),module:cinema2Ref(moduleId)}]},
 layers:[{id:layer,label:'Ion field',source:cinema2Ref(root),role:'world',depthPolicy:'read-write',order:0}],
 cameras:[{id:camera,label:'Ion field hero',projection:'perspective',fovDegrees:GRAVITY_FIELD_CAMERA.fovDegrees,minAspect:16/9,near:.12,far:80,transform:{position:[...GRAVITY_FIELD_CAMERA.position]},target:[...GRAVITY_FIELD_CAMERA.target],rig:{kind:'orbit',radius:7.5,azimuthDegrees:0,elevationDegrees:3.8,angularVelocityDegreesPerSecond:0},motion:{idleMotion:true,orbit:{angularSpeedDegreesPerSecond:5,center:[0,0,0]}},smoothingMs:0,controls:{motionEnabled:bind('camera-motion'),motionAmount:bind('camera-amount'),masterMotionAmount:bind('camera-amount'),motionSafety:bind('motion-safety')},safety:{minPosition:[-8,-1.2,-8],maxPosition:[8,1.2,8],maxTargetOffset:[.08,.08,.08],minFovDegrees:37.9,maxFovDegrees:38.1}}],
 defaults:{camera:cinema2Ref(camera)},environment:{backgroundColor:GRAVITY_FIELD_PALETTE.background,exposure:1,controls:{backgroundColor:bind('background')}},
 lighting:{lights:[
  {id:cinema2StableId<Cinema2LightId>('gravity-field-fill'),type:'ambient',color:[.5,.5,.5,1],intensity:.02},
  {id:cinema2StableId<Cinema2LightId>('gravity-field-shadow'),type:'spot',color:[.9,.92,.95,1],intensity:.3,controls:{intensity:bind('shadow-light'),color:bind('accent')},transform:{position:[-4,5,6]},targetNode:cinema2Ref(root),config:{range:18,coneAngleDegrees:55,penumbra:.7,threeShadow:true}},
 ]},
 effects:[{id:atmosphere,typeId:CINEMA2_VOLUMETRIC_ATMOSPHERE_EFFECT_TYPE_ID,version:1,enabled:true,order:0,scope:'output',parameters:{mix:0,density:.01,beamIntensity:.4,mistAmount:.02,mistHeight:.4,mistFloor:-3,floorY:-3,floorReflection:0,anisotropy:.35,occlusion:.8,ambientHaze:.02,noiseScale:.3,noiseStrength:.12,drift:.025,maxDistance:40,reactivity:0},parameterBindings:{mix:bind('atmosphere')}},{id:bloom,typeId:CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID,version:1,enabled:true,order:1,scope:'output',parameters:{mix:1,threshold:1.1,knee:.3,intensity:.12,spread:.4,levels:4,clampMax:10},parameterBindings:{intensity:bind('bloom')}},{id:finish,typeId:CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID,version:1,enabled:true,order:2,scope:'output',parameters:{mix:.3,exposure:1,contrast:1.1,saturation:1.03,vignette:.14,grain:0,aberration:0},parameterBindings:{mix:bind('finish')}}],
 choreography:{tempoSyncParameter:bind('bpm-sync'),rules},
 render:{targets:[viewportTarget('scene',true),viewportTarget('atmosphere'),viewportTarget('bloom')],passes:[{id:passId('scene'),kind:'scene',layers:[cinema2Ref(layer)],outputs:[{id:slotId('scene-color'),target:cinema2Ref(targetId('scene')),attachment:'color'},{id:slotId('scene-depth'),target:cinema2Ref(targetId('scene')),attachment:'depth'}]},effectPass('atmosphere','scene',true,true),effectPass('bloom','atmosphere',false,true),effectPass('finish','bloom',false,false)],outputPass:cinema2Ref(passId('finish'))},output:{renderPass:cinema2Ref(passId('finish')),colorSpace:'srgb',alphaMode:'opaque'},
}
const mod=(key:string)=>cinema2AutoTargets.module(moduleId,key)
export const CINEMA2_GRAVITY_FIELD_PRESET_MANIFEST=withCinema2MoodDrives(manifest,{idPrefix:'gravity-field-auto',enabledParameter:id('auto-performance'),strengthParameter:id('reactivity'),patternControls:{patternChange:id('pattern-change'),trigger:id('trigger')},drives:[
 {id:'speed',target:mod('orbit-speed'),source:'mood.momentum',operation:'multiply',value:1.3},
 {id:'movement',target:mod('movement'),source:'mood.energy',operation:'multiply',value:1.2},
 {id:'pull',target:mod('gravity-pull'),source:'mood.tension',operation:'multiply',value:1.2},
 {id:'release',target:mod('release-force'),source:'mood.peak',operation:'multiply',value:1.2},
 {id:'rim',target:mod('rim-light'),source:'mood.shock',operation:'multiply',value:1.2},
 {id:'bloom',target:cinema2AutoTargets.effect(bloom,'intensity'),source:'mood.peak',operation:'multiply',value:1.25},
]})
