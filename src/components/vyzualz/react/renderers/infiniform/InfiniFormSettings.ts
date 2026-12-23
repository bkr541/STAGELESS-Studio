import {CONTOUR_TRIGGERS} from '../contour/ContourSettings'

/**
 * INFINIFORM: a media-agnostic procedural architectural 3D renderer. The user's media (image, SVG, video) and native typography are mapped
 * onto real depth-tested perspective geometry (chambers, tunnels, panels, frames) viewed by a camera that moves with the music.
 * The Pattern is the chamber geometry; the camera mode is independent of it.
 */
export const INFINIFORM_GEOMETRIES=['corridor','torsion','fracture','vortex','recursion','elastic','floating','vault'] as const
export type InfiniFormGeometry=typeof INFINIFORM_GEOMETRIES[number]
export const INFINIFORM_CAMERAS=['auto','push','forward','reverse','hyper','cork','pendulum','offset','corner','orbit','impact','dolly','locked','free'] as const
export type InfiniFormCamera=typeof INFINIFORM_CAMERAS[number]
export const INFINIFORM_PLACEMENTS=['repeat','mirror','contain','stretch','alternate','continuous'] as const
/** Original Colors shows the user's own media in its real colours; the others recolour every surface from a light and a dark. */
export const INFINIFORM_PALETTES=['original','mono','acid','ice','red','custom'] as const
/** Surface roles. Left/Right walls, Floor/Ceiling, the far-plane Hero, Frame (frames, ribs and panels) and Accent (alternate frames and floating slabs). */
export const INFINIFORM_ROLES=['left','right','floor','ceiling','hero','frame','accent'] as const
export type InfiniFormRole=typeof INFINIFORM_ROLES[number]
/** What a role shows: the active media, the same as its linked role, a library asset, native text, a procedural pattern, a solid, or nothing. */
export const INFINIFORM_CONTENTS=['inherit','link','asset','text','pattern','solid','off'] as const
export const INFINIFORM_TREATMENTS=['palette','original','grayscale','threshold','duotone','contrast','halftone','mask'] as const
export const INFINIFORM_PATTERNS=['stripes','grid','dots','checker','rings'] as const
/** The role whose content a role copies when its content is Link. Roles without an entry cannot link and behave as Inherit. */
export const INFINIFORM_LINK_TARGET:Partial<Record<InfiniFormRole,InfiniFormRole>>={right:'left',ceiling:'floor',frame:'floor',accent:'left'}
export const INFINIFORM_TRANSITIONS=['slam','tunnel-morph','inversion','flip','collapse','expansion','multiply','scan','flow','negative','snap','cut','shatter','freeze'] as const
export type InfiniFormTransition=typeof INFINIFORM_TRANSITIONS[number]
/** Transitions that make large luminance changes; Reduced Flash swaps them for Perspective Slam. */
export const INFINIFORM_FLASHING_TRANSITIONS:readonly InfiniFormTransition[]=['negative','scan','flow','freeze']
export interface InfiniFormRoleSettings{content:typeof INFINIFORM_CONTENTS[number];assetId:string|null;pattern:typeof INFINIFORM_PATTERNS[number];treatment:typeof INFINIFORM_TREATMENTS[number]}
export {CONTOUR_TRIGGERS as INFINIFORM_TRIGGERS}
/** Output size and Resonance tessellation always follow the machine (Auto); the layout seed is fixed. Neither is a user control. */
export const INFINIFORM_QUALITY='auto' as const
export const INFINIFORM_SEED=24601
/** Strength of a drop or kick impact at Audio Reactivity 1 (one master control scales every audio response). */
export const INFINIFORM_IMPACT=1

/** Zoom also sets the projection scale (the shared Scale control no longer applies to INFINIFORM): 0.8 at Zoom 0, 1 at the default, 1.7 at Zoom 1. */
export const infiniFormZoomScale=(zoom:number)=>.8+.9*zoom

/** The authored camera baseline behind the two camera sliders: Zoom (travel depth and lens together) and Angle (sideways slide and pitch together). */
export const infiniFormCameraBaseline=(s:Pick<CanvasInfiniFormSettings,'zoom'|'angle'>)=>({distance:11*s.zoom,fov:90-45*s.zoom,offset:2.5*s.angle,pitch:10*s.angle})

