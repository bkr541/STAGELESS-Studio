import { CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId, type Cinema2CameraId, type Cinema2CameraManifest, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath, type Cinema2ChoreographyRuleId, type Cinema2ChoreographyRuleManifest, type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2LayerId, type Cinema2LightId, type Cinema2ModuleId, type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId, type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId } from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID } from '../effects/Cinema2CinematicFinishEffect'
import { CINEMA2_VOLUMETRIC_ATMOSPHERE_EFFECT_TYPE_ID } from '../effects/Cinema2VolumetricAtmosphereEffect'
import { createCinema2UserModelParameter } from '../model/Cinema2UserModelBaseEnvironment'
import { CINEMA2_CROSSVAULT_MODULE_TYPE_ID, CROSSVAULT_CAMERA_BOUNDS, CROSSVAULT_PALETTE, CROSSVAULT_PATTERNS, CROSSVAULT_VIEWS } from '../modules/crossvault/CrossvaultGeometry'
import { CROSSVAULT_MUSICAL_AUTHORING } from '../modules/crossvault/CrossvaultMusicalAuthoring'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { cinema2CameraViewMetadata } from '../conductor/Cinema2MoodPolicy'
import { cinema2CinematicMotion } from './Cinema2CameraMotionAuthoring'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'

