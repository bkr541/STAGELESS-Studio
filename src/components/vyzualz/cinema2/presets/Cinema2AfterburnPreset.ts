import { cinema2NamespacedId, cinema2StableId, cinema2Ref, type Cinema2NativePresetManifest, type Cinema2EffectManifest, type Cinema2PresetId, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2ChoreographyRuleManifest, type Cinema2ChoreographyRuleId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath, type Cinema2LightId } from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_LIVEWIRE_PRESET_MANIFEST } from './Cinema2LivewirePreset'
import { CINEMA2_AFTERBURN_MODULE_TYPE_ID } from '../modules/Cinema2AfterburnNativeModule'
import { AFTERBURN_PATTERNS } from '../modules/afterburn/Cinema2AfterburnPerformance'
import { AFTERBURN_LAYOUT_OPTIONS } from '../modules/afterburn/Cinema2AfterburnTypography'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
export const CINEMA2_AFTERBURN_PRESET_ID=cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.afterburn')
const id=(name:string)=>cinema2StableId<Cinema2ParameterId>(`afterburn-${name}`)
const ref=(name:string)=>cinema2Ref(id(name))
// Reuse LIVEWIRE's proven native camera and HDR finish. Its mirror floor is left out: AFTERBURN stands on its own lava.
const template=JSON.parse(JSON.stringify(CINEMA2_LIVEWIRE_PRESET_MANIFEST).replaceAll('livewire','afterburn').replaceAll('LIVEWIRE','AFTERBURN')) as Cinema2NativePresetManifest
const module=template.modules![0]!
const base=(name:string,label:string,parent:'master-controls'|'design'|'effects'|'palette',order:number,description:string):Cinema2ParameterManifest=>({id:id(name),label,type:'float',defaultValue:0,section:'Design',designParentGroup:parent,group:parent==='design'?'Thermal System':parent==='effects'?'Effects':parent==='palette'?'Color':'Playback',order,description,exposure:'primary',persistence:'preset',reset:'authored-default',modulatable:true,choreographable:true})
const slider=(name:string,label:string,parent:'master-controls'|'design'|'effects',order:number,defaultValue:number,description:string,min=0,max=1):Cinema2ParameterManifest=>({...base(name,label,parent,order,description),defaultValue,min,max,step:.01})
const toggle=(name:string,label:string,parent:'master-controls'|'design',order:number,defaultValue:boolean,description:string):Cinema2ParameterManifest=>({...base(name,label,parent,order,description),type:'boolean',defaultValue,modulatable:false,choreographable:false})
const choice=(name:string,label:string,parent:'master-controls'|'design',order:number,defaultValue:string,options:readonly {value:string;label:string}[],description:string):Cinema2ParameterManifest=>({...base(name,label,parent,order,description),type:'enum',defaultValue,options,modulatable:false,choreographable:false})
const parameters: Cinema2ParameterManifest[]=[
  CINEMA2_QUALITY_MODE_PARAMETER,
  toggle('auto-performance','Auto Performance','master-controls',0,false,'Authorize the shared mood policy, build heat and cinematic section shots. Follows System Settings on activation.'),
  toggle('bpm-sync','BPM Sync','master-controls',1,true,'Follow the shared musical clock; off uses its 120 BPM reference.'),
  slider('master-intensity','Master Intensity','master-controls',2,.75,'Bound thermal emission and stage output.'),
  slider('reactivity','Music Reactivity','master-controls',3,.7,'Gain of all musical temperature, event and conduction lanes. Zero suppresses them.'),
  {...template.parameters!.find(p=>p.id===id('motion-safety'))!,designParentGroup:'master-controls',group:'Playback',order:4},
  slider('motion','Motion Amount','master-controls',5,.75,'Thermal-front travel and transient motion; zero holds the phase.'),
  toggle('flash-accents','Flash Accents','master-controls',6,true,'Permit bounded localized kick and drop highlights.'),
  {...base('text','Text','design',0,'Editable metal typography, up to 64 Unicode characters. Unsupported glyphs use Anton or ?.'),type:'string',defaultValue:'AFTERBURN',metadata:{sourceInput:'text'},modulatable:false,choreographable:false},
  {...choice('font','Font','design',1,'progress',[{value:'progress',label:'Progress'},{value:'anton',label:'Anton'},{value:'moka',label:'Moka'}],'Select bundled font contours. Progress has a personal-use license; see scene documentation.'),metadata:{sourceInput:'font'}},
  {...choice('pattern','Pattern','design',0,'ignition',AFTERBURN_PATTERNS,'Authored thermal route. Manual selection establishes the base immediately.'),group:'Pattern'},
  {...toggle('pattern-change','Pattern Change','design',1,false,'Advance on fresh shared musical events, independently of Music Reactivity.'),group:'Pattern'},
  {...choice('trigger','Trigger','design',2,'bar4',CINEMA2_AFTERHOURS_TRIGGER_OPTIONS,'Shared event that advances the base pattern.'),group:'Pattern',visibleWhen:[{kind:'parameter-equals',parameterId:id('pattern-change'),value:true}]},
  {...toggle('camera-motion','Camera Motion','design',3,true,'Authorize shared camera drift and section shots.'),group:'Camera'},
  {...slider('camera-amount','Camera Amount','design',4,.28,'Scale all camera travel; zero restores the fitted authored view.'),group:'Camera',modulatable:false,choreographable:false},
  {...choice('layout','Layout','design',5,'unified',AFTERBURN_LAYOUT_OPTIONS,'Grounded multiword composition; desktop editing only.'),group:'Typography',metadata:{typographyWords:{text:id('text')},desktopOnly:true}},
  {...slider('tracking','Letter Spacing','design',6,.02,'Additional advance between glyphs.',-.15,.5),group:'Typography',modulatable:false,choreographable:false},
  {...slider('word-spacing','Word Spacing','design',7,.84,'Whitespace advance and separation of grounded word groups.',.55,1.2),group:'Typography',modulatable:false,choreographable:false},
  {...slider('glyph-scale','Letter Scale','design',8,.85,'Glyph scale before bounds-based fit.',.35,1.5),group:'Typography',modulatable:false,choreographable:false},
  slider('animation-rate','Animation Rate','design',9,.5,'Bounded beat-relative thermal-cycle speed.'),
  {...slider('thickness','Metal Thickness','design',10,.72,'Rebuild solid extrusion: 0.12–0.82 glyph units.'),modulatable:false,choreographable:false,metadata:{rebuildGeometry:true}},
  {...slider('bevel','Bevel Width','design',11,.32,'Rebuild machined bevels: 0.0005–0.0065 glyph units.'),modulatable:false,choreographable:false,metadata:{rebuildGeometry:true}},
  ...([
    ['heat-capacity','Heat Capacity',.65,'Accumulated heat ceiling: 0.16–0.88.'],['heating-rate','Heating Rate',.52,'Charge time constant: 2.4–0.2 seconds.'],
    ['cooling-rate','Cooling Rate',.36,'Cooling time constant: 7–0.6 seconds.'],['conductivity','Heat Conductivity',.5,'Directional surface-front propagation velocity.'],
    ['hot-zone-width','Hot Zone Width',.42,'Width of glyph-local thermal fronts.'],['vent-aperture','Vent Aperture',.48,'Physical furnace louver opening.'],
  ] as const).map(([name,label,value,description],i)=>slider(name,label,'design',12+i,value,description)),
  ...([
    ['bloom','Bloom',.5,'Shared HDR bloom of thermal highlights.'],['atmosphere','Atmosphere',.5,'Native scene depth fog; zero removes contribution.'],
    ['reflection','Reflection Strength',.34,'Environment reflections on the metal.'],['shadow','Shadow Strength',.62,'Contrast of projected geometric glyph contact shadows.'],
    ['light-spill','Light Spill',.6,'Local furnace illumination of nearby metal.'],['finish','Cinematic Finish',.85,'Shared tonal finishing pass.'],
    ['emission','Thermal Emission',.72,'Surface heat emission, vents and hot troughs.'],['embers','Ember Density',.20,'Quantity within a fixed quality-tier instance pool.'],
    ['haze','Heat Haze',.16,'Moving translucent thermal ribbons; low quality omits them.'],['oxide','Oxide Contrast',.32,'Cold/hot machined surface variation.'],
  ] as const).map(([name,label,value,description],i)=>slider(name,label,'effects',i,value,description)),
  ...([
    ['background','Background','#030202'],['structural','Structural','#34373B'],['primary','Primary Energy','#FF762D'],['secondary','Secondary Energy','#B32C26'],['accent','Accent','#FFE1A2'],
  ] as const).map(([name,label,hex],i):Cinema2ParameterManifest=>({...base(name,label,'palette',i,`Independent ${label.toLowerCase()} color.`),type:'color',defaultValue:[parseInt(hex.slice(1,3),16)/255,parseInt(hex.slice(3,5),16)/255,parseInt(hex.slice(5,7),16)/255,1],modulatable:false,choreographable:false})),
]
const bindings:Record<string,ReturnType<typeof ref>>={}
const names=['auto-performance','bpm-sync','master-intensity','reactivity','motion-safety','motion','flash-accents','text','font','pattern','pattern-change','trigger','layout','tracking','word-spacing','glyph-scale','animation-rate','thickness','bevel','heat-capacity','heating-rate','cooling-rate','conductivity','hot-zone-width','vent-aperture','atmosphere','reflection','shadow','light-spill','emission','embers','haze','oxide','background','structural','primary','secondary','accent']
for(const name of names)bindings[name.replace(/-([a-z])/g,(_,c:string)=>c.toUpperCase())]=ref(name)
const moduleTarget=(property:string)=>({kind:'module' as const,ref:cinema2Ref(module.id),property})
const ruleId=(n:string)=>cinema2StableId<Cinema2ChoreographyRuleId>(`afterburn-${n}`)
const actionId=(n:string)=>cinema2StableId<Cinema2ChoreographyActionId>(`afterburn-${n}`)
function continuous(property:string,path:Cinema2ChoreographyContinuousSourcePath,capability:'audio.features'|'audio.bands'|'visual-director.significance'):Cinema2ChoreographyRuleManifest {
  return {id:ruleId(property),priority:30,source:{signal:'continuous',path,capability,smoothingMs:140,clamp:[0,1]},conditions:[{kind:'not-silent'}],actions:[{id:actionId(property),target:moduleTarget(property),operation:'replace'}]}
}
function accent(signal:'kick'|'snare'|'drop',property:string,hold:number,release:number):Cinema2ChoreographyRuleManifest {
  return {id:ruleId(signal),priority:40,source:{signal,capability:signal==='drop'?'music.drop':'music.rhythm-events'},conditions:[{kind:'once-per-event'},{kind:'not-silent'}],actions:[{id:actionId(signal),target:moduleTarget(property),operation:'envelope',value:1,envelope:{attack:.025,hold,release,unit:'seconds'},retrigger:'restart'}]}
}
// The room stays dark at rest; the music brings the key and rim up for each hit.
const light=(name:'key'|'rim')=>({kind:'light' as const,ref:cinema2Ref(cinema2StableId<Cinema2LightId>(`afterburn-${name}`)),property:'intensity'})
function lightSwell(name:'key'|'rim',path:Cinema2ChoreographyContinuousSourcePath,capability:'audio.features'|'audio.bands',factor:number):Cinema2ChoreographyRuleManifest {
  return {id:ruleId(`${name}-swell`),priority:30,strengthParameter:ref('reactivity'),source:{signal:'continuous',path,capability,smoothingMs:140,clamp:[0,1]},conditions:[{kind:'not-silent'}],actions:[{id:actionId(`${name}-swell`),target:light(name),operation:'multiply',value:factor}]}
}
function lightHit(signal:'kick'|'snare'|'drop',name:'key'|'rim',factor:number,release:number):Cinema2ChoreographyRuleManifest {
  return {id:ruleId(`${signal}-${name}-light`),priority:40,strengthParameter:ref('reactivity'),...(signal==='drop'?{enabledParameter:ref('auto-performance')}:{}),
    enabledWhen:[{kind:'parameter-equals',parameterId:id('flash-accents'),value:true},{kind:'parameter-not-equals',parameterId:id('motion-safety'),value:'lockoff'}],
    source:{signal,capability:signal==='drop'?'music.drop':'music.rhythm-events'},conditions:[{kind:'once-per-event'},{kind:'not-silent'}],
    actions:[{id:actionId(`${signal}-${name}-light`),target:light(name),operation:'envelope',composition:'multiply',value:factor,envelope:{attack:.015,hold:.04,release,unit:'seconds'},retrigger:'restart'}]}
}
// The template's passes without the floor: bloom reads the scene directly.
const passes=template.render!.passes
const scenePass=passes.find(pass=>pass.kind==='scene')!,floorPass=passes.find(pass=>pass.effect?.$ref==='afterburn-reflective-floor')!
const stage:Cinema2NativePresetManifest['render']={
  ...template.render!,
  targets:template.render!.targets?.filter(target=>!floorPass.outputs!.some(output=>output.target?.$ref===target.id)),
  passes:passes.filter(pass=>pass!==floorPass).map(pass=>pass.effect?.$ref!=='afterburn-bloom-effect'?pass:{
    ...pass,dependsOn:[cinema2Ref(scenePass.id)],
    inputs:pass.inputs!.map(input=>({...input,source:{pass:cinema2Ref(scenePass.id),output:scenePass.outputs!.find(output=>output.attachment==='color')!.id}})),
  }),
}
const manifest:Cinema2NativePresetManifest={
  ...template,id:CINEMA2_AFTERBURN_PRESET_ID,revision:1,
  metadata:{name:'AFTERBURN',description:'Monumental machined metal typography inside a copper induction forge.',tags:['3d','typography','thermal','industrial']},
  parameters,
  modules:[{...module,typeId:CINEMA2_AFTERBURN_MODULE_TYPE_ID,parameters:{...Object.fromEntries(Object.entries(bindings).map(([key,binding])=>[key,parameters.find(p=>p.id===binding.$ref)!.defaultValue!])),text:'AFTERBURN',font:'progress',pattern:'ignition',energy:0,sub:0,mid:0,high:0,kick:0,snare:0,build:0,drop:0},parameterBindings:bindings}],
  environment:{...template.environment,backgroundColor:[3/255,2/255,2/255,1]},
  cameras:template.cameras!.map(camera=>({...camera,transform:{position:[.18,.85,6.5]},target:[0,.2,0],safety:{...camera.safety,minPosition:[-2.5,-.4,5.8],maxPosition:[2.5,5,8.8]},motion:{...camera.motion,drift:{position:.22,target:0,rollDegrees:0,fovDegrees:0,speed:.07,seed:718}}})),
  lighting:{...template.lighting,lights:template.lighting!.lights.map(light=>({...light,color:light.type==='ambient'?[.5,.55,.65,1]:light.id==='afterburn-key'?[.82,.88,1,1]:[1,.62,.35,1],intensity:light.type==='ambient'?.025:light.id==='afterburn-key'?2.2:3}))},
  effects:template.effects!.filter(effect=>effect.id!=='afterburn-reflective-floor').map((effect):Cinema2EffectManifest=>effect.id==='afterburn-bloom-effect'?{...effect,parameters:{...effect.parameters,intensity:.5,threshold:1},parameterBindings:{intensity:ref('bloom')}}:{...effect,parameters:{...effect.parameters,mix:.85,exposure:1,contrast:1.18,saturation:1.06,vignette:.46},parameterBindings:{mix:ref('finish')}}),
  render:stage,
  choreography:{tempoSyncParameter:ref('bpm-sync'),rules:[
    continuous('energy','audio.features.overallEnergy','audio.features'),continuous('sub','audio.bands.sub','audio.bands'),continuous('mid','audio.bands.mid','audio.bands'),continuous('high','audio.bands.high','audio.bands'),continuous('build','director.build','visual-director.significance'),
    accent('kick','kick',.035,.3),accent('snare','snare',.05,.32),accent('drop','drop',.18,1.6),
    lightSwell('key','audio.features.overallEnergy','audio.features',1.35),lightSwell('rim','audio.bands.sub','audio.bands',1.5),
    lightHit('kick','key',2.6,.28),lightHit('snare','rim',3,.26),lightHit('drop','key',2.4,1.4),lightHit('drop','rim',2.6,1.4),
    ...template.choreography!.rules!.filter(rule=>String(rule.id).includes('camera')).map(rule=>({...rule,strengthParameter:ref('reactivity'),...(String(rule.id)==='afterburn-camera-drop'?{actions:rule.actions.map(action=>({...action,value:[.14,.08,.55]}))}:{})})),
  ]},
}
export const CINEMA2_AFTERBURN_PRESET_MANIFEST=withCinema2MoodDrives(manifest,{idPrefix:'afterburn-auto',enabledParameter:id('auto-performance'),patternControls:{patternChange:id('pattern-change'),trigger:id('trigger')},drives:[
  {id:'bloom-activity',source:'mood.activity',target:cinema2AutoTargets.effect('afterburn-bloom-effect','intensity'),operation:'multiply',value:.3},
  {id:'finish-calm',source:'mood.calm',target:cinema2AutoTargets.effect('afterburn-finish-effect','mix'),operation:'multiply',value:.1},
  {id:'stored-build',source:'mood.activity',target:cinema2AutoTargets.module(module.id,'heatCapacity'),operation:'add',value:.12},
  {id:'vents-peak',source:'mood.peak',target:cinema2AutoTargets.module(module.id,'ventAperture'),operation:'add',value:.18},
  {id:'key-silence',source:'mood.silence',target:light('key'),operation:'multiply',value:.3},
  {id:'rim-silence',source:'mood.silence',target:light('rim'),operation:'multiply',value:.3},
  {id:'rim-peak',source:'mood.peak',target:light('rim'),operation:'multiply',value:1.35},
]})
