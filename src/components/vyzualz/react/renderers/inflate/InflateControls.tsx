import {useEffect,useRef,useState} from 'react'
import {useReactStore} from '../../../../../stores/reactStore'
import {Collapsible,NumberInputRow,SelectRow,SliderRow,ToggleRow,ColorRow} from '../../ReactControlRows'
import {INFLATE_PATTERNS,INFLATE_TRIGGERS,INFLATE_QUALITIES,DEFAULT_CANVAS_INFLATE_SETTINGS,type CanvasInflateSettings} from './InflateSettings'
export function InflateControls(){
 const s=useReactStore(x=>x.canvasPresetSettings.inflate),update=useReactStore(x=>x.setCanvasPresetSettings)
 const set=(patch:Partial<CanvasInflateSettings>)=>update({inflate:{...s,...patch}})
 const dragging=useRef(false),draftRef=useRef(s.threshold),[draft,setDraft]=useState(s.threshold)
 useEffect(()=>{if(!dragging.current){draftRef.current=s.threshold;setDraft(s.threshold)}},[s.threshold])
 const slider=(key:keyof CanvasInflateSettings,label:string,min=0,max=1,step=.01)=><SliderRow key={key} label={label} value={s[key] as number} min={min} max={max} step={step} formatValue={key==='orbit'||key==='pitch'?v=>`${Math.round(v)}°`:key==='speed'?v=>`${v.toFixed(2)}×`:key==='minimumIsland'?v=>`${(v*100).toFixed(2)}%`:key==='dolly'?v=>`${Math.round(v*100)}%`:undefined} onChange={v=>set({[key]:v})}/>
 const options=(values:readonly string[])=>values.map(value=>({value,label:value.replaceAll('-',' ').replace(/\b\w/g,c=>c.toUpperCase())}))
 const select=(key:keyof CanvasInflateSettings,label:string,values:readonly string[])=><SelectRow key={key} label={label} value={s[key] as string} options={options(values)} onChange={v=>set({[key]:v})}/>
 return <Collapsible label="INFLATE" defaultOpen>
  <Collapsible label="Form" defaultOpen>
   {slider('amount','Transformation')}{slider('sourceMix','Source Reconstruction')}{slider('identity','Identity Preservation')}
   <SelectRow label="Mask Source" value={s.mask} options={[{value:'alpha',label:'Alpha (Frame if Opaque)'},{value:'luminance',label:'Luminance'},{value:'inverted',label:'Inverted Luminance'},{value:'frame',label:'Full Frame'}]} onChange={v=>set({mask:v as CanvasInflateSettings['mask']})}/>
   {s.mask!=='frame'&&<SliderRow label="Mask Threshold" value={draft} onInteractionStart={()=>{dragging.current=true}} onInteractionEnd={()=>{dragging.current=false;set({threshold:draftRef.current})}} onChange={v=>{draftRef.current=v;setDraft(v);if(!dragging.current)set({threshold:v})}} description="Geometry updates after the threshold is committed."/>}
   <SelectRow label="Profile" value={s.profile} options={[{value:'pillow',label:'Pillow'},{value:'dome',label:'Local-width Dome'},{value:'slab',label:'Rounded Slab'}]} onChange={v=>set({profile:v as CanvasInflateSettings['profile']})}/>
   {slider('volumeDepth','Volume Depth')}{slider('roundness','Edge Roundness')}{slider('minimumIsland','Minimum Island Area',0,.01,.0001)}{select('geometryDetail','Geometry Detail',INFLATE_QUALITIES)}
  </Collapsible>
  <Collapsible label="Motion" defaultOpen>
   {slider('speed','Speed',0,4)}{slider('pressureTravel','Pressure Travel')}{slider('compression','Compression')}{slider('orbit','Orbit Range',0,60,1)}{slider('pitch','Pitch Range',0,30,1)}{slider('dolly','Camera Dolly',0,.3)}{slider('recovery','Recovery Speed')}
  </Collapsible>
  <Collapsible label="Material & Mood" defaultOpen>
   {select('finish','Finish',['source','chrome','satin','solid'])}
   <ToggleRow label="Source Colors" value={s.sourceColors} onChange={sourceColors=>set({sourceColors})}/>
   <ColorRow label="Tint" value={s.tint} onChange={tint=>set({tint})}/>
   {slider('metallic','Metallic')}{slider('roughness','Roughness',.05,1)}{slider('lightSweep','Light Sweep')}{slider('ambient','Ambient Light')}{select('quality','Quality',INFLATE_QUALITIES)}
   <NumberInputRow label="Seed" value={s.seed} min={0} max={0x7fffffff} step={1} onChange={seed=>set({seed})}/>
  </Collapsible>
  <Collapsible label="Audio & Choreography" defaultOpen>
   {slider('audioReactivity','Audio Reactivity')}{slider('impactStrength','Impact Strength')}
   <SelectRow label="Pattern" value={s.pattern} options={options(INFLATE_PATTERNS)} onChange={v=>set({pattern:v as CanvasInflateSettings['pattern'],autoPerformance:false})}/>
   <ToggleRow label="Pattern Change" value={s.patternChange} onChange={patternChange=>set({patternChange,...(patternChange?{autoPerformance:false}:{})})}/>
   {s.patternChange&&select('trigger','Trigger',INFLATE_TRIGGERS)}
   <ToggleRow label="Auto Performance" value={s.autoPerformance} onChange={autoPerformance=>set({autoPerformance,...(autoPerformance?{patternChange:false}:{})})}/>
   <ToggleRow label="Sync BPM" value={s.bpmSync} onChange={bpmSync=>set({bpmSync})}/>
   {slider('transitionDuration','Transition Duration',0,3,.05)}
  </Collapsible>
  <div className="rv-ctrl-action-row"><button type="button" className="rv-ctrl-toggle rv-canvas-recipe-reset" aria-label="Reset Inflate settings" onClick={()=>update({inflate:{...DEFAULT_CANVAS_INFLATE_SETTINGS}})}>Reset</button></div>
 </Collapsible>
}
