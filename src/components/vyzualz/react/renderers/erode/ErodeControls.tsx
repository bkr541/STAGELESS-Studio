import {useReactStore} from '../../../../../stores/reactStore'
import {Collapsible,ColorRow,NumberInputRow,SelectRow,SliderRow,ToggleRow} from '../../ReactControlRows'
import {DEFAULT_CANVAS_ERODE_SETTINGS,ERODE_PATTERNS,ERODE_QUALITIES,ERODE_TRIGGERS,type CanvasErodeSettings} from './ErodeSettings'

const label=(value:string)=>value.replaceAll('-',' ').replace(/\b\w/g,c=>c.toUpperCase())
export function ErodeControls(){
 const s=useReactStore(x=>x.canvasPresetSettings.erode),update=useReactStore(x=>x.setCanvasPresetSettings)
 const set=(patch:Partial<CanvasErodeSettings>)=>update({erode:{...s,...patch}})
 const slider=(key:keyof CanvasErodeSettings,text:string,min=0,max=1,step=.01,description?:string)=><SliderRow key={key} label={text} description={description} value={s[key] as number} min={min} max={max} step={step} formatValue={key==='speed'?v=>`${v.toFixed(2)}×`:key==='smearAngle'?v=>`${Math.round(v)}°`:undefined} onChange={v=>set({[key]:v})}/>
 const options=(values:readonly string[])=>values.map(value=>({value,label:label(value)}))
 return <Collapsible label="ERODE" defaultOpen>
  <Collapsible label="Form" defaultOpen>
   {slider('amount','Transformation')}{slider('sourceMix','Source Mix')}
   <SelectRow label="Piece Detection" value={s.mask} options={[{value:'alpha',label:'Alpha (Brightness if Opaque)'},{value:'luminance',label:'Brightness'},{value:'inverted',label:'Inverted Brightness'}]} onChange={v=>set({mask:v as CanvasErodeSettings['mask']})}/>
   {slider('threshold','Detection Threshold',.02,.98)}{slider('erosion','Erosion Depth')}{slider('edgeBias','Edge Bias',0,1,.01,'Higher values erode from the edges inward, like decaying ink.')}
   {slider('readability','Readability Floor',0,1,.01,'The share of pieces that always stays legible.')}
  </Collapsible>
  <Collapsible label="Motion" defaultOpen>
   {slider('speed','Speed',0,4)}{slider('jitter','Baseline Jitter')}{slider('dropDistance','Drop Distance')}{slider('smearLength','Smear Length')}{slider('smearAngle','Smear Direction',0,360,1)}{slider('recovery','Recovery Speed')}
  </Collapsible>
  <Collapsible label="Material & Mood" defaultOpen>
   {slider('grunge','Ink Grunge')}{slider('grain','Film Grain')}{slider('dust','Dust & Scratches')}{slider('flicker','Flicker')}{slider('rgbSplit','RGB Split')}{slider('bloom','Bloom')}{slider('softness','Softness')}
   <ColorRow label="Tint" value={s.tint} onChange={tint=>set({tint})}/>
   <SelectRow label="Quality" value={s.quality} options={options(ERODE_QUALITIES)} onChange={v=>set({quality:v as CanvasErodeSettings['quality']})}/>
   <NumberInputRow label="Seed" value={s.seed} min={0} max={0x7fffffff} step={1} onChange={seed=>set({seed})}/>
  </Collapsible>
  <Collapsible label="Audio & Choreography" defaultOpen>
   {slider('audioReactivity','Audio Reactivity')}{slider('impactStrength','Impact Strength')}
   <SelectRow label="Pattern" value={s.pattern} options={options(ERODE_PATTERNS)} onChange={v=>set({pattern:v as CanvasErodeSettings['pattern'],autoPerformance:false})}/>
   <ToggleRow label="Pattern Change" value={s.patternChange} onChange={patternChange=>set({patternChange,...(patternChange?{autoPerformance:false}:{})})}/>
   {s.patternChange&&<SelectRow label="Trigger" value={s.trigger} options={options(ERODE_TRIGGERS)} onChange={v=>set({trigger:v as CanvasErodeSettings['trigger']})}/>}
   <ToggleRow label="Auto Performance" value={s.autoPerformance} onChange={autoPerformance=>set({autoPerformance,...(autoPerformance?{patternChange:false}:{})})}/>
   <ToggleRow label="Sync BPM" value={s.bpmSync} onChange={bpmSync=>set({bpmSync})}/>
   {slider('transitionDuration','Transition Duration',0,3,.05)}
  </Collapsible>
  <div className="rv-ctrl-action-row"><button type="button" className="rv-ctrl-toggle rv-canvas-recipe-reset" aria-label="Reset Erode settings" onClick={()=>update({erode:{...DEFAULT_CANVAS_ERODE_SETTINGS}})}>Reset</button></div>
 </Collapsible>
}
