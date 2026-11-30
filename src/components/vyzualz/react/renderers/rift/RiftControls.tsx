import {useReactStore} from '../../../../../stores/reactStore'
import {Collapsible,ColorRow,NumberInputRow,SelectRow,SliderRow,ToggleRow} from '../../ReactControlRows'
import {DEFAULT_CANVAS_RIFT_SETTINGS,RIFT_PATTERNS,RIFT_QUALITIES,RIFT_SCHEMES,RIFT_TRIGGERS,type CanvasRiftSettings} from './RiftSettings'

const label=(value:string)=>value.replaceAll('-',' ').replace(/\b\w/g,c=>c.toUpperCase())
const SCHEME_LABELS:Record<string,string>={split:'Split (Cyan / Red)',cyan:'Cyan',red:'Red',custom:'Custom'}
export function RiftControls(){
 const s=useReactStore(x=>x.canvasPresetSettings.rift),update=useReactStore(x=>x.setCanvasPresetSettings)
 const set=(patch:Partial<CanvasRiftSettings>)=>update({rift:{...s,...patch}})
 const slider=(key:keyof CanvasRiftSettings,text:string,min=0,max=1,step=.01,description?:string)=><SliderRow key={key} label={text} description={description} value={s[key] as number} min={min} max={max} step={step} formatValue={key==='speed'?v=>`${v.toFixed(2)}×`:key==='cutAngle'||key==='direction'?v=>`${Math.round(v)}°`:key==='cuts'||key==='lines'?v=>String(Math.round(v)):undefined} onChange={v=>set({[key]:v})}/>
 return <Collapsible label="RIFT" defaultOpen>
  <Collapsible label="Form" defaultOpen>
   {slider('amount','Transformation')}{slider('sourceMix','Source Mix')}
   <SelectRow label="Shape Detection" value={s.mask} options={[{value:'alpha',label:'Alpha (Full Frame if Opaque)'},{value:'luminance',label:'Brightness'},{value:'inverted',label:'Inverted Brightness'}]} onChange={v=>set({mask:v as CanvasRiftSettings['mask']})}/>
   {s.mask!=='alpha'&&slider('threshold','Detection Threshold',.02,.98)}
   {slider('cuts','Cuts',1,4,1)}{slider('gap','Cut Gap')}{slider('slide','Cut Slide')}{slider('cutAngle','Cut Angle',0,180,1)}
   {slider('depth','Extrusion Depth')}{slider('lines','Extrusion Lines',4,64,1)}{slider('lineWeight','Line Weight')}{slider('direction','Extrusion Direction',0,360,1)}
   <SelectRow label="Front Face" value={s.frontFace} options={[{value:'white',label:'White'},{value:'source',label:'Source Colors'},{value:'hidden',label:'Hidden (Lines Only)'}]} onChange={v=>set({frontFace:v as CanvasRiftSettings['frontFace']})}/>
  </Collapsible>
  <Collapsible label="Motion" defaultOpen>
   {slider('speed','Speed',0,4)}{slider('zoom','Close-Up Zoom')}{slider('drift','Camera Drift')}{slider('recovery','Recovery Speed')}
  </Collapsible>
  <Collapsible label="Material & Mood" defaultOpen>
   <SelectRow label="Side Colors" value={s.scheme} options={RIFT_SCHEMES.map(value=>({value,label:SCHEME_LABELS[value]!}))} onChange={v=>set({scheme:v as CanvasRiftSettings['scheme']})}/>
   {s.scheme==='custom'&&<><ColorRow label="Side Color A" value={s.sideA} onChange={sideA=>set({sideA})}/><ColorRow label="Side Color B" value={s.sideB} onChange={sideB=>set({sideB})}/></>}
   {slider('glow','Glow')}{slider('streaks','Streaks')}{slider('chroma','Chromatic Edge')}{slider('grain','Grain')}{slider('vignette','Vignette')}{slider('leak','Light Leak')}
   <ToggleRow label="Fill Background" description="Off: transparent around the artwork." value={s.fillBackground} onChange={fillBackground=>set({fillBackground})}/>
   {s.fillBackground&&<ColorRow label="Background" value={s.background} onChange={background=>set({background})}/>}
   <SelectRow label="Quality" value={s.quality} options={RIFT_QUALITIES.map(value=>({value,label:label(value)}))} onChange={v=>set({quality:v as CanvasRiftSettings['quality']})}/>
   <NumberInputRow label="Seed" value={s.seed} min={0} max={0x7fffffff} step={1} onChange={seed=>set({seed})}/>
  </Collapsible>
  <Collapsible label="Audio & Choreography" defaultOpen>
   {slider('audioReactivity','Audio Reactivity')}{slider('impactStrength','Impact Strength')}
   <SelectRow label="Pattern" value={s.pattern} options={RIFT_PATTERNS.map(value=>({value,label:label(value)}))} onChange={v=>set({pattern:v as CanvasRiftSettings['pattern'],autoPerformance:false})}/>
   <ToggleRow label="Pattern Change" value={s.patternChange} onChange={patternChange=>set({patternChange,...(patternChange?{autoPerformance:false}:{})})}/>
   {s.patternChange&&<SelectRow label="Trigger" value={s.trigger} options={RIFT_TRIGGERS.map(value=>({value,label:label(value)}))} onChange={v=>set({trigger:v as CanvasRiftSettings['trigger']})}/>}
   <ToggleRow label="Auto Performance" value={s.autoPerformance} onChange={autoPerformance=>set({autoPerformance,...(autoPerformance?{patternChange:false}:{})})}/>
   <ToggleRow label="Sync BPM" value={s.bpmSync} onChange={bpmSync=>set({bpmSync})}/>
   {slider('transitionDuration','Transition Duration',0,3,.05)}
  </Collapsible>
  <div className="rv-ctrl-action-row"><button type="button" className="rv-ctrl-toggle rv-canvas-recipe-reset" aria-label="Reset Rift settings" onClick={()=>update({rift:{...DEFAULT_CANVAS_RIFT_SETTINGS}})}>Reset</button></div>
 </Collapsible>
}
