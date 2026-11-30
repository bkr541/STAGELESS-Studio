import {CONTOUR_QUALITIES,CONTOUR_TRIGGERS} from '../contour/ContourSettings'

/**
 * RIFT: the user's own wordmarks, logos and SVGs cut along straight lines that open and slide apart (CC Split, generalised to several
 * animated cuts), with a line-stack extrusion built from stepped copies of the outline, coloured sides (cyan/red split by default), glow,
 * downward streaks, grain, a close-up camera and procedural light-leak flashes.
 */
export const RIFT_PATTERNS=['slice','shatter','extrude','outline','flythrough','leak'] as const
export const RIFT_SCHEMES=['split','cyan','red','custom'] as const
export {CONTOUR_TRIGGERS as RIFT_TRIGGERS,CONTOUR_QUALITIES as RIFT_QUALITIES}
export type RiftPattern=typeof RIFT_PATTERNS[number]
export interface CanvasRiftSettings {
 version:1;sourceMode:'single'|'pool';poolId:string|null
 amount:number;sourceMix:number;mask:'alpha'|'luminance'|'inverted';threshold:number
 cuts:number;gap:number;slide:number;cutAngle:number;depth:number;lines:number;lineWeight:number;direction:number;frontFace:'white'|'source'|'hidden'
 scheme:typeof RIFT_SCHEMES[number];sideA:string;sideB:string;glow:number;streaks:number;chroma:number;grain:number;vignette:number;leak:number;fillBackground:boolean;background:string
 zoom:number;drift:number;speed:number;recovery:number
 audioReactivity:number;impactStrength:number;pattern:RiftPattern;patternChange:boolean;trigger:typeof CONTOUR_TRIGGERS[number];autoPerformance:boolean;bpmSync:boolean;transitionDuration:number
 quality:typeof CONTOUR_QUALITIES[number];seed:number
}
export const DEFAULT_CANVAS_RIFT_SETTINGS:CanvasRiftSettings={
 version:1,sourceMode:'single',poolId:null,amount:1,sourceMix:0,mask:'alpha',threshold:.5,
 cuts:2,gap:.35,slide:.25,cutAngle:35,depth:.45,lines:32,lineWeight:.35,direction:225,frontFace:'white',
 scheme:'split',sideA:'#18e6ff',sideB:'#ff2d55',glow:.5,streaks:.4,chroma:.3,grain:.3,vignette:.45,leak:.5,fillBackground:true,background:'#0a1317',
 zoom:.25,drift:.4,speed:1,recovery:.55,
 audioReactivity:.8,impactStrength:.75,pattern:'slice',patternChange:false,trigger:'bar',autoPerformance:false,bpmSync:true,transitionDuration:.5,
 quality:'auto',seed:24601,
}
export function normalizeCanvasRiftSettings(value:unknown):CanvasRiftSettings{
 const v=value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{},d=DEFAULT_CANVAS_RIFT_SETTINGS
 const n=(key:keyof CanvasRiftSettings,min=0,max=1)=>typeof v[key]==='number'&&Number.isFinite(v[key])?Math.max(min,Math.min(max,v[key] as number)):d[key] as number
 const choice=<T extends string>(key:keyof CanvasRiftSettings,values:readonly T[]):T=>values.find(x=>x===v[key])??d[key] as T
 const color=(key:'sideA'|'sideB'|'background')=>typeof v[key]==='string'&&/^#[\da-f]{6}$/i.test(v[key] as string)?v[key] as string:d[key]
 return {version:1,sourceMode:choice('sourceMode',['single','pool']),poolId:typeof v.poolId==='string'&&v.poolId.trim()?v.poolId.trim():null,
  amount:n('amount'),sourceMix:n('sourceMix'),mask:choice('mask',['alpha','luminance','inverted']),threshold:n('threshold',.02,.98),
  cuts:Math.round(n('cuts',1,4)),gap:n('gap'),slide:n('slide'),cutAngle:n('cutAngle',0,180),depth:n('depth'),lines:Math.round(n('lines',4,64)),lineWeight:n('lineWeight'),direction:n('direction',0,360),
  frontFace:choice('frontFace',['white','source','hidden']),scheme:choice('scheme',RIFT_SCHEMES),sideA:color('sideA'),sideB:color('sideB'),
  glow:n('glow'),streaks:n('streaks'),chroma:n('chroma'),grain:n('grain'),vignette:n('vignette'),leak:n('leak'),fillBackground:v.fillBackground!==false,background:color('background'),
  zoom:n('zoom'),drift:n('drift'),speed:n('speed',0,4),recovery:n('recovery'),audioReactivity:n('audioReactivity'),impactStrength:n('impactStrength'),
  pattern:choice('pattern',RIFT_PATTERNS),patternChange:v.patternChange===true,trigger:choice('trigger',CONTOUR_TRIGGERS),autoPerformance:v.autoPerformance===true&&v.patternChange!==true,
  bpmSync:v.bpmSync!==false,transitionDuration:n('transitionDuration',0,3),quality:choice('quality',CONTOUR_QUALITIES),seed:Math.round(n('seed',0,0x7fffffff))}
}
export const isRiftClean=(s:CanvasRiftSettings)=>s.amount===0||s.sourceMix===1
