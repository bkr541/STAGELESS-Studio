import {useMediaStore} from '../../../../../stores/mediaStore'
import {useReactStore} from '../../../../../stores/reactStore'
import {getCanvasLibraryMediaType} from '../../canvasMediaLibraryContract'
import {Collapsible,ColorRow,NumberInputRow,SelectRow,SliderRow,TextInputRow,ToggleRow} from '../../ReactControlRows'
import {DEFAULT_CANVAS_INFINIFORM_SETTINGS,INFINIFORM_CAMERAS,INFINIFORM_GEOMETRIES,INFINIFORM_PALETTES,INFINIFORM_CONTENTS,INFINIFORM_LINK_TARGET,INFINIFORM_PATTERNS,INFINIFORM_PLACEMENTS,INFINIFORM_QUALITIES,INFINIFORM_ROLES,INFINIFORM_TRANSITIONS,INFINIFORM_TREATMENTS,INFINIFORM_TRIGGERS,type CanvasInfiniFormSettings,type InfiniFormRole,type InfiniFormRoleSettings} from './InfiniFormSettings'

const label=(value:string)=>value.replaceAll('-',' ').replace(/\b\w/g,c=>c.toUpperCase())
const GEOMETRY_LABELS:Record<string,string>={corridor:'Kinetic Type (Corridor)',torsion:'Torsion',fracture:'Fracture',vortex:'Vortex',recursion:'Recursion',elastic:'Resonance (Elastic)',floating:'Suspension (Floating)',vault:'Headline (Vault)'}
const CAMERA_LABELS:Record<string,string>={auto:'Auto (Follows Geometry)',push:'Push / Pull',forward:'Forward Flythrough',reverse:'Reverse Flythrough',hyper:'Hyperspace',cork:'Corkscrew',pendulum:'Pendulum',offset:'Off-Axis',corner:'Corner Sweep',orbit:'Orbital',impact:'Drop Impact',dolly:'Dolly Zoom',locked:'Locked POV',free:'Free'}
const PLACEMENT_LABELS:Record<string,string>={repeat:'Repeat',mirror:'Mirror',contain:'Contain',stretch:'Stretch',alternate:'Alternating Negative',continuous:'Continuous Wrap'}
const PALETTE_LABELS:Record<string,string>={mono:'Mono',acid:'Acid',ice:'Ice',red:'Red',original:'Original Colors',custom:'Custom'}
const ROLE_LABELS:Record<InfiniFormRole,string>={left:'Left Wall',right:'Right Wall',floor:'Floor',ceiling:'Ceiling',hero:'Hero (Far Plane)',frame:'Frames & Ribs',accent:'Accent Frames & Slabs'}
const CONTENT_LABELS:Record<string,string>={inherit:'Active Media',asset:'Library Asset',text:'Typography',pattern:'Pattern',solid:'Solid',off:'Off'}
const TREATMENT_LABELS:Record<string,string>={palette:'Palette',original:'Original Colors',grayscale:'Grayscale',threshold:'Threshold',duotone:'Duotone (Light / Dark)',contrast:'High Contrast',halftone:'Halftone',mask:'Mask (Alpha)'}
const TRANSITION_LABELS:Record<string,string>={slam:'Perspective Slam','tunnel-morph':'Tunnel Morph',inversion:'Spatial Inversion',flip:'Panel Flip',collapse:'Chamber Collapse',expansion:'Chamber Expansion',multiply:'Recursive Multiply',scan:'Media Scan',flow:'UV Flow',negative:'Negative Swap',snap:'Elastic Snap',cut:'Rotational Cut',shatter:'Fragment Reassembly',freeze:'Freeze and Release'}
export function InfiniFormControls(){
 const s=useReactStore(x=>x.canvasPresetSettings.infiniForm),update=useReactStore(x=>x.setCanvasPresetSettings)
 const set=(patch:Partial<CanvasInfiniFormSettings>)=>update({infiniForm:{...s,...patch}})
 const slider=(key:keyof CanvasInfiniFormSettings,text:string,min=0,max=1,step=.01,description?:string)=><SliderRow key={key} label={text} description={description} value={s[key] as number} min={min} max={max} step={step} formatValue={key==='speed'?v=>`${v.toFixed(2)}×`:key==='fov'||key==='roll'||key==='pitch'?v=>`${Math.round(v)}°`:key==='chamberDepth'?v=>String(Math.round(v)):undefined} onChange={v=>set({[key]:v} as Partial<CanvasInfiniFormSettings>)}/>
 const options=(values:readonly string[],labels?:Record<string,string>)=>values.map(value=>({value,label:labels?.[value]??label(value)}))
 const library=useMediaStore(x=>x.items)
 const assets=library.filter(item=>getCanvasLibraryMediaType(item)!==null).map(item=>({value:item.id,label:item.title?.trim()||item.name}))
 const setRole=(role:InfiniFormRole,patch:Partial<InfiniFormRoleSettings>)=>set({roles:{...s.roles,[role]:{...s.roles[role],...patch}}})
 const roleControls=(role:InfiniFormRole)=>{
  const r=s.roles[role],target=INFINIFORM_LINK_TARGET[role]
  const contents=INFINIFORM_CONTENTS.filter(c=>c!=='link'||target).map(value=>({value,label:value==='link'?`Same As ${ROLE_LABELS[target!]}`:CONTENT_LABELS[value]!}))
  const missing=r.content==='asset'&&r.assetId&&!assets.some(a=>a.value===r.assetId)
  return <Collapsible key={role} label={ROLE_LABELS[role]} defaultOpen={role==='hero'}>
   <SelectRow label="Content" value={r.content} options={contents} onChange={v=>setRole(role,{content:v as InfiniFormRoleSettings['content']})}/>
   {r.content==='asset'&&<SelectRow label="Asset" value={r.assetId??''} placeholder={assets.length?'Choose an asset':'No library media'} description={missing?'This asset is no longer in the library; the surface shows typography.':undefined} options={[...(missing?[{value:r.assetId!,label:'Missing asset'}]:[]),...assets]} onChange={assetId=>setRole(role,{assetId:assetId||null})}/>}
   {r.content==='pattern'&&<SelectRow label="Pattern" value={r.pattern} options={options(INFINIFORM_PATTERNS)} onChange={v=>setRole(role,{pattern:v as InfiniFormRoleSettings['pattern']})}/>}
   {r.content!=='off'&&r.content!=='solid'&&<SelectRow label="Treatment" value={r.treatment} options={options(INFINIFORM_TREATMENTS,TREATMENT_LABELS)} onChange={v=>setRole(role,{treatment:v as InfiniFormRoleSettings['treatment']})}/>}
  </Collapsible>
 }
 return <Collapsible label="INFINIFORM" defaultOpen>
  <Collapsible label="Form" defaultOpen>
   {slider('amount','Transformation')}{slider('sourceMix','Source Mix')}
   {slider('chamberDepth','Chamber Depth',12,30,1)}{slider('twist','Twist',-1.3,1.3,.05)}{slider('deformation','Deformation')}
   {slider('feedback','Recursion Feedback',0,1,.01,'Ping-pong trails on the hero plane. Recursion geometry only.')}
  </Collapsible>
  <Collapsible label="Surfaces" defaultOpen>
   <TextInputRow label="Typography" value={s.text} maxLength={32} placeholder="INFINIFORM" onChange={text=>set({text})}/>
   <SelectRow label="Placement" value={s.placement} options={options(INFINIFORM_PLACEMENTS,PLACEMENT_LABELS)} onChange={v=>set({placement:v as CanvasInfiniFormSettings['placement']})}/>
   {slider('tiles','Tile Density',.5,3,.1)}{slider('uvFlow','UV Flow',-1,1,.05)}
   <ToggleRow label="Negative" description="Swaps light and dark across every surface." value={s.negative} onChange={negative=>set({negative})}/>
   <ToggleRow label="Hero Protection" description="Keeps the hero plane free of UV flow, tiling and displacement." value={s.heroProtection} onChange={heroProtection=>set({heroProtection})}/>
   {INFINIFORM_ROLES.map(roleControls)}
  </Collapsible>
  <Collapsible label="Camera" defaultOpen>
   <SelectRow label="Camera" value={s.camera} options={options(INFINIFORM_CAMERAS,CAMERA_LABELS)} onChange={v=>set({camera:v as CanvasInfiniFormSettings['camera']})}/>
   {slider('speed','Speed',0,2,.05)}{slider('distance','Travel / Distance',0,11,.1)}{slider('fov','Field of View',45,110,1)}{slider('roll','Roll',-45,45,1)}{slider('offset','Horizontal Offset',-2.5,2.5,.1)}{slider('pitch','Pitch',-20,20,1)}
  </Collapsible>
  <Collapsible label="Material & Mood" defaultOpen>
   <SelectRow label="Palette" value={s.palette} options={options(INFINIFORM_PALETTES,PALETTE_LABELS)} onChange={v=>set({palette:v as CanvasInfiniFormSettings['palette']})}/>
   {s.palette==='custom'&&<><ColorRow label="Light Color" value={s.light} onChange={light=>set({light})}/><ColorRow label="Dark Color" value={s.dark} onChange={dark=>set({dark})}/></>}
   {slider('depthShade','Depth Shading',0,.8,.05)}
   <SelectRow label="Quality" value={s.quality} options={options(INFINIFORM_QUALITIES)} onChange={v=>set({quality:v as CanvasInfiniFormSettings['quality']})}/>
   <NumberInputRow label="Seed" value={s.seed} min={0} max={0x7fffffff} step={1} onChange={seed=>set({seed})}/>
  </Collapsible>
  <Collapsible label="Audio & Choreography" defaultOpen>
   {slider('audioReactivity','Audio Reactivity')}{slider('impactStrength','Impact Strength')}
   <SelectRow label="Pattern" value={s.pattern} options={options(INFINIFORM_GEOMETRIES,GEOMETRY_LABELS)} onChange={v=>set({pattern:v as CanvasInfiniFormSettings['pattern'],autoPerformance:false})}/>
   <ToggleRow label="Pattern Change" value={s.patternChange} onChange={patternChange=>set({patternChange,...(patternChange?{autoPerformance:false}:{})})}/>
   {s.patternChange&&<SelectRow label="Trigger" value={s.trigger} options={options(INFINIFORM_TRIGGERS)} onChange={v=>set({trigger:v as CanvasInfiniFormSettings['trigger']})}/>}
   <ToggleRow label="Auto Performance" value={s.autoPerformance} onChange={autoPerformance=>set({autoPerformance,...(autoPerformance?{patternChange:false}:{})})}/>
   <ToggleRow label="Sync BPM" value={s.bpmSync} onChange={bpmSync=>set({bpmSync})}/>
   <SelectRow label="Transition" value={s.transition} options={options(INFINIFORM_TRANSITIONS,TRANSITION_LABELS)} onChange={v=>set({transition:v as CanvasInfiniFormSettings['transition']})}/>
   {slider('transitionDuration','Transition Duration',0,3,.05)}
   <ToggleRow label="Quantize to Beat" description="Automatic changes wait for the next beat when the beat grid is reliable." value={s.quantize} onChange={quantize=>set({quantize})}/>
   <ToggleRow label="Reduced Flash" description="Softens flashes and swaps luminance-flipping transitions for Perspective Slam." value={s.reducedFlash} onChange={reducedFlash=>set({reducedFlash})}/>
  </Collapsible>
  <div className="rv-ctrl-action-row"><button type="button" className="rv-ctrl-toggle rv-canvas-recipe-reset" aria-label="Reset INFINIFORM settings" onClick={()=>update({infiniForm:{...DEFAULT_CANVAS_INFINIFORM_SETTINGS}})}>Reset</button></div>
 </Collapsible>
}
