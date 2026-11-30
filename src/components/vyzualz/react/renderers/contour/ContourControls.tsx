import {useReactStore} from '../../../../../stores/reactStore'
import {Collapsible,NumberInputRow,SelectRow,SliderRow,ToggleRow,ColorRow} from '../../ReactControlRows'
import {CONTOUR_PATTERNS,CONTOUR_TRIGGERS,CONTOUR_QUALITIES,DEFAULT_CANVAS_CONTOUR_SETTINGS,type CanvasContourSettings} from './ContourSettings'
export function ContourControls(){
 const s=useReactStore(x=>x.canvasPresetSettings.contour),update=useReactStore(x=>x.setCanvasPresetSettings)
 const set=(patch:Partial<CanvasContourSettings>)=>update({contour:{...s,...patch}})
 const format=(key:keyof CanvasContourSettings)=>['spacing','extent','offset','lineWidth'].includes(key)?(v:number)=>`${(v*100).toFixed(1)}%`:['speed','propagation'].includes(key)?(v:number)=>`${v.toFixed(2)}×`:undefined
 const slider=(key:keyof CanvasContourSettings,label:string,min=0,max=1,step=.01)=><SliderRow key={key} label={label} value={s[key] as number} min={min} max={max} step={step} formatValue={format(key)} onChange={v=>set({[key]:v})}/>
 const options=(values:readonly string[])=>values.map(value=>({value,label:value.replaceAll('-',' ').replace(/\b\w/g,c=>c.toUpperCase())}))
 return <Collapsible label="CONTOUR" defaultOpen>
  <Collapsible label="Form" defaultOpen>
   {slider('amount','Transformation')}{slider('sourceMix','Source Reconstruction')}{slider('identity','Identity Preservation')}
   <SelectRow label="Mask Source" value={s.mask} options={[{value:'alpha',label:'Alpha (Frame if Opaque)'},{value:'luminance',label:'Luminance'},{value:'inverted',label:'Inverted Luminance'},{value:'frame',label:'Full Frame'}]} onChange={v=>set({mask:v as CanvasContourSettings['mask']})}/>
   {s.mask!=='frame'&&slider('threshold','Mask Threshold')}
   <SelectRow label="Presentation" value={s.presentation} options={[{value:'fill',label:'Fill + Bands'},{value:'outline',label:'Outline Only'},{value:'interior',label:'Interior Bands'}]} onChange={v=>set({presentation:v as CanvasContourSettings['presentation']})}/>
   {slider('count','Contour Count',1,32,1)}{slider('spacing','Spacing (Source Short Edge)',.002,.05,.001)}{slider('lineWidth','Line Width',.05,.85)}{slider('extent','Max Extent',0,.4)}{slider('offset','Boundary Offset',-.1,.1,.001)}
   <ToggleRow label="Preserve Negative Space" value={s.preserveHoles} onChange={preserveHoles=>set({preserveHoles})}/>
  </Collapsible>
  <Collapsible label="Motion" defaultOpen>
   {slider('speed','Speed',0,4)}
   <SelectRow label="Direction" value={s.direction} options={options(['outward','inward','both'])} onChange={v=>set({direction:v as CanvasContourSettings['direction']})}/>
   {slider('propagation','Propagation Speed',0,4)}{slider('echoLifetime','Echo Lifetime (Beats / Seconds)',.25,4,.05)}{slider('phaseSpread','Phase Spread')}{slider('recovery','Recovery Speed')}
  </Collapsible>
  <Collapsible label="Material & Mood" defaultOpen>
   <SelectRow label="Color Mode" value={s.colorMode} options={[{value:'boundary',label:'Source Boundary'},{value:'palette',label:'Palette'},{value:'mono',label:'Monochrome'}]} onChange={v=>set({colorMode:v as CanvasContourSettings['colorMode']})}/>
   {s.colorMode!=='boundary'&&<ColorRow label="Primary Color" value={s.primary} onChange={primary=>set({primary})}/>}
   {s.colorMode==='palette'&&<ColorRow label="Accent Color" value={s.accent} onChange={accent=>set({accent})}/>}
   {slider('coreOpacity','Core Opacity')}{slider('outerFade','Outer Fade')}{slider('glow','Glow')}
   <SelectRow label="Quality" value={s.quality} options={options(CONTOUR_QUALITIES)} onChange={v=>set({quality:v as CanvasContourSettings['quality']})}/>
   <NumberInputRow label="Seed" value={s.seed} min={0} max={0x7fffffff} step={1} onChange={seed=>set({seed})}/>
  </Collapsible>
  <Collapsible label="Audio & Choreography" defaultOpen>
   {slider('audioReactivity','Audio Reactivity')}{slider('impactStrength','Impact Strength')}
   <SelectRow label="Pattern" value={s.pattern} options={options(CONTOUR_PATTERNS)} onChange={v=>set({pattern:v as CanvasContourSettings['pattern'],autoPerformance:false})}/>
   <ToggleRow label="Pattern Change" value={s.patternChange} onChange={patternChange=>set({patternChange,...(patternChange?{autoPerformance:false}:{})})}/>
   {s.patternChange&&<SelectRow label="Trigger" value={s.trigger} options={options(CONTOUR_TRIGGERS)} onChange={v=>set({trigger:v as CanvasContourSettings['trigger']})}/>}
   <ToggleRow label="Auto Performance" value={s.autoPerformance} onChange={autoPerformance=>set({autoPerformance,...(autoPerformance?{patternChange:false}:{})})}/>
   <ToggleRow label="Sync BPM" value={s.bpmSync} onChange={bpmSync=>set({bpmSync})}/>
   {slider('transitionDuration','Transition Duration',0,3,.05)}
  </Collapsible>
  <div className="rv-ctrl-action-row"><button type="button" className="rv-ctrl-toggle rv-canvas-recipe-reset" aria-label="Reset Contour settings" onClick={()=>update({contour:{...DEFAULT_CANVAS_CONTOUR_SETTINGS}})}>Reset</button></div>
 </Collapsible>
}
