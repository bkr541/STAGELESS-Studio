import {useReactStore} from '../../../../../stores/reactStore'
import {Collapsible,NumberInputRow,SelectRow,SliderRow,ToggleRow,ColorRow} from '../../ReactControlRows'
import {MEMBRANE_PATTERNS,MEMBRANE_TRIGGERS,MEMBRANE_QUALITIES,DEFAULT_CANVAS_MEMBRANE_SETTINGS,type CanvasMembraneSettings} from './MembraneSettings'
export function MembraneControls(){
 const s=useReactStore(x=>x.canvasPresetSettings.membrane),update=useReactStore(x=>x.setCanvasPresetSettings)
 const set=(patch:Partial<CanvasMembraneSettings>)=>update({membrane:{...s,...patch}})
 const slider=(key:keyof CanvasMembraneSettings,label:string,min=0,max=1,step=.01)=><SliderRow key={key} label={label} value={s[key] as number} min={min} max={max} step={step} formatValue={key==='windDirection'||key==='cameraSway'?v=>`${Math.round(v)}°`:key==='speed'?v=>`${v.toFixed(2)}×`:key==='stretchLimit'?v=>`${Math.round(v*100)}%`:undefined} onChange={v=>set({[key]:v})}/>
 const options=(values:readonly string[])=>values.map(value=>({value,label:value.replaceAll('-',' ').replace(/\b\w/g,c=>c.toUpperCase())}))
 const select=(key:keyof CanvasMembraneSettings,label:string,values:readonly string[])=><SelectRow key={key} label={label} value={s[key] as string} options={options(values)} onChange={v=>set({[key]:v})}/>
 return <Collapsible label="MEMBRANE" defaultOpen>
  <Collapsible label="Form" defaultOpen>
   {slider('amount','Transformation')}{slider('sourceMix','Source Reconstruction')}{slider('identity','Identity Preservation')}
   {select('presentation','Presentation',['cutout','surface'])}
   <SelectRow label="Anchor Layout" value={s.anchors} options={[{value:'corners',label:'Corners'},{value:'edges',label:'Opposite Edges'},{value:'suspended',label:'Suspended'},{value:'free',label:'Soft Free'}]} onChange={v=>set({anchors:v as CanvasMembraneSettings['anchors']})}/>
   {select('meshDetail','Mesh Detail',MEMBRANE_QUALITIES)}{slider('stiffness','Stiffness')}{slider('bendResistance','Bend Resistance')}{slider('stretchLimit','Stretch Limit',0,.2)}
  </Collapsible>
  <Collapsible label="Motion" defaultOpen>
   {slider('speed','Speed',0,4)}{slider('tension','Tension')}{slider('wind','Wind Strength')}{slider('windDirection','Wind Direction',0,360,1)}{slider('damping','Damping')}{slider('foldDepth','Fold Depth')}{slider('torsion','Torsion')}
   {select('impactLocation','Impact Location',['center','left','right','alternating'])}{slider('cameraSway','Camera Sway',0,30,1)}{slider('recovery','Recovery Speed')}
  </Collapsible>
  <Collapsible label="Material & Mood" defaultOpen>
   {select('finish','Finish',['fabric','satin','foil','matte'])}
   {(s.presentation==='surface'||!s.sourceColors||s.backFace==='solid')&&<ColorRow label="Surface Color" value={s.surfaceColor} onChange={surfaceColor=>set({surfaceColor})}/>}
   <ToggleRow label="Source Colors" value={s.sourceColors} onChange={sourceColors=>set({sourceColors})}/>
   {s.finish!=='matte'&&slider('roughness','Roughness',.05,1)}{slider('light','Light Intensity')}
   <SelectRow label="Back Face" value={s.backFace} options={[{value:'mirrored',label:'Mirrored Source'},{value:'solid',label:'Solid'}]} onChange={v=>set({backFace:v as CanvasMembraneSettings['backFace']})}/>
   {select('quality','Quality',MEMBRANE_QUALITIES)}
   <NumberInputRow label="Seed" value={s.seed} min={0} max={0x7fffffff} step={1} onChange={seed=>set({seed})}/>
  </Collapsible>
  <Collapsible label="Audio & Choreography" defaultOpen>
   {slider('audioReactivity','Audio Reactivity')}{slider('impactStrength','Impact Strength')}
   <SelectRow label="Pattern" value={s.pattern} options={options(MEMBRANE_PATTERNS)} onChange={v=>set({pattern:v as CanvasMembraneSettings['pattern'],autoPerformance:false})}/>
   <ToggleRow label="Pattern Change" value={s.patternChange} onChange={patternChange=>set({patternChange,...(patternChange?{autoPerformance:false}:{})})}/>
   {s.patternChange&&select('trigger','Trigger',MEMBRANE_TRIGGERS)}
   <ToggleRow label="Auto Performance" value={s.autoPerformance} onChange={autoPerformance=>set({autoPerformance,...(autoPerformance?{patternChange:false}:{})})}/>
   <ToggleRow label="Sync BPM" value={s.bpmSync} onChange={bpmSync=>set({bpmSync})}/>
   {slider('transitionDuration','Transition Duration',0,3,.05)}
  </Collapsible>
  <div className="rv-ctrl-action-row"><button type="button" className="rv-ctrl-toggle rv-canvas-recipe-reset" aria-label="Reset Membrane settings" onClick={()=>update({membrane:{...DEFAULT_CANVAS_MEMBRANE_SETTINGS}})}>Reset</button></div>
 </Collapsible>
}
