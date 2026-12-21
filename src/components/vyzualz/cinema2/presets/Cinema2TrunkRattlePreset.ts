import { CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId, type Cinema2CameraId, type Cinema2CameraRigManifest, type Cinema2Vector3, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath, type Cinema2ChoreographyRuleId, type Cinema2ChoreographyRuleManifest, type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2LayerId, type Cinema2LightId, type Cinema2ModuleId, type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId, type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId } from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID } from '../effects/Cinema2CinematicFinishEffect'
import { CINEMA2_VOLUMETRIC_ATMOSPHERE_EFFECT_TYPE_ID } from '../effects/Cinema2VolumetricAtmosphereEffect'
import { CINEMA2_TRUNK_RATTLE_MODULE_TYPE_ID, TRUNK_RATTLE_CAMERA, TRUNK_RATTLE_PALETTE, TRUNK_RATTLE_PATTERNS } from '../modules/trunkRattle/TrunkRattleDomain'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'

export const CINEMA2_TRUNK_RATTLE_PRESET_ID=cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.trunk-rattle')
const id=(name:string)=>cinema2StableId<Cinema2ParameterId>(`trunk-rattle-${name}`)
const bind=(name:string)=>cinema2Ref(id(name))
const moduleId=cinema2StableId<Cinema2ModuleId>('trunk-rattle-system')
const root=cinema2StableId<Cinema2SceneNodeId>('trunk-rattle-root'), node=cinema2StableId<Cinema2SceneNodeId>('trunk-rattle-apparatus')
const layer=cinema2StableId<Cinema2LayerId>('trunk-rattle-world'), camera=cinema2StableId<Cinema2CameraId>('trunk-rattle-camera')
const effectId=(name:string)=>cinema2StableId<Cinema2EffectId>(`trunk-rattle-${name}`)
const bloom=effectId('bloom'), atmosphere=effectId('atmosphere'), finish=effectId('finish')
const base=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,description:string)=>({id:id(name),label,description,section:'Design' as const,designParentGroup:parent,group,order,exposure:'primary' as const,persistence:'preset' as const,reset:'authored-default' as const})
const slider=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:number,min:number,max:number,description:string,manual=false,step=.01):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'float',defaultValue,min,max,step,modulatable:!manual,choreographable:!manual})
const toggle=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:boolean,description:string):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'boolean',defaultValue})
const choice=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:string,options:readonly {value:string;label:string}[],description:string):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'enum',defaultValue,options})
const parameters:readonly Cinema2ParameterManifest[]=[
  CINEMA2_QUALITY_MODE_PARAMETER,
  toggle('auto-performance','Auto Performance','master-controls','Playback',1,false,'Use the shared musical mood and pattern authority.'),
  toggle('bpm-sync','BPM Sync','master-controls','Playback',2,true,'Follow the shared musical clock.'),
  slider('intensity','Master Intensity','master-controls','Playback',3,.78,0,1,'Overall lighting intensity.'),
  slider('reactivity','Music Reactivity','master-controls','Playback',4,.9,0,1,'Strength of musical contributions.',true),
  {...choice('motion-safety','Motion Safety','master-controls','Playback',5,'full',[{value:'full',label:'Full Motion'},{value:'reduced',label:'Reduced Motion'},{value:'lockoff',label:'Lock Off'}],'Limit cone, chassis and camera motion.'),exposure:'hidden' as const},
  choice('pattern','Pattern','design','Pattern',1,'pressure',TRUNK_RATTLE_PATTERNS,'Select an authored speaker-wall performance.'),
  toggle('pattern-change','Pattern Change','design','Pattern',2,false,'Advance on a fresh shared musical event.'),
  {...choice('trigger','Trigger','design','Pattern',3,'bar4',CINEMA2_AFTERHOURS_TRIGGER_OPTIONS,'Select the shared event that advances patterns.'),visibleWhen:[{kind:'parameter-equals',parameterId:id('pattern-change'),value:true}]},
  choice('camera-mode','Camera View','design','Camera',0,'wide',[{value:'wide',label:'Wide Sweep'},{value:'approach',label:'Approach'},{value:'inspection',label:'Driver Inspection'},{value:'manual',label:'Fixed Perspective'}],'Frontal cinematic camera route.'),
  toggle('camera-motion','Camera Motion','design','Camera',1,true,'Authorize camera motion.'),
  slider('camera-amount','Camera Amount','design','Camera',2,.65,0,1,'Range of camera travel.'),
  slider('camera-speed','Camera Speed','design','Camera',3,1,0,2,'Speed of shared camera travel.'),
  slider('cone-excursion','Woofer Excursion','design','Speaker Drivers',1,.7,0,1,'Physical low-frequency diaphragm excursion.'),
  slider('tweeter-excursion','Tweeter Excursion','design','Speaker Drivers',2,.85,0,1,'High-frequency driver response.'),
  slider('chassis-rattle','Chassis Rattle','design','Speaker Drivers',3,.65,0,1,'Mechanical vibration of independent speaker enclosures.'),
  slider('animation-rate','Animation Rate','design','Speaker Drivers',4,1,.25,2,'Beat-space motion rate.'),
  slider('cable-flow','Cable Flow','design','Signal Routing',1,.78,0,1,'Traveling energy pulses across physical cable routes.'),
  slider('ring-chase','Ring Chase','design','Signal Routing',2,.55,0,1,'Travel speed of segmented speaker ring LEDs.'),
  slider('chassis-light','Chassis Illumination','effects','Lighting',1,.68,0,1,'Independently sequenced mechanical warning banks.'),
  slider('ring-light','Ring Illumination','effects','Lighting',2,.8,0,1,'Segmented perimeter LED intensity.'),
  slider('cable-light','Cable Illumination','effects','Lighting',3,.82,0,1,'Cable pulse and connector emission.'),
  slider('selective-light','Selective Illumination','effects','Lighting',4,.78,0,1,'Local illumination cast by rings and connectors.'),
  slider('flash-accents','Flash Accents','effects','Lighting',5,1,0,1,'Limit rapid event-driven brightness changes.',true),
  slider('reflection','Reflection Strength','effects','Lighting',6,.6,0,1,'Reflective metallic surface response.'),
  slider('bloom','Bloom','effects','Finish',1,.32,0,1,'Localized HDR glow.'),
  slider('atmosphere','Atmosphere','effects','Finish',2,.12,0,1,'Subtle depth-aware haze.'),
  slider('finish','Cinematic Finish','effects','Finish',3,.3,0,1,'Cinematic grading mix.'),
  ...Object.entries({background:'Background',structural:'Chassis Metal',primary:'Ring Energy',secondary:'Cable Energy',accent:'Warning Accents',cone:'Cone Tint'}).map(([key,label],i):Cinema2ParameterManifest=>({...base(key,label,'palette','Colors',i+1,`Independent ${label.toLowerCase()} color.`),type:'color',defaultValue:TRUNK_RATTLE_PALETTE[key as keyof typeof TRUNK_RATTLE_PALETTE]})),
]
const moduleKeys=['auto-performance','bpm-sync','intensity','reactivity','motion-safety','pattern','pattern-change','trigger','cone-excursion','tweeter-excursion','chassis-rattle','animation-rate','cable-flow','ring-chase','chassis-light','ring-light','cable-light','selective-light','flash-accents','reflection','structural','primary','secondary','accent','cone']
const bindings=Object.fromEntries(moduleKeys.map(key=>[key,bind(key)]))
const continuous=(name:string,path:Cinema2ChoreographyContinuousSourcePath,capability:'audio.features'|'audio.bands'|'visual-director.significance',smoothingMs:number):Cinema2ChoreographyRuleManifest=>({id:cinema2StableId<Cinema2ChoreographyRuleId>(`trunk-rattle-${name}-rule`),priority:12,strengthParameter:bind('reactivity'),source:{signal:'continuous',path,capability,clamp:[0,1],smoothingMs},conditions:[{kind:'not-silent'}],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>(`trunk-rattle-${name}-read`),target:{kind:'module',ref:cinema2Ref(moduleId),property:name},operation:'replace',value:1}]})
const event=(name:'beat'|'kick'|'snare'|'downbeat'|'drop'|'phrase'|'bar'|'section-change',attack:number,hold:number,release:number):Cinema2ChoreographyRuleManifest=>({id:cinema2StableId<Cinema2ChoreographyRuleId>(`trunk-rattle-${name}-rule`),priority:30,strengthParameter:bind('reactivity'),source:{signal:name,capability:name==='beat'?'music.beat':name==='drop'?'music.drop':name==='phrase'?'music.phrase':name==='downbeat'?'music.downbeat':name==='bar'?'music.bar':name==='section-change'?'music.section':'music.rhythm-events'},conditions:[{kind:'once-per-event'},...(name==='drop'?[]:[{kind:'not-silent' as const}])],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>(`trunk-rattle-${name}-pulse`),target:{kind:'module',ref:cinema2Ref(moduleId),property:name==='section-change'?'section':name},operation:'envelope',composition:'replace',value:1,envelope:{attack,hold,release,unit:'seconds'},retrigger:'restart'}]})
// The shared camera runtime owns permission, safety, BPM, smoothing and the final matrices.
// Strength comes from the existing camera amount; no native camera or local musical detector.
const cameraBuild:Cinema2ChoreographyRuleManifest={id:cinema2StableId<Cinema2ChoreographyRuleId>('trunk-rattle-camera-build'),priority:40,enabledParameter:bind('camera-motion'),strengthParameter:bind('camera-amount'),source:{signal:'continuous',path:'director.build',capability:'visual-director.significance',clamp:[0,1],smoothingMs:350},conditions:[{kind:'not-silent'}],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>('trunk-rattle-camera-approach'),target:{kind:'camera',ref:cinema2Ref(camera),property:'transform.position'},operation:'add',value:[0,.08,-.55]}]}
const cameraDrop:Cinema2ChoreographyRuleManifest={id:cinema2StableId<Cinema2ChoreographyRuleId>('trunk-rattle-camera-drop'),priority:110,enabledParameter:bind('camera-motion'),strengthParameter:bind('camera-amount'),source:{signal:'drop',capability:'music.drop'},conditions:[{kind:'once-per-event'}],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>('trunk-rattle-camera-dolly'),target:{kind:'camera',ref:cinema2Ref(camera),property:'transform.position'},operation:'envelope',composition:'add',value:[0,.12,.55],envelope:{attack:.35,hold:.35,release:2.1,unit:'seconds'},retrigger:'restart'},{id:cinema2StableId<Cinema2ChoreographyActionId>('trunk-rattle-camera-lens'),target:{kind:'camera',ref:cinema2Ref(camera),property:'fovDegrees'},operation:'envelope',composition:'add',value:2,envelope:{attack:.35,hold:.35,release:2.1,unit:'seconds'},retrigger:'restart'}]}
const rules=[cameraBuild,cameraDrop,continuous('sub','audio.bands.sub','audio.bands',160),continuous('bass','audio.bands.bass','audio.bands',120),continuous('mid','audio.bands.mid','audio.bands',150),continuous('high','audio.bands.high','audio.bands',100),continuous('air','audio.bands.air','audio.bands',125),continuous('energy','audio.features.overallEnergy','audio.features',180),continuous('vocal','audio.features.vocalPresence','audio.features',220),continuous('build','director.build','visual-director.significance',200),continuous('impact','director.impact','visual-director.significance',150),event('beat',.04,.04,.28),event('kick',.03,.025,.24),event('snare',.02,.02,.18),event('downbeat',.055,.05,.38),event('phrase',.15,.1,.8),event('drop',.17,.1,1.23),event('bar',.08,.06,.4),event('section-change',.2,.2,1.1)]
const targetId=(name:string)=>cinema2StableId<Cinema2RenderTargetId>(`trunk-rattle-${name}-target`)
const passId=(name:string)=>cinema2StableId<Cinema2RenderPassId>(`trunk-rattle-${name}-pass`)
const slotId=(name:string)=>cinema2StableId<Cinema2RenderSlotId>(`trunk-rattle-${name}`)
const viewportTarget=(name:string,depth=false)=>({id:targetId(name),descriptor:{size:{kind:'viewport' as const},colorFormat:'rgba16f' as const,fallbackColorFormat:'rgba8' as const,...(depth?{depthFormat:'depth24' as const}:{})},ownership:'transient' as const})
const effectPass=(name:string,after:string,withDepth:boolean,output:boolean)=>({id:passId(name),kind:'fullscreen' as const,dependsOn:[cinema2Ref(passId(after))],effect:cinema2Ref(effectId(name)),inputs:[{id:slotId(`${name}-color-input`),source:{pass:cinema2Ref(passId(after)),output:slotId(`${after}-color`)},attachment:'color' as const},...(withDepth?[{id:slotId(`${name}-depth-input`),source:{pass:cinema2Ref(passId('scene')),output:slotId('scene-depth')},attachment:'depth' as const}]:[])],...(output?{outputs:[{id:slotId(`${name}-color`),target:cinema2Ref(targetId(name)),attachment:'color' as const}]}:{})})
// All paths remain in front of the speaker wall. The shared runtime owns transport and camera safety.
const shot=(position:Cinema2Vector3,fovDegrees=42,target:Cinema2Vector3=[0,0,0])=>({position,target,fovDegrees})
const path=(points:ReturnType<typeof shot>[],durationSeconds:number):Cinema2CameraRigManifest=>({kind:'path',points,durationSeconds,loop:true})
const cameraRigs:Record<string,Cinema2CameraRigManifest>={
 wide:path([shot([0,.2,10.6],42),shot([.65,.4,10.4],42),shot([0,.1,10.6],42),shot([-.65,.15,10.4],42)],24),
 approach:path([shot([0,.1,11.4],43),shot([.35,.25,10.2],42),shot([0,.1,9.8],41),shot([-.35,.1,10.2],42)],20),
 inspection:path([shot([0,.1,10.8],42),shot([1.35,.35,10.8],43),shot([0,.65,10.9],43),shot([-1.35,.35,10.8],43)],28),
 manual:{kind:'static'},
}
const manifest:Cinema2NativePresetManifest={
 schemaId:CINEMA2_NATIVE_PRESET_SCHEMA_ID,schemaVersion:CINEMA2_NATIVE_PRESET_SCHEMA_VERSION,id:CINEMA2_TRUNK_RATTLE_PRESET_ID,revision:1,
 metadata:{name:'TRUNK RATTLE',author:'STAGELESS',category:'Architecture',description:'An asymmetrical industrial speaker wall with physical cone excursion, segmented ring lighting, and routed energy pulses.',tags:['reference','3d','speaker','mechanical','bass','audio-reactive']},
 capabilities:[...(['render.webgl2','render.depth','scene.3d','camera.world','lighting'] as const).map(id=>({id,requirement:'required' as const,purpose:'Native world-space speakers and mechanical apparatus.'})),...(['render.hdr','audio.transport','audio.features','audio.bands','music.beat','music.rhythm-events','music.downbeat','music.bar','music.phrase','music.section','music.drop','visual-director.significance'] as const).map(id=>({id,requirement:'optional' as const,purpose:'Shared visual, musical and transport services.'}))],
 parameters,
 modules:[{id:moduleId,typeId:CINEMA2_TRUNK_RATTLE_MODULE_TYPE_ID,version:1,config:{},parameters:{...Object.fromEntries(Object.entries(bindings).map(([key,ref])=>[key,parameters.find(p=>p.id===ref.$ref)!.defaultValue!])),...Object.fromEntries(['sub','bass','mid','high','air','energy','vocal','build','impact','beat','kick','snare','downbeat','phrase','drop','bar','section'].map(key=>[key,0]))},parameterBindings:bindings}],
 scene:{roots:[cinema2Ref(root)],nodes:[{id:root,kind:'group',coordinateSpace:'world'},{id:node,kind:'module',parent:cinema2Ref(root),module:cinema2Ref(moduleId)}]},
 layers:[{id:layer,label:'Industrial speaker wall',source:cinema2Ref(root),role:'world',depthPolicy:'read-write',order:0}],
 cameras:[{id:camera,label:'Speaker wall perspective',projection:'perspective',fovDegrees:TRUNK_RATTLE_CAMERA.fovDegrees,minAspect:16/9,near:.12,far:65,transform:{position:TRUNK_RATTLE_CAMERA.position},target:TRUNK_RATTLE_CAMERA.target,rig:cameraRigs.wide!,rigVariants:cameraRigs,motion:{idleMotion:true,interpolation:'spline',constantSpeed:true,tempo:{referenceBpm:120,weave:.18,bob:.06,fov:.4},drift:{position:.2,target:.025,rollDegrees:.35,fovDegrees:.7,speed:.10,seed:803},fovRateLimitDegreesPerSecond:12},smoothingMs:180,controls:{rigMode:bind('camera-mode'),motionSpeed:bind('camera-speed'),motionEnabled:bind('camera-motion'),masterMotionAmount:bind('camera-amount'),motionAmount:bind('camera-amount'),motionSafety:bind('motion-safety'),tempoSync:bind('bpm-sync')},safety:{minPosition:TRUNK_RATTLE_CAMERA.minPosition,maxPosition:TRUNK_RATTLE_CAMERA.maxPosition,maxPositionOffset:[.8,.45,.8],maxTargetOffset:[.45,.45,.45],minFovDegrees:TRUNK_RATTLE_CAMERA.minFovDegrees,maxFovDegrees:TRUNK_RATTLE_CAMERA.maxFovDegrees}}],
 defaults:{camera:cinema2Ref(camera)},environment:{backgroundColor:TRUNK_RATTLE_PALETTE.background,exposure:1,controls:{backgroundColor:bind('background')}},
 lighting:{lights:[{id:cinema2StableId<Cinema2LightId>('trunk-rattle-fill'),type:'ambient',color:[.8,.85,1,1],intensity:.065},{id:cinema2StableId<Cinema2LightId>('trunk-rattle-key'),type:'directional',color:[.93,.95,1,1],intensity:.12,transform:{position:[-4,6,4]},targetNode:cinema2Ref(root)},{id:cinema2StableId<Cinema2LightId>('trunk-rattle-shadow-key'),type:'spot',color:[.95,.96,1,1],intensity:.95,transform:{position:[-7,9,12]},targetNode:cinema2Ref(root),config:{range:34,coneAngleDegrees:46,penumbra:.5,threeShadow:true,scatter:false}},{id:cinema2StableId<Cinema2LightId>('trunk-rattle-rim'),type:'point',color:[1,.73,.48,1],intensity:.045,transform:{position:[3,2,3]},config:{range:6}}]},
 effects:[{id:atmosphere,typeId:CINEMA2_VOLUMETRIC_ATMOSPHERE_EFFECT_TYPE_ID,version:1,enabled:true,order:0,scope:'output',parameters:{mix:.12,density:.004,beamIntensity:.035,mistAmount:.015,mistHeight:1.2,mistFloor:-4,floorY:-4,floorReflection:0,anisotropy:.4,occlusion:.78,ambientHaze:.012,noiseScale:.4,noiseStrength:.3,drift:.045,maxDistance:40,reactivity:0},parameterBindings:{mix:bind('atmosphere')}},{id:bloom,typeId:CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID,version:1,enabled:true,order:1,scope:'output',parameters:{mix:1,threshold:1.05,knee:.24,intensity:.32,spread:.26,levels:4,clampMax:10},parameterBindings:{intensity:bind('bloom')}},{id:finish,typeId:CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID,version:1,enabled:true,order:2,scope:'output',parameters:{mix:.3,exposure:.94,contrast:1.38,saturation:1.10,vignette:.28,grain:.004,aberration:0},parameterBindings:{mix:bind('finish')}}],
 choreography:{tempoSyncParameter:bind('bpm-sync'),rules},
 render:{targets:[viewportTarget('scene',true),viewportTarget('atmosphere'),viewportTarget('bloom')],passes:[{id:passId('scene'),kind:'scene',layers:[cinema2Ref(layer)],outputs:[{id:slotId('scene-color'),target:cinema2Ref(targetId('scene')),attachment:'color'},{id:slotId('scene-depth'),target:cinema2Ref(targetId('scene')),attachment:'depth'}]},effectPass('atmosphere','scene',true,true),effectPass('bloom','atmosphere',false,true),effectPass('finish','bloom',false,false)],outputPass:cinema2Ref(passId('finish'))},output:{renderPass:cinema2Ref(passId('finish')),colorSpace:'srgb',alphaMode:'opaque'},
}
const mod=(key:string)=>cinema2AutoTargets.module(moduleId,key)
export const CINEMA2_TRUNK_RATTLE_PRESET_MANIFEST=withCinema2MoodDrives(manifest,{idPrefix:'trunk-rattle-auto',enabledParameter:id('auto-performance'),strengthParameter:id('reactivity'),patternControls:{patternChange:id('pattern-change'),trigger:id('trigger')},drives:[
 {id:'woofer',target:mod('cone-excursion'),source:'mood.momentum',operation:'multiply',value:1.35},
 {id:'tweeter',target:mod('tweeter-excursion'),source:'mood.tension',operation:'multiply',value:1.15},
 {id:'chassis-rattle',target:mod('chassis-rattle'),source:'mood.complexity',operation:'multiply',value:1.25},
 {id:'flow',target:mod('cable-flow'),source:'mood.build',operation:'multiply',value:1.25},
 {id:'ring',target:mod('ring-chase'),source:'mood.activity',operation:'multiply',value:1.4},
 {id:'wall',target:mod('chassis-light'),source:'mood.peak',operation:'multiply',value:1.4},
 {id:'tube',target:mod('cable-light'),source:'mood.shock',operation:'multiply',value:1.35},
 {id:'light',target:mod('selective-light'),source:'mood.energy',operation:'multiply',value:1.25},
 {id:'bloom',target:cinema2AutoTargets.effect(bloom,'intensity'),source:'mood.peak',operation:'multiply',value:1.25},
 {id:'atmosphere',target:cinema2AutoTargets.effect(atmosphere,'mix'),source:'mood.tension',operation:'multiply',value:1.4},
 {id:'silence',target:mod('intensity'),source:'mood.silence',operation:'multiply',value:.25},
]})
