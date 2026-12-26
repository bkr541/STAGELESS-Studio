import { CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId, type Cinema2CameraId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath, type Cinema2ChoreographyRuleId, type Cinema2ChoreographyRuleManifest, type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2LayerId, type Cinema2LightId, type Cinema2ModuleId, type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId, type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId } from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID } from '../effects/Cinema2CinematicFinishEffect'
import { CINEMA2_VOLUMETRIC_ATMOSPHERE_EFFECT_TYPE_ID } from '../effects/Cinema2VolumetricAtmosphereEffect'
import { cinema2CameraViewMetadata } from '../conductor/Cinema2MoodPolicy'
import { cinema2CinematicMotion } from './Cinema2CameraMotionAuthoring'
import { createCinema2UserModelParameter } from '../model/Cinema2UserModelBaseEnvironment'
import { CINEMA2_COLOSSUS_MODULE_TYPE_ID, COLOSSUS_CAMERA_BOUNDS, COLOSSUS_FLOOR_Y, COLOSSUS_FOV_RANGE, COLOSSUS_PALETTE, COLOSSUS_PATTERNS, COLOSSUS_VIEWS, type ColossusView } from '../modules/colossus/ColossusGeometry'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'

export const CINEMA2_COLOSSUS_PRESET_ID=cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.colossus')
const id=(name:string)=>cinema2StableId<Cinema2ParameterId>(`colossus-${name}`)
const bind=(name:string)=>cinema2Ref(id(name))
const moduleId=cinema2StableId<Cinema2ModuleId>('colossus-machine')
const root=cinema2StableId<Cinema2SceneNodeId>('colossus-root'), node=cinema2StableId<Cinema2SceneNodeId>('colossus-bay')
const layer=cinema2StableId<Cinema2LayerId>('colossus-world'), camera=cinema2StableId<Cinema2CameraId>('colossus-camera')
const effectId=(name:string)=>cinema2StableId<Cinema2EffectId>(`colossus-${name}`)
const bloom=effectId('bloom'), atmosphere=effectId('atmosphere'), finish=effectId('finish')
const base=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,description:string)=>({id:id(name),label,description,section:'Design' as const,designParentGroup:parent,group,order,exposure:'primary' as const,persistence:'preset' as const,reset:'authored-default' as const})
const slider=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:number,min:number,max:number,description:string,manual=false,step=.01):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'float',defaultValue,min,max,step,modulatable:!manual,choreographable:!manual})
const toggle=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:boolean,description:string):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'boolean',defaultValue})
const choice=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:string,options:readonly {value:string;label:string}[],description:string):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'enum',defaultValue,options})
const views=Object.keys(COLOSSUS_VIEWS) as ColossusView[]
const parameters:readonly Cinema2ParameterManifest[]=[
  CINEMA2_QUALITY_MODE_PARAMETER,
  toggle('auto-performance','Auto Performance','master-controls','Playback',1,false,'Use shared musical mood and pattern authority.'),
  toggle('bpm-sync','BPM Sync','master-controls','Playback',2,true,'Synchronize to the shared clock when enabled by the Audio Dock.'),
  slider('intensity','Master Intensity','master-controls','Playback',3,.75,0,1,'Scales routed energy and impact.'),
  slider('reactivity','Music Reactivity','master-controls','Playback',4,.75,0,1,'Strength of musical modulation.',true),
  {...choice('motion-safety','Motion Safety','master-controls','Playback',5,'full',[{value:'full',label:'Full Motion'},{value:'reduced',label:'Reduced Motion'},{value:'lockoff',label:'Lock Off'}],'Bounds or freezes crowd, light and camera motion.'),exposure:'hidden' as const},
  choice('pattern','Pattern','design','Pattern',1,'lights',COLOSSUS_PATTERNS,'What the sold-out house does with the music.'),
  toggle('pattern-change','Pattern Change','design','Pattern',2,false,'Advance on a fresh shared musical event.'),
  {...choice('trigger','Trigger','design','Pattern',3,'bar4',CINEMA2_AFTERHOURS_TRIGGER_OPTIONS,'Select the event that advances patterns.'),visibleWhen:[{kind:'parameter-equals',parameterId:id('pattern-change'),value:true}]},
  {...choice('camera-view','Camera View','design','Camera',1,'pitch',views.map(value=>({value,label:COLOSSUS_VIEWS[value].label})),'Five authored views of the stadium.'),metadata:cinema2CameraViewMetadata({calm:['pitch','crowd'],driving:['pitch','upper','crowd'],tense:['crowd','tower','upper'],peak:['upper','overhead','tower']})},
  toggle('camera-motion','Camera Motion','design','Camera',2,true,'Allow the camera to drift, sway with the beat and push on builds and drops. Off holds the chosen view exactly.'),
  slider('camera-amount','Camera Amount','design','Camera',3,.65,0,1,'How much the camera moves while Camera Motion is on.'),
  {...createCinema2UserModelParameter(id('model')),exposure:'hidden'},
  toggle('model-visible','Model Visible','design','Hero',1,true,'Hard visibility permission for the hero.'),
  slider('model-scale','Model Scale','design','Hero',2,1,.5,1.2,'Uniform scale relative to the safe fit.',true),
  ...(['x','y','z'] as const).map((axis,i)=>slider(`model-${axis}`,`Model ${axis.toUpperCase()}`,'design','Hero',3+i,0,-.2,.2,'Offset as fraction of the safe hero volume.',true)),
  slider('model-yaw','Model Yaw','design','Hero',6,0,-180,180,'Authored yaw in degrees.',true,1),
  slider('model-pitch','Model Pitch','design','Hero',7,0,-25,25,'Authored pitch in degrees.',true,1),
  slider('model-roll','Model Roll','design','Hero',8,0,-20,20,'Authored roll in degrees.',true,1),
  choice('material-mode','Model Presentation','design','Hero',9,'original',[{value:'original',label:'Original'},{value:'integrated',label:'Scene Integrated'},{value:'brushed',label:'Brushed Metal'},{value:'edge',label:'Emissive Edge'}],'Original adds neutral fill to imported models; Scene Integrated uses scene lighting. Brushed Metal and Emissive Edge are explicit instance-local stylizations.'),
  slider('hero-motion','Hero Motion','design','Hero',10,.2,0,1,'A slight left-right sway of the hero.'),
  slider('hero-emission','Hero Emission','design','Hero',11,.2,0,1,'Hero-local rim lighting and emission.'),
  slider('crowd-lights','Crowd Lights','design','Crowd',1,.55,0,1,'Share of the house holding a light.'),
  slider('crowd-motion','Crowd Motion','design','Crowd',2,.55,0,1,'Size of the wave and the jumping.'),
  slider('motion-rate','Motion Rate','design','Crowd',3,1,.25,2,'Rate of the chosen pattern.'),
  slider('floodlights','Floodlights','design','Stadium',1,.6,0,1,'Strength of the lamp banks and their beams.'),
  slider('beam-sweep','Beam Sweep','design','Stadium',2,.5,0,1,'How fast the floodlight beams travel.'),
  slider('led-boards','LED Boards','design','Stadium',3,.6,0,1,'Brightness of the ribbon boards and end screens.'),
  slider('confetti','Confetti','design','Stadium',4,.7,0,1,'Amount of confetti fired on a drop. Zero fires none.'),
  slider('drop-release','Drop Release','design','Energy',1,.65,0,1,'House flash, jump and beam fan on a drop.'),
  slider('bloom','Bloom','effects','Finish',1,.25,0,1,'HDR localized emission halo.'),
  slider('atmosphere','Atmosphere','effects','Finish',2,.1,0,1,'Depth-aware atmospheric mix.'),
  slider('reflection','Reflection Strength','effects','Lighting',1,.25,0,1,'PBR environment reflection.'),
  slider('shadow','Shadow Strength','effects','Lighting',2,.55,0,1,'Strength of the key light on the hero.'),
  slider('spill','Light Spill','effects','Lighting',3,.3,0,1,'Localized colored point illumination.'),
  slider('finish','Cinematic Finish','effects','Finish',3,.2,0,1,'Cinematic grading mix.'),
  ...Object.entries({background:'Background',structural:'Structural',primary:'Primary Energy',secondary:'Secondary Energy',accent:'Accent'}).map(([key,label],i):Cinema2ParameterManifest=>({...base(key,label,'palette','Colors',i+1,`Independent ${label.toLowerCase()} color.`),type:'color',defaultValue:COLOSSUS_PALETTE[key as keyof typeof COLOSSUS_PALETTE]})),
]
const moduleKeys=['auto-performance','bpm-sync','intensity','reactivity','motion-safety','pattern','pattern-change','trigger','model-visible','model-scale','model-x','model-y','model-z','model-yaw','model-pitch','model-roll','material-mode','hero-motion','hero-emission','crowd-lights','crowd-motion','motion-rate','floodlights','beam-sweep','led-boards','confetti','drop-release','reflection','spill','background','structural','primary','secondary','accent']
const bindings={...Object.fromEntries(moduleKeys.map(key=>[key,bind(key)])),userModel:bind('model')}
const continuous=(name:string,path:Cinema2ChoreographyContinuousSourcePath,capability:'audio.features'|'audio.bands'|'visual-director.significance',smoothingMs:number):Cinema2ChoreographyRuleManifest=>({id:cinema2StableId<Cinema2ChoreographyRuleId>(`colossus-${name}-rule`),priority:12,strengthParameter:bind('reactivity'),source:{signal:'continuous',path,capability,clamp:[0,1],smoothingMs},conditions:[{kind:'not-silent'}],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>(`colossus-${name}-read`),target:{kind:'module',ref:cinema2Ref(moduleId),property:name},operation:'replace',value:1}]})
const event=(name:'kick'|'snare'|'downbeat'|'drop'|'phrase',attack:number,hold:number,release:number):Cinema2ChoreographyRuleManifest=>({id:cinema2StableId<Cinema2ChoreographyRuleId>(`colossus-${name}-rule`),priority:30,strengthParameter:bind('reactivity'),source:{signal:name,capability:name==='drop'?'music.drop':name==='phrase'?'music.phrase':name==='downbeat'?'music.downbeat':'music.rhythm-events'},conditions:[{kind:'once-per-event'},...(name==='drop'?[]:[{kind:'not-silent' as const}])],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>(`colossus-${name}-pulse`),target:{kind:'module',ref:cinema2Ref(moduleId),property:name},operation:'envelope',composition:'replace',value:1,envelope:{attack,hold,release,unit:'seconds'},retrigger:'restart'}]})
// The shared camera runtime owns permission, safety, BPM, smoothing and the final matrices.
// Strength comes from the existing camera amount; no native camera or local musical detector.
const cameraBuild:Cinema2ChoreographyRuleManifest={id:cinema2StableId<Cinema2ChoreographyRuleId>('colossus-camera-build'),priority:40,enabledParameter:bind('camera-motion'),strengthParameter:bind('camera-amount'),source:{signal:'continuous',path:'director.build',capability:'visual-director.significance',clamp:[0,1],smoothingMs:350},conditions:[{kind:'not-silent'}],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>('colossus-camera-approach'),target:{kind:'camera',ref:cinema2Ref(camera),property:'transform.position'},operation:'add',value:[.3,-.12,-.9]}]}
const cameraDrop:Cinema2ChoreographyRuleManifest={id:cinema2StableId<Cinema2ChoreographyRuleId>('colossus-camera-drop'),priority:110,enabledParameter:bind('camera-motion'),strengthParameter:bind('camera-amount'),source:{signal:'drop',capability:'music.drop'},conditions:[{kind:'once-per-event'}],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>('colossus-camera-dolly'),target:{kind:'camera',ref:cinema2Ref(camera),property:'transform.position'},operation:'envelope',composition:'add',value:[0,-.15,-1.3],envelope:{attack:.35,hold:.35,release:2.1,unit:'seconds'},retrigger:'restart'},{id:cinema2StableId<Cinema2ChoreographyActionId>('colossus-camera-lens'),target:{kind:'camera',ref:cinema2Ref(camera),property:'fovDegrees'},operation:'envelope',composition:'add',value:-2.5,envelope:{attack:.35,hold:.35,release:2.1,unit:'seconds'},retrigger:'restart'}]}
const rules=[cameraBuild,cameraDrop,continuous('sub','audio.bands.sub','audio.bands',160),continuous('bass','audio.bands.bass','audio.bands',120),continuous('mid','audio.bands.mid','audio.bands',150),continuous('high','audio.bands.high','audio.bands',100),continuous('air','audio.bands.air','audio.bands',125),continuous('energy','audio.features.overallEnergy','audio.features',180),continuous('vocal','audio.features.vocalPresence','audio.features',220),continuous('build','director.build','visual-director.significance',200),continuous('impact','director.impact','visual-director.significance',150),event('kick',.03,.025,.24),event('snare',.02,.02,.18),event('downbeat',.055,.05,.38),event('phrase',.15,.1,.8),event('drop',.17,.1,1.23)]
/** A held view that swings a little around its subject and creeps toward it. */
const held=(view:ColossusView)=>{
  const {position,target,fovDegrees}=COLOSSUS_VIEWS[view]
  const at=(turn:number,closer:number)=>{const x=position[0]-target[0],z=position[2]-target[2],c=Math.cos(turn),s=Math.sin(turn),k=1-closer
    return {position:[target[0]+(x*c+z*s)*k,position[1]+(target[1]-position[1])*closer,target[2]+(z*c-x*s)*k] as const,target,fovDegrees}}
  return {kind:'path' as const,durationSeconds:36,loop:true,points:[at(0,0),at(.05,.02),at(0,.035),at(-.05,.02),at(0,0)]}
}
const targetId=(name:string)=>cinema2StableId<Cinema2RenderTargetId>(`colossus-${name}-target`)
const passId=(name:string)=>cinema2StableId<Cinema2RenderPassId>(`colossus-${name}-pass`)
const slotId=(name:string)=>cinema2StableId<Cinema2RenderSlotId>(`colossus-${name}`)
const viewportTarget=(name:string,depth=false)=>({id:targetId(name),descriptor:{size:{kind:'viewport' as const},colorFormat:'rgba16f' as const,fallbackColorFormat:'rgba8' as const,...(depth?{depthFormat:'depth24' as const}:{})},ownership:'transient' as const})
const effectPass=(name:string,after:string,withDepth:boolean,output:boolean)=>({id:passId(name),kind:'fullscreen' as const,dependsOn:[cinema2Ref(passId(after))],effect:cinema2Ref(effectId(name)),inputs:[{id:slotId(`${name}-color-input`),source:{pass:cinema2Ref(passId(after)),output:slotId(`${after}-color`)},attachment:'color' as const},...(withDepth?[{id:slotId(`${name}-depth-input`),source:{pass:cinema2Ref(passId('scene')),output:slotId('scene-depth')},attachment:'depth' as const}]:[])],...(output?{outputs:[{id:slotId(`${name}-color`),target:cinema2Ref(targetId(name)),attachment:'color' as const}]}:{})})
const manifest:Cinema2NativePresetManifest={
 schemaId:CINEMA2_NATIVE_PRESET_SCHEMA_ID,schemaVersion:CINEMA2_NATIVE_PRESET_SCHEMA_VERSION,id:CINEMA2_COLOSSUS_PRESET_ID,revision:1,
 metadata:{name:'COLOSSUS',author:'STAGELESS',category:'Architecture',description:'Your hero hangs over the centre stage of a sold-out colossal stadium: tens of thousands of crowd lights, stadium waves, sweeping floodlights and confetti on the drop. Six patterns and five camera views.',tags:['reference','3d','stadium','crowd','model','audio-reactive']},
 capabilities:[...(['render.webgl2','render.depth','scene.3d','camera.world','lighting'] as const).map(id=>({id,requirement:'required' as const,purpose:'Native world-space stadium scene and lighting.'})),...(['render.hdr','audio.transport','audio.features','audio.bands','music.beat','music.rhythm-events','music.downbeat','music.bar','music.phrase','music.section','music.drop','visual-director.significance'] as const).map(id=>({id,requirement:'optional' as const,purpose:'Shared visual, musical and transport services.'}))],
 parameters,
 modules:[{id:moduleId,typeId:CINEMA2_COLOSSUS_MODULE_TYPE_ID,version:1,config:{userModel:{node:null,neutralFloor:false,spin:false}},parameters:{...Object.fromEntries(Object.entries(bindings).map(([key,ref])=>[key,parameters.find(p=>p.id===ref.$ref)!.defaultValue!])),...Object.fromEntries(['sub','bass','mid','high','air','energy','vocal','build','impact','kick','snare','downbeat','phrase','drop'].map(key=>[key,0]))},parameterBindings:bindings}],
 scene:{roots:[cinema2Ref(root)],nodes:[{id:root,kind:'group',coordinateSpace:'world'},{id:node,kind:'module',parent:cinema2Ref(root),module:cinema2Ref(moduleId)}]},
 layers:[{id:layer,label:'Sold-out stadium',source:cinema2Ref(root),role:'world',depthPolicy:'read-write',order:0}],
 cameras:[{id:camera,label:COLOSSUS_VIEWS.pitch.label,projection:'perspective',fovDegrees:COLOSSUS_VIEWS.pitch.fovDegrees,minAspect:16/9,near:.2,far:400,transform:{position:COLOSSUS_VIEWS.pitch.position},target:COLOSSUS_VIEWS.pitch.target,rig:{kind:'static'},rigVariants:Object.fromEntries(views.map(view=>[view,held(view)])),motion:cinema2CinematicMotion('gentle',{overrides:{tempo:{referenceBpm:120,weave:.25},fovRateLimitDegreesPerSecond:10}}),smoothingMs:220,controls:{rigMode:bind('camera-view'),motionEnabled:bind('camera-motion'),motionAmount:bind('camera-amount'),motionSafety:bind('motion-safety'),tempoSync:bind('bpm-sync')},safety:{minPosition:COLOSSUS_CAMERA_BOUNDS.min,maxPosition:COLOSSUS_CAMERA_BOUNDS.max,maxTargetOffset:[1,1,1],minFovDegrees:COLOSSUS_FOV_RANGE.min,maxFovDegrees:COLOSSUS_FOV_RANGE.max}}],
 defaults:{camera:cinema2Ref(camera)},environment:{backgroundColor:COLOSSUS_PALETTE.background,exposure:1,controls:{backgroundColor:bind('background')}},
 lighting:{lights:[{id:cinema2StableId<Cinema2LightId>('colossus-fill'),type:'ambient',color:[.65,.75,.95,1],intensity:.22},{id:cinema2StableId<Cinema2LightId>('colossus-key'),type:'spot',color:[.85,.93,1,1],intensity:.55,controls:{intensity:bind('shadow')},transform:{position:[-4,6,9]},targetNode:cinema2Ref(root),config:{range:24,coneAngleDegrees:55,penumbra:.65,threeShadow:true,scatter:false}},{id:cinema2StableId<Cinema2LightId>('colossus-rim'),type:'point',color:[.35,.8,1,1],intensity:.24,transform:{position:[3,2,-2]},config:{range:15}}]},
 effects:[{id:atmosphere,typeId:CINEMA2_VOLUMETRIC_ATMOSPHERE_EFFECT_TYPE_ID,version:1,enabled:true,order:0,scope:'output',parameters:{mix:.1,density:.005,beamIntensity:.05,mistAmount:.03,mistHeight:1.4,mistFloor:COLOSSUS_FLOOR_Y,floorY:COLOSSUS_FLOOR_Y,floorReflection:0,anisotropy:.35,occlusion:.82,ambientHaze:.006,noiseScale:.1,noiseStrength:.18,drift:.06,maxDistance:80,reactivity:0},parameterBindings:{mix:bind('atmosphere')}},{id:bloom,typeId:CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID,version:1,enabled:true,order:1,scope:'output',parameters:{mix:1,threshold:1.25,knee:.3,intensity:.25,spread:.33,levels:4,clampMax:10},parameterBindings:{intensity:bind('bloom')}},{id:finish,typeId:CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID,version:1,enabled:true,order:2,scope:'output',parameters:{mix:.2,exposure:1,contrast:1.1,saturation:1.03,vignette:.12,grain:0,aberration:0},parameterBindings:{mix:bind('finish')}}],
 choreography:{tempoSyncParameter:bind('bpm-sync'),rules},
 render:{targets:[viewportTarget('scene',true),viewportTarget('atmosphere'),viewportTarget('bloom')],passes:[{id:passId('scene'),kind:'scene',layers:[cinema2Ref(layer)],outputs:[{id:slotId('scene-color'),target:cinema2Ref(targetId('scene')),attachment:'color'},{id:slotId('scene-depth'),target:cinema2Ref(targetId('scene')),attachment:'depth'}]},effectPass('atmosphere','scene',true,true),effectPass('bloom','atmosphere',false,true),effectPass('finish','bloom',false,false)],outputPass:cinema2Ref(passId('finish'))},output:{renderPass:cinema2Ref(passId('finish')),colorSpace:'srgb',alphaMode:'opaque'},
}
const mod=(key:string)=>cinema2AutoTargets.module(moduleId,key)
export const CINEMA2_COLOSSUS_PRESET_MANIFEST=withCinema2MoodDrives(manifest,{idPrefix:'colossus-auto',enabledParameter:id('auto-performance'),strengthParameter:id('reactivity'),patternControls:{patternChange:id('pattern-change'),trigger:id('trigger')},drives:[
 {id:'crowd-motion',target:mod('crowd-motion'),source:'mood.energy',operation:'add',value:.2},
 {id:'crowd-lights',target:mod('crowd-lights'),source:'mood.build',operation:'add',value:.2},
 {id:'beam-sweep',target:mod('beam-sweep'),source:'mood.tension',operation:'add',value:.25},
 {id:'motion-rate',target:mod('motion-rate'),source:'mood.momentum',operation:'multiply',value:1.35},
 {id:'bloom',target:cinema2AutoTargets.effect(bloom,'intensity'),source:'mood.peak',operation:'multiply',value:1.4},
 {id:'spill',target:mod('spill'),source:'mood.shock',operation:'multiply',value:1.4},
 {id:'atmosphere',target:cinema2AutoTargets.effect(atmosphere,'mix'),source:'mood.tension',operation:'multiply',value:1.8},
 {id:'reflection',target:mod('reflection'),source:'mood.energy',operation:'multiply',value:1.25},
 {id:'shadow',target:cinema2AutoTargets.parameter(id('shadow')),source:'mood.tension',operation:'multiply',value:1.2},
 {id:'finish',target:cinema2AutoTargets.effect(finish,'mix'),source:'mood.energy',operation:'multiply',value:1.2},
 {id:'hero-motion',target:mod('hero-motion'),source:'mood.momentum',operation:'multiply',value:1.2},
 {id:'hero-emission',target:mod('hero-emission'),source:'mood.peak',operation:'multiply',value:1.25},
 {id:'silence',target:mod('intensity'),source:'mood.silence',operation:'add',value:-.35},
]})
