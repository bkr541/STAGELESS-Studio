import {Fragment} from 'react'
import {useMediaStore} from '../../../../../stores/mediaStore'
import {useReactStore} from '../../../../../stores/reactStore'
import {getCanvasLibraryMediaType} from '../../canvasMediaLibraryContract'
import {Collapsible,ColorRow,SelectRow,SliderRow,ToggleRow} from '../../ReactControlRows'
import {DEFAULT_CANVAS_INFINIFORM_SETTINGS,INFINIFORM_CAMERAS,INFINIFORM_GEOMETRIES,INFINIFORM_PALETTES,INFINIFORM_PATTERNS,INFINIFORM_PLACEMENTS,INFINIFORM_ROLES,INFINIFORM_TRANSITIONS,INFINIFORM_TREATMENTS,resolveInfiniFormRole,INFINIFORM_TRIGGERS,type CanvasInfiniFormSettings,type InfiniFormRole,type InfiniFormRoleSettings} from './InfiniFormSettings'

const label=(value:string)=>value.replaceAll('-',' ').replace(/\b\w/g,c=>c.toUpperCase())
const GEOMETRY_LABELS:Record<string,string>={corridor:'Kinetic Type (Corridor)',torsion:'Torsion',fracture:'Fracture',vortex:'Vortex',recursion:'Recursion',elastic:'Resonance (Elastic)',floating:'Suspension (Floating)',vault:'Headline (Vault)'}
const CAMERA_LABELS:Record<string,string>={auto:'Auto (Follows Geometry)',push:'Push / Pull',forward:'Forward Flythrough',reverse:'Reverse Flythrough',hyper:'Hyperspace',cork:'Corkscrew',pendulum:'Pendulum',offset:'Off-Axis',corner:'Corner Sweep',orbit:'Orbital',impact:'Drop Impact',dolly:'Dolly Zoom',locked:'Locked POV',free:'Free'}
const PLACEMENT_LABELS:Record<string,string>={repeat:'Repeat',mirror:'Mirror',contain:'Contain',stretch:'Stretch',alternate:'Alternating Negative',continuous:'Continuous Wrap'}
const PALETTE_LABELS:Record<string,string>={mono:'Mono',acid:'Acid',ice:'Ice',red:'Red',original:'Original Colors',custom:'Custom'}
const CONTENT_LABELS:Record<string,string>={inherit:'Active Media',asset:'Library Asset',text:'Typography',pattern:'Pattern',solid:'Solid',off:'Off'}
const TRANSITION_LABELS:Record<string,string>={slam:'Perspective Slam','tunnel-morph':'Tunnel Morph',inversion:'Spatial Inversion',flip:'Panel Flip',collapse:'Chamber Collapse',expansion:'Chamber Expansion',multiply:'Recursive Multiply',scan:'Media Scan',flow:'UV Flow',negative:'Negative Swap',snap:'Elastic Snap',cut:'Rotational Cut',shatter:'Fragment Reassembly',freeze:'Freeze and Release'}
const STYLE_LABELS:Record<string,string>={palette:'Normal',grayscale:'Grayscale',threshold:'Threshold',duotone:'Duotone',contrast:'High Contrast',halftone:'Halftone',mask:'Mask'}
/** The seven surface roles shown as four groups. A group edits every role in it together; the first role is what the group displays. */
const SURFACE_GROUPS:readonly{id:string;label:string;roles:readonly InfiniFormRole[]}[]=[
 {id:'walls',label:'Walls',roles:['left','right']},
 {id:'floor',label:'Floor & Ceiling',roles:['floor','ceiling']},
 {id:'hero',label:'Hero',roles:['hero']},
 {id:'frames',label:'Frames & Slabs',roles:['frame','accent']},
]
const SURFACE_CONTENTS=['inherit','text','asset','pattern','solid','off'] as const
const STYLES=INFINIFORM_TREATMENTS.filter(t=>t!=='original')
export function InfiniFormControls(){
 const s=useReactStore(x=>x.canvasPresetSettings.infiniForm),update=useReactStore(x=>x.setCanvasPresetSettings)
 const set=(patch:Partial<CanvasInfiniFormSettings>)=>update({infiniForm:{...s,...patch}})
 const slider=(key:keyof CanvasInfiniFormSettings,text:string,min=0,max=1,step=.01,description?:string,format?:(v:number)=>string)=><SliderRow key={key} label={text} description={description} value={s[key] as number} min={min} max={max} step={step} formatValue={format} onChange={v=>set({[key]:v} as Partial<CanvasInfiniFormSettings>)}/>
 const options=(values:readonly string[],labels?:Record<string,string>)=>values.map(value=>({value,label:labels?.[value]??label(value)}))
 const library=useMediaStore(x=>x.items)
 const assets=library.filter(item=>getCanvasLibraryMediaType(item)!==null).map(item=>({value:item.id,label:item.title?.trim()||item.name}))
 const setRoles=(roles:readonly InfiniFormRole[],patch:Partial<InfiniFormRoleSettings>)=>set({roles:{...s.roles,...Object.fromEntries(roles.map(role=>[role,{...s.roles[role],...patch}]))}})
 const surfaceGroup=(group:typeof SURFACE_GROUPS[number])=>{
  const r=resolveInfiniFormRole(s,group.roles[0]!)
  const missing=r.content==='asset'&&r.assetId&&!assets.some(a=>a.value===r.assetId)
  return <Fragment key={group.id}>
   <SelectRow label={group.label} value={r.content} options={options(SURFACE_CONTENTS,CONTENT_LABELS)} onChange={v=>setRoles(group.roles,{content:v as InfiniFormRoleSettings['content'],pattern:r.pattern,assetId:r.assetId})}/>
   {r.content==='asset'&&<SelectRow label={`${group.label} Asset`} value={r.assetId??''} placeholder={assets.length?'Choose an asset':'No library media'} description={missing?'This asset is no longer in the library; the surface shows typography.':undefined} options={assets} onChange={assetId=>setRoles(group.roles,{content:'asset',assetId})}/>}
   {r.content==='pattern'&&<SelectRow label={`${group.label} Pattern`} value={r.pattern} options={options(INFINIFORM_PATTERNS)} onChange={v=>setRoles(group.roles,{content:'pattern',pattern:v as InfiniFormRoleSettings['pattern']})}/>}
  </Fragment>
 }
 const style=s.roles.hero.treatment==='original'?'palette':s.roles.hero.treatment
 const pattern=s.pattern
 return <Collapsible label="INFINIFORM" defaultOpen>
  <Collapsible label="Scene" defaultOpen>
   {slider('amount','Transformation')}
   {slider('chamberDepth','Chamber Depth',12,30,1,undefined,v=>String(Math.round(v)))}
   {(pattern==='torsion'||pattern==='vortex')&&slider('twist','Twist',-1.3,1.3,.05)}
   {(pattern==='fracture'||pattern==='elastic'||pattern==='floating')&&slider('deformation','Deformation')}
   {pattern==='recursion'&&slider('feedback','Recursion Feedback',0,1,.01,'Ping-pong trails on the hero plane.')}
   <ToggleRow label="Negative" description="Swaps light and dark across every surface." value={s.negative} onChange={negative=>set({negative})}/>
  </Collapsible>
  <Collapsible label="Surfaces" defaultOpen>
   {SURFACE_GROUPS.map(surfaceGroup)}
   <SelectRow label="Palette" value={s.palette} options={options(INFINIFORM_PALETTES,PALETTE_LABELS)} onChange={v=>set({palette:v as CanvasInfiniFormSettings['palette']})}/>
   {s.palette==='custom'&&<><ColorRow label="Light Color" value={s.light} onChange={light=>set({light})}/><ColorRow label="Dark Color" value={s.dark} onChange={dark=>set({dark})}/></>}
   <SelectRow label="Style" value={style} options={options(STYLES,STYLE_LABELS)} onChange={v=>setRoles(INFINIFORM_ROLES,{treatment:v as InfiniFormRoleSettings['treatment']})}/>
   <SelectRow label="Placement" value={s.placement} options={options(INFINIFORM_PLACEMENTS,PLACEMENT_LABELS)} onChange={v=>set({placement:v as CanvasInfiniFormSettings['placement']})}/>
  </Collapsible>
  <Collapsible label="Camera" defaultOpen>
   <SelectRow label="Camera" value={s.camera} options={options(INFINIFORM_CAMERAS,CAMERA_LABELS)} onChange={v=>set({camera:v as CanvasInfiniFormSettings['camera']})}/>
   {slider('speed','Speed',0,2,.05,undefined,v=>`${v.toFixed(2)}×`)}
   {slider('zoom','Zoom',0,1,.01,'How deep the camera starts and how tight its lens is, together.')}
   {slider('angle','Angle',-1,1,.01,'Slides the camera sideways and pitches its view together: left and down to right and up.',v=>`${v>0?'+':''}${Math.round(v*100)}`)}
   {slider('roll','Tilt',-45,45,1,undefined,v=>`${Math.round(v)}°`)}
   {slider('shiftX','Shift Left / Right',-100,100,1,'Slides the whole view sideways.',v=>v===0?'Center':`${Math.abs(Math.round(v))}% ${v<0?'left':'right'}`)}
   {slider('shiftY','Shift Up / Down',-100,100,1,'Slides the whole view up or down.',v=>v===0?'Center':`${Math.abs(Math.round(v))}% ${v<0?'down':'up'}`)}
  </Collapsible>
  <Collapsible label="Performance" defaultOpen>
   <SelectRow label="Pattern" value={s.pattern} options={options(INFINIFORM_GEOMETRIES,GEOMETRY_LABELS)} onChange={v=>set({pattern:v as CanvasInfiniFormSettings['pattern'],autoPerformance:false})}/>
   {slider('audioReactivity','Audio Reactivity',0,1,.01,'One master control for how hard the camera, impacts and flashes answer the music.')}
   <ToggleRow label="Auto Performance" value={s.autoPerformance} onChange={autoPerformance=>set({autoPerformance,...(autoPerformance?{patternChange:false}:{})})}/>
   <ToggleRow label="Pattern Change" value={s.patternChange} onChange={patternChange=>set({patternChange,...(patternChange?{autoPerformance:false}:{})})}/>
   {s.patternChange&&<SelectRow label="Trigger" value={s.trigger} options={options(INFINIFORM_TRIGGERS)} onChange={v=>set({trigger:v as CanvasInfiniFormSettings['trigger']})}/>}
   <ToggleRow label="Sync BPM" value={s.bpmSync} onChange={bpmSync=>set({bpmSync})}/>
   <SelectRow label="Transition" value={s.transition} options={options(INFINIFORM_TRANSITIONS,TRANSITION_LABELS)} onChange={v=>set({transition:v as CanvasInfiniFormSettings['transition']})}/>
   <ToggleRow label="Reduced Flash" description="Softens flashes and swaps luminance-flipping transitions for Perspective Slam." value={s.reducedFlash} onChange={reducedFlash=>set({reducedFlash})}/>
  </Collapsible>
  <div className="rv-ctrl-action-row"><button type="button" className="rv-ctrl-toggle rv-canvas-recipe-reset" aria-label="Reset INFINIFORM settings" onClick={()=>update({infiniForm:{...DEFAULT_CANVAS_INFINIFORM_SETTINGS}})}>Reset</button></div>
 </Collapsible>
}
