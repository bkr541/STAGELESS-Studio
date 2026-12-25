import { CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId, type Cinema2CameraId, type Cinema2CameraRigManifest, type Cinema2Vector3, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath, type Cinema2ChoreographyRuleId, type Cinema2ChoreographyRuleManifest, type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2LayerId, type Cinema2LightId, type Cinema2ModuleId, type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId, type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId } from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID } from '../effects/Cinema2CinematicFinishEffect'
import { CINEMA2_VOLUMETRIC_ATMOSPHERE_EFFECT_TYPE_ID } from '../effects/Cinema2VolumetricAtmosphereEffect'
import { CINEMA2_ARC_ANGEL_MODULE_TYPE_ID, ARC_ANGEL_CAMERA, ARC_ANGEL_PALETTE, ARC_ANGEL_PATTERNS } from '../modules/arcAngel/ArcAngelDomain'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'

export const CINEMA2_ARC_ANGEL_PRESET_ID=cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.arc-angel')
const id=(name:string)=>cinema2StableId<Cinema2ParameterId>(`arc-angel-${name}`)
const bind=(name:string)=>cinema2Ref(id(name))
const moduleId=cinema2StableId<Cinema2ModuleId>('arc-angel-system')
const root=cinema2StableId<Cinema2SceneNodeId>('arc-angel-root'), node=cinema2StableId<Cinema2SceneNodeId>('arc-angel-apparatus')
const layer=cinema2StableId<Cinema2LayerId>('arc-angel-world'), camera=cinema2StableId<Cinema2CameraId>('arc-angel-camera')
const effectId=(name:string)=>cinema2StableId<Cinema2EffectId>(`arc-angel-${name}`)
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
  slider('reactivity','Music Reactivity','master-controls','Playback',4,.75,0,1,'Strength of musical modulation.',true),
  {...choice('motion-safety','Motion Safety','master-controls','Playback',5,'full',[{value:'full',label:'Full Motion'},{value:'reduced',label:'Reduced Motion'},{value:'lockoff',label:'Lock Off'}],'Bounds character and camera motion.'),exposure:'hidden' as const},
  choice('pattern','Pattern','design','Pattern',1,'awakening',ARC_ANGEL_PATTERNS,'Choose a celestial performance program.'),
  toggle('pattern-change','Pattern Change','design','Pattern',2,false,'Advance on a fresh shared musical event.'),
  {...choice('trigger','Trigger','design','Pattern',3,'bar4',CINEMA2_AFTERHOURS_TRIGGER_OPTIONS,'Select the shared event that advances patterns.'),visibleWhen:[{kind:'parameter-equals',parameterId:id('pattern-change'),value:true}]},
  choice('camera-mode','Camera View','design','Camera',0,'celestial-orbit',[{value:'celestial-orbit',label:'Celestial Orbit'},{value:'divine-approach',label:'Divine Approach'},{value:'ascension',label:'Ascension'},{value:'cathedral-flythrough',label:'Cathedral Flythrough'},{value:'cinematic-impact',label:'Cinematic Impact'},{value:'manual',label:'Fixed Perspective'}],'Choose an authored camera route.'),
  slider('camera-speed','Camera Speed','design','Camera',3,1,0,2,'Speed of shared camera travel.',true),
  toggle('camera-motion','Camera Motion','design','Camera',1,true,'Authorize orbital drift and musical push/release.'),
  slider('camera-amount','Camera Amount','design','Camera',2,.9,0,1,'Controls the shared camera motion gain.'),
  toggle('model-visible','Model Visible','design','Angel',1,true,'Visibility permission for the original procedural automaton.'),
  slider('model-scale','Model Scale','design','Angel',2,1,.65,1.12,'Uniform scale within the authored framing envelope.',true),
  slider('movement','Movement Intensity','design','Angel',3,.95,0,1,'Controls character articulation and apparatus motion.'),
  slider('animation-rate','Animation Rate','design','Angel',4,1,.25,2,'Speed of the beat-synchronized authored performance.'),
  slider('arm-spread','Arm Spread','design','Angel',5,.75,0,1,'Opening range of the two articulated arms.'),
  slider('animation-blend','Animation Blending','design','Angel',6,.95,0,1,'Blend from the expanded rest pose into authored joint choreography.'),
  slider('levitation','Levitation','design','Angel',7,.65,0,1,'Vertical float amplitude.'),
  slider('articulation','Articulation','design','Angel',8,.9,0,1,'Range of original arm, wing, neck and leg joint movement.'),
  slider('secondary-motion','Secondary Motion','design','Angel',9,.65,0,1,'Subtle stagger and follow-through in the arms.'),
  slider('wing-spread','Wing Spread','design','Wings',1,.82,0,1,'Resting fan opening and feather extension.'),
  slider('wing-motion','Wing Motion','design','Wings',2,.85,0,1,'Wing-joint and feather response to the selected pattern and Audio Intelligence.'),
  slider('halo-scale','Halo Scale','design','Halo',1,1,.6,1.4,'Scale of the floating tilted halo.'),
  slider('halo-rotation','Halo Rotation','design','Halo',2,.35,0,1,'Oscillation of the original segmented halo.'),
  slider('ring-rotation','Ring Rotation','design','Celestial Apparatus',1,.65,0,1,'Angular travel of the celestial diagram and its luminous arcs.'),
  slider('ring-intensity','Ring Intensity','design','Celestial Apparatus',2,.8,0,1,'Intensity of independently addressable ring segments.'),
  slider('environment-density','Environment Density','design','Celestial Apparatus',3,.55,0,1,'Presence of the concentric rings and geometric diagram; zero hides the backdrop.'),
  slider('spatial-depth','Spatial Depth','design','Celestial Apparatus',4,1,.6,1.5,'Separation of the three-dimensional ring layers.'),
  slider('platform-movement','Celestial Drift','design','Celestial Apparatus',5,.6,0,1,'Float and turn of the open cages and faceted orbs.'),
  slider('crown-reactor','Celestial Beacons','design','Celestial Apparatus',6,.8,0,1,'Glow of the celestial diagram intersection nodes.'),
  slider('fragment-formation','Celestial Fragments','design','Celestial Apparatus',7,.7,0,1,'Size and visibility of the floating celestial objects around the figure; zero hides them.'),
  slider('pillar-lighting','Orbit Markers','effects','Lighting',4,.85,0,1,'Light on the celestial diagram nodes.'),
  slider('platform-lighting','Celestial Edge Light','effects','Lighting',5,.8,0,1,'Warm and cool luminous inlays along the open cage bars.'),
  slider('fixture-lighting','Orbit Accents','effects','Lighting',6,.8,0,1,'Intensity of the interrupted orbital arc accents.'),
  slider('fixture-movement','Satellite Motion','effects','Lighting',7,.7,0,1,'Angular travel of the tetrahedral frames, diamond cages and faceted orbs.'),
  slider('beam-width','Beam Width','effects','Lighting',8,.55,0,1,'Spotlight cone width.'),
  slider('divine-conduits','Hand Energy','effects','Energy',4,.65,0,1,'Small light glints following the open palms.'),
  slider('bloom','Bloom','effects','Finish',1,.36,0,1,'HDR localized emission halo.'),
  slider('atmosphere','Atmospheric Fog','effects','Finish',2,.28,0,1,'Depth-aware mist and volumetric beams.'),
  slider('finish','Cinematic Finish','effects','Finish',3,.72,0,1,'Cinematic grading mix.'),
  slider('reflection','Reflection Strength','effects','Lighting',1,.12,0,1,'PBR environment reflection.'),
  slider('selective-light','Selective Illumination','effects','Lighting',2,.7,0,1,'Rim illumination along the faceted figure and feather panels.'),
  slider('flash-accents','Flash Accents','effects','Lighting',3,1,0,1,'Bounds rapid accent intensity; zero removes event-driven flashes.'),
  slider('impact-waves','Impact Waves','effects','Energy',1,.65,0,1,'Expanding radial energy waves.'),
  slider('energy-trails','Energy Trails','effects','Energy',2,.55,0,1,'Motion history following both wrists.'),
  slider('particles','Particles','effects','Energy',3,.65,0,1,'Density of suspended golden embers.'),
  ...Object.entries({background:'Background',structural:'Structure',primary:'Primary Energy',secondary:'Halo / Secondary',accent:'Accent',body:'Body Tint'}).map(([key,label],i):Cinema2ParameterManifest=>({...base(key,label,'palette','Colors',i+1,`Independent ${label.toLowerCase()} color.`),type:'color',defaultValue:ARC_ANGEL_PALETTE[key as keyof typeof ARC_ANGEL_PALETTE]})),
]
const moduleKeys=['auto-performance','bpm-sync','intensity','reactivity','motion-safety','pattern','pattern-change','trigger','model-visible','model-scale','movement','animation-rate','arm-spread','wing-spread','wing-motion','animation-blend','levitation','halo-scale','halo-rotation','ring-rotation','ring-intensity','environment-density','spatial-depth','reflection','selective-light','flash-accents','impact-waves','energy-trails','particles','articulation','secondary-motion','platform-movement','crown-reactor','fragment-formation','pillar-lighting','platform-lighting','fixture-lighting','fixture-movement','beam-width','atmosphere','divine-conduits','background','structural','primary','secondary','accent','body']
const bindings=Object.fromEntries(moduleKeys.map(key=>[key,bind(key)]))
const continuous=(name:string,path:Cinema2ChoreographyContinuousSourcePath,capability:'audio.features'|'audio.bands'|'visual-director.significance',smoothingMs:number):Cinema2ChoreographyRuleManifest=>({id:cinema2StableId<Cinema2ChoreographyRuleId>(`arc-angel-${name}-rule`),priority:12,strengthParameter:bind('reactivity'),source:{signal:'continuous',path,capability,clamp:[0,1],smoothingMs},conditions:[{kind:'not-silent'}],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>(`arc-angel-${name}-read`),target:{kind:'module',ref:cinema2Ref(moduleId),property:name},operation:'replace',value:1}]})
const event=(name:'kick'|'snare'|'downbeat'|'drop'|'phrase'|'bar'|'section-change',attack:number,hold:number,release:number,targetProperty?:string):Cinema2ChoreographyRuleManifest=>({id:cinema2StableId<Cinema2ChoreographyRuleId>(`arc-angel-${targetProperty??name}-rule`),priority:30,strengthParameter:bind('reactivity'),source:{signal:name,capability:name==='drop'?'music.drop':name==='phrase'?'music.phrase':name==='downbeat'?'music.downbeat':name==='bar'?'music.bar':name==='section-change'?'music.section':'music.rhythm-events'},conditions:[{kind:'once-per-event'},...(name==='drop'?[]:[{kind:'not-silent' as const}])],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>(`arc-angel-${targetProperty??name}-pulse`),target:{kind:'module',ref:cinema2Ref(moduleId),property:targetProperty??(name==='section-change'?'section':name)},operation:'envelope',composition:'replace',value:1,envelope:{attack,hold,release,unit:'seconds'},retrigger:'restart'}]})
// The shared camera runtime owns permission, safety, BPM, smoothing and the final matrices.
// Strength comes from the existing camera amount; no native camera or local musical detector.
const cameraBuild:Cinema2ChoreographyRuleManifest={id:cinema2StableId<Cinema2ChoreographyRuleId>('arc-angel-camera-build'),priority:40,enabledParameter:bind('camera-motion'),strengthParameter:bind('camera-amount'),source:{signal:'continuous',path:'director.build',capability:'visual-director.significance',clamp:[0,1],smoothingMs:350},conditions:[{kind:'not-silent'}],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>('arc-angel-camera-approach'),target:{kind:'camera',ref:cinema2Ref(camera),property:'transform.position'},operation:'add',value:[0,-.35,-1.15]}]}
const cameraDrop:Cinema2ChoreographyRuleManifest={id:cinema2StableId<Cinema2ChoreographyRuleId>('arc-angel-camera-drop'),priority:110,enabledParameter:bind('camera-motion'),strengthParameter:bind('camera-amount'),source:{signal:'drop',capability:'music.drop'},conditions:[{kind:'once-per-event'}],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>('arc-angel-camera-dolly'),target:{kind:'camera',ref:cinema2Ref(camera),property:'transform.position'},operation:'envelope',composition:'add',value:[0,.25,.85],envelope:{attack:.35,hold:.35,release:2.1,unit:'seconds'},retrigger:'restart'},{id:cinema2StableId<Cinema2ChoreographyActionId>('arc-angel-camera-lens'),target:{kind:'camera',ref:cinema2Ref(camera),property:'fovDegrees'},operation:'envelope',composition:'add',value:5,envelope:{attack:.35,hold:.35,release:2.1,unit:'seconds'},retrigger:'restart'}]}
const dropCelestial:Cinema2ChoreographyRuleManifest={id:cinema2StableId<Cinema2ChoreographyRuleId>('arc-angel-drop-celestial'),priority:45,enabledWhen:[{kind:'parameter-not-equals',parameterId:id('flash-accents'),value:0}],strengthParameter:bind('reactivity'),source:{signal:'drop',capability:'music.drop'},conditions:[{kind:'once-per-event'}],actions:[
 {id:cinema2StableId<Cinema2ChoreographyActionId>('arc-angel-drop-rays'),target:{kind:'effect',ref:cinema2Ref(atmosphere),property:'beamIntensity'},operation:'envelope',composition:'multiply',value:1.8,envelope:{attack:.28,hold:.55,release:1.65,unit:'seconds'},retrigger:'restart'},
 {id:cinema2StableId<Cinema2ChoreographyActionId>('arc-angel-drop-glow'),target:{kind:'effect',ref:cinema2Ref(bloom),property:'intensity'},operation:'envelope',composition:'multiply',value:1.45,envelope:{attack:.28,hold:.55,release:1.65,unit:'seconds'},retrigger:'restart'},
]}
const rules=[cameraBuild,cameraDrop,dropCelestial,continuous('sub','audio.bands.sub','audio.bands',160),continuous('bass','audio.bands.bass','audio.bands',120),continuous('mid','audio.bands.mid','audio.bands',150),continuous('high','audio.bands.high','audio.bands',100),continuous('air','audio.bands.air','audio.bands',125),continuous('energy','audio.features.overallEnergy','audio.features',180),continuous('vocal','audio.features.vocalPresence','audio.features',220),continuous('build','director.build','visual-director.significance',200),continuous('impact','director.impact','visual-director.significance',150),event('kick',.03,.025,.24),event('snare',.02,.02,.18),event('downbeat',.055,.05,.38),event('phrase',.15,.1,.8),event('drop',.17,.1,1.23),event('drop',.28,.55,1.65,'drop-pose'),event('bar',.08,.06,.4),event('section-change',.2,.2,1.1)]
const targetId=(name:string)=>cinema2StableId<Cinema2RenderTargetId>(`arc-angel-${name}-target`)
const passId=(name:string)=>cinema2StableId<Cinema2RenderPassId>(`arc-angel-${name}-pass`)
const slotId=(name:string)=>cinema2StableId<Cinema2RenderSlotId>(`arc-angel-${name}`)
const viewportTarget=(name:string,depth=false)=>({id:targetId(name),descriptor:{size:{kind:'viewport' as const},colorFormat:'rgba16f' as const,fallbackColorFormat:'rgba8' as const,...(depth?{depthFormat:'depth24' as const}:{})},ownership:'transient' as const})
const effectPass=(name:string,after:string,withDepth:boolean,output:boolean)=>({id:passId(name),kind:'fullscreen' as const,dependsOn:[cinema2Ref(passId(after))],effect:cinema2Ref(effectId(name)),inputs:[{id:slotId(`${name}-color-input`),source:{pass:cinema2Ref(passId(after)),output:slotId(`${after}-color`)},attachment:'color' as const},...(withDepth?[{id:slotId(`${name}-depth-input`),source:{pass:cinema2Ref(passId('scene')),output:slotId('scene-depth')},attachment:'depth' as const}]:[])],...(output?{outputs:[{id:slotId(`${name}-color`),target:cinema2Ref(targetId(name)),attachment:'color' as const}]}:{})})
// Close hero shots stay in front of the original wings. Shared camera runtime owns all travel and safety.
const shot=(position:Cinema2Vector3,fovDegrees=48,target:Cinema2Vector3=[-.35,.35,0])=>({position,target,fovDegrees})
const path=(points:ReturnType<typeof shot>[],durationSeconds:number):Cinema2CameraRigManifest=>({kind:'path',points,durationSeconds,loop:true})
/**
 * Orbit routes around the figure. Each point is placed on a sphere around the angel: `swing` is how far the camera circles to either side
 * of front (degrees), `radius`/`push` how close it comes and how far it pulls back, `rise` its height, and `away` how far its aim
 * wanders off the figure toward the celestial diagram and satellites before returning. The shared camera runtime still owns smoothing,
 * safety limits and motion permissions.
 */