export const CINEMA2_CROSSVAULT_PRESET_ID=cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.crossvault')
const id=(name:string)=>cinema2StableId<Cinema2ParameterId>(`crossvault-${name}`)
const bind=(name:string)=>cinema2Ref(id(name))
const moduleId=cinema2StableId<Cinema2ModuleId>('crossvault-machine')
const root=cinema2StableId<Cinema2SceneNodeId>('crossvault-root'), node=cinema2StableId<Cinema2SceneNodeId>('crossvault-bay')
const layer=cinema2StableId<Cinema2LayerId>('crossvault-world'), camera=cinema2StableId<Cinema2CameraId>('crossvault-camera')
const effectId=(name:string)=>cinema2StableId<Cinema2EffectId>(`crossvault-${name}`)
const bloom=effectId('bloom'), atmosphere=effectId('atmosphere'), finish=effectId('finish')
const base=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,description:string)=>({id:id(name),label,description,section:'Design' as const,designParentGroup:parent,group,order,exposure:'primary' as const,persistence:'preset' as const,reset:'authored-default' as const})
const slider=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:number,min:number,max:number,description:string,manual=false,step=.01):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'float',defaultValue,min,max,step,modulatable:!manual,choreographable:!manual})
const toggle=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:boolean,description:string):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'boolean',defaultValue})
const choice=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:string,options:readonly {value:string;label:string}[],description:string):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'enum',defaultValue,options})
const parameters:readonly Cinema2ParameterManifest[]=[
  CINEMA2_QUALITY_MODE_PARAMETER,
  toggle('auto-performance','Auto Performance','master-controls','Playback',1,false,'Use shared musical mood and pattern authority.'),
  toggle('bpm-sync','BPM Sync','master-controls','Playback',2,true,'Synchronize to the shared clock when enabled by the Audio Dock.'),
  slider('intensity','Master Intensity','master-controls','Playback',3,.75,0,1,'Scales routed energy and impact.'),
  slider('reactivity','Music Reactivity','master-controls','Playback',4,.70,0,1,'Strength of musical modulation.',true),
  {...choice('motion-safety','Motion Safety','master-controls','Playback',5,'full',[{value:'full',label:'Full Motion'},{value:'reduced',label:'Reduced Motion'},{value:'lockoff',label:'Lock Off'}],'Bounds or freezes mechanical and camera motion.'),exposure:'hidden' as const},
  slider('motion-amount','Motion Amount','master-controls','Playback',6,.55,0,1,'Mechanical pattern and musical movement amplitude.'),
  choice('pattern','Pattern','design','Pattern',1,'docked',CROSSVAULT_PATTERNS,'Select an authored mechanical program.'),
  toggle('pattern-change','Pattern Change','design','Pattern',2,false,'Advance on a fresh shared musical event.'),
  {...choice('trigger','Trigger','design','Pattern',3,'bar4',CINEMA2_AFTERHOURS_TRIGGER_OPTIONS,'Select the event that advances patterns.'),visibleWhen:[{kind:'parameter-equals',parameterId:id('pattern-change'),value:true}]},
  {...choice('camera-mode','Camera View','design','Camera',1,'hero',[{value:'hero',label:'Hero Three-Quarter'},{value:'axial',label:'Axial Front'},{value:'low',label:'Low Oblique'},{value:'high',label:'High Oblique'},{value:'etch',label:'Logo Close-Up'}],'Five authored views down the vault, each framing the welded logo on the dock.'),metadata:cinema2CameraViewMetadata({calm:['hero','high','axial'],driving:['axial','low','hero'],tense:['etch','low','high'],peak:['low','etch','axial']})},
  toggle('camera-motion','Camera Motion','design','Camera',2,true,'Authorize bounded perspective drift.'),
  slider('camera-amount','Camera Amount','design','Camera',3,.35,0,1,'Amplitude of camera drift.'),
  {...createCinema2UserModelParameter(id('model')),exposure:'hidden'},
  toggle('model-visible','Model Visible','design','Centerpiece',1,true,'Hard visibility permission for the hero.'),
  slider('model-scale','Model Scale','design','Centerpiece',2,1,.5,1,'Uniform front-view fit inside the dock window.',true),
  ...(['x','y'] as const).map((axis,i)=>slider(`model-${axis}`,`Model ${axis.toUpperCase()} Offset`,'design','Centerpiece',3+i,0,-.12,.12,'Manual logo placement inside the dock window.',true)),
  slider('etch-depth','Logo Relief Height','design','Centerpiece',5,.045,0,.09,'How far the welded logo stands off the dock plate.',true,.001),
  slider('hero-emission','Centerpiece Illumination','design','Centerpiece',6,.65,0,1,'Neutral reveal lighting on the dock.'),
  slider('arm-articulation','Strut Elbow Bend','design','Mechanics',1,.45,0,1,'How far the eight struts fold at their elbows.'),
  slider('armor-deployment','Carriage Travel','design','Mechanics',2,.35,0,1,'Position of the wall carriages along their rails.'),
  slider('armor-articulation','Core Plate Lift','design','Mechanics',3,.30,0,1,'How far the facet plates of the core lift off the hull.'),
  slider('jaw-opening','Dock Clamp Opening','design','Mechanics',4,.25,0,1,'Opening of the clamps around the dock.'),
  slider('motion-rate','Mechanical Motion Rate','design','Mechanics',5,1,.25,2,'Integrated shared beat-clock rate.'),
  slider('shell-clearance','Dock Margin','design','Mechanics',6,.25,.12,.5,'Additional clearance around the fixed mounting plate.',true),
  slider('rear-travel','Gate Travel','design','Mechanics',7,.35,0,1,'Depth travel of the four gate rings behind the core.'),
  slider('relay-rate','Lighting Sequence Rate','design','Lighting',1,1,.25,2,'Independent fixture packet propagation rate.'),
  slider('coverage','Fixture Coverage','design','Lighting',2,.8,0,1,'Share of the tunnel LED banks that take part in a pattern.'),
  slider('tunnel-depth','Tunnel Light Reach','design','Lighting',3,.85,.2,1,'How far down the tunnel the LED programs travel.'),
  slider('bloom','Bloom','effects','Finish',1,.25,0,1,'HDR localized emission halo.'),
  slider('atmosphere','Atmosphere','effects','Finish',2,.05,0,1,'Depth-aware atmospheric mix.'),
  slider('reflection','Reflection Strength','effects','Lighting',1,.5,0,1,'PBR environment reflection gain.'),
  slider('shadow','Shadow Strength','effects','Lighting',2,.55,0,1,'Gain of the shared shadow-casting key light.'),
  slider('spill','Light Spill','effects','Lighting',3,.65,0,1,'Localized architectural and mechanical illumination.'),
  slider('finish','Cinematic Finish','effects','Finish',3,.2,0,1,'Cinematic grading mix.'),
  ...Object.entries({background:'Void',armor:'Wall Steel',trim:'Machined Trim',primary:'Cool LED',secondary:'Amber LED',service:'Glass & Service Glow'}).map(([key,label],i):Cinema2ParameterManifest=>({...base(key,label,'palette','Colors',i+1,`Independent ${label.toLowerCase()} color.`),type:'color',defaultValue:CROSSVAULT_PALETTE[key as keyof typeof CROSSVAULT_PALETTE]})),
]
const moduleKeys=parameters.filter(p=>!['model','bloom','atmosphere','finish','shadow','camera-motion','camera-amount','camera-mode'].some(key=>p.id===id(key))&&String(p.id).startsWith('crossvault-')).map(p=>String(p.id).replace('crossvault-',''))
const bindings={...Object.fromEntries(moduleKeys.map(key=>[key,bind(key)])),userModel:bind('model')}

