import {CONTOUR_QUALITIES,CONTOUR_TRIGGERS} from '../contour/ContourSettings'

/**
 * STRATA: the user's own still images and SVGs rendered as a depth heat map. Relative depth comes from Depth Anything V2 Small (opaque raster
 * images) or from the source's alpha shape (SVG and transparent media); it is mapped through a heat palette (near dark, far glowing by default)
 * and performed with exposure pumps, palette cuts, depth waves, quantized strata, a sweeping focal plane and a depth-separated parallax drift.
 */
export const STRATA_PATTERNS=['glow','swap','sonar','strata','focus','surge'] as const
export const STRATA_PALETTES=['ember','infrared','aubergine','amber','plasma','abyss','custom'] as const
export const STRATA_DEPTH_SOURCES=['auto','model','shape','luminance'] as const
export {CONTOUR_TRIGGERS as STRATA_TRIGGERS,CONTOUR_QUALITIES as STRATA_QUALITIES}
export type StrataPattern=typeof STRATA_PATTERNS[number]
export type StrataPalette=typeof STRATA_PALETTES[number]

/** Five-stop ramps, far end last (sRGB hex). The first two follow the reference looks: Ember's crimson-to-gold, Amber Stage's flat amber field. */
export const STRATA_PALETTE_STOPS:Readonly<Record<Exclude<StrataPalette,'custom'>,readonly [string,string,string,string,string]>>={
 ember:['#000000','#2a0410','#7a0a1e','#d1261c','#ffd23a'],
 infrared:['#000000','#1b0640','#7a0d6e','#f04a1e','#fff1b8'],
 aubergine:['#000000','#14030f','#3a0726','#6b0f3c','#b3245a'],
 amber:['#000000','#3a0712','#a4161f','#e2561e','#f4a531'],
 plasma:['#020014','#2d0a6b','#8f1f9e','#f04c8c','#ffe0f4'],
 abyss:['#000000','#02101c','#05374f','#0f7b8a','#7ff3e6'],
}

export interface CanvasStrataSettings {
 version:1;sourceMode:'single'|'pool';poolId:string|null
 amount:number;sourceMix:number;depthSource:typeof STRATA_DEPTH_SOURCES[number];invert:boolean;near:number;far:number;gamma:number;detail:number
 palette:StrataPalette;primary:string;secondary:string;accent:string;exposure:number;bands:number;bandSoftness:number;rimLight:number;bloom:number
 parallax:number;focusWidth:number;waveSpread:number;speed:number;recovery:number
 audioReactivity:number;impactStrength:number;pattern:StrataPattern;patternChange:boolean;trigger:typeof CONTOUR_TRIGGERS[number];autoPerformance:boolean;bpmSync:boolean;transitionDuration:number
 paletteCycling:boolean;quality:typeof CONTOUR_QUALITIES[number];seed:number
}
export const DEFAULT_CANVAS_STRATA_SETTINGS:CanvasStrataSettings={
 version:1,sourceMode:'single',poolId:null,amount:1,sourceMix:0,depthSource:'auto',invert:false,near:0,far:1,gamma:1,detail:.6,
 palette:'ember',primary:'#2a0410',secondary:'#d1261c',accent:'#ffd23a',exposure:.25,bands:6,bandSoftness:.35,rimLight:.35,bloom:.4,
 parallax:.35,focusWidth:.3,waveSpread:.5,speed:1,recovery:.55,
 audioReactivity:.8,impactStrength:.7,pattern:'glow',patternChange:false,trigger:'bar',autoPerformance:false,bpmSync:true,transitionDuration:.5,
 paletteCycling:true,quality:'auto',seed:41077,
}
export function normalizeCanvasStrataSettings(value:unknown):CanvasStrataSettings{
 const v=value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{},d=DEFAULT_CANVAS_STRATA_SETTINGS
 const n=(key:keyof CanvasStrataSettings,min=0,max=1)=>typeof v[key]==='number'&&Number.isFinite(v[key])?Math.max(min,Math.min(max,v[key] as number)):d[key] as number
 const choice=<T extends string>(key:keyof CanvasStrataSettings,values:readonly T[]):T=>values.find(x=>x===v[key])??d[key] as T
 const color=(key:'primary'|'secondary'|'accent')=>typeof v[key]==='string'&&/^#[\da-f]{6}$/i.test(v[key] as string)?v[key] as string:d[key]
 // The depth window keeps at least 5% of range so the ramp never collapses to a single step.
 let near=n('near'),far=n('far');if(far-near<.05){far=Math.min(1,near+.05);near=far-.05}
 return {version:1,sourceMode:choice('sourceMode',['single','pool']),poolId:typeof v.poolId==='string'&&v.poolId.trim()?v.poolId.trim():null,
  amount:n('amount'),sourceMix:n('sourceMix'),depthSource:choice('depthSource',STRATA_DEPTH_SOURCES),invert:v.invert===true,
  near,far,gamma:n('gamma',.25,4),detail:n('detail'),
  palette:choice('palette',STRATA_PALETTES),primary:color('primary'),secondary:color('secondary'),accent:color('accent'),exposure:n('exposure'),
  bands:Math.round(n('bands',0,16)),bandSoftness:n('bandSoftness'),rimLight:n('rimLight'),bloom:n('bloom'),parallax:n('parallax'),focusWidth:n('focusWidth',.05,1),waveSpread:n('waveSpread'),
  speed:n('speed',0,4),recovery:n('recovery'),audioReactivity:n('audioReactivity'),impactStrength:n('impactStrength'),pattern:choice('pattern',STRATA_PATTERNS),
  patternChange:v.patternChange===true,trigger:choice('trigger',CONTOUR_TRIGGERS),autoPerformance:v.autoPerformance===true&&v.patternChange!==true,bpmSync:v.bpmSync!==false,
  transitionDuration:n('transitionDuration',0,3),paletteCycling:v.paletteCycling!==false,quality:choice('quality',CONTOUR_QUALITIES),seed:Math.round(n('seed',0,0x7fffffff))}
}
/** Amount 0 or full Source Mix shows the untouched original. */
export const isStrataClean=(s:CanvasStrataSettings)=>s.amount===0||s.sourceMix===1
