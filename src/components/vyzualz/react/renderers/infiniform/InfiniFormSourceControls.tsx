import {useEffect,useRef,useState} from 'react'
import {AppIcon} from '../../../../shared/icons/AppIcon'
import {useReactStore} from '../../../../../stores/reactStore'
import {useVisualStore} from '../../../../../stores/visualStore'
import {Collapsible,SelectRow,TextInputRow} from '../../ReactControlRows'
import {CINEMA2_TEXT_INPUT_PAUSE_MS} from '../../Cinema2TextInputPanel'

const INPUT_ID='infiniform-input-text'

/**
 * The Source tab's groups for INFINIFORM, in the Cinema Engine's order and styling: Input (what the user types, the same group, icon, "Text" label
 * and "Type text" placeholder as Cinema Source > Input, with Pause before updating text honoured) and then Source (which media feeds the chamber).
 * The media library follows below.
 */
export function InfiniFormSourceControls(){
 const settings=useReactStore(s=>s.canvasPresetSettings.infiniForm),update=useReactStore(s=>s.setCanvasPresetSettings)
 const pools=useReactStore(s=>s.canvasOrchestrationSettings.mediaPools)
 const pauseEnabled=useVisualStore(s=>s.textInputPauseEnabled)
 const set=(patch:Partial<typeof settings>)=>update({infiniForm:{...useReactStore.getState().canvasPresetSettings.infiniForm,...patch}})
 // Typed but not yet sent. With the pause on, the word reaches the chamber once typing stops for a second, on Enter or when the field is left.
 const [draft,setDraft]=useState<string|null>(null)
 const draftRef=useRef<string|null>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null)
 const commit=()=>{
  if(timer.current)clearTimeout(timer.current);timer.current=null
  const pending=draftRef.current;if(pending===null)return
  draftRef.current=null;setDraft(null);set({text:pending})
 }
 const commitRef=useRef(commit);commitRef.current=commit
 useEffect(()=>()=>{try{commitRef.current()}catch{/* the store may already be reset */}},[])
 useEffect(()=>{if(!pauseEnabled)commitRef.current()},[pauseEnabled])
 const type=(value:string)=>{
  if(!pauseEnabled){set({text:value});return}
  draftRef.current=value;setDraft(value)
  if(timer.current)clearTimeout(timer.current)
  timer.current=setTimeout(()=>commitRef.current(),CINEMA2_TEXT_INPUT_PAUSE_MS)
 }
 return <>
  <Collapsible label="Input" icon={<AppIcon kind="text" size={15} color="currentColor"/>}>
   <div data-infiniform-input-group="true" style={{display:'contents'}} onKeyDown={event=>{if(event.key==='Enter')commit()}}>
    <TextInputRow id={INPUT_ID} label="Text" value={draft??settings.text} maxLength={32} placeholder="Type text" onChange={type} onBlur={commit}/>
   </div>
  </Collapsible>
  <Collapsible label="Source" icon={<AppIcon kind="image" size={15} color="currentColor"/>}>
   <SelectRow label="Media" value={settings.sourceMode} options={[{value:'single',label:'Active Media'},{value:'pool',label:'Media Pool (Stills)'}]} onChange={sourceMode=>set({sourceMode:sourceMode as typeof settings.sourceMode})}/>
   {settings.sourceMode==='pool'&&<SelectRow label="Media Pool" value={settings.poolId??''} options={[{value:'',label:'Active Pool'},...pools.map(pool=>({value:pool.id,label:pool.name}))]} onChange={poolId=>set({poolId:poolId||null})}/>}
  </Collapsible>
 </>
}
