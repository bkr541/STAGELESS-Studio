import {CONTOUR_TRIGGERS,CONTOUR_QUALITIES} from '../contour/ContourSettings'
export {CONTOUR_TRIGGERS as INFLATE_TRIGGERS,CONTOUR_QUALITIES as INFLATE_QUALITIES} from '../contour/ContourSettings'
export const INFLATE_PATTERNS=['pressurize','chrome','pulsation','compression','sculpture','resolve'] as const
export type InflatePattern=typeof INFLATE_PATTERNS[number]
export interface CanvasInflateSettings {
 version:1;sourceMode:'single'|'pool'|'default';poolId:string|null
 amount:number;sourceMix:number;identity:number;speed:number;audioReactivity:number;impactStrength:number;recovery:number
 pattern:InflatePattern;patternChange:boolean;trigger:typeof CONTOUR_TRIGGERS[number];autoPerformance:boolean;bpmSync:boolean;transitionDuration:number;quality:typeof CONTOUR_QUALITIES[number];seed:number
 mask:'alpha'|'luminance'|'inverted'|'frame';threshold:number;profile:'pillow'|'dome'|'slab';volumeDepth:number;roundness:number;minimumIsland:number;geometryDetail:typeof CONTOUR_QUALITIES[number]
 pressureTravel:number;compression:number;orbit:number;pitch:number;dolly:number
 finish:'source'|'chrome'|'satin'|'solid';sourceColors:boolean;tint:string;metallic:number;roughness:number;lightSweep:number;ambient:number
}
export const DEFAULT_CANVAS_INFLATE_SETTINGS:CanvasInflateSettings={
 version:1,sourceMode:'single',poolId:null,amount:.65,sourceMix:0,identity:.7,speed:1,audioReactivity:.8,impactStrength:.65,recovery:.55,pattern:'pressurize',patternChange:false,trigger:'phrase',autoPerformance:false,bpmSync:false,transitionDuration:.65,quality:'auto',seed:84863,
 mask:'alpha',threshold:.5,profile:'pillow',volumeDepth:.5,roundness:.65,minimumIsland:0,geometryDetail:'auto',pressureTravel:.45,compression:.45,orbit:25,pitch:10,dolly:.1,finish:'source',sourceColors:true,tint:'#ffffff',metallic:.35,roughness:.35,lightSweep:.45,ambient:.3,
}
export function normalizeCanvasInflateSettings(value:unknown):CanvasInflateSettings{
 const v=value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{},d=DEFAULT_CANVAS_INFLATE_SETTINGS
 const n=(key:keyof CanvasInflateSettings,min=0,max=1)=>typeof v[key]==='number'&&Number.isFinite(v[key])?Math.max(min,Math.min(max,v[key] as number)):d[key] as number
 const choice=<T extends string>(key:keyof CanvasInflateSettings,values:readonly T[]):T=>values.find(x=>x===v[key])??d[key] as T
 return {version:1,sourceMode:choice('sourceMode',['single','pool','default']),poolId:typeof v.poolId==='string'&&v.poolId.trim()?v.poolId.trim():null,amount:n('amount'),sourceMix:n('sourceMix'),identity:n('identity'),speed:n('speed',0,4),audioReactivity:n('audioReactivity'),impactStrength:n('impactStrength'),recovery:n('recovery'),pattern:choice('pattern',INFLATE_PATTERNS),patternChange:v.patternChange===true,trigger:choice('trigger',CONTOUR_TRIGGERS),autoPerformance:v.autoPerformance===true&&v.patternChange!==true,bpmSync:v.bpmSync===true,transitionDuration:n('transitionDuration',0,3),quality:choice('quality',CONTOUR_QUALITIES),seed:Math.round(n('seed',0,0x7fffffff)),mask:choice('mask',['alpha','luminance','inverted','frame']),threshold:n('threshold'),profile:choice('profile',['pillow','dome','slab']),volumeDepth:n('volumeDepth'),roundness:n('roundness'),minimumIsland:n('minimumIsland',0,.01),geometryDetail:choice('geometryDetail',CONTOUR_QUALITIES),pressureTravel:n('pressureTravel'),compression:n('compression'),orbit:n('orbit',0,60),pitch:n('pitch',0,30),dolly:n('dolly',0,.3),finish:choice('finish',['source','chrome','satin','solid']),sourceColors:v.sourceColors!==false,tint:typeof v.tint==='string'&&/^#[\da-f]{6}$/i.test(v.tint)?v.tint:d.tint,metallic:n('metallic'),roughness:n('roughness',.05,1),lightSweep:n('lightSweep'),ambient:n('ambient')}
}
export const isInflateClean=(s:CanvasInflateSettings)=>s.amount===0||s.sourceMix===1||s.volumeDepth===0
export const inflateBudget=(q:CanvasInflateSettings['geometryDetail'])=>q==='low'?{analysis:256,edge:160,vertices:70000}:q==='high'?{analysis:768,edge:512,vertices:600000}:{analysis:512,edge:320,vertices:240000}
