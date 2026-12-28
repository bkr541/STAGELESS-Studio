// @vitest-environment jsdom
;(globalThis as Record<string,unknown>)['IS_REACT_ACT_ENVIRONMENT']=true
import React,{act} from 'react'
import {createRoot} from 'react-dom/client'
import {afterEach,expect,it} from 'vitest'
import {Cinema2MelodicRuntimeNotice,cinema2MelodicNotice} from '../Cinema2MelodicRuntimeNotice'
import {useMelodicStore} from '../../../../features/musicIntelligence/melodic/scheduling'
import {EMPTY_MELODIC_STATE} from '../../../../features/musicIntelligence/melodic/scheduler'
import {WithNotificationDrawer,drawerText} from '../../../../test/WithNotificationDrawer'
import type {Cinema2Runtime} from '../../cinema2/runtime/Cinema2Runtime'
const initial=useMelodicStore.getState()
afterEach(()=>useMelodicStore.setState(initial))
it('explains waiting, unsupported input, failure and an empty detection without inventing musical events',()=>{
 expect(cinema2MelodicNotice({...EMPTY_MELODIC_STATE,status:'queued',trackId:'track'})).toContain('music is paused')
 expect(cinema2MelodicNotice({...EMPTY_MELODIC_STATE,status:'queued',trackId:'track',allowDuringPlayback:true})).not.toContain('paused')
 expect(cinema2MelodicNotice({...EMPTY_MELODIC_STATE,status:'analyzing'})).toContain('finding the notes')
 expect(cinema2MelodicNotice({...EMPTY_MELODIC_STATE,status:'unavailable'})).toContain('Load a music file')
 expect(cinema2MelodicNotice({...EMPTY_MELODIC_STATE,status:'unavailable',trackId:'track'})).toContain('cannot read')
 expect(cinema2MelodicNotice({...EMPTY_MELODIC_STATE,status:'failed'})).toContain('retry')
 const result={notes:[]} as unknown as NonNullable<typeof EMPTY_MELODIC_STATE.result>
 expect(cinema2MelodicNotice({status:'complete',result,trackId:'track'})).toContain('No clear notes')
 expect(cinema2MelodicNotice({status:'complete',trackId:'track',result:{...result,notes:[{} as typeof result.notes[number]]}})).toBeNull()
})
it('uses the existing notification drawer only for melodic scenes and clears when real notes are ready',async()=>{
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host)
 const runtime=(melodic:boolean)=>({getCompiledPresetPlan:()=>({manifest:{capabilities:melodic?[{id:'audio.melodic'}]:[]}})}) as unknown as Cinema2Runtime
 await act(async()=>{useMelodicStore.setState({...EMPTY_MELODIC_STATE,trackId:'track',status:'queued',allowDuringPlayback:false});root.render(<WithNotificationDrawer><div id="stage"><Cinema2MelodicRuntimeNotice runtime={runtime(true)}/></div></WithNotificationDrawer>)})
 expect(drawerText()).toContain('press the button on the right');expect(host.querySelector('#stage')!.textContent).toBe('')
 const action=document.querySelector<HTMLButtonElement>('button[aria-label="Analyze while playing"]')!
 await act(async()=>action.click());expect(useMelodicStore.getState().allowDuringPlayback).toBe(true)
 await act(async()=>useMelodicStore.setState({status:'complete',result:{notes:[{}]} as unknown as NonNullable<typeof EMPTY_MELODIC_STATE.result>}))
 expect(drawerText()).not.toContain('Note effects')
 await act(async()=>useMelodicStore.setState({...EMPTY_MELODIC_STATE,trackId:'track',status:'queued'}))
 await act(async()=>root.render(<WithNotificationDrawer><Cinema2MelodicRuntimeNotice runtime={runtime(false)}/></WithNotificationDrawer>))
 expect(drawerText()).not.toContain('Note effects')
 await act(async()=>root.unmount());host.remove()
})
