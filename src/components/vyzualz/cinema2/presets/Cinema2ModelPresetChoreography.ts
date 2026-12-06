import { cinema2Ref, cinema2StableId, type Cinema2ModuleId, type Cinema2ParameterId, type Cinema2ChoreographyRuleManifest, type Cinema2ChoreographyRuleId, type Cinema2ChoreographyActionId } from '../contracts/Cinema2NativePresetManifest'
import type { Cinema2UserModelPreviewKind } from '../model/Cinema2UserModelPreviewPatterns'
export function cinema2ModelPresetChoreography(prefix:string,module:Cinema2ModuleId,kind:Cinema2UserModelPreviewKind):Cinema2ChoreographyRuleManifest[]{
 const bind=(name:string)=>cinema2Ref(cinema2StableId<Cinema2ParameterId>(`${prefix}-${name.replace(/[A-Z]/g,letter=>'-'+letter.toLowerCase())}`))
 const target=(property:string)=>({kind:'module' as const,ref:cinema2Ref(module),property})
 const id=(name:string)=>cinema2StableId<Cinema2ChoreographyRuleId>(`${prefix}-${name.replace(/[A-Z]/g,letter=>'-'+letter.toLowerCase())}`)
 const action=(name:string)=>cinema2StableId<Cinema2ChoreographyActionId>(`${prefix}-${name.replace(/[A-Z]/g,letter=>'-'+letter.toLowerCase())}`)
 const pulse=(name:'kick'|'snare'|'drop'|'phrase',property:string,value:number,release:number):Cinema2ChoreographyRuleManifest=>({id:id(`${name}-${property}`),priority:40,strengthParameter:bind('reactivity'),source:{signal:name,capability:name==='drop'?'music.drop':name==='phrase'?'music.phrase':'music.rhythm-events'},conditions:[{kind:'once-per-event'},...(name==='drop'?[]:[{kind:'not-silent' as const}])],actions:[{id:action(`${name}-${property}-pulse`),target:target(property),operation:'envelope',composition:'add',value,envelope:{attack:.02,hold:.035,release,unit:'seconds'},retrigger:'restart'}]})
 const rules:Cinema2ChoreographyRuleManifest[]=[
  {id:id('energy-motion'),priority:15,strengthParameter:bind('reactivity'),source:{signal:'continuous',path:'audio.features.overallEnergy',capability:'audio.features',clamp:[0,1],smoothingMs:160},conditions:[{kind:'not-silent'}],actions:[{id:action('energy-movement'),target:target('movement'),operation:'multiply',value:1.2},{id:action('energy-wall'),target:target('stageWall'),operation:'multiply',value:1.3}]},
  {id:id('build-shape'),priority:20,strengthParameter:bind('reactivity'),source:{signal:'continuous',path:'director.build',capability:'visual-director.significance',clamp:[0,1],smoothingMs:180},conditions:[{kind:'not-silent'}],actions:[{id:action('build-beams'),target:target('stageBeams'),operation:'multiply',value:1.4},...(kind==='shatter'?[{id:action('build-slow'),target:target('choreographyRate'),operation:'multiply' as const,value:.15}]:kind==='dust'?[{id:action('build-dust'),target:target('dustDrift'),operation:'multiply' as const,value:.25},{id:action('build-arcs'),target:target('dustArcCharge'),operation:'add' as const,value:.45}]:kind==='slices'?[{id:action('build-stack'),target:target('sliceSeparation'),operation:'multiply' as const,value:.15}]:[])]},
  {id:id('vocal-restraint'),priority:22,strengthParameter:bind('reactivity'),source:{signal:'continuous',path:'audio.features.vocalPresence',capability:'audio.features',clamp:[0,1],smoothingMs:200},conditions:[{kind:'not-silent'}],actions:[{id:action('vocal-motion'),target:target('movement'),operation:'multiply',value:.6}]},
 ]
 if(kind==='shatter')rules.push(pulse('kick','shardImpulse',.45,.18),pulse('drop','shardImpulse',1,.7),pulse('drop','choreographyRate',2.5,.7))
 if(kind==='dust')rules.push(pulse('kick','dustSparkle',.45,.2),pulse('drop','dustImpulse',1,.7),pulse('drop','dustArcCharge',1.5,.55))
 if(kind==='hologram')rules.push(pulse('snare','hologramInterference',.9,.18),pulse('snare','hologramDistortion',.6,.2),pulse('drop','hologramFlash',1,.7))
 if(kind==='slices')rules.push(pulse('snare','sliceImpulse',.55,.22),pulse('drop','sliceImpulse',1,.7))
 return rules
}
