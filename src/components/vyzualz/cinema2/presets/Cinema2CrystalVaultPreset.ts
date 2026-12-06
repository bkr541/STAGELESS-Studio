import { CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId, type Cinema2CameraId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath, type Cinema2ChoreographyRuleId, type Cinema2ChoreographyRuleManifest, type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2LayerId, type Cinema2LightId, type Cinema2ModuleId, type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId, type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId } from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID } from '../effects/Cinema2CinematicFinishEffect'
import { CINEMA2_REFLECTIVE_FLOOR_EFFECT_TYPE_ID } from '../effects/Cinema2ReflectiveFloorEffect'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'
import { CINEMA2_CRYSTAL_VAULT_MODULE_TYPE_ID, CRYSTAL_VAULT_PALETTE, CRYSTAL_VAULT_PATTERNS } from '../modules/crystalVault/CrystalVaultDomain'


export const CINEMA2_CRYSTAL_VAULT_PRESET_ID=cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.crystal-vault')
const id=(name:string)=>cinema2StableId<Cinema2ParameterId>(`crystal-vault-${name}`)
const bind=(name:string)=>cinema2Ref(id(name))
const moduleId=cinema2StableId<Cinema2ModuleId>('crystal-vault-stage')
const root=cinema2StableId<Cinema2SceneNodeId>('crystal-vault-root'), node=cinema2StableId<Cinema2SceneNodeId>('crystal-vault-world')
const layer=cinema2StableId<Cinema2LayerId>('crystal-vault-layer'), camera=cinema2StableId<Cinema2CameraId>('crystal-vault-camera')
const effectId=(name:string)=>cinema2StableId<Cinema2EffectId>(`crystal-vault-${name}`)
const bloom=effectId('bloom'), atmosphere=effectId('atmosphere'), finish=effectId('finish')
const base=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,description:string)=>({id:id(name),label,description,section:'Design' as const,designParentGroup:parent,group,order,exposure:'primary' as const,persistence:'preset' as const,reset:'authored-default' as const})
const slider=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:number,min:number,max:number,description:string,manual=false,step=.01):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'float',defaultValue,min,max,step,modulatable:!manual,choreographable:!manual})
const toggle=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:boolean,description:string):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'boolean',defaultValue})
const choice=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:string,options:readonly {value:string;label:string}[],description:string):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'enum',defaultValue,options})
const parameters:readonly Cinema2ParameterManifest[]=[
 CINEMA2_QUALITY_MODE_PARAMETER,
 toggle('auto-performance','Auto Performance','master-controls','Playback',1,false,'Use the shared Mood Conductor for temporary visual performance.'),
 toggle('bpm-sync','BPM Sync','master-controls','Playback',2,true,'Synchronize mineral and circuit evolution to the shared Music Synchronizer.'),
 slider('intensity','Master Intensity','master-controls','Playback',3,.8,0,1,'Overall scene illumination. Zero blacks out the scene.'),
 slider('reactivity','Music Reactivity','master-controls','Playback',4,.75,0,1,'Amount of shared musical modulation.',true),
 choice('motion-safety','Motion Safety','master-controls','Playback',5,'full',[{value:'full',label:'Full Motion'},{value:'reduced',label:'Reduced Motion'},{value:'lockoff',label:'Lock Off'}],'Reduced slows movement; Lock Off holds the mineral pose.'),
 choice('pattern','Pattern','design','Pattern',1,'containment',CRYSTAL_VAULT_PATTERNS,'Six distinct mineral and containment-light performances.'),
 toggle('pattern-change','Pattern Change','design','Pattern',2,false,'Change programs on fresh shared musical events.'),
 {...choice('trigger','Trigger','design','Pattern',3,'bar4',CINEMA2_AFTERHOURS_TRIGGER_OPTIONS,'Event used to advance patterns.'),visibleWhen:[{kind:'parameter-equals',parameterId:id('pattern-change'),value:true}]},
 toggle('camera-motion','Camera Motion','design','Camera',1,true,'Enable restrained frontal camera sway; off holds the authored view.'),
 slider('camera-amount','Camera Amount','design','Camera',2,.45,0,1,'Scale the shared camera sway without going behind the vault.'),
 slider('crystal-scale','Crystal Scale','design','Mineral',1,1,.7,1.2,'Scale the suspended mineral around its center.',true),
 slider('levitation','Levitation','design','Mineral',2,.12,0,.25,'Vertical travel inside the containment opening.'),
 slider('movement','Movement','design','Motion',1,.45,0,1,'Bounded mineral motion; zero holds the pose.'),
 slider('speed','Speed','design','Motion',2,.65,0,2,'Rate of crystal and circuit motion on the shared musical clock.'),
 slider('key-light','Key Light','design','Lighting',1,1,0,2,'Physical light on the mineral and architecture.'),
 slider('core-glow','Core Glow','effects','Emission',1,.8,0,2,'Emerald tip emission; zero removes the emission without hiding geometry.'),
 slider('vault-glow','Vault Glow','effects','Emission',2,.9,0,2,'Emission of the independently addressed frame insets.'),
 slider('haze','Depth Haze','effects','Atmosphere',1,.035,0,.1,'Physical distance fog around the containment vault.'),
 slider('reflection','Floor Reflection','effects','Surfaces',1,.35,0,1,'Shared depth-based reflection on the polished ground.'),
 slider('bloom','Bloom','effects','Finish',1,.2,0,1,'Restrained highlight spread.'),
 slider('finish','Cinematic Finish','effects','Finish',2,.35,0,1,'Final contrast and vignette.'),
 ...Object.entries({background:'Background',primary:'Crystal',secondary:'Vault',accent:'Rim'}).map(([key,label],i):Cinema2ParameterManifest=>({...base(key,label,'palette','Colors',i+1,`Independent ${label.toLowerCase()} color.`),type:'color',defaultValue:CRYSTAL_VAULT_PALETTE[key as keyof typeof CRYSTAL_VAULT_PALETTE]})),
]
const moduleKeys=parameters.filter(p=>p.id!==CINEMA2_QUALITY_MODE_PARAMETER.id&&!['reflection','bloom','finish','camera-motion','camera-amount'].some(k=>p.id===id(k))).map(p=>String(p.id).replace('crystal-vault-',''))
const bindings=Object.fromEntries(moduleKeys.map(key=>[key,bind(key)]))
const continuous=(name:string,path:Cinema2ChoreographyContinuousSourcePath,capability:'audio.features'|'audio.bands'|'visual-director.significance',smoothingMs:number):Cinema2ChoreographyRuleManifest=>({id:cinema2StableId<Cinema2ChoreographyRuleId>(`crystal-vault-${name}-rule`),priority:12,strengthParameter:bind('reactivity'),source:{signal:'continuous',path,capability,clamp:[0,1],smoothingMs},conditions:[{kind:'not-silent'}],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>(`crystal-vault-${name}-read`),target:{kind:'module',ref:cinema2Ref(moduleId),property:name},operation:'replace',value:1}]})
const event=(name:'kick'|'snare'|'downbeat'|'drop'|'phrase',attack:number,hold:number,release:number):Cinema2ChoreographyRuleManifest=>({id:cinema2StableId<Cinema2ChoreographyRuleId>(`crystal-vault-${name}-rule`),priority:30,strengthParameter:bind('reactivity'),source:{signal:name,capability:name==='drop'?'music.drop':name==='phrase'?'music.phrase':name==='downbeat'?'music.downbeat':'music.rhythm-events'},conditions:[{kind:'once-per-event'},...(name==='drop'?[]:[{kind:'not-silent' as const}])],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>(`crystal-vault-${name}-pulse`),target:{kind:'module',ref:cinema2Ref(moduleId),property:name},operation:'envelope',composition:'replace',value:1,envelope:{attack,hold,release,unit:'seconds'},retrigger:'restart'}]})
const rules=[continuous('sub','audio.bands.sub','audio.bands',160),continuous('bass','audio.bands.bass','audio.bands',120),continuous('mid','audio.bands.mid','audio.bands',150),continuous('high','audio.bands.high','audio.bands',100),continuous('air','audio.bands.air','audio.bands',125),continuous('energy','audio.features.overallEnergy','audio.features',180),continuous('vocal','audio.features.vocalPresence','audio.features',220),continuous('build','director.build','visual-director.significance',200),continuous('impact','director.impact','visual-director.significance',150),event('kick',.03,.025,.24),event('snare',.02,.02,.18),event('downbeat',.055,.05,.38),event('phrase',.15,.1,.8),event('drop',.17,.1,1.23)]
const targetId=(name:string)=>cinema2StableId<Cinema2RenderTargetId>(`crystal-vault-${name}-target`)
const passId=(name:string)=>cinema2StableId<Cinema2RenderPassId>(`crystal-vault-${name}-pass`)
const slotId=(name:string)=>cinema2StableId<Cinema2RenderSlotId>(`crystal-vault-${name}`)
const viewportTarget=(name:string,depth=false)=>({id:targetId(name),descriptor:{size:{kind:'viewport' as const},colorFormat:'rgba16f' as const,fallbackColorFormat:'rgba8' as const,...(depth?{depthFormat:'depth24' as const}:{})},ownership:'transient' as const})
const effectPass=(name:string,after:string,withDepth:boolean,output:boolean)=>({id:passId(name),kind:'fullscreen' as const,dependsOn:[cinema2Ref(passId(after))],effect:cinema2Ref(effectId(name)),inputs:[{id:slotId(`${name}-color-input`),source:{pass:cinema2Ref(passId(after)),output:slotId(`${after}-color`)},attachment:'color' as const},...(withDepth?[{id:slotId(`${name}-depth-input`),source:{pass:cinema2Ref(passId('scene')),output:slotId('scene-depth')},attachment:'depth' as const}]:[])],...(output?{outputs:[{id:slotId(`${name}-color`),target:cinema2Ref(targetId(name)),attachment:'color' as const}]}:{})})
const manifest:Cinema2NativePresetManifest={
 schemaId:CINEMA2_NATIVE_PRESET_SCHEMA_ID,schemaVersion:CINEMA2_NATIVE_PRESET_SCHEMA_VERSION,id:CINEMA2_CRYSTAL_VAULT_PRESET_ID,revision:1,
 metadata:{name:'CRYSTAL VAULT',author:'STAGELESS',category:'Environment',description:'An original suspended emerald mineral inside a dark industrial containment vault, with six native musical performances.',tags:['reference','3d','environment','crystal','audio-reactive']},
 capabilities:[...(['render.webgl2','render.depth','scene.3d','camera.world','lighting'] as const).map(id=>({id,requirement:'required' as const,purpose:'Native mineral geometry and a shared world-space camera/render pipeline.'})),...(['render.hdr','audio.transport','audio.features','audio.bands','music.beat','music.rhythm-events','music.downbeat','music.bar','music.phrase','music.section','music.drop','visual-director.significance'] as const).map(id=>({id,requirement:'optional' as const,purpose:'Shared visual, musical and transport services.'}))],
 parameters,
 modules:[{id:moduleId,typeId:CINEMA2_CRYSTAL_VAULT_MODULE_TYPE_ID,version:1,config:{},parameters:{...Object.fromEntries(Object.entries(bindings).map(([key,ref])=>[key,parameters.find(p=>p.id===ref.$ref)!.defaultValue!])),...Object.fromEntries(['sub','bass','mid','high','air','energy','vocal','build','impact','kick','snare','downbeat','phrase','drop'].map(key=>[key,0]))},parameterBindings:bindings}],
 scene:{roots:[cinema2Ref(root)],nodes:[{id:root,kind:'group',coordinateSpace:'world'},{id:node,kind:'module',parent:cinema2Ref(root),module:cinema2Ref(moduleId)}]},
 layers:[{id:layer,label:'Crystal vault',source:cinema2Ref(root),role:'world',depthPolicy:'read-write',order:0}],
 cameras:[{id:camera,label:'Crystal vault frontal view',projection:'perspective',fovDegrees:34,minAspect:16/9,near:.1,far:100,transform:{position:[0,.65,7.4]},target:[0,1.7,0],rig:{kind:'static'},motion:{idleMotion:true,tempo:{referenceBpm:120},drift:{amplitude:[.14,.035,.1],frequency:[.045,.035,.03]}},smoothingMs:0,controls:{motionEnabled:bind('camera-motion'),motionAmount:bind('camera-amount'),masterMotionAmount:bind('camera-amount'),motionSafety:bind('motion-safety'),tempoSync:bind('bpm-sync')},safety:{minPosition:[-.3,.4,7.1],maxPosition:[.3,.9,7.7],maxTargetOffset:[0,0,0],minFovDegrees:33.9,maxFovDegrees:34.1}}],
 defaults:{camera:cinema2Ref(camera)},environment:{backgroundColor:CRYSTAL_VAULT_PALETTE.background,exposure:1,controls:{backgroundColor:bind('background')}},
 effects:[{id:atmosphere,typeId:CINEMA2_REFLECTIVE_FLOOR_EFFECT_TYPE_ID,version:1,enabled:true,order:0,scope:'output',parameters:{mix:.35,floorY:-.02,baseColor:[0,0,0,1],skyColor:[0,0,0,1],albedo:0,poolIntensity:0,reflectivity:.45,roughness:.2,samplingStability:1,grit:0},parameterBindings:{mix:bind('reflection')}},{id:bloom,typeId:CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID,version:1,enabled:true,order:1,scope:'output',parameters:{mix:1,threshold:.8,knee:.3,intensity:.2,spread:.4,levels:4,clampMax:8},parameterBindings:{intensity:bind('bloom')}},{id:finish,typeId:CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID,version:1,enabled:true,order:2,scope:'output',parameters:{mix:.35,exposure:1,contrast:1.1,saturation:1.02,vignette:.16,grain:0,aberration:0},parameterBindings:{mix:bind('finish')}}],
 choreography:{tempoSyncParameter:bind('bpm-sync'),rules},
 render:{targets:[viewportTarget('scene',true),viewportTarget('atmosphere'),viewportTarget('bloom')],passes:[{id:passId('scene'),kind:'scene',layers:[cinema2Ref(layer)],outputs:[{id:slotId('scene-color'),target:cinema2Ref(targetId('scene')),attachment:'color'},{id:slotId('scene-depth'),target:cinema2Ref(targetId('scene')),attachment:'depth'}]},effectPass('atmosphere','scene',true,true),effectPass('bloom','atmosphere',false,true),effectPass('finish','bloom',false,false)],outputPass:cinema2Ref(passId('finish'))},output:{renderPass:cinema2Ref(passId('finish')),colorSpace:'srgb',alphaMode:'opaque'},
}
const mod=(key:string)=>cinema2AutoTargets.module(moduleId,key)
export const CINEMA2_CRYSTAL_VAULT_PRESET_MANIFEST=withCinema2MoodDrives(manifest,{idPrefix:'crystal-vault-auto',enabledParameter:id('auto-performance'),strengthParameter:id('reactivity'),patternControls:{patternChange:id('pattern-change'),trigger:id('trigger')},drives:[
 {id:'speed',target:mod('speed'),source:'mood.momentum',operation:'multiply',value:1.3},
 {id:'motion',target:mod('movement'),source:'mood.energy',operation:'multiply',value:1.2},
 {id:'levitation',target:mod('levitation'),source:'mood.build',operation:'multiply',value:1.2},
 {id:'core',target:mod('core-glow'),source:'mood.energy',operation:'multiply',value:1.4},
 {id:'vault',target:mod('vault-glow'),source:'mood.tension',operation:'multiply',value:1.3},
 {id:'key',target:mod('key-light'),source:'mood.brightness',operation:'multiply',value:1.15},
 {id:'fog',target:mod('haze'),source:'mood.tension',operation:'multiply',value:1.4},
 {id:'bloom',target:cinema2AutoTargets.effect(bloom,'intensity'),source:'mood.peak',operation:'multiply',value:1.25},
 {id:'reflection',target:cinema2AutoTargets.effect(atmosphere,'mix'),source:'mood.calm',operation:'multiply',value:1.2},
 {id:'finish',target:cinema2AutoTargets.effect(finish,'mix'),source:'mood.calm',operation:'multiply',value:.8},
 {id:'silence',target:mod('intensity'),source:'mood.silence',operation:'multiply',value:.04},
]})
