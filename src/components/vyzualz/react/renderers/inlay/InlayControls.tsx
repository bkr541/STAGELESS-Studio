import {useReactStore} from '../../../../../stores/reactStore'
import {Collapsible,NumberInputRow,SelectRow,SliderRow,ToggleRow,ColorRow} from '../../ReactControlRows'
import {INLAY_MATERIALS,INLAY_PATTERNS,INLAY_TRIGGERS,INLAY_QUALITIES,DEFAULT_CANVAS_INLAY_SETTINGS,type CanvasInlaySettings} from './InlaySettings'
export function InlayControls(){
 const s=useReactStore(x=>x.canvasPresetSettings.inlay),update=useReactStore(x=>x.setCanvasPresetSettings)
 const set=(patch:Partial<CanvasInlaySettings>)=>update({inlay:{...s,...patch}})
 const slider=(key:keyof CanvasInlaySettings,label:string,min=0,max=1,step=.01)=><SliderRow key={key} label={label} value={s[key] as number} min={min} max={max} step={step} formatValue={key==='flowDirection'?v=>`${Math.round(v)}°`:key==='speed'?v=>`${v.toFixed(2)}×`:key==='softness'?v=>`${Math.round(v*100)}%`:undefined} onChange={v=>set({[key]:v})}/>
 const options=(values:readonly string[])=>values.map(value=>({value,label:value.replaceAll('-',' ').replace(/\b\w/g,c=>c.toUpperCase())}))
 const relevant=(material:CanvasInlaySettings['material'])=>s.material===material||s.materialCycling
 return <Collapsible label="INLAY" defaultOpen>
  <Collapsible label="Form" defaultOpen>
   {slider('amount','Transformation')}{slider('sourceMix','Source Reconstruction')}{slider('identity','Identity Preservation')}
   <SelectRow label="Material" value={s.material} options={options(INLAY_MATERIALS)} onChange={v=>set({material:v as CanvasInlaySettings['material']})}/>
   <SelectRow label="Mask Source" value={s.mask} options={[{value:'alpha',label:'Alpha (Frame if Opaque)'},{value:'luminance',label:'Luminance'},{value:'inverted',label:'Inverted Luminance'},{value:'frame',label:'Full Frame'}]} onChange={v=>set({mask:v as CanvasInlaySettings['mask']})}/>
   {(s.mask==='luminance'||s.mask==='inverted')&&<>{slider('threshold','Mask Threshold')}{slider('softness','Mask Softness',0,.25)}</>}
   <SelectRow label="Mask Presentation" value={s.presentation} options={[{value:'preserve',label:'Preserve Unaffected'},{value:'mask-only',label:'Mask Only'}]} onChange={v=>set({presentation:v as CanvasInlaySettings['presentation']})}/>
   {slider('detail','Detail / Density')}{slider('boundary','Boundary Influence')}
  </Collapsible>
  <Collapsible label="Motion" defaultOpen>
   {slider('speed','Speed',0,4)}{slider('flowDirection','Flow Direction',0,360,1)}{slider('turbulence','Flow Turbulence')}{slider('waveSpread','Wave Spread')}{slider('phaseSeparation','Phase Separation')}{slider('recovery','Recovery Speed')}
   <ToggleRow label="Material Cycling" description="Allows material changes during Auto Performance or Pattern Change." value={s.materialCycling} onChange={materialCycling=>set({materialCycling})}/>
  </Collapsible>
  <Collapsible label="Material & Mood" defaultOpen>
   <SelectRow label="Color Treatment" value={s.colorTreatment} options={[{value:'source',label:'Source Modulation'},{value:'replacement',label:'Material Replacement'}]} onChange={v=>set({colorTreatment:v as CanvasInlaySettings['colorTreatment']})}/>
   <SelectRow label="Palette" value={s.palette} options={[{value:'source',label:'Source Colors'},{value:'mono',label:'Monochrome'},{value:'custom',label:'Custom Ramp'}]} onChange={v=>set({palette:v as CanvasInlaySettings['palette']})}/>
   {s.palette!=='source'&&<ColorRow label="Primary Color" value={s.primary} onChange={primary=>set({primary})}/>}
   {s.palette==='custom'&&<><ColorRow label="Secondary Color" value={s.secondary} onChange={secondary=>set({secondary})}/><ColorRow label="Accent Color" value={s.accent} onChange={accent=>set({accent})}/></>}
   {relevant('ferro')&&<>{slider('reflectivity','Reflectivity')}{slider('roughness','Roughness',.05,1)}</>}
   {relevant('thermal')&&slider('thermalContrast','Thermal Contrast')}{relevant('spectral')&&slider('spectralSpacing','Spectral Spacing')}{relevant('plasma')&&slider('plasmaInteraction','Plasma Interaction')}
   {slider('brightness','Brightness')}{slider('emission','Internal Emission')}
   <SelectRow label="Quality" value={s.quality} options={options(INLAY_QUALITIES)} onChange={v=>set({quality:v as CanvasInlaySettings['quality']})}/>
   <NumberInputRow label="Seed" value={s.seed} min={0} max={0x7fffffff} step={1} onChange={seed=>set({seed})}/>
  </Collapsible>
  <Collapsible label="Audio & Choreography" defaultOpen>
   {slider('audioReactivity','Audio Reactivity')}{slider('impactStrength','Impact Strength')}
   <SelectRow label="Pattern" value={s.pattern} options={options(INLAY_PATTERNS)} onChange={v=>set({pattern:v as CanvasInlaySettings['pattern'],autoPerformance:false})}/>
   <ToggleRow label="Pattern Change" value={s.patternChange} onChange={patternChange=>set({patternChange,...(patternChange?{autoPerformance:false}:{})})}/>
   {s.patternChange&&<SelectRow label="Trigger" value={s.trigger} options={options(INLAY_TRIGGERS)} onChange={v=>set({trigger:v as CanvasInlaySettings['trigger']})}/>}
   <ToggleRow label="Auto Performance" value={s.autoPerformance} onChange={autoPerformance=>set({autoPerformance,...(autoPerformance?{patternChange:false}:{})})}/>
   <ToggleRow label="Sync BPM" value={s.bpmSync} onChange={bpmSync=>set({bpmSync})}/>
   {slider('transitionDuration','Transition Duration',0,3,.05)}
  </Collapsible>
  <div className="rv-ctrl-action-row"><button type="button" className="rv-ctrl-toggle rv-canvas-recipe-reset" aria-label="Reset Inlay settings" onClick={()=>update({inlay:{...DEFAULT_CANVAS_INLAY_SETTINGS}})}>Reset</button></div>
 </Collapsible>
}