const continuous=(name:string,path:Cinema2ChoreographyContinuousSourcePath,capability:'audio.features'|'audio.bands'|'visual-director.significance',smoothingMs:number):Cinema2ChoreographyRuleManifest=>({id:cinema2StableId<Cinema2ChoreographyRuleId>(`crossvault-${name}-rule`),priority:12,strengthParameter:bind('reactivity'),source:{signal:'continuous',path,capability,clamp:[0,1],smoothingMs},conditions:[{kind:'not-silent'}],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>(`crossvault-${name}-read`),target:{kind:'module',ref:cinema2Ref(moduleId),property:name},operation:'replace',value:1}]})
const event=(name:'kick'|'snare'|'downbeat'|'drop'|'phrase',attack:number,hold:number,release:number):Cinema2ChoreographyRuleManifest=>({id:cinema2StableId<Cinema2ChoreographyRuleId>(`crossvault-${name}-rule`),priority:30,strengthParameter:bind('reactivity'),source:{signal:name,capability:name==='drop'?'music.drop':name==='phrase'?'music.phrase':name==='downbeat'?'music.downbeat':'music.rhythm-events'},conditions:[{kind:'once-per-event'},...(name==='drop'?[]:[{kind:'not-silent' as const}])],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>(`crossvault-${name}-pulse`),target:{kind:'module',ref:cinema2Ref(moduleId),property:name},operation:'envelope',composition:'replace',value:1,envelope:{attack,hold,release,unit:'seconds'},retrigger:'restart'}]})
const rules=[continuous('sub','audio.bands.sub','audio.bands',160),continuous('bass','audio.bands.bass','audio.bands',120),continuous('mid','audio.bands.mid','audio.bands',150),continuous('high','audio.bands.high','audio.bands',100),continuous('air','audio.bands.air','audio.bands',125),continuous('energy','audio.features.overallEnergy','audio.features',180),continuous('vocal','audio.features.vocalPresence','audio.features',220),continuous('build','director.build','visual-director.significance',200),continuous('impact','director.impact','visual-director.significance',150),event('kick',.03,.025,.24),event('snare',.02,.02,.18),event('downbeat',.055,.05,.38),event('phrase',.15,.1,.8),event('drop',.17,.1,1.23)]
// Use the shared camera target resolver; no private camera or additional rendering authority.
const cameraRules:Cinema2ChoreographyRuleManifest[]=[
  {id:cinema2StableId<Cinema2ChoreographyRuleId>('crossvault-camera-build'),priority:15,enabledParameter:bind('camera-motion'),strengthParameter:bind('reactivity'),source:{signal:'continuous',path:'director.build',capability:'visual-director.significance',clamp:[0,1],smoothingMs:250},conditions:[{kind:'not-silent'}],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>('crossvault-camera-build-dolly'),target:{kind:'camera',ref:cinema2Ref(camera),property:'transform.position'},operation:'add',value:[0,0,-.55]}]},
  {id:cinema2StableId<Cinema2ChoreographyRuleId>('crossvault-camera-drop'),priority:35,enabledParameter:bind('camera-motion'),strengthParameter:bind('reactivity'),source:{signal:'drop',capability:'music.drop'},conditions:[{kind:'once-per-event'}],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>('crossvault-camera-drop-recoil'),target:{kind:'camera',ref:cinema2Ref(camera),property:'transform.position'},operation:'envelope',composition:'add',value:[0,.04,.75],envelope:{attack:.10,hold:.10,release:.80,unit:'seconds'},retrigger:'restart'}]}
]
const targetId=(name:string)=>cinema2StableId<Cinema2RenderTargetId>(`crossvault-${name}-target`)
const passId=(name:string)=>cinema2StableId<Cinema2RenderPassId>(`crossvault-${name}-pass`)
const slotId=(name:string)=>cinema2StableId<Cinema2RenderSlotId>(`crossvault-${name}`)
const viewportTarget=(name:string,depth=false)=>({id:targetId(name),descriptor:{size:{kind:'viewport' as const},colorFormat:'rgba16f' as const,fallbackColorFormat:'rgba8' as const,...(depth?{depthFormat:'depth24' as const}:{})},ownership:'transient' as const})
const effectPass=(name:string,after:string,withDepth:boolean,output:boolean)=>({id:passId(name),kind:'fullscreen' as const,dependsOn:[cinema2Ref(passId(after))],effect:cinema2Ref(effectId(name)),inputs:[{id:slotId(`${name}-color-input`),source:{pass:cinema2Ref(passId(after)),output:slotId(`${after}-color`)},attachment:'color' as const},...(withDepth?[{id:slotId(`${name}-depth-input`),source:{pass:cinema2Ref(passId('scene')),output:slotId('scene-depth')},attachment:'depth' as const}]:[])],...(output?{outputs:[{id:slotId(`${name}-color`),target:cinema2Ref(targetId(name)),attachment:'color' as const}]}:{})})
const vec3=(x:number,y:number,z:number):[number,number,number]=>[x,y,z]
/** A held view that drifts a few centimetres toward the dock and back. */
const held=(view:keyof typeof CROSSVAULT_VIEWS)=>{const {position:p,target:t,fov,roll}=CROSSVAULT_VIEWS[view];const at=(k:number)=>({position:vec3(p[0]+(t[0]-p[0])*k,p[1]+(t[1]-p[1])*k,p[2]+(t[2]-p[2])*k),target:vec3(t[0],t[1],t[2]),fovDegrees:fov,rollDegrees:roll});return {kind:'path' as const,durationSeconds:24,loop:true,points:[at(0),at(.03),at(0)]}}
const cameraManifest:Cinema2CameraManifest={id:camera,label:'CROSSVAULT hero',projection:'perspective',fovDegrees:CROSSVAULT_VIEWS.hero.fov,minAspect:16/9,near:.12,far:90,transform:{position:vec3(...CROSSVAULT_VIEWS.hero.position)},target:vec3(...CROSSVAULT_VIEWS.hero.target),rig:{kind:'static'},
  rigVariants:{hero:held('hero'),axial:held('axial'),low:held('low'),high:held('high'),etch:held('etch')},smoothingMs:220,
  motion:cinema2CinematicMotion('gentle',{overrides:{tempo:{referenceBpm:120,flightSpeed:false,weave:.06,bob:.015,roll:.08,fov:.4,punch:.8}}}),
  controls:{rigMode:bind('camera-mode'),motionEnabled:bind('camera-motion'),motionAmount:bind('camera-amount'),masterMotionAmount:bind('motion-amount'),motionSafety:bind('motion-safety'),tempoSync:bind('bpm-sync')},
  safety:{minPosition:vec3(...CROSSVAULT_CAMERA_BOUNDS.min),maxPosition:vec3(...CROSSVAULT_CAMERA_BOUNDS.max),maxTargetOffset:vec3(.4,.4,.4),minFovDegrees:40,maxFovDegrees:58}}
