export const CONTOUR_PATTERNS=['outward','inward','alternate','topography','echo','collapse'] as const
export const CONTOUR_TRIGGERS=['beat','kick','snare','downbeat','beat2','beat4','bar','bar4','bar8','phrase','drop'] as const
export const CONTOUR_QUALITIES=['auto','low','balanced','high'] as const
export type ContourPattern=typeof CONTOUR_PATTERNS[number]
export interface CanvasContourSettings {
 version:1;sourceMode:'single'|'pool'|'default';poolId:string|null
 amount:number;sourceMix:number;identity:number;speed:number;audioReactivity:number;impactStrength:number;recovery:number
 pattern:ContourPattern;patternChange:boolean;trigger:typeof CONTOUR_TRIGGERS[number];autoPerformance:boolean;bpmSync:boolean;transitionDuration:number;quality:typeof CONTOUR_QUALITIES[number];seed:number
 mask:'alpha'|'luminance'|'inverted'|'frame';threshold:number;presentation:'fill'|'outline'|'interior'
 count:number;spacing:number;lineWidth:number;extent:number;offset:number;preserveHoles:boolean
 direction:'outward'|'inward'|'both';propagation:number;echoLifetime:number;phaseSpread:number
 colorMode:'boundary'|'palette'|'mono';primary:string;accent:string;coreOpacity:number;outerFade:number;glow:number
}
export const DEFAULT_CANVAS_CONTOUR_SETTINGS:CanvasContourSettings={
 version:1,sourceMode:'single',poolId:null,amount:.65,sourceMix:0,identity:.7,speed:1,audioReactivity:.8,impactStrength:.65,recovery:.55,
 pattern:'outward',patternChange:false,trigger:'phrase',autoPerformance:false,bpmSync:false,transitionDuration:.65,quality:'auto',seed:39271,
 mask:'alpha',threshold:.5,presentation:'fill',count:10,spacing:.012,lineWidth:.28,extent:.18,offset:0,preserveHoles:true,
 direction:'outward',propagation:1,echoLifetime:2,phaseSpread:.5,colorMode:'boundary',primary:'#ffffff',accent:'#00d8e5',coreOpacity:1,outerFade:.7,glow:.15,
}
export function normalizeCanvasContourSettings(value:unknown):CanvasContourSettings{
 const v=value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{},d=DEFAULT_CANVAS_CONTOUR_SETTINGS
 const n=(key:keyof CanvasContourSettings,min=0,max=1)=>typeof v[key]==='number'&&Number.isFinite(v[key])?Math.max(min,Math.min(max,v[key] as number)):d[key] as number
 const choice=<T extends string>(key:keyof CanvasContourSettings,values:readonly T[]):T=>values.find(x=>x===v[key])??d[key] as T
 const color=(key:'primary'|'accent')=>typeof v[key]==='string'&&/^#[\da-f]{6}$/i.test(v[key] as string)?v[key] as string:d[key]
 return {version:1,sourceMode:choice('sourceMode',['single','pool','default']),poolId:typeof v.poolId==='string'&&v.poolId.trim()?v.poolId.trim():null,
 amount:n('amount'),sourceMix:n('sourceMix'),identity:n('identity'),speed:n('speed',0,4),audioReactivity:n('audioReactivity'),impactStrength:n('impactStrength'),recovery:n('recovery'),
 pattern:choice('pattern',CONTOUR_PATTERNS),patternChange:v.patternChange===true,trigger:choice('trigger',CONTOUR_TRIGGERS),autoPerformance:v.autoPerformance===true&&v.patternChange!==true,bpmSync:v.bpmSync===true,transitionDuration:n('transitionDuration',0,3),quality:choice('quality',CONTOUR_QUALITIES),seed:Math.round(n('seed',0,0x7fffffff)),
 mask:choice('mask',['alpha','luminance','inverted','frame']),threshold:n('threshold'),presentation:choice('presentation',['fill','outline','interior']),count:Math.round(n('count',1,32)),spacing:n('spacing',.002,.05),lineWidth:n('lineWidth',.05,.85),extent:n('extent',0,.4),offset:n('offset',-.1,.1),preserveHoles:v.preserveHoles!==false,
 direction:choice('direction',['outward','inward','both']),propagation:n('propagation',0,4),echoLifetime:n('echoLifetime',.25,4),phaseSpread:n('phaseSpread'),colorMode:choice('colorMode',['boundary','palette','mono']),primary:color('primary'),accent:color('accent'),coreOpacity:n('coreOpacity'),outerFade:n('outerFade'),glow:n('glow')}
}
export const isContourClean=(s:CanvasContourSettings)=>s.amount===0||s.sourceMix===1
export const contourAnalysisEdge=(q:CanvasContourSettings['quality'])=>q==='low'?256:q==='high'?768:512
