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
import { CINEMA2_CRYSTAL_DUST_MODULE_TYPE_ID, CRYSTAL_DUST_CAMERA, CRYSTAL_DUST_PALETTE } from '../modules/crystalDust/CrystalDustDomain'
import { CRYSTAL_DUST_PATTERNS } from '../modules/crystalDust/CrystalDustPatterns'
import { CRYSTAL_DUST_OUTLINE_MODES } from '../modules/crystalDust/CrystalDustOutline'

export const CINEMA2_CRYSTAL_DUST_PRESET_ID=cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.crystal-dust')
const id=(name:string)=>cinema2StableId<Cinema2ParameterId>(`crystal-dust-${name}`)
const bind=(name:string)=>cinema2Ref(id(name))
const moduleId=cinema2StableId<Cinema2ModuleId>('crystal-dust-stage')
const root=cinema2StableId<Cinema2SceneNodeId>('crystal-dust-root'), node=cinema2StableId<Cinema2SceneNodeId>('crystal-dust-world')
const layer=cinema2StableId<Cinema2LayerId>('crystal-dust-layer'), camera=cinema2StableId<Cinema2CameraId>('crystal-dust-camera')
const effectId=(name:string)=>cinema2StableId<Cinema2EffectId>(`crystal-dust-${name}`)
const bloom=effectId('bloom'), atmosphere=effectId('atmosphere'), finish=effectId('finish')
const base=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,description:string)=>({id:id(name),label,description,section:'Design' as const,designParentGroup:parent,group,order,exposure:'primary' as const,persistence:'preset' as const,reset:'authored-default' as const})
const slider=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:number,min:number,max:number,description:string,manual=false,step=.01):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'float',defaultValue,min,max,step,modulatable:!manual,choreographable:!manual})
const toggle=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:boolean,description:string):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'boolean',defaultValue})
const choice=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:string,options:readonly {value:string;label:string}[],description:string):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'enum',defaultValue,options})
const parameters:readonly Cinema2ParameterManifest[]=[
 CINEMA2_QUALITY_MODE_PARAMETER,
 toggle('auto-performance','Auto Performance','master-controls','Playback',1,false,'Use the shared Mood Conductor for temporary visual performance.'),
 toggle('bpm-sync','BPM Sync','master-controls','Playback',2,true,'Lock the logo turn, outline, lights and particles to the track tempo.'),
 slider('intensity','Master Intensity','master-controls','Playback',3,.8,0,1,'Overall lighting and particle visibility.'),
 slider('reactivity','Music Reactivity','master-controls','Playback',4,.75,0,1,'Amount of shared musical modulation.',true),
 {...choice('motion-safety','Motion Safety','master-controls','Playback',5,'full',[{value:'full',label:'Full Motion'},{value:'reduced',label:'Reduced Motion'},{value:'lockoff',label:'Lock Off'}],'Reduced slows movement and the logo turn; Lock Off holds the pose and steadies the lighting.'),exposure:'hidden' as const},
 choice('pattern','Pattern','design','Pattern',1,'drift',CRYSTAL_DUST_PATTERNS,'Six crystal and ember flow programs.'),
 toggle('pattern-change','Pattern Change','design','Pattern',2,false,'Change programs on fresh shared musical events.'),
 {...choice('trigger','Trigger','design','Pattern',3,'bar4',CINEMA2_AFTERHOURS_TRIGGER_OPTIONS,'Event used to advance patterns.'),visibleWhen:[{kind:'parameter-equals',parameterId:id('pattern-change'),value:true}]},
 toggle('camera-motion','Camera Motion','design','Camera',1,true,'Enable a steady orbit; no camera bob, shake or lens pumping.'),
 slider('camera-amount','Camera Amount','design','Camera',2,.5,0,1,'Speed of the shared orbit; zero holds the authored view.'),
 createCinema2UserModelParameter(id('model')),
 slider('model-scale','Model Scale','design','Model',1,1,.5,1.2,'Scale relative to the automatic 55% fit.',true),
 slider('model-yaw','Model Yaw','design','Model',2,0,-180,180,'Starting orientation of the intact model.',true,1),
 choice('logo-rotation','Logo Rotation','design','Model',3,'16',[{value:'off',label:'Off'},{value:'4',label:'1 Turn / 1 Bar'},{value:'8',label:'1 Turn / 2 Bars'},{value:'16',label:'1 Turn / 4 Bars'},{value:'32',label:'1 Turn / 8 Bars'}],'Turns the logo in time with the track tempo.'),
 slider('beat-snap','Beat Snap','design','Model',4,.6,0,1,'Zero turns evenly; higher values surge on every beat.',true),
 {...slider('crystal-count','Crystal Count','design','Particles',1,2800,0,6000,'Reflective grains distributed through the 3D volume; quality caps apply.',true,1),type:'integer'},
 {...slider('ember-count','Ember Count','design','Particles',2,240,0,640,'Buoyant embers in front, beside and behind the model; zero disables them.',true,1),type:'integer'},
 slider('particle-size','Particle Size','design','Particles',3,1,.4,2,'Perspective grain size, bounded near the camera.'),
 slider('clearance','Model Clearance','design','Particles',4,.3,.1,1.2,'Clear space between particle centers and the fitted model bounds.',true),
 slider('movement','Movement','design','Flow',1,.65,0,1,'Motion amount; zero freezes particles and their shimmer.'),
 slider('flow-speed','Flow Speed','design','Flow',2,.7,0,2,'Shared-clock particle evolution.'),
 slider('circulation','Circulation','design','Flow',3,.6,0,1,'Strength of the circulating crystal currents.'),
 slider('field-spread','Field Spread','design','Flow',4,1,.7,1.4,'Radius of the surrounding particle volume.'),
 slider('build-current','Build Current','design','Flow',5,.8,0,1,'Circulation response during musical builds.'),
 slider('burst-spread','Burst Spread','design','Flow',6,.8,0,1,'Outward particle dispersal on drops.'),
 slider('ember-rise','Ember Rise','design','Flow',7,.7,0,2,'Buoyant rise through the full environment.'),
 slider('wind','Wind','design','Flow',8,.4,0,1,'Turbulent sideways drift of crystals and embers.'),
 slider('dust-currents','Dust Currents','effects','Dust Currents',1,.85,0,1,'Gather grains into flowing, braided wisps; zero restores the scattered field.'),
 slider('wisp-tightness','Wisp Tightness','effects','Dust Currents',2,.65,0,1,'Width of the dust streams; builds gather them more tightly.'),
 slider('shockwave-strength','Shockwave Strength','effects','Shockwaves',1,.7,0,1,'Kicks send small fronts through the dust; drops release larger fronts. Zero disables shockwaves.'),
 slider('shockwave-speed','Shockwave Speed','effects','Shockwaves',2,1,0,2,'Travel speed of particle fronts and their fading wake; zero holds active fronts.'),
 slider('surface-shedding','Surface Shedding','effects','Surface Shedding',1,.7,0,1,'Crystalline grains lift from the actual model surface and drift away; builds increase emission. Zero hides them.'),
 slider('key-light','Key Light','design','Lighting',1,.8,0,1,'White key for readable original model materials.'),
 slider('rim-light','Rim Lights','design','Lighting',2,.7,0,1,'Silver edge lighting around the model.'),
 slider('glint-light','Glint Light','design','Lighting',3,.6,0,1,'Slow moving directional highlight source.'),
 slider('shadow-light','Overhead Light','design','Lighting',4,.3,0,1,'Overhead light and geometry shadows at medium/high quality.'),
 choice('outline-mode','Outline Look','design','Lighting',5,'sequence',CRYSTAL_DUST_OUTLINE_MODES,'Beat-locked outline choreography; Sequence changes every four bars and follows builds and drops.'),
 slider('outline-brightness','Outline Brightness','design','Lighting',6,.7,0,1,'Glow around the logo; zero removes the outline.'),
 slider('outline-width','Outline Width','design','Lighting',7,5,1,12,'Outline thickness in pixels at 1080p.',true,.5),
 slider('light-choreography','Light Choreography','design','Lighting',8,.6,0,1,'How strongly the rim lights trade hits on the beat; zero keeps them steady.'),
 slider('sparkle','Sparkle','effects','Particles',1,.7,0,1,'Light-aligned crystal glints; zero removes the sparkle term.'),
 slider('ember-glow','Ember Glow','effects','Particles',2,.65,0,1,'Restrained warm ember radiance; zero hides embers.'),
 slider('reflection','Reflection Strength','effects','Surfaces',1,.3,0,1,'Environment reflection strength on original model materials.'),
 slider('haze','Depth Haze','effects','Atmosphere',1,.012,0,.06,'Restrained neutral depth falloff, without a foreground veil.'),
 slider('atmosphere','Atmosphere','effects','Atmosphere',2,0,0,1,'Optional shared depth atmosphere effect.'),
 slider('bloom','Bloom','effects','Finish',1,.18,0,1,'Restrained spread of crystal and ember highlights.'),
 slider('finish','Cinematic Finish','effects','Finish',2,.3,0,1,'Final contrast and vignette.'),
 ...Object.entries({background:'Background',primary:'Platinum',secondary:'Frosted Silver',accent:'Cool White',ember:'Ember',outline:'Outline'}).map(([key,label],i):Cinema2ParameterManifest=>({...base(key,label,'palette','Colors',i+1,`Independent ${label.toLowerCase()} color.`),type:'color',defaultValue:CRYSTAL_DUST_PALETTE[key as keyof typeof CRYSTAL_DUST_PALETTE]})),
 ...createCinema2TypedModelParameters(property=>id(property==='contentType'?'content-type':property==='line2'?'line-2':property),'The scene treats it like a model.'),
]
const moduleKeys=['dust-currents','wisp-tightness','shockwave-strength','shockwave-speed','surface-shedding','auto-performance','bpm-sync','intensity','reactivity','motion-safety','pattern','pattern-change','trigger','camera-motion','model-scale','model-yaw','logo-rotation','beat-snap','outline-mode','outline-brightness','outline-width','light-choreography','outline','crystal-count','ember-count','particle-size','clearance','movement','flow-speed','circulation','field-spread','build-current','burst-spread','ember-rise','wind','key-light','rim-light','glint-light','sparkle','ember-glow','reflection','haze','background','primary','secondary','accent','ember']
const bindings={...Object.fromEntries(moduleKeys.map(key=>[key,bind(key)])),userModel:bind('model'),contentType:bind('content-type'),text:bind('text'),line2:bind('line-2'),font:bind('font'),bpmSync:bind('bpm-sync')}
const continuous=(name:string,path:Cinema2ChoreographyContinuousSourcePath,capability:'audio.features'|'audio.bands'|'visual-director.significance',smoothingMs:number):Cinema2ChoreographyRuleManifest=>({id:cinema2StableId<Cinema2ChoreographyRuleId>(`crystal-dust-${name}-rule`),priority:12,strengthParameter:bind('reactivity'),source:{signal:'continuous',path,capability,clamp:[0,1],smoothingMs},conditions:[{kind:'not-silent'}],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>(`crystal-dust-${name}-read`),target:{kind:'module',ref:cinema2Ref(moduleId),property:name},operation:'replace',value:1}]})
const event=(name:'kick'|'snare'|'downbeat'|'drop'|'phrase',attack:number,hold:number,release:number):Cinema2ChoreographyRuleManifest=>({id:cinema2StableId<Cinema2ChoreographyRuleId>(`crystal-dust-${name}-rule`),priority:30,strengthParameter:bind('reactivity'),source:{signal:name,capability:name==='drop'?'music.drop':name==='phrase'?'music.phrase':name==='downbeat'?'music.downbeat':'music.rhythm-events'},conditions:[{kind:'once-per-event'},...(name==='drop'?[]:[{kind:'not-silent' as const}])],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>(`crystal-dust-${name}-pulse`),target:{kind:'module',ref:cinema2Ref(moduleId),property:name},operation:'envelope',composition:'replace',value:1,envelope:{attack,hold,release,unit:'seconds'},retrigger:'restart'}]})
const rules=[continuous('sub','audio.bands.sub','audio.bands',160),continuous('bass','audio.bands.bass','audio.bands',120),continuous('mid','audio.bands.mid','audio.bands',150),continuous('high','audio.bands.high','audio.bands',100),continuous('air','audio.bands.air','audio.bands',125),continuous('energy','audio.features.overallEnergy','audio.features',180),continuous('vocal','audio.features.vocalPresence','audio.features',220),continuous('build','director.build','visual-director.significance',200),continuous('impact','director.impact','visual-director.significance',150),event('kick',.03,.025,.24),event('snare',.02,.02,.18),event('downbeat',.055,.05,.38),event('phrase',.15,.1,.8),event('drop',.17,.1,1.23)]
const targetId=(name:string)=>cinema2StableId<Cinema2RenderTargetId>(`crystal-dust-${name}-target`)
const passId=(name:string)=>cinema2StableId<Cinema2RenderPassId>(`crystal-dust-${name}-pass`)
const slotId=(name:string)=>cinema2StableId<Cinema2RenderSlotId>(`crystal-dust-${name}`)
const viewportTarget=(name:string,depth=false)=>({id:targetId(name),descriptor:{size:{kind:'viewport' as const},colorFormat:'rgba16f' as const,fallbackColorFormat:'rgba8' as const,...(depth?{depthFormat:'depth24' as const}:{})},ownership:'transient' as const})
const effectPass=(name:string,after:string,withDepth:boolean,output:boolean)=>({id:passId(name),kind:'fullscreen' as const,dependsOn:[cinema2Ref(passId(after))],effect:cinema2Ref(effectId(name)),inputs:[{id:slotId(`${name}-color-input`),source:{pass:cinema2Ref(passId(after)),output:slotId(`${after}-color`)},attachment:'color' as const},...(withDepth?[{id:slotId(`${name}-depth-input`),source:{pass:cinema2Ref(passId('scene')),output:slotId('scene-depth')},attachment:'depth' as const}]:[])],...(output?{outputs:[{id:slotId(`${name}-color`),target:cinema2Ref(targetId(name)),attachment:'color' as const}]}:{})})
const manifest:Cinema2NativePresetManifest={
 schemaId:CINEMA2_NATIVE_PRESET_SCHEMA_ID,schemaVersion:CINEMA2_NATIVE_PRESET_SCHEMA_VERSION,id:CINEMA2_CRYSTAL_DUST_PRESET_ID,revision:1,
 metadata:{name:'CRYSTAL DUST',author:'STAGELESS',category:'Environment',description:'Your intact model within a deep field of reflective crystal grains and warm buoyant embers. Shows a model or up to two lines of typed 3D text.',tags:['reference','3d','model','crystal','audio-reactive']},
 capabilities:[...(['render.webgl2','render.depth','scene.3d','camera.world','lighting'] as const).map(id=>({id,requirement:'required' as const,purpose:'World-space GPU crystals and embers, shared camera and stage lighting.'})),...(['render.hdr','audio.transport','audio.features','audio.bands','music.beat','music.rhythm-events','music.downbeat','music.bar','music.phrase','music.section','music.drop','visual-director.significance'] as const).map(id=>({id,requirement:'optional' as const,purpose:'Shared visual, musical and transport services.'}))],
 parameters,
 modules:[{id:moduleId,typeId:CINEMA2_CRYSTAL_DUST_MODULE_TYPE_ID,version:1,config:{userModel:{node:null,neutralFloor:false,spin:false,typed:true}},parameters:{...Object.fromEntries(Object.entries(bindings).map(([key,ref])=>[key,parameters.find(p=>p.id===ref.$ref)!.defaultValue!])),...Object.fromEntries(['sub','bass','mid','high','air','energy','vocal','build','impact','kick','snare','downbeat','phrase','drop'].map(key=>[key,0]))},parameterBindings:bindings}],
 scene:{roots:[cinema2Ref(root)],nodes:[{id:root,kind:'group',coordinateSpace:'world'},{id:node,kind:'module',parent:cinema2Ref(root),module:cinema2Ref(moduleId)}]},
 layers:[{id:layer,label:'Crystal dust',source:cinema2Ref(root),role:'world',depthPolicy:'read-write',order:0}],
 cameras:[{id:camera,label:'Crystal dust hero',projection:'perspective',fovDegrees:CRYSTAL_DUST_CAMERA.fovDegrees,minAspect:16/9,near:.12,far:80,transform:{position:[...CRYSTAL_DUST_CAMERA.position]},target:[...CRYSTAL_DUST_CAMERA.target],rig:{kind:'orbit',radius:7.5,azimuthDegrees:0,elevationDegrees:3.8,angularVelocityDegreesPerSecond:0},motion:{idleMotion:true,orbit:{angularSpeedDegreesPerSecond:5,center:[0,0,0]}},smoothingMs:0,controls:{motionEnabled:bind('camera-motion'),motionAmount:bind('camera-amount'),masterMotionAmount:bind('camera-amount'),motionSafety:bind('motion-safety')},safety:{minPosition:[-8,-1.2,-8],maxPosition:[8,1.2,8],maxTargetOffset:[.08,.08,.08],minFovDegrees:37.9,maxFovDegrees:38.1}}],
 defaults:{camera:cinema2Ref(camera)},environment:{backgroundColor:CRYSTAL_DUST_PALETTE.background,exposure:1,controls:{backgroundColor:bind('background')}},
 lighting:{lights:[
  {id:cinema2StableId<Cinema2LightId>('crystal-dust-fill'),type:'ambient',color:[.5,.5,.5,1],intensity:.02},
  {id:cinema2StableId<Cinema2LightId>('crystal-dust-shadow'),type:'spot',color:[.9,.92,.95,1],intensity:.3,controls:{intensity:bind('shadow-light'),color:bind('accent')},transform:{position:[-4,5,6]},targetNode:cinema2Ref(root),config:{range:18,coneAngleDegrees:55,penumbra:.7,threeShadow:true}},
 ]},
 effects:[{id:atmosphere,typeId:CINEMA2_VOLUMETRIC_ATMOSPHERE_EFFECT_TYPE_ID,version:1,enabled:true,order:0,scope:'output',parameters:{mix:0,density:.01,beamIntensity:.4,mistAmount:.02,mistHeight:.4,mistFloor:-3,floorY:-3,floorReflection:0,anisotropy:.35,occlusion:.8,ambientHaze:.02,noiseScale:.3,noiseStrength:.12,drift:.025,maxDistance:40,reactivity:0},parameterBindings:{mix:bind('atmosphere')}},{id:bloom,typeId:CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID,version:1,enabled:true,order:1,scope:'output',parameters:{mix:1,threshold:1.1,knee:.3,intensity:.18,spread:.4,levels:4,clampMax:10},parameterBindings:{intensity:bind('bloom')}},{id:finish,typeId:CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID,version:1,enabled:true,order:2,scope:'output',parameters:{mix:.3,exposure:1,contrast:1.1,saturation:1.03,vignette:.14,grain:0,aberration:0},parameterBindings:{mix:bind('finish')}}],
 choreography:{tempoSyncParameter:bind('bpm-sync'),rules},
 render:{targets:[viewportTarget('scene',true),viewportTarget('atmosphere'),viewportTarget('bloom')],passes:[{id:passId('scene'),kind:'scene',layers:[cinema2Ref(layer)],outputs:[{id:slotId('scene-color'),target:cinema2Ref(targetId('scene')),attachment:'color'},{id:slotId('scene-depth'),target:cinema2Ref(targetId('scene')),attachment:'depth'}]},effectPass('atmosphere','scene',true,true),effectPass('bloom','atmosphere',false,true),effectPass('finish','bloom',false,false)],outputPass:cinema2Ref(passId('finish'))},output:{renderPass:cinema2Ref(passId('finish')),colorSpace:'srgb',alphaMode:'opaque'},
}
const mod=(key:string)=>cinema2AutoTargets.module(moduleId,key)
export const CINEMA2_CRYSTAL_DUST_PRESET_MANIFEST=withCinema2MoodDrives(manifest,{idPrefix:'crystal-dust-auto',enabledParameter:id('auto-performance'),strengthParameter:id('reactivity'),patternControls:{patternChange:id('pattern-change'),trigger:id('trigger')},drives:[
 {id:'speed',target:mod('flow-speed'),source:'mood.momentum',operation:'multiply',value:1.3},
 {id:'movement',target:mod('movement'),source:'mood.energy',operation:'multiply',value:1.2},
 {id:'pull',target:mod('build-current'),source:'mood.tension',operation:'multiply',value:1.2},
 {id:'radiance',target:mod('burst-spread'),source:'mood.peak',operation:'multiply',value:1.2},
 {id:'rim',target:mod('rim-light'),source:'mood.shock',operation:'multiply',value:1.2},
 {id:'bloom',target:cinema2AutoTargets.effect(bloom,'intensity'),source:'mood.peak',operation:'multiply',value:1.25},
]})
