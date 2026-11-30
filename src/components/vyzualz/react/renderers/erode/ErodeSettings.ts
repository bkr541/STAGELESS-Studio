import {CONTOUR_QUALITIES,CONTOUR_TRIGGERS} from '../contour/ContourSettings'

/**
 * ERODE: the user's own artwork split into pieces (the letters of a wordmark, the parts of a logo), each one typeset, eroded like decaying
 * ink, stuttered, smeared, scattered and reassembled with the music, under a film layer (grain, dust, scratches, flicker) and a lens layer
 * (RGB split, bloom, softness).
 */
export const ERODE_PATTERNS=['typeset','erode','stutter','smear','scatter','signal'] as const
export {CONTOUR_TRIGGERS as ERODE_TRIGGERS,CONTOUR_QUALITIES as ERODE_QUALITIES}
export type ErodePattern=typeof ERODE_PATTERNS[number]
export interface CanvasErodeSettings {
 version:1;sourceMode:'single'|'pool';poolId:string|null
 amount:number;sourceMix:number;mask:'alpha'|'luminance'|'inverted';threshold:number;erosion:number;edgeBias:number;readability:number
 speed:number;jitter:number;dropDistance:number;smearLength:number;smearAngle:number;recovery:number
 grunge:number;grain:number;dust:number;flicker:number;rgbSplit:number;bloom:number;softness:number;tint:string
 audioReactivity:number;impactStrength:number;pattern:ErodePattern;patternChange:boolean;trigger:typeof CONTOUR_TRIGGERS[number];autoPerformance:boolean;bpmSync:boolean;transitionDuration:number
 quality:typeof CONTOUR_QUALITIES[number];seed:number
}
export const DEFAULT_CANVAS_ERODE_SETTINGS:CanvasErodeSettings={
 version:1,sourceMode:'single',poolId:null,amount:1,sourceMix:0,mask:'alpha',threshold:.5,erosion:.55,edgeBias:.5,readability:.5,
 speed:1,jitter:.35,dropDistance:.4,smearLength:.45,smearAngle:0,recovery:.55,
 grunge:.6,grain:.35,dust:.4,flicker:.25,rgbSplit:.2,bloom:.35,softness:.15,tint:'#ffffff',
 audioReactivity:.8,impactStrength:.7,pattern:'erode',patternChange:false,trigger:'bar',autoPerformance:false,bpmSync:true,transitionDuration:.5,
 quality:'auto',seed:51337,
}
export function normalizeCanvasErodeSettings(value:unknown):CanvasErodeSettings{
 const v=value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{},d=DEFAULT_CANVAS_ERODE_SETTINGS
 const n=(key:keyof CanvasErodeSettings,min=0,max=1)=>typeof v[key]==='number'&&Number.isFinite(v[key])?Math.max(min,Math.min(max,v[key] as number)):d[key] as number
 const choice=<T extends string>(key:keyof CanvasErodeSettings,values:readonly T[]):T=>values.find(x=>x===v[key])??d[key] as T
 return {version:1,sourceMode:choice('sourceMode',['single','pool']),poolId:typeof v.poolId==='string'&&v.poolId.trim()?v.poolId.trim():null,
  amount:n('amount'),sourceMix:n('sourceMix'),mask:choice('mask',['alpha','luminance','inverted']),threshold:n('threshold',.02,.98),erosion:n('erosion'),edgeBias:n('edgeBias'),readability:n('readability'),
  speed:n('speed',0,4),jitter:n('jitter'),dropDistance:n('dropDistance'),smearLength:n('smearLength'),smearAngle:n('smearAngle',0,360),recovery:n('recovery'),
  grunge:n('grunge'),grain:n('grain'),dust:n('dust'),flicker:n('flicker'),rgbSplit:n('rgbSplit'),bloom:n('bloom'),softness:n('softness'),
  tint:typeof v.tint==='string'&&/^#[\da-f]{6}$/i.test(v.tint)?v.tint:d.tint,
  audioReactivity:n('audioReactivity'),impactStrength:n('impactStrength'),pattern:choice('pattern',ERODE_PATTERNS),patternChange:v.patternChange===true,trigger:choice('trigger',CONTOUR_TRIGGERS),
  autoPerformance:v.autoPerformance===true&&v.patternChange!==true,bpmSync:v.bpmSync!==false,transitionDuration:n('transitionDuration',0,3),quality:choice('quality',CONTOUR_QUALITIES),seed:Math.round(n('seed',0,0x7fffffff))}
}
/** Transformation 0 or full Source Mix shows the untouched original. */
export const isErodeClean=(s:CanvasErodeSettings)=>s.amount===0||s.sourceMix===1
