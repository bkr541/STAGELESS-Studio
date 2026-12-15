import { CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath, type Cinema2ChoreographyRuleId, type Cinema2ChoreographyRuleManifest, type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2LayerId, type Cinema2ModuleId, type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId, type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId } from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID } from '../effects/Cinema2CinematicFinishEffect'
import { CINEMA2_BACKROOMS_MODULE_TYPE_ID, BACKROOMS_PALETTE, BACKROOMS_PATTERNS } from '../modules/backrooms/BackroomsDomain'
import { BACKROOMS_CAMERA } from '../modules/backrooms/BackroomsCamera'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'

export const CINEMA2_BACKROOMS_PRESET_ID=cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.backrooms')
const id=(name:string)=>cinema2StableId<Cinema2ParameterId>(`backrooms-${name}`)
const bind=(name:string)=>cinema2Ref(id(name))
const moduleId=cinema2StableId<Cinema2ModuleId>('backrooms-system')
const root=cinema2StableId<Cinema2SceneNodeId>('backrooms-root'), node=cinema2StableId<Cinema2SceneNodeId>('backrooms-environment')
const layer=cinema2StableId<Cinema2LayerId>('backrooms-world')
const effectId=(name:string)=>cinema2StableId<Cinema2EffectId>(`backrooms-${name}`)
const bloom=effectId('bloom'), finish=effectId('finish')
const base=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,description:string)=>({id:id(name),label,description,section:'Design' as const,designParentGroup:parent,group,order,exposure:'primary' as const,persistence:'preset' as const,reset:'authored-default' as const})
const slider=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:number,min:number,max:number,description:string,manual=false,step=.01):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'float',defaultValue,min,max,step,modulatable:!manual,choreographable:!manual})
const toggle=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:boolean,description:string):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'boolean',defaultValue})
const choice=(name:string,label:string,parent:Cinema2DesignParentGroup,group:string,order:number,defaultValue:string,options:readonly {value:string;label:string}[],description:string):Cinema2ParameterManifest=>({...base(name,label,parent,group,order,description),type:'enum',defaultValue,options})
const parameters:readonly Cinema2ParameterManifest[]=[
 CINEMA2_QUALITY_MODE_PARAMETER,
 toggle('auto-performance','Auto Performance','master-controls','Playback',1,false,'Use shared mood and musical pattern authority.'),
 toggle('bpm-sync','BPM Sync','master-controls','Playback',2,true,'Lock fixture programs to shared timing when Audio Dock Sync is on. Walking keeps a steady human pace.'),
 slider('intensity','Master Intensity','master-controls','Playback',3,.72,0,1,'Ceiling for the selective energy sources.'),
 slider('reactivity','Music Reactivity','master-controls','Playback',4,.75,0,1,'Strength of musical and mood contributions.',true),
 choice('pattern','Pattern','design','Pattern',1,'last-light',BACKROOMS_PATTERNS,'Select a native spatial and lighting program.'),
 toggle('pattern-change','Pattern Change','design','Pattern',2,false,'Advance only on a fresh shared musical event.'),
 {...choice('trigger','Trigger','design','Pattern',3,'bar4',CINEMA2_AFTERHOURS_TRIGGER_OPTIONS,'Shared event for advancing patterns.'),visibleWhen:[{kind:'parameter-equals',parameterId:id('pattern-change'),value:true}]},
 slider('animation-rate','Animation Rate','design','Lighting',1,1,.25,2,'Speed of fixture traversal and native programs.'),
 slider('coverage','Coverage','design','Lighting',2,.42,0,1,'Maximum fraction of local fixtures permitted to illuminate.'),
 slider('light-reach','Light Reach','design','Lighting',3,.55,0,1,'Finite distance of source-mounted pools; zero disables spill.'),
 toggle('camera-motion','Camera Motion','design','Camera',1,true,'Automatically walk through connected rooms and hallways; off holds the current POV.'),
 slider('camera-amount','Camera Amount','design','Camera',2,.5,0,1,'Overall walking and sway amount; zero holds the current POV.'),
 slider('walk-speed','Walking Speed','design','Camera',3,1,0,1.6,'Automatic walking pace; zero holds position without restarting the route.'),
 slider('head-bob','Head Movement','design','Camera',4,.2,0,1,'Subtle walking head movement; zero removes vertical bob.'),
 slider('light-spill','Light Spill','effects','Selective Lighting',1,.65,0,1,'Localized source-light contribution around the active fixtures.'),
 slider('bloom','Bloom','effects','Finish',1,.28,0,1,'Controlled localized bloom around fluorescent panels.'),
 slider('finish','Cinematic Finish','effects','Finish',3,.65,0,1,'Dark cinematic tone and vignette.'),
 ...Object.entries({background:'Background',primary:'Fluorescent',secondary:'Emergency',accent:'Cold Search'}).map(([key,label],i):Cinema2ParameterManifest=>({...base(key,label,'palette','Colors',i+1,`Independent ${label.toLowerCase()} color.`),type:'color',defaultValue:BACKROOMS_PALETTE[key as keyof typeof BACKROOMS_PALETTE]})),
]
const moduleKeys=['auto-performance','bpm-sync','intensity','reactivity','pattern','pattern-change','trigger','animation-rate','coverage','light-reach','light-spill','primary','secondary','accent','background']
const bindings=Object.fromEntries(moduleKeys.map(key=>[key,bind(key)]))
const continuous=(name:string,path:Cinema2ChoreographyContinuousSourcePath,capability:'audio.features'|'audio.bands'|'visual-director.significance',smoothingMs:number):Cinema2ChoreographyRuleManifest=>({id:cinema2StableId<Cinema2ChoreographyRuleId>(`backrooms-${name}-rule`),priority:12,strengthParameter:bind('reactivity'),source:{signal:'continuous',path,capability,clamp:[0,1],smoothingMs},conditions:[{kind:'not-silent'}],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>(`backrooms-${name}-read`),target:{kind:'module',ref:cinema2Ref(moduleId),property:name},operation:'replace',value:1}]})
const event=(name:'kick'|'snare'|'downbeat'|'drop'|'phrase'|'bar'|'section-change',attack:number,hold:number,release:number):Cinema2ChoreographyRuleManifest=>({id:cinema2StableId<Cinema2ChoreographyRuleId>(`backrooms-${name}-rule`),priority:30,strengthParameter:bind('reactivity'),source:{signal:name,capability:name==='drop'?'music.drop':name==='phrase'?'music.phrase':name==='downbeat'?'music.downbeat':name==='bar'?'music.bar':name==='section-change'?'music.section':'music.rhythm-events'},conditions:[{kind:'once-per-event'},...(name==='drop'?[]:[{kind:'not-silent' as const}])],actions:[{id:cinema2StableId<Cinema2ChoreographyActionId>(`backrooms-${name}-pulse`),target:{kind:'module',ref:cinema2Ref(moduleId),property:name==='section-change'?'section':name},operation:'envelope',composition:'replace',value:1,envelope:{attack,hold,release,unit:'seconds'},retrigger:'restart'}]})
const rules=[continuous('bass','audio.bands.bass','audio.bands',120),continuous('high','audio.bands.high','audio.bands',100),continuous('energy','audio.features.overallEnergy','audio.features',180),continuous('vocal','audio.features.vocalPresence','audio.features',220),continuous('build','director.build','visual-director.significance',200),continuous('impact','director.impact','visual-director.significance',150),event('kick',.03,.025,.24),event('snare',.02,.02,.18),event('downbeat',.055,.05,.38),event('phrase',.15,.1,.8),event('drop',.17,.1,1.23),event('bar',.08,.06,.4),event('section-change',.2,.2,1.1)]
const targetId=(name:string)=>cinema2StableId<Cinema2RenderTargetId>(`backrooms-${name}-target`)
const passId=(name:string)=>cinema2StableId<Cinema2RenderPassId>(`backrooms-${name}-pass`)
const slotId=(name:string)=>cinema2StableId<Cinema2RenderSlotId>(`backrooms-${name}`)
const viewportTarget=(name:string,depth=false)=>({id:targetId(name),descriptor:{size:{kind:'viewport' as const},colorFormat:'rgba16f' as const,fallbackColorFormat:'rgba8' as const,...(depth?{depthFormat:'depth24' as const}:{})},ownership:'transient' as const})
const effectPass=(name:string,after:string,withDepth:boolean,output:boolean)=>({id:passId(name),kind:'fullscreen' as const,dependsOn:[cinema2Ref(passId(after))],effect:cinema2Ref(effectId(name)),inputs:[{id:slotId(`${name}-color-input`),source:{pass:cinema2Ref(passId(after)),output:slotId(`${after}-color`)},attachment:'color' as const},...(withDepth?[{id:slotId(`${name}-depth-input`),source:{pass:cinema2Ref(passId('scene')),output:slotId('scene-depth')},attachment:'depth' as const}]:[])],...(output?{outputs:[{id:slotId(`${name}-color`),target:cinema2Ref(targetId(name)),attachment:'color' as const}]}:{})})
const manifest:Cinema2NativePresetManifest={
 schemaId:CINEMA2_NATIVE_PRESET_SCHEMA_ID,schemaVersion:CINEMA2_NATIVE_PRESET_SCHEMA_VERSION,id:CINEMA2_BACKROOMS_PRESET_ID,revision:1,
 metadata:{name:'BACKROOMS',author:'STAGELESS',category:'Architecture',description:'A dark abandoned maze with source-mounted fluorescent chases, emergency accents and cold search pools driven by shared Audio Intelligence.',tags:['3d','environment','horror','selective-lighting','audio-reactive']},
 capabilities:[...(['render.webgl2','render.depth','scene.3d','camera.world','lighting'] as const).map(id=>({id,requirement:'required' as const,purpose:'Original Backrooms environment and selective fixture lighting.'})),...(['render.hdr','audio.transport','audio.features','audio.bands','music.beat','music.rhythm-events','music.downbeat','music.bar','music.phrase','music.section','music.drop','visual-director.significance'] as const).map(id=>({id,requirement:'optional' as const,purpose:'Shared visual, musical and transport services.'}))],
 parameters,
 modules:[{id:moduleId,typeId:CINEMA2_BACKROOMS_MODULE_TYPE_ID,version:1,config:{asset:'backrooms'},parameters:{...Object.fromEntries(Object.entries(bindings).map(([key,ref])=>[key,parameters.find(p=>p.id===ref.$ref)!.defaultValue!])),...Object.fromEntries(['bass','high','energy','vocal','build','impact','kick','snare','downbeat','phrase','drop','bar','section'].map(key=>[key,0]))},parameterBindings:bindings}],
 scene:{roots:[cinema2Ref(root)],nodes:[{id:root,kind:'group',coordinateSpace:'world'},{id:node,kind:'module',parent:cinema2Ref(root),module:cinema2Ref(moduleId)}]},
 layers:[{id:layer,label:'Backrooms maze',source:cinema2Ref(root),role:'world',depthPolicy:'read-write',order:0}],
 cameras:[BACKROOMS_CAMERA],
 defaults:{camera:cinema2Ref(BACKROOMS_CAMERA.id)},environment:{backgroundColor:BACKROOMS_PALETTE.background,exposure:1,controls:{backgroundColor:bind('background')}},
 lighting:{lights:[]},
 effects:[{id:bloom,typeId:CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID,version:1,enabled:true,order:1,scope:'output',parameters:{mix:1,threshold:1.05,knee:.22,intensity:.28,spread:.35,levels:4,clampMax:6},parameterBindings:{intensity:bind('bloom')}},{id:finish,typeId:CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID,version:1,enabled:true,order:2,scope:'output',parameters:{mix:.65,exposure:1,contrast:1.18,saturation:.88,vignette:.32,grain:.008,aberration:0},parameterBindings:{mix:bind('finish')}}],
 choreography:{tempoSyncParameter:bind('bpm-sync'),rules},
 render:{targets:[viewportTarget('scene',true),viewportTarget('bloom')],passes:[{id:passId('scene'),kind:'scene',layers:[cinema2Ref(layer)],outputs:[{id:slotId('scene-color'),target:cinema2Ref(targetId('scene')),attachment:'color'},{id:slotId('scene-depth'),target:cinema2Ref(targetId('scene')),attachment:'depth'}]},effectPass('bloom','scene',false,true),effectPass('finish','bloom',false,false)],outputPass:cinema2Ref(passId('finish'))},output:{renderPass:cinema2Ref(passId('finish')),colorSpace:'srgb',alphaMode:'opaque'},
}
const mod=(key:string)=>cinema2AutoTargets.module(moduleId,key)
export const CINEMA2_BACKROOMS_PRESET_MANIFEST=withCinema2MoodDrives(manifest,{idPrefix:'backrooms-auto',enabledParameter:id('auto-performance'),strengthParameter:id('reactivity'),patternControls:{patternChange:id('pattern-change'),trigger:id('trigger')},drives:[
 {id:'rate',target:mod('animation-rate'),source:'mood.momentum',operation:'multiply',value:1.35},
 {id:'coverage',target:mod('coverage'),source:'mood.activity',operation:'multiply',value:1.45},
 {id:'reach',target:mod('light-reach'),source:'mood.tension',operation:'multiply',value:1.2},
 {id:'spill',target:mod('light-spill'),source:'mood.shock',operation:'multiply',value:1.3},
 {id:'bloom',target:cinema2AutoTargets.effect(bloom,'intensity'),source:'mood.peak',operation:'multiply',value:1.4},
]})
