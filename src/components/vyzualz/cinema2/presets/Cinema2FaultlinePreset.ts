import { cinema2NamespacedId, cinema2StableId, cinema2Ref, type Cinema2NativePresetManifest, type Cinema2EffectManifest, type Cinema2PresetId, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2ChoreographyRuleManifest, type Cinema2ChoreographyRuleId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath } from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_LIVEWIRE_PRESET_MANIFEST } from './Cinema2LivewirePreset'
import { CINEMA2_FAULTLINE_MODULE_TYPE_ID } from '../modules/Cinema2FaultlineNativeModule'
import { FAULTLINE_PATTERNS } from '../modules/faultline/Cinema2FaultlinePerformance'
import { FAULTLINE_LAYOUT_OPTIONS } from '../modules/faultline/Cinema2FaultlineTypography'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
export const CINEMA2_FAULTLINE_PRESET_ID=cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.faultline')
const id=(name:string)=>cinema2StableId<Cinema2ParameterId>(`faultline-${name}`)
const ref=(name:string)=>cinema2Ref(id(name))
// Reuse LIVEWIRE's proven native camera, grounded reflective stage graph and HDR finish.
const template=JSON.parse(JSON.stringify(CINEMA2_LIVEWIRE_PRESET_MANIFEST).replaceAll('livewire','faultline').replaceAll('LIVEWIRE','FAULTLINE')) as Cinema2NativePresetManifest
const module=template.modules![0]!
const base=(name:string,label:string,parent:'master-controls'|'design'|'effects'|'palette',order:number,description:string):Cinema2ParameterManifest=>({id:id(name),label,type:'float',defaultValue:0,section:'Design',designParentGroup:parent,group:parent==='design'?'Fracture System':parent==='effects'?'Effects':parent==='palette'?'Color':'Playback',order,description,exposure:'primary',persistence:'preset',reset:'authored-default',modulatable:true,choreographable:true})
const slider=(name:string,label:string,parent:'master-controls'|'design'|'effects',order:number,defaultValue:number,description:string,min=0,max=1):Cinema2ParameterManifest=>({...base(name,label,parent,order,description),defaultValue,min,max,step:.01})
const toggle=(name:string,label:string,parent:'master-controls'|'design',order:number,defaultValue:boolean,description:string):Cinema2ParameterManifest=>({...base(name,label,parent,order,description),type:'boolean',defaultValue,modulatable:false,choreographable:false})
const choice=(name:string,label:string,parent:'master-controls'|'design',order:number,defaultValue:string,options:readonly {value:string;label:string}[],description:string):Cinema2ParameterManifest=>({...base(name,label,parent,order,description),type:'enum',defaultValue,options,modulatable:false,choreographable:false})
const parameters: Cinema2ParameterManifest[]=[
  CINEMA2_QUALITY_MODE_PARAMETER,
  toggle('auto-performance','Auto Performance','master-controls',0,false,'Authorize the shared mood policy and cinematic section shots. Follows System Settings on activation.'),
  toggle('bpm-sync','BPM Sync','master-controls',1,true,'Follow the shared musical clock; off uses its 120 BPM reference.'),
  slider('master-intensity','Master Intensity','master-controls',2,.75,'Bound crack emission and stage output.'),
  slider('reactivity','Music Reactivity','master-controls',3,.7,'Gain of all musical pressure, event and seam lanes. Zero suppresses them.'),
  {...template.parameters!.find(p=>p.id===id('motion-safety'))!,designParentGroup:'master-controls',group:'Playback',order:4},
  slider('motion','Motion Amount','master-controls',5,.75,'Fracture-front travel and transient motion; zero holds the phase.'),
  toggle('flash-accents','Flash Accents','master-controls',6,true,'Permit bounded localized kick and drop highlights.'),
  {...base('text','Text','design',0,'Editable fractured typography, up to 64 Unicode characters. Unsupported glyphs use ?.'),type:'string',defaultValue:'FAULTLINE',metadata:{sourceInput:'text'},modulatable:false,choreographable:false},
  {...choice('font','Font','design',1,'anton',[{value:'anton',label:'Anton'},{value:'stageless',label:'STAGELESS'}],'Select supported bundled font contours.'),metadata:{sourceInput:'font'}},
  {...choice('pattern','Pattern','design',0,'rupture',FAULTLINE_PATTERNS,'Authored fracture route. Manual selection establishes the base immediately.'),group:'Pattern'},
  {...toggle('pattern-change','Pattern Change','design',1,false,'Advance on fresh shared musical events, independently of Music Reactivity.'),group:'Pattern'},
  {...choice('trigger','Trigger','design',2,'bar4',CINEMA2_AFTERHOURS_TRIGGER_OPTIONS,'Shared event that advances the base pattern.'),group:'Pattern',visibleWhen:[{kind:'parameter-equals',parameterId:id('pattern-change'),value:true}]},
  {...toggle('camera-motion','Camera Motion','design',3,true,'Authorize shared camera drift and section shots.'),group:'Camera'},
  {...slider('camera-amount','Camera Amount','design',4,.32,'Scale all camera travel; zero restores the fitted authored view.'),group:'Camera',modulatable:false,choreographable:false},
  {...choice('layout','Layout','design',5,'unified',FAULTLINE_LAYOUT_OPTIONS,'Grounded multiword composition; desktop editing only.'),group:'Typography',metadata:{faultlineMultipleWords:true,faultlineDesktopLayout:true}},
  {...slider('tracking','Letter Spacing','design',6,.025,'Additional advance between glyphs.',-.15,.5),step:.005,group:'Typography',modulatable:false,choreographable:false},
  {...slider('word-spacing','Word Spacing','design',7,.84,'Whitespace advance and separation of grounded word groups.',.55,1.2),group:'Typography',modulatable:false,choreographable:false},
  {...slider('glyph-scale','Letter Scale','design',8,1.15,'Glyph scale before bounds-based fit.',.35,1.5),group:'Typography',modulatable:false,choreographable:false},
  slider('animation-rate','Animation Rate','design',9,.5,'Bounded beat-relative fracture-cycle speed.'),
  {...slider('extrusion-depth','Extrusion Depth','design',10,.65,'Rebuild closed fracture thickness: 0.08–0.73 glyph units.'),modulatable:false,choreographable:false,metadata:{rebuildGeometry:true}},
  {...slider('fragment-count','Fragment Count','design',11,7,'Seeded coarse cells per glyph, bounded by Quality.',3,14),type:'integer',step:1,modulatable:false,choreographable:false,metadata:{rebuildGeometry:true}},
  ...([
    ['seam-width','Seam Width',.04,'Centroid separation at rest. Zero closes all intact seams.'],
    ['fracture-spread','Fracture Spread',.60,'Maximum coarse-cell travel near the original glyph.'],
    ['fragment-rotation','Fragment Rotation',.22,'Bounded angular deviation of real fragments.'],
    ['reconstruction-rate','Reconstruction Rate',.48,'Critically damped return rate: 4–22 per second.'],
    ['fault-direction','Fault Direction',.5,'Orientation of the coherent word-level fault wave.'],
    ['debris','Debris Amount',.15,'Fixed pool of secondary seam chips. Zero removes chips.'],
  ] as const).map(([name,label,value,description],i)=>slider(name,label,'design',12+i,value,description)),
  ...([
    ['bloom','Bloom',.20,'Shared HDR bloom of fracture highlights.'],['atmosphere','Atmosphere',.24,'Native scene depth fog; zero removes contribution.'],
    ['reflection','Reflection Strength',.12,'Shared reflective floor and environment reflection.'],['shadow','Shadow Strength',.68,'Contrast of projected geometric glyph contact shadows.'],
    ['light-spill','Light Spill',.42,'Local crack illumination of nearby fragments.'],['finish','Cinematic Finish',.32,'Shared tonal finishing pass.'],
    ['emission','Crack Emission',.38,'Localized emission on internal fracture walls.'],
    ['shockwave','Shockwave Strength',.55,'Ground-traveling response along aligned slab fissures.'],
    ['dust','Dust Amount',.20,'Fixed seam-anchored dust pool. Zero removes dust.'],
    ['interior-contrast','Interior Contrast',.75,'Exposed interior albedo and roughness contrast.'],
  ] as const).map(([name,label,value,description],i)=>slider(name,label,'effects',i,value,description)),
  ...([
    ['background','Background','#080D15'],['structural','Structural','#22262E'],['primary','Primary Energy','#6DE4FF'],['secondary','Secondary Energy','#436AFF'],['accent','Accent','#D7F4FF'],
  ] as const).map(([name,label,hex],i):Cinema2ParameterManifest=>({...base(name,label,'palette',i,`Independent ${label.toLowerCase()} color.`),type:'color',defaultValue:[parseInt(hex.slice(1,3),16)/255,parseInt(hex.slice(3,5),16)/255,parseInt(hex.slice(5,7),16)/255,1],modulatable:false,choreographable:false})),
]
const bindings:Record<string,ReturnType<typeof ref>>={}
const names=['auto-performance','bpm-sync','master-intensity','reactivity','motion-safety','motion','flash-accents','text','font','pattern','pattern-change','trigger','layout','tracking','word-spacing','glyph-scale','animation-rate','extrusion-depth','fragment-count','seam-width','fracture-spread','fragment-rotation','reconstruction-rate','fault-direction','debris','atmosphere','reflection','shadow','light-spill','emission','shockwave','dust','interior-contrast','background','structural','primary','secondary','accent']
for(const name of names)bindings[name.replace(/-([a-z])/g,(_,c:string)=>c.toUpperCase())]=ref(name)
const moduleTarget=(property:string)=>({kind:'module' as const,ref:cinema2Ref(module.id),property})
const ruleId=(n:string)=>cinema2StableId<Cinema2ChoreographyRuleId>(`faultline-${n}`)
const actionId=(n:string)=>cinema2StableId<Cinema2ChoreographyActionId>(`faultline-${n}`)
function continuous(property:string,path:Cinema2ChoreographyContinuousSourcePath,capability:'audio.features'|'audio.bands'|'visual-director.significance'):Cinema2ChoreographyRuleManifest {
  return {id:ruleId(property),priority:30,source:{signal:'continuous',path,capability,smoothingMs:140,clamp:[0,1]},conditions:[{kind:'not-silent'}],actions:[{id:actionId(property),target:moduleTarget(property),operation:'replace'}]}
}
function accent(signal:'kick'|'snare'|'drop',property:string,hold:number,release:number):Cinema2ChoreographyRuleManifest {
  return {id:ruleId(signal),priority:40,source:{signal,capability:signal==='drop'?'music.drop':'music.rhythm-events'},conditions:[{kind:'once-per-event'},{kind:'not-silent'}],actions:[{id:actionId(signal),target:moduleTarget(property),operation:'envelope',value:1,envelope:{attack:.025,hold,release,unit:'seconds'},retrigger:'restart'}]}
}
const manifest:Cinema2NativePresetManifest={
  ...template,id:CINEMA2_FAULTLINE_PRESET_ID,revision:3,
  metadata:{name:'FAULTLINE',description:'Monumental graphite typography in a tectonic architectural divide, physically rupturing and reconstructing along coherent seismic faults.',tags:['3d','typography','fracture','seismic']},
  parameters,
  modules:[{...module,typeId:CINEMA2_FAULTLINE_MODULE_TYPE_ID,parameters:{...Object.fromEntries(Object.entries(bindings).map(([key,binding])=>[key,parameters.find(p=>p.id===binding.$ref)!.defaultValue!])),text:'FAULTLINE',font:'anton',pattern:'rupture',energy:0,sub:0,mid:0,high:0,kick:0,snare:0,build:0,drop:0},parameterBindings:bindings}],
  environment:{...template.environment,backgroundColor:[8/255,13/255,21/255,1]},
  cameras:template.cameras!.map(camera=>({...camera,fovDegrees:34,minAspect:undefined,transform:{position:[.42,.85,6.6]},target:[0,-.4,0],safety:{...camera.safety,minPosition:[-2.5,-.4,4.8],maxPosition:[2.5,6.2,8.8]},motion:{...camera.motion,drift:{position:.07,target:0,rollDegrees:0,fovDegrees:0,speed:.07,seed:718}}})),
  lighting:{...template.lighting,lights:template.lighting!.lights.map(light=>({...light,
    color:light.type==='ambient'?[.8,.83,.88,1]:light.id==='faultline-key'?[.94,.97,1,1]:[.82,.91,1,1],
    intensity:light.type==='ambient'?.10:light.id==='faultline-key'?2.1:1.5,
    ...(light.type==='ambient'?{}:{transform:{position:light.id==='faultline-key'?[-2.2,3.8,5.5]:[3.8,2.6,4.5]}}),
    config:{...light.config,...(light.type==='ambient'?{}:{range:14,coneAngleDegrees:68,penumbra:.9}),...(light.id==='faultline-key'?{threeShadow:true}:{})}}))},
  effects:template.effects!.map((effect):Cinema2EffectManifest=>effect.id==='faultline-reflective-floor'?{...effect,parameters:{...effect.parameters,mix:.18,floorY:-1.61,reflectivity:.12,roughness:.72,albedo:.012,specular:.2,surfaceTextureStrength:0,grit:.025,streak:0,baseColor:[.025,.035,.05,1],skyColor:[8/255,13/255,21/255,1]},parameterBindings:{reflectivity:ref('reflection'),skyColor:ref('background')}}:effect.id==='faultline-bloom-effect'?{...effect,parameters:{...effect.parameters,intensity:.20,threshold:1.2},parameterBindings:{intensity:ref('bloom')}}:{...effect,parameterBindings:{mix:ref('finish')}}),
  choreography:{tempoSyncParameter:ref('bpm-sync'),rules:[
    continuous('energy','audio.features.overallEnergy','audio.features'),continuous('sub','audio.bands.sub','audio.bands'),continuous('mid','audio.features.transientEnergy','audio.features'),continuous('high','audio.bands.high','audio.bands'),continuous('build','director.build','visual-director.significance'),
    accent('kick','kick',.035,.3),accent('snare','snare',.05,.32),accent('drop','drop',.18,1.6),
    ...template.choreography!.rules!.filter(rule=>String(rule.id).includes('camera')).map(rule=>({...rule,strengthParameter:ref('reactivity'),...(String(rule.id)==='faultline-camera-drop'?{actions:rule.actions.map(action=>({...action,value:[.14,.08,.55]}))}:{})})),
  ]},
}
export const CINEMA2_FAULTLINE_PRESET_MANIFEST=withCinema2MoodDrives(manifest,{idPrefix:'faultline-auto',enabledParameter:id('auto-performance'),patternControls:{patternChange:id('pattern-change'),trigger:id('trigger')},drives:[
  {id:'bloom-activity',source:'mood.activity',target:cinema2AutoTargets.effect('faultline-bloom-effect','intensity'),operation:'multiply',value:.3},
  {id:'floor-activity',source:'mood.activity',target:cinema2AutoTargets.effect('faultline-reflective-floor','reflectivity'),operation:'multiply',value:.2},
  {id:'finish-calm',source:'mood.calm',target:cinema2AutoTargets.effect('faultline-finish-effect','mix'),operation:'multiply',value:.1},
  {id:'spread-activity',source:'mood.activity',target:cinema2AutoTargets.module(module.id,'fractureSpread'),operation:'add',value:.1},
  {id:'seam-peak',source:'mood.peak',target:cinema2AutoTargets.module(module.id,'seamWidth'),operation:'add',value:.08},
]})
