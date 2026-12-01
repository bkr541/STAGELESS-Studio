import { CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId, type Cinema2CameraId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath, type Cinema2ChoreographyRuleId, type Cinema2ChoreographyRuleManifest, type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2LayerId, type Cinema2LightId, type Cinema2ModuleId, type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId, type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId } from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID } from '../effects/Cinema2CinematicFinishEffect'
import { CINEMA2_VOLUMETRIC_ATMOSPHERE_EFFECT_TYPE_ID } from '../effects/Cinema2VolumetricAtmosphereEffect'
import { CINEMA2_BRAIN_DRAIN_MODULE_TYPE_ID, BRAIN_DRAIN_PALETTE, BRAIN_DRAIN_PATTERNS, BRAIN_DRAIN_ASSET_ID } from '../modules/brainDrain/BrainDrainDomain'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'

export const CINEMA2_BRAIN_DRAIN_PRESET_ID=cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.brain-drain')
const id=(name:string)=>cinema2StableId<Cinema2ParameterId>(`brain-drain-${name}`)
const bind=(name:string)=>cinema2Ref(id(name))
const moduleId=cinema2StableId<Cinema2ModuleId>('brain-drain-system')
const root=cinema2StableId<Cinema2SceneNodeId>('brain-drain-root'), node=cinema2StableId<Cinema2SceneNodeId>('brain-drain-apparatus')
const layer=cinema2StableId<Cinema2LayerId>('brain-drain-world'), camera=cinema2StableId<Cinema2CameraId>('brain-drain-camera')
const effectId=(name:string)=>cinema2StableId<Cinema2EffectId>(`brain-drain-${name}`)
const bloom=effectId('bloom'), atmosphere=effectId('atmosphere'), finish=effectId('finish')
const base=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,description:string)=>({id:id(name),label,description,section:'Design' as const,designParentGroup:parent,group,order,exposure:'primary' as const,persistence:'preset' as const,reset:'authored-default' as const})
const slider=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:number,min:number,max:number,description:string,manual=false,step=.01):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'float',defaultValue,min,max,step,modulatable:!manual,choreographable:!manual})
const toggle=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:boolean,description:string):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'boolean',defaultValue})
const choice=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:string,options:readonly {value:string;label:string}[],description:string):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'enum',defaultValue,options})
const parameters:readonly Cinema2ParameterManifest[]=[
 CINEMA2_QUALITY_MODE_PARAMETER,
 toggle('auto-performance','Auto Performance','master-controls','Playback',1,false,'Use shared mood and musical pattern authority.'),
 toggle('bpm-sync','BPM Sync','master-controls','Playback',2,true,'Lock rig, cable and light programs to shared timing when Audio Dock Sync is on.'),
 slider('intensity','Master Intensity','master-controls','Playback',3,.72,0,1,'Ceiling for the selective energy sources.'),
 slider('reactivity','Music Reactivity','master-controls','Playback',4,.75,0,1,'Strength of musical and mood contributions.',true),
 choice('motion-safety','Motion Safety','master-controls','Playback',5,'reduced',[{value:'full',label:'Full Motion'},{value:'reduced',label:'Reduced Motion'},{value:'lockoff',label:'Lock Off'}],'Bound or hold the rig, cables and camera.'),
 choice('pattern','Pattern','design','Pattern',1,'neural-pulse',BRAIN_DRAIN_PATTERNS,'Select a native spatial and lighting program.'),
 toggle('pattern-change','Pattern Change','design','Pattern',2,false,'Advance only on a fresh shared musical event.'),
 {...choice('trigger','Trigger','design','Pattern',3,'bar4',CINEMA2_AFTERHOURS_TRIGGER_OPTIONS,'Shared event for advancing patterns.'),visibleWhen:[{kind:'parameter-equals',parameterId:id('pattern-change'),value:true}]},
 toggle('model-visible','Model Visible','design','Android',1,true,'Hard permission for the android, attached core and eyes.'),
 slider('model-scale','Model Scale','design','Android',2,1,.75,1.12,'Uniform fit of the hero inside the authored camera.',true),
 slider('movement','Movement','design','Android',3,.55,0,1,'Physical gesture and float amplitude.'),
 slider('articulation','Articulation','design','Android',4,.7,0,1,'Actual weighted joint response.'),
 slider('arm-spread','Arm Spread','design','Android',5,.65,0,1,'Rest opening of the source model arms.'),
 slider('animation-rate','Animation Rate','design','Animation',1,1,.25,2,'Rate of shared-clock choreography.'),
 {...slider('cable-count','Cable Count','design','Cable Crown',1,10,4,12,'Number of original cable arcs; low quality caps this at eight.',true,1),type:'integer'},
 slider('cable-spread','Cable Spread','design','Cable Crown',2,.85,.25,1,'Width of the crown.'),
 slider('cable-motion','Cable Motion','design','Cable Crown',3,.75,0,1,'Pattern and musical deformation of actual cable curves.'),
 slider('core-energy','Core Energy','design','Energy Systems',1,.75,0,1,'Chest reactor illumination; zero disables it.'),
 slider('eye-light','Eye Light','design','Energy Systems',2,.7,0,1,'Head-mounted optical source.'),
 slider('ring-light','Ring Light','design','Energy Systems',3,.6,0,1,'Rear ring illumination and traveling program.'),
 slider('packet-energy','Packet Energy','design','Energy Systems',4,.7,0,1,'Light packets traveling on cable geometry.'),
 toggle('camera-motion','Camera Motion','design','Camera',1,true,'Authorize constrained shared parallax and musical accents.'),
 slider('camera-amount','Camera Amount','design','Camera',2,.3,0,1,'Bound shared camera movement.'),
 slider('light-spill','Light Spill','effects','Selective Lighting',1,.6,0,1,'Actual source-light contribution near the core and head.'),
 slider('rim-light','Rim Light','effects','Selective Lighting',2,.45,0,1,'Narrow authored key and edge sources.'),
 slider('energy-column','Energy Column','effects','Selective Lighting',3,.4,0,1,'Narrow rear column and under-foot energy pool.'),
 slider('reflection','Reflection Strength','effects','Selective Lighting',4,.05,0,.3,'Dark metal environment response; kept restrained.'),
 slider('bloom','Bloom','effects','Finish',1,.32,0,1,'Localized HDR emissive bloom.'),
 slider('atmosphere','Atmosphere','effects','Finish',2,.12,0,1,'Depth-aware haze around selective source lights.'),
 slider('finish','Cinematic Finish','effects','Finish',3,.55,0,1,'Dark cinematic tone and vignette.'),
 ...Object.entries({background:'Background',metal:'Android Metal',primary:'Primary Energy',secondary:'Secondary Energy',accent:'Accent',atmosphere:'Atmosphere Tint'}).map(([key,label],i):Cinema2ParameterManifest=>({...base(key==='atmosphere'?'atmosphere-tint':key,label,'palette','Colors',i+1,`Independent ${label.toLowerCase()} color.`),type:'color',defaultValue:BRAIN_DRAIN_PALETTE[key as keyof typeof BRAIN_DRAIN_PALETTE]})),
]
const moduleKeys=['auto-performance','bpm-sync','intensity','reactivity','motion-safety','pattern','pattern-change','trigger','model-visible','model-scale','movement','articulation','arm-spread','animation-rate','cable-count','cable-spread','cable-motion','core-energy','eye-light','ring-light','packet-energy','light-spill','energy-column','reflection','metal','primary','secondary','accent']
const bindings={...Object.fromEntries(moduleKeys.map(key=>[key,bind(key)])),atmosphere:bind('atmosphere-tint')}
const continuous=(name:string,path:Cinema2ChoreographyContinuousSourcePath,capability:'audio.features'|'audio.bands'|'visual-director.significance',smoothingMs:number):Cinema2ChoreographyRuleManifest=>({id:cinema2StableId<Cinema2ChoreographyRuleId>(`brain-drain-${name}-rule`),priority:12,strengthParameter:bind('reactivity'),source:{signal:'continuous',path,capability,clamp:[0,1],smoothingMs},conditions:[{kind:'not-silent'}],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>(`brain-drain-${name}-read`),target:{kind:'module',ref:cinema2Ref(moduleId),property:name},operation:'replace',value:1}]})
const event=(name:'kick'|'snare'|'downbeat'|'drop'|'phrase'|'bar'|'section-change',attack:number,hold:number,release:number):Cinema2ChoreographyRuleManifest=>({id:cinema2StableId<Cinema2ChoreographyRuleId>(`brain-drain-${name}-rule`),priority:30,strengthParameter:bind('reactivity'),source:{signal:name,capability:name==='drop'?'music.drop':name==='phrase'?'music.phrase':name==='downbeat'?'music.downbeat':name==='bar'?'music.bar':name==='section-change'?'music.section':'music.rhythm-events'},conditions:[{kind:'once-per-event'},...(name==='drop'?[]:[{kind:'not-silent' as const}])],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>(`brain-drain-${name}-pulse`),target:{kind:'module',ref:cinema2Ref(moduleId),property:name==='section-change'?'section':name},operation:'envelope',composition:'replace',value:1,envelope:{attack,hold,release,unit:'seconds'},retrigger:'restart'}]})
// The shared camera runtime owns permission, safety, BPM, smoothing and the final matrices.
// Strength comes from the existing camera amount; no native camera or local musical detector.
const cameraBuild:Cinema2ChoreographyRuleManifest={id:cinema2StableId<Cinema2ChoreographyRuleId>('brain-drain-camera-build'),priority:40,enabledParameter:bind('camera-motion'),strengthParameter:bind('camera-amount'),source:{signal:'continuous',path:'director.build',capability:'visual-director.significance',clamp:[0,1],smoothingMs:350},conditions:[{kind:'not-silent'}],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>('brain-drain-camera-approach'),target:{kind:'camera',ref:cinema2Ref(camera),property:'transform.position'},operation:'add',value:[0,-.35,-1.15]}]}
const cameraDrop:Cinema2ChoreographyRuleManifest={id:cinema2StableId<Cinema2ChoreographyRuleId>('brain-drain-camera-drop'),priority:110,enabledParameter:bind('camera-motion'),strengthParameter:bind('camera-amount'),source:{signal:'drop',capability:'music.drop'},conditions:[{kind:'once-per-event'}],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>('brain-drain-camera-dolly'),target:{kind:'camera',ref:cinema2Ref(camera),property:'transform.position'},operation:'envelope',composition:'add',value:[0,.25,.85],envelope:{attack:.35,hold:.35,release:2.1,unit:'seconds'},retrigger:'restart'},{id:cinema2StableId<Cinema2ChoreographyActionId>('brain-drain-camera-lens'),target:{kind:'camera',ref:cinema2Ref(camera),property:'fovDegrees'},operation:'envelope',composition:'add',value:5,envelope:{attack:.35,hold:.35,release:2.1,unit:'seconds'},retrigger:'restart'}]}
const rules=[cameraBuild,cameraDrop,continuous('sub','audio.bands.sub','audio.bands',160),continuous('bass','audio.bands.bass','audio.bands',120),continuous('mid','audio.bands.mid','audio.bands',150),continuous('high','audio.bands.high','audio.bands',100),continuous('air','audio.bands.air','audio.bands',125),continuous('energy','audio.features.overallEnergy','audio.features',180),continuous('vocal','audio.features.vocalPresence','audio.features',220),continuous('build','director.build','visual-director.significance',200),continuous('impact','director.impact','visual-director.significance',150),event('kick',.03,.025,.24),event('snare',.02,.02,.18),event('downbeat',.055,.05,.38),event('phrase',.15,.1,.8),event('drop',.17,.1,1.23),event('bar',.08,.06,.4),event('section-change',.2,.2,1.1)]
const targetId=(name:string)=>cinema2StableId<Cinema2RenderTargetId>(`brain-drain-${name}-target`)
const passId=(name:string)=>cinema2StableId<Cinema2RenderPassId>(`brain-drain-${name}-pass`)
const slotId=(name:string)=>cinema2StableId<Cinema2RenderSlotId>(`brain-drain-${name}`)
const viewportTarget=(name:string,depth=false)=>({id:targetId(name),descriptor:{size:{kind:'viewport' as const},colorFormat:'rgba16f' as const,fallbackColorFormat:'rgba8' as const,...(depth?{depthFormat:'depth24' as const}:{})},ownership:'transient' as const})
const effectPass=(name:string,after:string,withDepth:boolean,output:boolean)=>({id:passId(name),kind:'fullscreen' as const,dependsOn:[cinema2Ref(passId(after))],effect:cinema2Ref(effectId(name)),inputs:[{id:slotId(`${name}-color-input`),source:{pass:cinema2Ref(passId(after)),output:slotId(`${after}-color`)},attachment:'color' as const},...(withDepth?[{id:slotId(`${name}-depth-input`),source:{pass:cinema2Ref(passId('scene')),output:slotId('scene-depth')},attachment:'depth' as const}]:[])],...(output?{outputs:[{id:slotId(`${name}-color`),target:cinema2Ref(targetId(name)),attachment:'color' as const}]}:{})})
const manifest:Cinema2NativePresetManifest={
 schemaId:CINEMA2_NATIVE_PRESET_SCHEMA_ID,schemaVersion:CINEMA2_NATIVE_PRESET_SCHEMA_VERSION,id:CINEMA2_BRAIN_DRAIN_PRESET_ID,revision:1,
 metadata:{name:'BRAIN DRAIN',author:'STAGELESS',category:'Architecture',description:'A suspended articulated android with a luminous chest reactor, optical eyes and a crown of traveling neural cables in a selectively lit black environment.',tags:['reference','3d','android','selective-lighting','audio-reactive']},
 capabilities:[...(['render.webgl2','render.depth','scene.3d','camera.world','lighting'] as const).map(id=>({id,requirement:'required' as const,purpose:'Articulated android, neural cable geometry and selective lighting.'})),...(['render.hdr','audio.transport','audio.features','audio.bands','music.beat','music.rhythm-events','music.downbeat','music.bar','music.phrase','music.section','music.drop','visual-director.significance'] as const).map(id=>({id,requirement:'optional' as const,purpose:'Shared visual, musical and transport services.'}))],
 parameters,
 modules:[{id:moduleId,typeId:CINEMA2_BRAIN_DRAIN_MODULE_TYPE_ID,version:1,config:{asset:BRAIN_DRAIN_ASSET_ID},parameters:{...Object.fromEntries(Object.entries(bindings).map(([key,ref])=>[key,parameters.find(p=>p.id===ref.$ref)!.defaultValue!])),...Object.fromEntries(['sub','bass','mid','high','air','energy','vocal','build','impact','kick','snare','downbeat','phrase','drop','bar','section'].map(key=>[key,0]))},parameterBindings:bindings}],
 scene:{roots:[cinema2Ref(root)],nodes:[{id:root,kind:'group',coordinateSpace:'world'},{id:node,kind:'module',parent:cinema2Ref(root),module:cinema2Ref(moduleId)}]},
 layers:[{id:layer,label:'Neural chamber',source:cinema2Ref(root),role:'world',depthPolicy:'read-write',order:0}],
 cameras:[{id:camera,label:'Neural chamber perspective',projection:'perspective',fovDegrees:43,minAspect:16/9,near:.12,far:65,transform:{position:[.15,.2,10.6]},target:[0,.35,0],rig:{kind:'static'},motion:{idleMotion:true,tempo:{referenceBpm:120,weave:.08,bob:.05},drift:{position:.6,target:.05,rollDegrees:.6,fovDegrees:.5,speed:.12,seed:918},fovRateLimitDegreesPerSecond:10},smoothingMs:160,controls:{motionEnabled:bind('camera-motion'),masterMotionAmount:bind('camera-amount'),motionAmount:bind('camera-amount'),motionSafety:bind('motion-safety'),tempoSync:bind('bpm-sync')},safety:{minPosition:[-1,-.7,10],maxPosition:[1.3,1.2,13],maxPositionOffset:[.6,.5,.6],maxTargetOffset:[.4,.4,.4],minFovDegrees:40,maxFovDegrees:49}}],
 defaults:{camera:cinema2Ref(camera)},environment:{backgroundColor:BRAIN_DRAIN_PALETTE.background,exposure:1,controls:{backgroundColor:bind('background')}},
 lighting:{lights:[
  {id:cinema2StableId<Cinema2LightId>('brain-drain-fill'),type:'ambient',color:[.05,.13,.07,1],intensity:.015},
  {id:cinema2StableId<Cinema2LightId>('brain-drain-key'),type:'spot',color:[.55,1,.65,1],intensity:.45,controls:{intensity:bind('rim-light'),color:bind('accent')},transform:{position:[-2,4,4]},targetNode:cinema2Ref(root),config:{range:18,coneAngleDegrees:38,penumbra:.8,threeShadow:true,scatter:false}},
  ...[-1,1].map(side=>({id:cinema2StableId<Cinema2LightId>(`brain-drain-rim-${side<0?'left':'right'}`),type:'spot' as const,color:[.04,1,.16,1] as const,intensity:.45,controls:{intensity:bind('rim-light'),color:bind('primary')},transform:{position:[side*3,1,-2] as [number,number,number]},targetNode:cinema2Ref(root),config:{range:16,coneAngleDegrees:44,penumbra:.6,scatter:true}})),
 ]},
 effects:[{id:atmosphere,typeId:CINEMA2_VOLUMETRIC_ATMOSPHERE_EFFECT_TYPE_ID,version:1,enabled:true,order:0,scope:'output',parameters:{mix:.12,density:.012,beamIntensity:.18,mistAmount:.03,mistHeight:.45,mistFloor:-3.5,floorY:-3.5,floorReflection:0,anisotropy:.4,occlusion:.85,ambientHaze:.005,noiseScale:.4,noiseStrength:.15,drift:0,maxDistance:35,reactivity:0},parameterBindings:{mix:bind('atmosphere')}},{id:bloom,typeId:CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID,version:1,enabled:true,order:1,scope:'output',parameters:{mix:1,threshold:1.12,knee:.25,intensity:.32,spread:.48,levels:4,clampMax:10},parameterBindings:{intensity:bind('bloom')}},{id:finish,typeId:CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID,version:1,enabled:true,order:2,scope:'output',parameters:{mix:.55,exposure:1,contrast:1.16,saturation:1.05,vignette:.23,grain:0,aberration:0},parameterBindings:{mix:bind('finish')}}],
 choreography:{tempoSyncParameter:bind('bpm-sync'),rules},
 render:{targets:[viewportTarget('scene',true),viewportTarget('atmosphere'),viewportTarget('bloom')],passes:[{id:passId('scene'),kind:'scene',layers:[cinema2Ref(layer)],outputs:[{id:slotId('scene-color'),target:cinema2Ref(targetId('scene')),attachment:'color'},{id:slotId('scene-depth'),target:cinema2Ref(targetId('scene')),attachment:'depth'}]},effectPass('atmosphere','scene',true,true),effectPass('bloom','atmosphere',false,true),effectPass('finish','bloom',false,false)],outputPass:cinema2Ref(passId('finish'))},output:{renderPass:cinema2Ref(passId('finish')),colorSpace:'srgb',alphaMode:'opaque'},
}
const mod=(key:string)=>cinema2AutoTargets.module(moduleId,key)
export const CINEMA2_BRAIN_DRAIN_PRESET_MANIFEST=withCinema2MoodDrives(manifest,{idPrefix:'brain-drain-auto',enabledParameter:id('auto-performance'),strengthParameter:id('reactivity'),patternControls:{patternChange:id('pattern-change'),trigger:id('trigger')},drives:[
 ...['key','rim-left','rim-right'].map(name=>({id:`silence-${name}`,target:{kind:'light' as const,ref:cinema2Ref(cinema2StableId<Cinema2LightId>(`brain-drain-${name}`)),property:'intensity'},source:'mood.silence' as const,operation:'multiply' as const,value:.04})),
 {id:'movement',target:mod('movement'),source:'mood.momentum',operation:'multiply',value:1.3},
 {id:'cables',target:mod('cable-motion'),source:'mood.tension',operation:'multiply',value:1.25},
 {id:'core',target:mod('core-energy'),source:'mood.shock',operation:'multiply',value:1.3},
 {id:'packets',target:mod('packet-energy'),source:'mood.activity',operation:'multiply',value:1.25},
 {id:'bloom',target:cinema2AutoTargets.effect(bloom,'intensity'),source:'mood.peak',operation:'multiply',value:1.4},
 {id:'atmosphere',target:cinema2AutoTargets.effect(atmosphere,'mix'),source:'mood.tension',operation:'multiply',value:1.4},
]})
