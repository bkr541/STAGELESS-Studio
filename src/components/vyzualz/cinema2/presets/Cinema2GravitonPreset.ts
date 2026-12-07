import { cinema2NamespacedId, cinema2StableId, cinema2Ref, type Cinema2NativePresetManifest, type Cinema2EffectManifest, type Cinema2PresetId, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2ChoreographyRuleManifest, type Cinema2ChoreographyRuleId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath } from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_LIVEWIRE_PRESET_MANIFEST } from './Cinema2LivewirePreset'
import { CINEMA2_GRAVITON_MODULE_TYPE_ID } from '../modules/Cinema2GravitonNativeModule'
import { GRAVITON_PATTERNS } from '../modules/graviton/Cinema2GravitonPerformance'
import { GRAVITON_LAYOUT_OPTIONS } from '../modules/graviton/Cinema2GravitonTypography'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
export const CINEMA2_GRAVITON_PRESET_ID=cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.graviton')
const id=(name:string)=>cinema2StableId<Cinema2ParameterId>(`graviton-${name}`)
const ref=(name:string)=>cinema2Ref(id(name))
// Reuse LIVEWIRE's proven native camera, grounded reflective stage graph and HDR finish.
const template=JSON.parse(JSON.stringify(CINEMA2_LIVEWIRE_PRESET_MANIFEST).replaceAll('livewire','graviton').replaceAll('LIVEWIRE','GRAVITON')) as Cinema2NativePresetManifest
const module=template.modules![0]!
const base=(name:string,label:string,parent:'master-controls'|'design'|'effects'|'palette',order:number,description:string):Cinema2ParameterManifest=>({id:id(name),label,type:'float',defaultValue:0,section:'Design',designParentGroup:parent,group:parent==='design'?'Orbital Field':parent==='effects'?'Effects':parent==='palette'?'Color':'Playback',order,description,exposure:'primary',persistence:'preset',reset:'authored-default',modulatable:true,choreographable:true})
const slider=(name:string,label:string,parent:'master-controls'|'design'|'effects',order:number,defaultValue:number,description:string,min=0,max=1):Cinema2ParameterManifest=>({...base(name,label,parent,order,description),defaultValue,min,max,step:.01})
const toggle=(name:string,label:string,parent:'master-controls'|'design',order:number,defaultValue:boolean,description:string):Cinema2ParameterManifest=>({...base(name,label,parent,order,description),type:'boolean',defaultValue,modulatable:false,choreographable:false})
const choice=(name:string,label:string,parent:'master-controls'|'design',order:number,defaultValue:string,options:readonly {value:string;label:string}[],description:string):Cinema2ParameterManifest=>({...base(name,label,parent,order,description),type:'enum',defaultValue,options,modulatable:false,choreographable:false})
const parameters: Cinema2ParameterManifest[]=[
  CINEMA2_QUALITY_MODE_PARAMETER,
  toggle('auto-performance','Auto Performance','master-controls',0,false,'Authorize the shared mood policy, field pressure and cinematic section shots. Follows System Settings on activation.'),
  toggle('bpm-sync','BPM Sync','master-controls',1,true,'Follow the shared musical clock; off uses its 120 BPM reference.'),
  slider('master-intensity','Master Intensity','master-controls',2,.75,'Bound material and localized light output.'),
  slider('reactivity','Music Reactivity','master-controls',3,.7,'Gain of all musical pressure, event and orbit lanes. Zero suppresses them.'),
  {...template.parameters!.find(p=>p.id===id('motion-safety'))!,designParentGroup:'master-controls',group:'Playback',order:4},
  slider('motion','Motion Amount','master-controls',5,.75,'Orbit travel and transient motion; zero holds the phase.'),
  toggle('flash-accents','Flash Accents','master-controls',6,true,'Permit bounded localized kick and drop highlights.'),
  {...base('text','Text','design',0,'Editable metal typography, up to 64 Unicode characters. Unsupported glyphs use Anton or ?.'),type:'string',defaultValue:'GRAVITON',metadata:{sourceInput:'text'},modulatable:false,choreographable:false},
  {...choice('font','Font','design',1,'metal-vengeance',[{value:'metal-vengeance',label:'Metal Vengeance (supplied font)'},{value:'anton',label:'Anton'}],'Select bundled font contours. Metal Vengeance license is bundled; commercial use requires payment.'),metadata:{sourceInput:'font'}},
  {...choice('pattern','Pattern','design',0,'attraction',GRAVITON_PATTERNS,'Authored field route. Manual selection establishes the base immediately.'),group:'Pattern'},
  {...toggle('pattern-change','Pattern Change','design',1,false,'Advance on fresh shared musical events, independently of Music Reactivity.'),group:'Pattern'},
  {...choice('trigger','Trigger','design',2,'bar4',CINEMA2_AFTERHOURS_TRIGGER_OPTIONS,'Shared event that advances the base pattern.'),group:'Pattern',visibleWhen:[{kind:'parameter-equals',parameterId:id('pattern-change'),value:true}]},
  {...toggle('camera-motion','Camera Motion','design',3,true,'Authorize shared camera drift and section shots.'),group:'Camera'},
  {...slider('camera-amount','Camera Amount','design',4,.25,'Scale all camera travel; zero restores the fitted authored view.'),group:'Camera',modulatable:false,choreographable:false},
  {...choice('layout','Layout','design',5,'unified',GRAVITON_LAYOUT_OPTIONS,'Suspended multiword composition; desktop editing only.'),group:'Typography',metadata:{typographyWords:{text:id('text')},desktopOnly:true}},
  {...slider('tracking','Letter Spacing','design',6,.04,'Additional advance between glyphs.',-.15,.5),group:'Typography',modulatable:false,choreographable:false},
  {...slider('word-spacing','Word Spacing','design',7,.84,'Whitespace advance and separation of grounded word groups.',.55,1.2),group:'Typography',modulatable:false,choreographable:false},
  {...slider('glyph-scale','Letter Scale','design',8,.65,'Glyph scale before bounds-based fit.',.35,1.5),group:'Typography',modulatable:false,choreographable:false},
  slider('animation-rate','Animation Rate','design',9,.5,'Bounded beat-relative orbital-cycle speed.'),
  {...slider('text-depth','Text Depth','design',10,.36,'Rebuild glyph extrusion: 0.16–0.91 glyph units.'),modulatable:false,choreographable:false,metadata:{rebuildGeometry:true}},
  ...([
    ['field-radius','Field Radius',.6,'Extent of the three inclined orbital populations.'],
    ['orbital-speed','Orbital Speed',.42,'Beat-relative angular velocity, independent of Pattern Change.'],
    ['inclination-spread','Inclination Spread',.42,'Physical depth and inclination of the orbital populations.'],
    ['attraction-strength','Attraction Strength',.54,'Contraction toward the safe glyph envelope.'],
    ['repulsion-strength','Repulsion Strength',.62,'Bounded outward wave and kick/drop release.'],
    ['capture-distance','Capture Distance',.3,'Minimum physical and projected clearance from text.'],
  ] as const).map(([name,label,value,description],i)=>slider(name,label,'design',12+i,value,description)),
  {...slider('shard-count','Shard Count','design',11,100,'Instanced shard population; quality budgets cap at 60/120/180.',24,180),type:'integer',step:1},
  ...([
    ['bloom','Bloom',.25,'Shared HDR bloom of orbital highlights.'],['atmosphere','Atmosphere',.1,'Native scene depth fog; zero removes contribution.'],
    ['reflection','Reflection Strength',.25,'Shared reflective floor and environment reflection.'],['shadow','Shadow Strength',.55,'Contrast of projected geometric glyph contact shadows.'],
    ['light-spill','Light Spill',.3,'Localized field illumination of nearby metal.'],['finish','Cinematic Finish',.2,'Shared tonal finishing pass.'],
    ['field-glow','Field Glow',.26,'Localized gravitational illumination, independently bounded.'],
    ['shard-trail','Shard Trail',.18,'Three short analytic trace samples; zero disables, low quality omits.'],
    ['particle-density','Particle Density',.2,'Sparse secondary particles in a fixed instance pool.'],
    ['metallic-reflection','Metallic Reflection',.48,'Polished silver roughness and environment response.'],
  ] as const).map(([name,label,value,description],i)=>slider(name,label,'effects',i,value,description)),
  ...([
    ['background','Background','#060914'],['structural','Structural','#343C51'],['primary','Primary Energy','#67B8FF'],['secondary','Secondary Energy','#9476FF'],['accent','Accent','#E0F0FF'],
  ] as const).map(([name,label,hex],i):Cinema2ParameterManifest=>({...base(name,label,'palette',i,`Independent ${label.toLowerCase()} color.`),type:'color',defaultValue:[parseInt(hex.slice(1,3),16)/255,parseInt(hex.slice(3,5),16)/255,parseInt(hex.slice(5,7),16)/255,1],modulatable:false,choreographable:false})),
]
const bindings:Record<string,ReturnType<typeof ref>>={}
const names=['auto-performance','bpm-sync','master-intensity','reactivity','motion-safety','motion','flash-accents','text','font','pattern','pattern-change','trigger','layout','tracking','word-spacing','glyph-scale','animation-rate','text-depth','field-radius','shard-count','orbital-speed','inclination-spread','attraction-strength','repulsion-strength','capture-distance','atmosphere','reflection','shadow','light-spill','field-glow','shard-trail','particle-density','metallic-reflection','background','structural','primary','secondary','accent']
for(const name of names)bindings[name.replace(/-([a-z])/g,(_,c:string)=>c.toUpperCase())]=ref(name)
const moduleTarget=(property:string)=>({kind:'module' as const,ref:cinema2Ref(module.id),property})
const ruleId=(n:string)=>cinema2StableId<Cinema2ChoreographyRuleId>(`graviton-${n}`)
const actionId=(n:string)=>cinema2StableId<Cinema2ChoreographyActionId>(`graviton-${n}`)
function continuous(property:string,path:Cinema2ChoreographyContinuousSourcePath,capability:'audio.features'|'audio.bands'|'visual-director.significance'):Cinema2ChoreographyRuleManifest {
  return {id:ruleId(property),priority:30,source:{signal:'continuous',path,capability,smoothingMs:140,clamp:[0,1]},conditions:[{kind:'not-silent'}],actions:[{id:actionId(property),target:moduleTarget(property),operation:'replace'}]}
}
function accent(signal:'kick'|'snare'|'drop',property:string,hold:number,release:number):Cinema2ChoreographyRuleManifest {
  return {id:ruleId(signal),priority:40,source:{signal,capability:signal==='drop'?'music.drop':'music.rhythm-events'},conditions:[{kind:'once-per-event'},{kind:'not-silent'}],actions:[{id:actionId(signal),target:moduleTarget(property),operation:'envelope',value:1,envelope:{attack:signal==='drop'?.125:.03,hold,release,unit:'beats'},retrigger:'restart'}]}
}
const manifest:Cinema2NativePresetManifest={
  ...template,id:CINEMA2_GRAVITON_PRESET_ID,revision:1,
  metadata:{name:'GRAVITON',description:'Polished silver typography suspends a captured field of faceted metallic fragments in a cosmic void.',tags:['3d','typography','orbital','silver']},
  parameters,
  modules:[{...module,typeId:CINEMA2_GRAVITON_MODULE_TYPE_ID,parameters:{...Object.fromEntries(Object.entries(bindings).map(([key,binding])=>[key,parameters.find(p=>p.id===binding.$ref)!.defaultValue!])),text:'GRAVITON',font:'metal-vengeance',pattern:'attraction',energy:0,sub:0,mid:0,high:0,kick:0,snare:0,build:0,drop:0},parameterBindings:bindings}],
  scene:{...template.scene!,nodes:template.scene!.nodes.map(node=>String(node.id)==='graviton-focus'?{...node,transform:{position:[0,-2.4,0]}}:node)},
  environment:{...template.environment,backgroundColor:[6/255,9/255,20/255,1]},
  cameras:template.cameras!.map(camera=>({...camera,transform:{position:[.25,.7,10.5]},target:[0,0,0],safety:{...camera.safety,minPosition:[-3,-1,8],maxPosition:[3,6,18]},motion:{...camera.motion,drift:{position:.22,target:0,rollDegrees:0,fovDegrees:0,speed:.07,seed:718}}})),
  lighting:{...template.lighting,lights:template.lighting!.lights.map(light=>({...light,color:light.type==='ambient'?[.7,.76,.84,1]:light.id==='graviton-key'?[.82,.88,1,1]:[.75,.85,1,1],intensity:light.type==='ambient'?.07:light.id==='graviton-key'?2.5:2}))},
  effects:template.effects!.map((effect):Cinema2EffectManifest=>effect.id==='graviton-reflective-floor'?{...effect,parameters:{...effect.parameters,floorY:-2.4,reflectivity:.25,roughness:.34,baseColor:[.018,.022,.035,1],skyColor:[6/255,9/255,20/255,1]},parameterBindings:{reflectivity:ref('reflection'),skyColor:ref('background')}}:effect.id==='graviton-bloom-effect'?{...effect,parameters:{...effect.parameters,intensity:.25,threshold:1.2},parameterBindings:{intensity:ref('bloom')}}:{...effect,parameterBindings:{mix:ref('finish')}}),
  choreography:{tempoSyncParameter:ref('bpm-sync'),rules:[
    continuous('energy','audio.features.overallEnergy','audio.features'),continuous('sub','audio.bands.sub','audio.bands'),continuous('mid','audio.bands.mid','audio.bands'),continuous('high','audio.bands.high','audio.bands'),continuous('build','director.build','visual-director.significance'),
    accent('kick','kick',.08,.6),accent('snare','snare',.1,.45),accent('drop','drop',.6,3),
    ...template.choreography!.rules!.filter(rule=>String(rule.id).includes('camera')).map(rule=>({...rule,strengthParameter:ref('reactivity'),...(String(rule.id)==='graviton-camera-drop'?{actions:rule.actions.map(action=>({...action,value:[.14,.08,.55]}))}:{})})),
  ]},
}
export const CINEMA2_GRAVITON_PRESET_MANIFEST=withCinema2MoodDrives(manifest,{idPrefix:'graviton-auto',enabledParameter:id('auto-performance'),strengthParameter:id('reactivity'),patternControls:{patternChange:id('pattern-change'),trigger:id('trigger')},drives:[
  {id:'bloom-activity',source:'mood.activity',target:cinema2AutoTargets.effect('graviton-bloom-effect','intensity'),operation:'multiply',value:.3},
  {id:'floor-activity',source:'mood.activity',target:cinema2AutoTargets.effect('graviton-reflective-floor','reflectivity'),operation:'multiply',value:.2},
  {id:'finish-calm',source:'mood.calm',target:cinema2AutoTargets.effect('graviton-finish-effect','mix'),operation:'multiply',value:.1},
  {id:'capture-build',source:'mood.tense',target:cinema2AutoTargets.module(module.id,'attractionStrength'),operation:'add',value:.12},
  {id:'cohort-peak',source:'mood.peak',target:cinema2AutoTargets.module(module.id,'inclinationSpread'),operation:'add',value:.16},
]})
