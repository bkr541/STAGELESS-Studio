import {CONTOUR_TRIGGERS,CONTOUR_QUALITIES} from '../contour/ContourSettings'
export {CONTOUR_TRIGGERS as MEMBRANE_TRIGGERS,CONTOUR_QUALITIES as MEMBRANE_QUALITIES} from '../contour/ContourSettings'
export const MEMBRANE_PATTERNS=['suspended','impact','tension','torsion','release','flatten'] as const
export type MembranePattern=typeof MEMBRANE_PATTERNS[number]
export interface CanvasMembraneSettings {
 version:1;sourceMode:'single'|'pool'|'default';poolId:string|null
 amount:number;sourceMix:number;identity:number;speed:number;audioReactivity:number;impactStrength:number;recovery:number
 pattern:MembranePattern;patternChange:boolean;trigger:typeof CONTOUR_TRIGGERS[number];autoPerformance:boolean;bpmSync:boolean;transitionDuration:number;quality:typeof CONTOUR_QUALITIES[number];seed:number
 presentation:'cutout'|'surface';anchors:'corners'|'edges'|'suspended'|'free';meshDetail:typeof CONTOUR_QUALITIES[number]
 stiffness:number;bendResistance:number;stretchLimit:number;tension:number;wind:number;windDirection:number;damping:number;foldDepth:number;torsion:number;impactLocation:'center'|'left'|'right'|'alternating';cameraSway:number
 finish:'fabric'|'satin'|'foil'|'matte';surfaceColor:string;sourceColors:boolean;roughness:number;light:number;backFace:'mirrored'|'solid'
}
export const DEFAULT_CANVAS_MEMBRANE_SETTINGS:CanvasMembraneSettings={
 version:1,sourceMode:'single',poolId:null,amount:.65,sourceMix:0,identity:.7,speed:1,audioReactivity:.8,impactStrength:.65,recovery:.55,pattern:'suspended',patternChange:false,trigger:'phrase',autoPerformance:false,bpmSync:false,transitionDuration:.65,quality:'auto',seed:73129,
 presentation:'cutout',anchors:'edges',meshDetail:'auto',stiffness:.65,bendResistance:.45,stretchLimit:.08,tension:.55,wind:.3,windDirection:0,damping:.55,foldDepth:.5,torsion:.3,impactLocation:'alternating',cameraSway:10,finish:'satin',surfaceColor:'#202b3b',sourceColors:true,roughness:.45,light:.55,backFace:'mirrored',
}
export function normalizeCanvasMembraneSettings(value:unknown):CanvasMembraneSettings{
 const v=value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{},d=DEFAULT_CANVAS_MEMBRANE_SETTINGS
 const n=(key:keyof CanvasMembraneSettings,min=0,max=1)=>typeof v[key]==='number'&&Number.isFinite(v[key])?Math.max(min,Math.min(max,v[key] as number)):d[key] as number
 const choice=<T extends string>(key:keyof CanvasMembraneSettings,values:readonly T[]):T=>values.find(x=>x===v[key])??d[key] as T
 return {version:1,sourceMode:choice('sourceMode',['single','pool','default']),poolId:typeof v.poolId==='string'&&v.poolId.trim()?v.poolId.trim():null,
 amount:n('amount'),sourceMix:n('sourceMix'),identity:n('identity'),speed:n('speed',0,4),audioReactivity:n('audioReactivity'),impactStrength:n('impactStrength'),recovery:n('recovery'),pattern:choice('pattern',MEMBRANE_PATTERNS),patternChange:v.patternChange===true,trigger:choice('trigger',CONTOUR_TRIGGERS),autoPerformance:v.autoPerformance===true&&v.patternChange!==true,bpmSync:v.bpmSync===true,transitionDuration:n('transitionDuration',0,3),quality:choice('quality',CONTOUR_QUALITIES),seed:Math.round(n('seed',0,0x7fffffff)),
 presentation:choice('presentation',['cutout','surface']),anchors:choice('anchors',['corners','edges','suspended','free']),meshDetail:choice('meshDetail',CONTOUR_QUALITIES),stiffness:n('stiffness'),bendResistance:n('bendResistance'),stretchLimit:n('stretchLimit',0,.2),tension:n('tension'),wind:n('wind'),windDirection:n('windDirection',0,360),damping:n('damping'),foldDepth:n('foldDepth'),torsion:n('torsion'),impactLocation:choice('impactLocation',['center','left','right','alternating']),cameraSway:n('cameraSway',0,30),finish:choice('finish',['fabric','satin','foil','matte']),surfaceColor:typeof v.surfaceColor==='string'&&/^#[\da-f]{6}$/i.test(v.surfaceColor)?v.surfaceColor:d.surfaceColor,sourceColors:v.sourceColors!==false,roughness:n('roughness',.05,1),light:n('light'),backFace:choice('backFace',['mirrored','solid'])}
}
export const isMembraneClean=(s:CanvasMembraneSettings)=>s.amount===0||s.sourceMix===1
export function membraneGrid(width:number,height:number,quality:CanvasMembraneSettings['meshDetail']){
 const ratio=Math.max(1/32,Math.min(32,width/Math.max(1,height))),short=quality==='low'?16:quality==='high'?54:32
 const x=ratio>=1?Math.min(80,Math.round(short*ratio)):short,y=ratio>=1?short:Math.min(80,Math.round(short/ratio))
 return {columns:Math.max(4,x),rows:Math.max(4,y),aspectX:ratio>=1?ratio:1,aspectY:ratio>=1?1:1/ratio}
}