const orbit=(o:{swing:number;radius:number;push:number;rise:number;lift?:number;away:number;fov?:number;turns?:number;steps?:number;seconds:number;offset?:number}):Cinema2CameraRigManifest=>{
  const steps=o.steps??16,turns=o.turns??1,focus=ARC_ANGEL_CAMERA.target
  return path(Array.from({length:steps},(_,i)=>{
    const t=i/steps*Math.PI*2*turns+(o.offset??0),side=Math.sin(t),azimuth=o.swing*Math.PI/180*side
    const radius=o.radius+o.push*Math.sin(t*2-.6),height=(o.lift??-.6)+o.rise*Math.sin(t-1.2)
    // The aim leaves the figure twice per lap, toward whichever side the camera is on, then comes back.
    const wander=Math.max(0,Math.sin(t*2+.5))**2*o.away
    return shot([focus[0]+Math.sin(azimuth)*radius,height,focus[2]+Math.cos(azimuth)*radius],(o.fov??49)+1.6*Math.sin(t*2),[focus[0]+wander*side*3.8,focus[1]+wander*.5,focus[2]-wander*1.1])
  }),o.seconds)
}
const cameraRigs:Record<string,Cinema2CameraRigManifest>={
 'celestial-orbit':orbit({swing:58,radius:11.4,push:1.9,rise:2,away:1,seconds:56}),
 'divine-approach':orbit({swing:32,radius:10.2,push:1.7,rise:1.2,away:.35,seconds:34,offset:Math.PI/2}),
 'ascension':orbit({swing:40,radius:10.6,push:1.7,rise:3.2,lift:.2,away:.5,seconds:40}),
 'cathedral-flythrough':orbit({swing:58,radius:10.8,push:2,rise:1.6,away:1.2,seconds:60}),
 'cinematic-impact':orbit({swing:26,radius:10,push:1.4,rise:1.4,away:.3,fov:47,seconds:26}),
 manual:{kind:'static'},
}
const manifest:Cinema2NativePresetManifest={
 schemaId:CINEMA2_NATIVE_PRESET_SCHEMA_ID,schemaVersion:CINEMA2_NATIVE_PRESET_SCHEMA_VERSION,id:CINEMA2_ARC_ANGEL_PRESET_ID,revision:6,
 metadata:{name:'ARC ANGEL',author:'STAGELESS',category:'Architecture',description:'A faceted two-armed angel with broad layered wings, a tilted luminous halo and sparse orbital geometry suspended in a warm/cool celestial atmosphere.',tags:['reference','3d','celestial','procedural','audio-reactive']},
 capabilities:[...(['render.webgl2','render.depth','scene.3d','camera.world','lighting'] as const).map(id=>({id,requirement:'required' as const,purpose:'Native world-space animated sculpture and celestial apparatus.'})),...(['render.hdr','audio.transport','audio.features','audio.bands','music.beat','music.rhythm-events','music.downbeat','music.bar','music.phrase','music.section','music.drop','visual-director.significance'] as const).map(id=>({id,requirement:'optional' as const,purpose:'Shared visual, musical and transport services.'}))],
 parameters,
 modules:[{id:moduleId,typeId:CINEMA2_ARC_ANGEL_MODULE_TYPE_ID,version:1,config:{geometry:'original-automaton'},parameters:{...Object.fromEntries(Object.entries(bindings).map(([key,ref])=>[key,parameters.find(p=>p.id===ref.$ref)!.defaultValue!])),...Object.fromEntries(['sub','bass','mid','high','air','energy','vocal','build','impact','kick','snare','downbeat','phrase','drop','drop-pose','bar','section'].map(key=>[key,0]))},parameterBindings:bindings}],
 scene:{roots:[cinema2Ref(root)],nodes:[{id:root,kind:'group',coordinateSpace:'world'},{id:node,kind:'module',parent:cinema2Ref(root),module:cinema2Ref(moduleId)}]},
 layers:[{id:layer,label:'Celestial armillary',source:cinema2Ref(root),role:'world',depthPolicy:'read-write',order:0}],
 cameras:[{id:camera,label:'Celestial perspective',projection:'perspective',fovDegrees:ARC_ANGEL_CAMERA.fovDegrees,minAspect:16/9,near:.12,far:65,transform:{position:ARC_ANGEL_CAMERA.position},target:ARC_ANGEL_CAMERA.target,rig:cameraRigs['celestial-orbit']!,rigVariants:cameraRigs,motion:{idleMotion:true,interpolation:'spline',constantSpeed:true,tempo:{referenceBpm:120,flightSpeed:true,weave:.06,bob:.025,fov:.2},drift:{position:.07,target:.015,rollDegrees:.20,fovDegrees:.4,speed:.10,seed:803},fovRateLimitDegreesPerSecond:12},smoothingMs:180,controls:{rigMode:bind('camera-mode'),motionSpeed:bind('camera-speed'),motionEnabled:bind('camera-motion'),masterMotionAmount:bind('camera-amount'),motionAmount:bind('camera-amount'),motionSafety:bind('motion-safety'),tempoSync:bind('bpm-sync')},safety:{minPosition:ARC_ANGEL_CAMERA.minPosition,maxPosition:ARC_ANGEL_CAMERA.maxPosition,maxPositionOffset:[.9,.6,.9],maxTargetOffset:[.45,.45,.45],minFovDegrees:ARC_ANGEL_CAMERA.minFovDegrees,maxFovDegrees:ARC_ANGEL_CAMERA.maxFovDegrees}}],
 defaults:{camera:cinema2Ref(camera)},environment:{backgroundColor:ARC_ANGEL_PALETTE.background,exposure:1,controls:{backgroundColor:bind('background')}},
 lighting:{lights:[
  {id:cinema2StableId<Cinema2LightId>('arc-angel-fill'),type:'ambient',color:[.54,.69,.76,1],intensity:.22},
  {id:cinema2StableId<Cinema2LightId>('arc-angel-key'),type:'spot',color:[1,.80,.61,1],intensity:.8,transform:{position:[-5,6,-1]},targetNode:cinema2Ref(root),config:{range:20,coneAngleDegrees:72,penumbra:.85,threeShadow:true,scatter:false}},
  {id:cinema2StableId<Cinema2LightId>('arc-angel-rim'),type:'point',color:[.48,.80,1,1],intensity:1.4,transform:{position:[5,3,-1]},config:{range:14}},
  {id:cinema2StableId<Cinema2LightId>('arc-angel-volumetric'),type:'spot',color:[1,.72,.48,1],intensity:.65,transform:{position:[-5,8,-3]},targetNode:cinema2Ref(root),config:{range:25,coneAngleDegrees:42,penumbra:.85,scatter:true}},
 ]},
 effects:[{id:atmosphere,typeId:CINEMA2_VOLUMETRIC_ATMOSPHERE_EFFECT_TYPE_ID,version:1,enabled:true,order:0,scope:'output',parameters:{mix:.28,density:.021,beamIntensity:.5,mistAmount:.10,mistHeight:1.2,mistFloor:-4,floorY:-4,floorReflection:0,anisotropy:.4,occlusion:.78,ambientHaze:.02,noiseScale:.4,noiseStrength:.3,drift:.045,maxDistance:40,reactivity:0},parameterBindings:{mix:bind('atmosphere')}},{id:bloom,typeId:CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID,version:1,enabled:true,order:1,scope:'output',parameters:{mix:1,threshold:1.05,knee:.3,intensity:.36,spread:.64,levels:4,clampMax:10},parameterBindings:{intensity:bind('bloom')}},{id:finish,typeId:CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID,version:1,enabled:true,order:2,scope:'output',parameters:{mix:.72,exposure:.95,contrast:1.22,saturation:.88,vignette:.28,grain:.012,aberration:0},parameterBindings:{mix:bind('finish')}}],
 choreography:{tempoSyncParameter:bind('bpm-sync'),rules},
 render:{targets:[viewportTarget('scene',true),viewportTarget('atmosphere'),viewportTarget('bloom')],passes:[{id:passId('scene'),kind:'scene',layers:[cinema2Ref(layer)],outputs:[{id:slotId('scene-color'),target:cinema2Ref(targetId('scene')),attachment:'color'},{id:slotId('scene-depth'),target:cinema2Ref(targetId('scene')),attachment:'depth'}]},effectPass('atmosphere','scene',true,true),effectPass('bloom','atmosphere',false,true),effectPass('finish','bloom',false,false)],outputPass:cinema2Ref(passId('finish'))},output:{renderPass:cinema2Ref(passId('finish')),colorSpace:'srgb',alphaMode:'opaque'},
}
const mod=(key:string)=>cinema2AutoTargets.module(moduleId,key)
export const CINEMA2_ARC_ANGEL_PRESET_MANIFEST=withCinema2MoodDrives(manifest,{idPrefix:'arc-angel-auto',enabledParameter:id('auto-performance'),strengthParameter:id('reactivity'),patternControls:{patternChange:id('pattern-change'),trigger:id('trigger')},drives:[
 {id:'spread',target:mod('arm-spread'),source:'mood.build',operation:'multiply',value:1.25},
 {id:'wings',target:mod('wing-motion'),source:'mood.momentum',operation:'multiply',value:1.2},
 {id:'rotation',target:mod('ring-rotation'),source:'mood.momentum',operation:'multiply',value:1.35},
 {id:'bloom',target:cinema2AutoTargets.effect(bloom,'intensity'),source:'mood.peak',operation:'multiply',value:1.45},
 {id:'impact',target:mod('impact-waves'),source:'mood.shock',operation:'multiply',value:1.5},
 {id:'atmosphere',target:cinema2AutoTargets.effect(atmosphere,'mix'),source:'mood.tension',operation:'multiply',value:1.6},
 {id:'light',target:mod('selective-light'),source:'mood.energy',operation:'multiply',value:1.35},
 {id:'rings',target:mod('ring-intensity'),source:'mood.peak',operation:'multiply',value:1.4},
 {id:'trails',target:mod('energy-trails'),source:'mood.activity',operation:'multiply',value:1.3},
 {id:'movement',target:mod('movement'),source:'mood.momentum',operation:'multiply',value:1.25},
 {id:'silence',target:mod('intensity'),source:'mood.silence',operation:'multiply',value:.2},
]})