const manifest:Cinema2NativePresetManifest={
 schemaId:CINEMA2_NATIVE_PRESET_SCHEMA_ID,schemaVersion:CINEMA2_NATIVE_PRESET_SCHEMA_VERSION,id:CINEMA2_CROSSVAULT_PRESET_ID,revision:1,
 metadata:{name:'CROSSVAULT',author:'STAGELESS',category:'Architecture',description:'An octagonal steel vault of grained PBR panels and hex LED banks, with LED fittings standing off every ring and a faceted core whose dock carries the welded logo, held by eight glass-and-steel telescoping struts. Five camera views.',tags:['reference','3d','mechanical','model','audio-reactive']},
 capabilities:[...(['render.webgl2','render.depth','scene.3d','camera.world','lighting'] as const).map(id=>({id,requirement:'required' as const,purpose:'Native world-space mechanical scene and shadow lighting.'})),...(['render.hdr','audio.transport','audio.features','audio.bands','music.beat','music.rhythm-events','music.downbeat','music.bar','music.phrase','music.section','music.drop','visual-director.significance'] as const).map(id=>({id,requirement:'optional' as const,purpose:'Shared visual, musical and transport services.'}))],
 parameters,
 modules:[{id:moduleId,typeId:CINEMA2_CROSSVAULT_MODULE_TYPE_ID,version:1,config:{userModel:{node:null,neutralFloor:false,spin:false}},parameters:{...Object.fromEntries(Object.entries(bindings).map(([key,ref])=>[key,parameters.find(p=>p.id===ref.$ref)!.defaultValue!])),...Object.fromEntries(['sub','bass','mid','high','air','energy','vocal','build','impact','kick','snare','downbeat','phrase','drop'].map(key=>[key,0]))},parameterBindings:bindings}],
 scene:{roots:[cinema2Ref(root)],nodes:[{id:root,kind:'group',coordinateSpace:'world'},{id:node,kind:'module',parent:cinema2Ref(root),module:cinema2Ref(moduleId)}]},
 layers:[{id:layer,label:'CROSSVAULT mechanical chamber',source:cinema2Ref(root),role:'world',depthPolicy:'read-write',order:0}],
 cameras:[cameraManifest],
 defaults:{camera:cinema2Ref(camera)},environment:{backgroundColor:CROSSVAULT_PALETTE.background,exposure:1,controls:{backgroundColor:bind('background')}},
 lighting:{lights:[{id:cinema2StableId<Cinema2LightId>('crossvault-fill'),type:'ambient',color:[.45,.65,.9,1],intensity:.045},{id:cinema2StableId<Cinema2LightId>('crossvault-key'),type:'spot',color:[.55,.78,1,1],intensity:.55,controls:{intensity:bind('shadow')},transform:{position:[-4,5,7]},targetNode:cinema2Ref(root),config:{range:14,coneAngleDegrees:70,penumbra:.65,threeShadow:true,scatter:false}},{id:cinema2StableId<Cinema2LightId>('crossvault-rim'),type:'point',color:[.35,.8,1,1],intensity:.16,transform:{position:[3,2,-2]},config:{range:12}}]},
 effects:[{id:atmosphere,typeId:CINEMA2_VOLUMETRIC_ATMOSPHERE_EFFECT_TYPE_ID,version:1,enabled:true,order:0,scope:'output',parameters:{mix:.06,density:.018,beamIntensity:.08,mistAmount:.06,mistHeight:.5,mistFloor:-4.2,floorY:-4.2,floorReflection:0,anisotropy:.35,occlusion:.82,ambientHaze:.02,noiseScale:.3,noiseStrength:.12,drift:.025,maxDistance:40,reactivity:0},parameterBindings:{mix:bind('atmosphere')}},{id:bloom,typeId:CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID,version:1,enabled:true,order:1,scope:'output',parameters:{mix:1,threshold:1.25,knee:.3,intensity:.25,spread:.33,levels:4,clampMax:10},parameterBindings:{intensity:bind('bloom')}},{id:finish,typeId:CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID,version:1,enabled:true,order:2,scope:'output',parameters:{mix:.2,exposure:1,contrast:1.1,saturation:1.03,vignette:.12,grain:0,aberration:0},parameterBindings:{mix:bind('finish')}}],
 musicalChoreography:CROSSVAULT_MUSICAL_AUTHORING,
 choreography:{tempoSyncParameter:bind('bpm-sync'),rules:[...rules,...cameraRules]},
 render:{targets:[viewportTarget('scene',true),viewportTarget('atmosphere'),viewportTarget('bloom')],passes:[{id:passId('scene'),kind:'scene',layers:[cinema2Ref(layer)],outputs:[{id:slotId('scene-color'),target:cinema2Ref(targetId('scene')),attachment:'color'},{id:slotId('scene-depth'),target:cinema2Ref(targetId('scene')),attachment:'depth'}]},effectPass('atmosphere','scene',true,true),effectPass('bloom','atmosphere',false,true),effectPass('finish','bloom',false,false)],outputPass:cinema2Ref(passId('finish'))},output:{renderPass:cinema2Ref(passId('finish')),colorSpace:'srgb',alphaMode:'opaque'},
}
const mod=(key:string)=>cinema2AutoTargets.module(moduleId,key)
export const CINEMA2_CROSSVAULT_PRESET_MANIFEST=withCinema2MoodDrives(manifest,{idPrefix:'crossvault-auto',enabledParameter:id('auto-performance'),strengthParameter:id('reactivity'),patternControls:{patternChange:id('pattern-change'),trigger:id('trigger')}, drives:[
 {id:'articulation',target:mod('arm-articulation'),source:'mood.energy',operation:'add',value:.12},
 {id:'deployment',target:mod('armor-deployment'),source:'mood.shock',operation:'add',value:.22},
 {id:'motion-rate',target:mod('motion-rate'),source:'mood.momentum',operation:'multiply',value:1.30},
 {id:'rear',target:mod('rear-travel'),source:'mood.tension',operation:'add',value:.18},
 {id:'coverage',target:mod('coverage'),source:'mood.brightness',operation:'multiply',value:1.2},
 {id:'bloom',target:cinema2AutoTargets.effect(bloom,'intensity'),source:'mood.peak',operation:'multiply',value:1.4},
 {id:'spill',target:mod('spill'),source:'mood.activity',operation:'multiply',value:1.3},
 {id:'silence',target:mod('intensity'),source:'mood.silence',operation:'add',value:-.6},
]})