export interface CanvasInfiniFormSettings {
 version:1;sourceMode:'single'|'pool';poolId:string|null
 amount:number;sourceMix:number
 roles:Record<InfiniFormRole,InfiniFormRoleSettings>
 text:string;placement:typeof INFINIFORM_PLACEMENTS[number];tiles:number;uvFlow:number;negative:boolean
 chamberDepth:number;twist:number;deformation:number;heroProtection:boolean;feedback:number
 camera:InfiniFormCamera;zoom:number;angle:number;roll:number;shiftX:number;shiftY:number;speed:number
 palette:typeof INFINIFORM_PALETTES[number];light:string;dark:string
 audioReactivity:number;pattern:InfiniFormGeometry;patternChange:boolean;trigger:typeof CONTOUR_TRIGGERS[number];autoPerformance:boolean;bpmSync:boolean
 transition:InfiniFormTransition;transitionDuration:number;quantize:boolean;reducedFlash:boolean

}
export const DEFAULT_CANVAS_INFINIFORM_SETTINGS:CanvasInfiniFormSettings={
 version:1,sourceMode:'single',poolId:null,amount:1,sourceMix:0,
 roles:{
  left:{content:'text',assetId:null,pattern:'stripes',treatment:'palette'},right:{content:'link',assetId:null,pattern:'stripes',treatment:'palette'},
  floor:{content:'text',assetId:null,pattern:'grid',treatment:'palette'},ceiling:{content:'link',assetId:null,pattern:'grid',treatment:'palette'},
  hero:{content:'inherit',assetId:null,pattern:'rings',treatment:'palette'},frame:{content:'link',assetId:null,pattern:'checker',treatment:'palette'},accent:{content:'link',assetId:null,pattern:'dots',treatment:'palette'},
 },text:'INFINIFORM',placement:'repeat',tiles:1,uvFlow:0,negative:false,
 chamberDepth:18,twist:.55,deformation:.32,heroProtection:true,feedback:0,
 camera:'auto',zoom:.22,angle:0,roll:0,shiftX:0,shiftY:0,speed:1,
 palette:'mono',light:'#f0f2f0',dark:'#040506',
 audioReactivity:.45,pattern:'corridor',patternChange:false,trigger:'bar4',autoPerformance:false,bpmSync:true,
 transition:'slam',transitionDuration:1,quantize:true,reducedFlash:false,

}
export function normalizeCanvasInfiniFormSettings(value:unknown):CanvasInfiniFormSettings{
 const v=value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{},d=DEFAULT_CANVAS_INFINIFORM_SETTINGS
 const n=(key:keyof CanvasInfiniFormSettings,min=0,max=1)=>typeof v[key]==='number'&&Number.isFinite(v[key])?Math.max(min,Math.min(max,v[key] as number)):d[key] as number
 const choice=<T extends string>(key:keyof CanvasInfiniFormSettings,values:readonly T[]):T=>values.find(x=>x===v[key])??d[key] as T
 const color=(key:'light'|'dark')=>typeof v[key]==='string'&&/^#[\da-f]{6}$/i.test(v[key] as string)?v[key] as string:d[key]
 const rawRoles=v.roles&&typeof v.roles==='object'&&!Array.isArray(v.roles)?v.roles as Record<string,unknown>:{}
 const roles=Object.fromEntries(INFINIFORM_ROLES.map(role=>{
  const r=rawRoles[role]&&typeof rawRoles[role]==='object'?rawRoles[role] as Record<string,unknown>:{},base=d.roles[role]
  const pick=<T extends string>(key:keyof InfiniFormRoleSettings,values:readonly T[]):T=>values.find(x=>x===r[key])??base[key] as T
  const content=pick('content',INFINIFORM_CONTENTS)
  return[role,{content:content==='link'&&!INFINIFORM_LINK_TARGET[role]?'inherit':content,assetId:typeof r.assetId==='string'&&r.assetId.trim()?r.assetId.trim().slice(0,128):null,pattern:pick('pattern',INFINIFORM_PATTERNS),treatment:pick('treatment',INFINIFORM_TREATMENTS)}]
 })) as Record<InfiniFormRole,InfiniFormRoleSettings>
 // Earlier saves stored the camera as Travel, Field of View, Horizontal Offset and Pitch; Zoom and Angle replace them.
 const num=(key:string)=>typeof v[key]==='number'&&Number.isFinite(v[key])?v[key] as number:null
 const clampTo=(x:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,x))
 const legacyZoom=typeof v.zoom==='number'||num('distance')===null?undefined:clampTo(num('distance')!/11,0,1)
 const legacyAngle=typeof v.angle==='number'||num('offset')===null?undefined:clampTo(num('offset')!/2.5,-1,1)
 const text=typeof v.text==='string'?v.text.replace(/\s+/g,' ').trim().slice(0,32):d.text
 return {version:1,sourceMode:choice('sourceMode',['single','pool']),poolId:typeof v.poolId==='string'&&v.poolId.trim()?v.poolId.trim():null,
  amount:n('amount'),sourceMix:n('sourceMix'),
  roles,text:text||d.text,placement:choice('placement',INFINIFORM_PLACEMENTS),tiles:n('tiles',.5,3),uvFlow:n('uvFlow',-1,1),negative:v.negative===true,
  chamberDepth:Math.round(n('chamberDepth',12,30)),twist:n('twist',-1.3,1.3),deformation:n('deformation'),heroProtection:v.heroProtection!==false,feedback:n('feedback'),
  camera:choice('camera',INFINIFORM_CAMERAS),zoom:legacyZoom??n('zoom'),angle:legacyAngle??n('angle',-1,1),roll:n('roll',-45,45),shiftX:n('shiftX',-100,100),shiftY:n('shiftY',-100,100),speed:n('speed',0,2),
  palette:choice('palette',INFINIFORM_PALETTES),light:color('light'),dark:color('dark'),
  audioReactivity:n('audioReactivity'),pattern:choice('pattern',INFINIFORM_GEOMETRIES),patternChange:v.patternChange===true,
  trigger:choice('trigger',CONTOUR_TRIGGERS),autoPerformance:v.autoPerformance===true&&v.patternChange!==true,bpmSync:v.bpmSync!==false,
  transition:choice('transition',INFINIFORM_TRANSITIONS),transitionDuration:n('transitionDuration',0,3),quantize:v.quantize!==false,reducedFlash:v.reducedFlash===true}
}
/** With Transformation at 0 or Source Mix at 1 the chamber is bypassed and only the fitted original is drawn. */
export const isInfiniFormClean=(s:CanvasInfiniFormSettings)=>s.amount===0||s.sourceMix===1
/** A role's content after resolving Link (a role that cannot link, or links to a Link, behaves as Inherit). */
export function resolveInfiniFormRole(s:Pick<CanvasInfiniFormSettings,'roles'>,role:InfiniFormRole):InfiniFormRoleSettings{
 const own=s.roles[role]
 if(own.content!=='link')return own
 const target=INFINIFORM_LINK_TARGET[role]
 const linked=target?s.roles[target]:null
 if(!linked)return{...own,content:'inherit'}
 return{...linked,content:linked.content==='link'?'inherit':linked.content,treatment:own.treatment}
}
/** True when any role shows the active media (Inherit, directly or through Link). */
export const infiniFormUsesMedia=(s:Pick<CanvasInfiniFormSettings,'roles'>)=>INFINIFORM_ROLES.some(role=>resolveInfiniFormRole(s,role).content==='inherit')
/** The library asset ids the roles use. */
export const infiniFormAssetIds=(s:Pick<CanvasInfiniFormSettings,'roles'>)=>[...new Set(INFINIFORM_ROLES.map(role=>resolveInfiniFormRole(s,role)).filter(r=>r.content==='asset'&&r.assetId).map(r=>r.assetId!))]
/** The camera mode a geometry uses when Camera is Auto. */
export const INFINIFORM_DEFAULT_CAMERA:Record<InfiniFormGeometry,Exclude<InfiniFormCamera,'auto'>>={corridor:'push',torsion:'cork',fracture:'offset',vortex:'cork',recursion:'dolly',elastic:'pendulum',floating:'orbit',vault:'impact'}
