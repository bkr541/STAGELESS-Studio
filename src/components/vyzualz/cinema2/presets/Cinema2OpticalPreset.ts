import { CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId, type Cinema2CameraId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath, type Cinema2ChoreographyRuleId, type Cinema2ChoreographyRuleManifest, type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2LayerId, type Cinema2LightId, type Cinema2ModuleId, type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId, type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId } from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID } from '../effects/Cinema2CinematicFinishEffect'
import { CINEMA2_VOLUMETRIC_ATMOSPHERE_EFFECT_TYPE_ID } from '../effects/Cinema2VolumetricAtmosphereEffect'
import { CINEMA2_OPTICAL_MODULE_TYPE_ID, OPTICAL_PALETTE, OPTICAL_PATTERNS } from '../modules/optical/OpticalDomain'
import { CINEMA2_MODEL_OPTICAL_EFFECT_ID } from '../effects/Cinema2ModelOpticalEffect'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'

export const CINEMA2_OPTICAL_PRESET_ID=cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.optical')
const id=(name:string)=>cinema2StableId<Cinema2ParameterId>(`optical-${name}`)
const bind=(name:string)=>cinema2Ref(id(name))
const moduleId=cinema2StableId<Cinema2ModuleId>('optical-system')
const root=cinema2StableId<Cinema2SceneNodeId>('optical-root'), node=cinema2StableId<Cinema2SceneNodeId>('optical-apparatus')
const layer=cinema2StableId<Cinema2LayerId>('optical-world'), camera=cinema2StableId<Cinema2CameraId>('optical-camera')
const effectId=(name:string)=>cinema2StableId<Cinema2EffectId>(`optical-${name}`)
const bloom=effectId('bloom'), atmosphere=effectId('atmosphere'), finish=effectId('finish'), optical=effectId('optical')
const base=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,description:string)=>({id:id(name),label,description,section:'Design' as const,designParentGroup:parent,group,order,exposure:'primary' as const,persistence:'preset' as const,reset:'authored-default' as const})
const slider=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:number,min:number,max:number,description:string,manual=false,step=.01):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'float',defaultValue,min,max,step,modulatable:!manual,choreographable:!manual})
const toggle=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:boolean,description:string):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'boolean',defaultValue})
const choice=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:string,options:readonly {value:string;label:string}[],description:string):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'enum',defaultValue,options})
const parameters:readonly Cinema2ParameterManifest[]=[
 CINEMA2_QUALITY_MODE_PARAMETER,
 toggle('auto-performance','Auto Performance','master-controls','Playback',1,false,'Use the shared Mood Conductor and musical pattern authority.'),
 toggle('bpm-sync','BPM Sync','master-controls','Playback',2,true,'Lock fixture and chase phase to shared timing when Audio Dock Sync is also on.'),
 slider('intensity','Master Intensity','master-controls','Playback',3,.75,0,1,'LED emission ceiling.'),
 slider('reactivity','Music Reactivity','master-controls','Playback',4,.75,0,1,'Strength of music and mood contributions.',true),
 {...choice('motion-safety','Motion Safety','master-controls','Playback',5,'full',[{value:'full',label:'Full Motion'},{value:'reduced',label:'Reduced Motion'},{value:'lockoff',label:'Lock Off'}],'Bound or freeze fixture and camera movement.'),exposure:'hidden' as const},
 choice('pattern','Pattern','design','Pattern',1,'counter-rotation',OPTICAL_PATTERNS,'Choose a native spatial and LED program.'),
 toggle('pattern-change','Pattern Change','design','Pattern',2,false,'Advance only on a fresh shared musical event.'),
 {...choice('trigger','Trigger','design','Pattern',3,'bar4',CINEMA2_AFTERHOURS_TRIGGER_OPTIONS,'Shared event used for pattern advancement.'),visibleWhen:[{kind:'parameter-equals',parameterId:id('pattern-change'),value:true}]},
 {...slider('strip-count','Strip Count','design','LED Fixtures',1,60,6,72,'Projecting fixture count across six stages; low quality is capped at 36.',true,1),type:'integer'},
 slider('strip-width','Strip Width','design','LED Fixtures',2,1,.5,2,'Scale the ribbon, bar and batten widths.',true),
 slider('strip-thickness','Strip Thickness','design','LED Fixtures',3,1,.5,2,'Physical housing depth of all three profiles.',true),
 slider('strip-length','Strip Length','design','LED Fixtures',4,1,.5,1.6,'Scale fixture lengths.',true),
 slider('spread','Spread','design','Chamber',1,1,.65,1.4,'Radial separation of fixtures.',true),
 slider('spatial-depth','Spatial Depth','design','Chamber',2,1,.5,1.5,'Separation of the near, middle and far banks.',true),
 slider('framework','Framework','design','Chamber',3,.65,0,1,'Fine panel seam framework opacity; zero hides it.',true),
 slider('panels','Panels','design','Chamber',4,.8,0,1,'Layered mechanical blades, surface lighting banks and enclosed tunnel; zero hides them.',true),
 slider('aperture','Aperture Opening','design','Chamber',5,.85,0,1,'Maximum louver and petal travel during camera approach. Distant platforms remain fully closed.',true),
 slider('movement','Movement','design','Animation',1,.65,0,1,'Tunnel travel and linkage movement; zero holds the current mechanical position.'),
 slider('animation-rate','Animation Rate','design','Animation',2,1,.25,2,'Shared-clock spatial and chase rate.'),
 slider('led-chase','LED Chase','design','Animation',3,.65,0,1,'Traveling segmented illumination.'),
 slider('segment-contrast','Segment Contrast','design','Animation',4,.65,0,1,'Depth of the moving LED dark intervals.',true),
 toggle('camera-motion','Camera Motion','design','Camera',1,true,'Authorize shared camera drift and music accents.'),
 slider('camera-amount','Camera Amount','design','Camera',2,.4,0,1,'Bound shared camera travel.'),
 slider('light-spill','Light Spill','effects','Lighting',1,.38,0,1,'Real shared light contribution on chamber surfaces.'),
 slider('beam-glow','Beam Glow','effects','Lighting',2,.28,0,1,'Soft local light volumes around the fixtures.'),
 slider('accent-amount','Accent Amount','effects','Lighting',3,.55,0,1,'Bounds kick, snare and drop light accents.'),
 slider('reflection','Reflection Strength','effects','Lighting',4,.16,0,1,'PBR metal environment response.'),
 slider('kaleidoscope','Kaleidoscope','effects','Optical',1,0,0,1,'Shared screen-space angular mirroring; zero preserves the source scene.'),
 {...slider('sectors','Sectors','effects','Optical',2,4,2,12,'Number of mirrored sectors.',true,1),type:'integer'},
 slider('bloom','Bloom','effects','Finish',1,.34,0,1,'HDR emission bloom.'),
 slider('atmosphere','Atmosphere','effects','Finish',2,.16,0,1,'Depth-aware shared volumetric haze.'),
 slider('finish','Cinematic Finish','effects','Finish',3,.45,0,1,'Contrast and vignette grade.'),
 ...Object.entries({background:'Background',structural:'Structure',primary:'Primary LEDs',secondary:'Secondary LEDs',accent:'Accent','atmosphere-tint':'Atmosphere Tint'}).map(([key,label],i):Cinema2ParameterManifest=>({...base(key,label,'palette','Colors',i+1,`Independent ${label.toLowerCase()} color.`),type:'color',defaultValue:OPTICAL_PALETTE[key as keyof typeof OPTICAL_PALETTE]})),
]
const moduleKeys=['auto-performance','bpm-sync','intensity','reactivity','motion-safety','pattern','pattern-change','trigger','strip-count','strip-width','strip-thickness','strip-length','spread','spatial-depth','framework','panels','aperture','movement','animation-rate','led-chase','segment-contrast','beam-glow','accent-amount','reflection','structural','primary','secondary','accent','atmosphere-tint']
const bindings=Object.fromEntries(moduleKeys.map(key=>[key,bind(key)]))
const continuous=(name:string,path:Cinema2ChoreographyContinuousSourcePath,capability:'audio.features'|'audio.bands'|'visual-director.significance',smoothingMs:number):Cinema2ChoreographyRuleManifest=>({id:cinema2StableId<Cinema2ChoreographyRuleId>(`optical-${name}-rule`),priority:12,strengthParameter:bind('reactivity'),source:{signal:'continuous',path,capability,clamp:[0,1],smoothingMs},conditions:[{kind:'not-silent'}],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>(`optical-${name}-read`),target:{kind:'module',ref:cinema2Ref(moduleId),property:name},operation:'replace',value:1}]})
const event=(name:'kick'|'snare'|'downbeat'|'drop'|'phrase'|'bar'|'section-change',attack:number,hold:number,release:number):Cinema2ChoreographyRuleManifest=>({id:cinema2StableId<Cinema2ChoreographyRuleId>(`optical-${name}-rule`),priority:30,strengthParameter:bind('reactivity'),source:{signal:name,capability:name==='drop'?'music.drop':name==='phrase'?'music.phrase':name==='downbeat'?'music.downbeat':name==='bar'?'music.bar':name==='section-change'?'music.section':'music.rhythm-events'},conditions:[{kind:'once-per-event'},...(name==='drop'?[]:[{kind:'not-silent' as const}])],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>(`optical-${name}-pulse`),target:{kind:'module',ref:cinema2Ref(moduleId),property:name==='section-change'?'section':name},operation:'envelope',composition:'replace',value:1,envelope:{attack,hold,release,unit:'seconds'},retrigger:'restart'}]})
// The shared camera runtime owns permission, safety, BPM, smoothing and the final matrices.
// Strength comes from the existing camera amount; no native camera or local musical detector.
const cameraBuild:Cinema2ChoreographyRuleManifest={id:cinema2StableId<Cinema2ChoreographyRuleId>('optical-camera-build'),priority:40,enabledParameter:bind('camera-motion'),strengthParameter:bind('camera-amount'),source:{signal:'continuous',path:'director.build',capability:'visual-director.significance',clamp:[0,1],smoothingMs:350},conditions:[{kind:'not-silent'}],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>('optical-camera-approach'),target:{kind:'camera',ref:cinema2Ref(camera),property:'transform.position'},operation:'add',value:[0,-.35,-1.15]}]}
const cameraDrop:Cinema2ChoreographyRuleManifest={id:cinema2StableId<Cinema2ChoreographyRuleId>('optical-camera-drop'),priority:110,enabledParameter:bind('camera-motion'),strengthParameter:bind('camera-amount'),source:{signal:'drop',capability:'music.drop'},conditions:[{kind:'once-per-event'}],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>('optical-camera-dolly'),target:{kind:'camera',ref:cinema2Ref(camera),property:'transform.position'},operation:'envelope',composition:'add',value:[0,.12,-.8],envelope:{attack:.35,hold:.35,release:2.1,unit:'seconds'},retrigger:'restart'},{id:cinema2StableId<Cinema2ChoreographyActionId>('optical-camera-lens'),target:{kind:'camera',ref:cinema2Ref(camera),property:'fovDegrees'},operation:'envelope',composition:'add',value:3,envelope:{attack:.35,hold:.35,release:2.1,unit:'seconds'},retrigger:'restart'}]}
const rules=[cameraBuild,cameraDrop,continuous('sub','audio.bands.sub','audio.bands',160),continuous('bass','audio.bands.bass','audio.bands',120),continuous('mid','audio.bands.mid','audio.bands',150),continuous('high','audio.bands.high','audio.bands',100),continuous('air','audio.bands.air','audio.bands',125),continuous('energy','audio.features.overallEnergy','audio.features',180),continuous('vocal','audio.features.vocalPresence','audio.features',220),continuous('build','director.build','visual-director.significance',200),continuous('impact','director.impact','visual-director.significance',150),event('kick',.03,.025,.24),event('snare',.02,.02,.18),event('downbeat',.055,.05,.38),event('phrase',.15,.1,.8),event('drop',.17,.1,1.23),event('bar',.08,.06,.4),event('section-change',.2,.2,1.1)]
const targetId=(name:string)=>cinema2StableId<Cinema2RenderTargetId>(`optical-${name}-target`)
const passId=(name:string)=>cinema2StableId<Cinema2RenderPassId>(`optical-${name}-pass`)
const slotId=(name:string)=>cinema2StableId<Cinema2RenderSlotId>(`optical-${name}`)
const viewportTarget=(name:string,depth=false)=>({id:targetId(name),descriptor:{size:{kind:'viewport' as const},colorFormat:'rgba16f' as const,fallbackColorFormat:'rgba8' as const,...(depth?{depthFormat:'depth24' as const}:{})},ownership:'transient' as const})
const effectPass=(name:string,after:string,withDepth:boolean,output:boolean)=>({id:passId(name),kind:'fullscreen' as const,dependsOn:[cinema2Ref(passId(after))],effect:cinema2Ref(effectId(name)),inputs:[{id:slotId(`${name}-color-input`),source:{pass:cinema2Ref(passId(after)),output:slotId(`${after}-color`)},attachment:'color' as const},...(withDepth?[{id:slotId(`${name}-depth-input`),source:{pass:cinema2Ref(passId('scene')),output:slotId('scene-depth')},attachment:'depth' as const}]:[])],...(output?{outputs:[{id:slotId(`${name}-color`),target:cinema2Ref(targetId(name)),attachment:'color' as const}]}:{})})
const manifest:Cinema2NativePresetManifest={
 schemaId:CINEMA2_NATIVE_PRESET_SCHEMA_ID,schemaVersion:CINEMA2_NATIVE_PRESET_SCHEMA_VERSION,id:CINEMA2_OPTICAL_PRESET_ID,revision:4,
 metadata:{name:'OPTICAL',author:'STAGELESS',category:'Architecture',description:'A deep mechanical optical tunnel of ten platforms: SHUTTER louvers, TORSION petals, a swivelling blade iris, a tumbling honeycomb, counter-spinning vault rings and interlocking jaws, with layered metal, addressable surface banks, structural lighting and eight musical programs.',tags:['reference','3d','procedural','led','optical','audio-reactive']},
 capabilities:[...(['render.webgl2','render.depth','scene.3d','camera.world','lighting'] as const).map(id=>({id,requirement:'required' as const,purpose:'Original world-space LED chamber and angular framework.'})),...(['render.hdr','audio.transport','audio.features','audio.bands','music.beat','music.rhythm-events','music.downbeat','music.bar','music.phrase','music.section','music.drop','visual-director.significance'] as const).map(id=>({id,requirement:'optional' as const,purpose:'Shared visual, musical and transport services.'}))],
 parameters,
 modules:[{id:moduleId,typeId:CINEMA2_OPTICAL_MODULE_TYPE_ID,version:1,config:{geometry:'original-led-chamber'},parameters:{...Object.fromEntries(Object.entries(bindings).map(([key,ref])=>[key,parameters.find(p=>p.id===ref.$ref)!.defaultValue!])),...Object.fromEntries(['sub','bass','mid','high','air','energy','vocal','build','impact','kick','snare','downbeat','phrase','drop','bar','section'].map(key=>[key,0]))},parameterBindings:bindings}],
 scene:{roots:[cinema2Ref(root)],nodes:[{id:root,kind:'group',coordinateSpace:'world'},{id:node,kind:'module',parent:cinema2Ref(root),module:cinema2Ref(moduleId)}]},
 layers:[{id:layer,label:'Optical chamber',source:cinema2Ref(root),role:'world',depthPolicy:'read-write',order:0}],
 cameras:[{id:camera,label:'Optical chamber perspective',projection:'perspective',fovDegrees:52,minAspect:16/9,near:.12,far:90,transform:{position:[.35,.2,9.6]},target:[0,0,-14],rig:{kind:'static'},motion:{idleMotion:true,tempo:{referenceBpm:120,weave:.08,bob:.05},drift:{position:.6,target:.05,rollDegrees:2,fovDegrees:.5,speed:.12,seed:918},fovRateLimitDegreesPerSecond:10},smoothingMs:160,controls:{motionEnabled:bind('camera-motion'),masterMotionAmount:bind('camera-amount'),motionAmount:bind('camera-amount'),motionSafety:bind('motion-safety'),tempoSync:bind('bpm-sync')},safety:{minPosition:[-1.2,-1.1,9],maxPosition:[1.5,1.2,12.6],maxPositionOffset:[.6,.5,.6],maxTargetOffset:[.4,.4,.4],minFovDegrees:48,maxFovDegrees:58}}],
 defaults:{camera:cinema2Ref(camera)},environment:{backgroundColor:OPTICAL_PALETTE.background,exposure:1,controls:{backgroundColor:bind('background')}},
 lighting:{lights:[
  {id:cinema2StableId<Cinema2LightId>('optical-fill'),type:'ambient',color:[.13,.25,.29,1],intensity:.23},
  ...[[-3,2,3],[3,-2,-6],[-2,-3,-17],[3,3,-29]].map((position,i)=>({id:cinema2StableId<Cinema2LightId>(`optical-bank-${i}`),type:'point' as const,color:[.04,.88,1,1] as const,intensity:.38,controls:{intensity:bind('light-spill'),color:bind(i%2?'secondary':'primary')},transform:{position:position as [number,number,number]},config:{range:12}})),
  {id:cinema2StableId<Cinema2LightId>('optical-volume'),type:'spot',color:[.03,.7,.85,1],intensity:.38,controls:{intensity:bind('light-spill'),color:bind('atmosphere-tint')},transform:{position:[-3,3,7]},targetNode:cinema2Ref(root),config:{range:24,coneAngleDegrees:55,penumbra:.8,scatter:true,threeShadow:true}},
 ]},
 effects:[{id:optical,typeId:CINEMA2_MODEL_OPTICAL_EFFECT_ID,version:1,enabled:true,order:1,scope:'output',parameters:{mix:0,symmetry:1,segments:4,mirror:1,zoom:1,rotation:0,spin:0,twist:0,twistSpeed:0,melt:0,aberration:0},parameterBindings:{mix:bind('kaleidoscope'),segments:bind('sectors')}},{id:atmosphere,typeId:CINEMA2_VOLUMETRIC_ATMOSPHERE_EFFECT_TYPE_ID,version:1,enabled:true,order:0,scope:'output',parameters:{mix:.16,density:.014,beamIntensity:.3,mistAmount:.10,mistHeight:1.2,mistFloor:-4,floorY:-4,floorReflection:0,anisotropy:.4,occlusion:.78,ambientHaze:.02,noiseScale:.4,noiseStrength:.3,drift:.045,maxDistance:40,reactivity:0},parameterBindings:{mix:bind('atmosphere')}},{id:bloom,typeId:CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID,version:1,enabled:true,order:1,scope:'output',parameters:{mix:1,threshold:1.05,knee:.3,intensity:.34,spread:.52,levels:4,clampMax:10},parameterBindings:{intensity:bind('bloom')}},{id:finish,typeId:CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID,version:1,enabled:true,order:2,scope:'output',parameters:{mix:.45,exposure:1,contrast:1.14,saturation:1.02,vignette:.15,grain:0,aberration:0},parameterBindings:{mix:bind('finish')}}],
 choreography:{tempoSyncParameter:bind('bpm-sync'),rules},
 render:{targets:[viewportTarget('scene',true),viewportTarget('atmosphere'),viewportTarget('optical'),viewportTarget('bloom')],passes:[{id:passId('scene'),kind:'scene',layers:[cinema2Ref(layer)],outputs:[{id:slotId('scene-color'),target:cinema2Ref(targetId('scene')),attachment:'color'},{id:slotId('scene-depth'),target:cinema2Ref(targetId('scene')),attachment:'depth'}]},effectPass('atmosphere','scene',true,true),effectPass('optical','atmosphere',false,true),effectPass('bloom','optical',false,true),effectPass('finish','bloom',false,false)],outputPass:cinema2Ref(passId('finish'))},output:{renderPass:cinema2Ref(passId('finish')),colorSpace:'srgb',alphaMode:'opaque'},
}
const mod=(key:string)=>cinema2AutoTargets.module(moduleId,key)
export const CINEMA2_OPTICAL_PRESET_MANIFEST=withCinema2MoodDrives(manifest,{idPrefix:'optical-auto',enabledParameter:id('auto-performance'),strengthParameter:id('reactivity'),patternControls:{patternChange:id('pattern-change'),trigger:id('trigger')},drives:[
 {id:'movement',target:mod('movement'),source:'mood.momentum',operation:'multiply',value:1.3},
 {id:'chase',target:mod('led-chase'),source:'mood.activity',operation:'multiply',value:1.25},
 {id:'glow',target:mod('beam-glow'),source:'mood.energy',operation:'multiply',value:1.35},
 {id:'accent',target:mod('accent-amount'),source:'mood.shock',operation:'multiply',value:1.3},
 {id:'bloom',target:cinema2AutoTargets.effect(bloom,'intensity'),source:'mood.peak',operation:'multiply',value:1.4},
 {id:'atmosphere',target:cinema2AutoTargets.effect(atmosphere,'mix'),source:'mood.tension',operation:'multiply',value:1.5},
]})
