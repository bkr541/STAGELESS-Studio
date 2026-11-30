import {useReactStore} from '../../../../../stores/reactStore'
import {Collapsible,ColorRow,NumberInputRow,SelectRow,SliderRow,ToggleRow} from '../../ReactControlRows'
import {DEFAULT_CANVAS_STRATA_SETTINGS,STRATA_DEPTH_SOURCES,STRATA_PALETTES,STRATA_PATTERNS,STRATA_QUALITIES,STRATA_TRIGGERS,type CanvasStrataSettings} from './StrataSettings'

const label=(value:string)=>value.replaceAll('-',' ').replace(/\b\w/g,c=>c.toUpperCase())
const PATTERN_LABELS:Record<string,string>={glow:'Glow',swap:'Palette Swap',sonar:'Sonar',strata:'Strata',focus:'Focus Sweep',surge:'Surge'}
const DEPTH_LABELS:Record<string,string>={auto:'Auto (Model for Photos, Shape for SVG)',model:'Depth Model',shape:'Shape (Alpha)',luminance:'Brightness'}
const PALETTE_LABELS:Record<string,string>={ember:'Ember',infrared:'Infrared',aubergine:'Aubergine',amber:'Amber Stage',plasma:'Plasma',abyss:'Abyss',custom:'Custom'}

export function StrataControls(){
 const s=useReactStore(x=>x.canvasPresetSettings.strata),update=useReactStore(x=>x.setCanvasPresetSettings)
 const set=(patch:Partial<CanvasStrataSettings>)=>update({strata:{...s,...patch}})
 const slider=(key:keyof CanvasStrataSettings,text:string,min=0,max=1,step=.01,description?:string)=><SliderRow key={key} label={text} description={description} value={s[key] as number} min={min} max={max} step={step} formatValue={key==='speed'?v=>`${v.toFixed(2)}×`:key==='bands'?v=>v===0?'Off':String(Math.round(v)):key==='gamma'?v=>v.toFixed(2):undefined} onChange={v=>set({[key]:v})}/>
 const options=(values:readonly string[],names:Record<string,string>={})=>values.map(value=>({value,label:names[value]??label(value)}))
 return <Collapsible label="STRATA" defaultOpen>
  <Collapsible label="Form" defaultOpen>
   {slider('amount','Transformation')}{slider('sourceMix','Source Mix')}
   <SelectRow label="Depth Source" value={s.depthSource} options={options(STRATA_DEPTH_SOURCES,DEPTH_LABELS)} onChange={v=>set({depthSource:v as CanvasStrataSettings['depthSource']})}/>
   <ToggleRow label="Invert Depth" description="Off: near is dark and the distance glows. On: near glows." value={s.invert} onChange={invert=>set({invert})}/>
   {slider('near','Near Limit')}{slider('far','Far Limit')}{slider('gamma','Depth Curve',.25,4)}{slider('detail','Edge Detail')}
   {slider('bands','Strata Bands',0,16,1)}{s.bands>0&&slider('bandSoftness','Band Softness')}
  </Collapsible>
  <Collapsible label="Motion" defaultOpen>
   {slider('speed','Speed',0,4)}{slider('parallax','Depth Parallax')}{slider('focusWidth','Focus Width',.05,1)}{slider('waveSpread','Wave Spread')}{slider('recovery','Recovery Speed')}
  </Collapsible>
  <Collapsible label="Material & Mood" defaultOpen>
   <SelectRow label="Palette" value={s.palette} options={options(STRATA_PALETTES,PALETTE_LABELS)} onChange={v=>set({palette:v as CanvasStrataSettings['palette']})}/>
   {s.palette==='custom'&&<><ColorRow label="Near Color" value={s.primary} onChange={primary=>set({primary})}/><ColorRow label="Mid Color" value={s.secondary} onChange={secondary=>set({secondary})}/><ColorRow label="Far Color" value={s.accent} onChange={accent=>set({accent})}/></>}
   {slider('exposure','Exposure')}{slider('rimLight','Rim Light')}{slider('bloom','Far Glow')}
   <SelectRow label="Quality" value={s.quality} options={options(STRATA_QUALITIES)} onChange={v=>set({quality:v as CanvasStrataSettings['quality']})}/>
   <NumberInputRow label="Seed" value={s.seed} min={0} max={0x7fffffff} step={1} onChange={seed=>set({seed})}/>
  </Collapsible>
  <Collapsible label="Audio & Choreography" defaultOpen>
   {slider('audioReactivity','Audio Reactivity')}{slider('impactStrength','Impact Strength')}
   <SelectRow label="Pattern" value={s.pattern} options={options(STRATA_PATTERNS,PATTERN_LABELS)} onChange={v=>set({pattern:v as CanvasStrataSettings['pattern'],autoPerformance:false})}/>
   <ToggleRow label="Pattern Change" value={s.patternChange} onChange={patternChange=>set({patternChange,...(patternChange?{autoPerformance:false}:{})})}/>
   {s.patternChange&&<SelectRow label="Trigger" value={s.trigger} options={options(STRATA_TRIGGERS)} onChange={v=>set({trigger:v as CanvasStrataSettings['trigger']})}/>}
   <ToggleRow label="Auto Performance" value={s.autoPerformance} onChange={autoPerformance=>set({autoPerformance,...(autoPerformance?{patternChange:false}:{})})}/>
   <ToggleRow label="Palette Cycling" description="Palette cuts on the trigger, every bar in Palette Swap and Surge, and on a drop." value={s.paletteCycling} onChange={paletteCycling=>set({paletteCycling})}/>
   <ToggleRow label="Sync BPM" value={s.bpmSync} onChange={bpmSync=>set({bpmSync})}/>
   {slider('transitionDuration','Transition Duration',0,3,.05)}
  </Collapsible>
  <div className="rv-ctrl-action-row"><button type="button" className="rv-ctrl-toggle rv-canvas-recipe-reset" aria-label="Reset Strata settings" onClick={()=>update({strata:{...DEFAULT_CANVAS_STRATA_SETTINGS}})}>Reset</button></div>
 </Collapsible>
}
