export const INLAY_PATTERNS=['current','impulse','interference','surge','overdrive','resolve'] as const
export const INLAY_MATERIALS=['ferro','thermal','spectral','plasma'] as const
export {CONTOUR_TRIGGERS as INLAY_TRIGGERS,CONTOUR_QUALITIES as INLAY_QUALITIES} from '../contour/ContourSettings'
import {CONTOUR_TRIGGERS,CONTOUR_QUALITIES} from '../contour/ContourSettings'
export type InlayPattern=typeof INLAY_PATTERNS[number]
export interface CanvasInlaySettings {
 version:1;sourceMode:'single'|'pool'|'default';poolId:string|null
 amount:number;sourceMix:number;identity:number;speed:number;audioReactivity:number;impactStrength:number;recovery:number
 pattern:InlayPattern;patternChange:boolean;trigger:typeof CONTOUR_TRIGGERS[number];autoPerformance:boolean;bpmSync:boolean;transitionDuration:number;quality:typeof CONTOUR_QUALITIES[number];seed:number
 material:typeof INLAY_MATERIALS[number];materialCycling:boolean
 mask:'alpha'|'luminance'|'inverted'|'frame';threshold:number;softness:number;presentation:'preserve'|'mask-only';detail:number;boundary:number
 flowDirection:number;turbulence:number;waveSpread:number;phaseSeparation:number
 colorTreatment:'source'|'replacement';palette:'source'|'mono'|'custom';primary:string;secondary:string;accent:string
 reflectivity:number;roughness:number;thermalContrast:number;spectralSpacing:number;plasmaInteraction:number;brightness:number;emission:number
}
export const DEFAULT_CANVAS_INLAY_SETTINGS:CanvasInlaySettings={
 version:1,sourceMode:'single',poolId:null,amount:.65,sourceMix:0,identity:.7,speed:1,audioReactivity:.8,impactStrength:.65,recovery:.55,
 pattern:'current',patternChange:false,trigger:'phrase',autoPerformance:false,bpmSync:false,transitionDuration:.65,quality:'auto',seed:62891,
 material:'ferro',materialCycling:false,mask:'alpha',threshold:.5,softness:.05,presentation:'preserve',detail:.55,boundary:.55,
 flowDirection:35,turbulence:.4,waveSpread:.5,phaseSeparation:.45,colorTreatment:'source',palette:'source',primary:'#202b3b',secondary:'#a6b5c8',accent:'#ffffff',
 reflectivity:.65,roughness:.3,thermalContrast:.55,spectralSpacing:.45,plasmaInteraction:.5,brightness:.55,emission:.25,
}
export function normalizeCanvasInlaySettings(value:unknown):CanvasInlaySettings{
 const v=value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{},d=DEFAULT_CANVAS_INLAY_SETTINGS
 const n=(key:keyof CanvasInlaySettings,min=0,max=1)=>typeof v[key]==='number'&&Number.isFinite(v[key])?Math.max(min,Math.min(max,v[key] as number)):d[key] as number
 const choice=<T extends string>(key:keyof CanvasInlaySettings,values:readonly T[]):T=>values.find(x=>x===v[key])??d[key] as T
 const color=(key:'primary'|'secondary'|'accent')=>typeof v[key]==='string'&&/^#[\da-f]{6}$/i.test(v[key] as string)?v[key] as string:d[key]
 return {version:1,sourceMode:choice('sourceMode',['single','pool','default']),poolId:typeof v.poolId==='string'&&v.poolId.trim()?v.poolId.trim():null,
 amount:n('amount'),sourceMix:n('sourceMix'),identity:n('identity'),speed:n('speed',0,4),audioReactivity:n('audioReactivity'),impactStrength:n('impactStrength'),recovery:n('recovery'),pattern:choice('pattern',INLAY_PATTERNS),patternChange:v.patternChange===true,trigger:choice('trigger',CONTOUR_TRIGGERS),autoPerformance:v.autoPerformance===true&&v.patternChange!==true,bpmSync:v.bpmSync===true,transitionDuration:n('transitionDuration',0,3),quality:choice('quality',CONTOUR_QUALITIES),seed:Math.round(n('seed',0,0x7fffffff)),
 material:choice('material',INLAY_MATERIALS),materialCycling:v.materialCycling===true,mask:choice('mask',['alpha','luminance','inverted','frame']),threshold:n('threshold'),softness:n('softness',0,.25),presentation:choice('presentation',['preserve','mask-only']),detail:n('detail'),boundary:n('boundary'),flowDirection:n('flowDirection',0,360),turbulence:n('turbulence'),waveSpread:n('waveSpread'),phaseSeparation:n('phaseSeparation'),colorTreatment:choice('colorTreatment',['source','replacement']),palette:choice('palette',['source','mono','custom']),primary:color('primary'),secondary:color('secondary'),accent:color('accent'),reflectivity:n('reflectivity'),roughness:n('roughness',.05,1),thermalContrast:n('thermalContrast'),spectralSpacing:n('spectralSpacing'),plasmaInteraction:n('plasmaInteraction'),brightness:n('brightness'),emission:n('emission')}
}
export const isInlayClean=(s:CanvasInlaySettings)=>s.amount===0||s.sourceMix===1
