import {expect,it} from 'vitest'
import {CINEMA2_CRATE_PRESET_MANIFESTS} from '../presets/Cinema2CratePresets'
import {compileCinema2NativePreset} from '../presets/Cinema2PresetCompiler'
import {beamLatticeParameterId as pid} from '../presets/Cinema2BeamLatticePerformance'
import {Cinema2ParameterState} from '../parameters/Cinema2ParameterState'
import {Cinema2FinalValueResolver} from '../parameters/Cinema2TargetRuntime'
import {Cinema2SpatialRuntime} from '../spatial/Cinema2SpatialRuntime'
import {Cinema2CameraRuntime} from '../spatial/Cinema2CameraRuntime'
import type {Cinema2ModuleFrameReadContext} from '../modules/Cinema2ModuleContracts'
const manifest=CINEMA2_CRATE_PRESET_MANIFESTS.find(m=>m.id==='drmvyz.cinema2.crate-beam-lattice')!
it('gives every Camera View a clearly different, live viewpoint',()=>{
 const compiled=compileCinema2NativePreset(manifest);if(!compiled.ok)throw Error(JSON.stringify(compiled.diagnostics));const state=new Cinema2ParameterState(compiled.plan.parameters),resolver=new Cinema2FinalValueResolver(compiled.plan.targets,{resolveBaseValue:t=>t.parameterId?state.getValue(t.parameterId):t.authoredBaseValue}),spatial=new Cinema2SpatialRuntime(compiled.plan.scene,compiled.plan.targets.targets,resolver),camera=new Cinema2CameraRuntime(compiled.plan,state,resolver,spatial)
 const frame=(time:number)=>({frameId:time*30+1,timestampMs:time*1000,elapsedTimeSec:time,deltaTimeSec:1/30,contextGeneration:1,viewport:{width:1280,height:720,dpr:1},audio:null,director:null,transport:{sourcePresent:true,playing:true,paused:false,animationActive:true,timeSec:time,bpm:120}} as unknown as Cinema2ModuleFrameReadContext)
 const names=['orbit','reference','sweep','side','overhead','floor','manual'],views:number[][]=[]
 for(const name of names){
  state.setPersistentValue(pid('cameraMode'),name)
  // Switching mid-play moves the camera at once; no reset is needed.
  const pose=camera.update(frame(1));expect(pose.viewMatrix.every(Number.isFinite)).toBe(true);views.push([...pose.position])
 }
 for(let i=0;i<views.length;i++)for(let j=i+1;j<views.length;j++)expect(Math.hypot(...views[i]!.map((v,k)=>v-views[j]![k]!)),`${names[i]} / ${names[j]}`).toBeGreaterThan(6)
 state.setPersistentValue(pid('cameraMode'),'orbit');camera.reset();const travelled=[];for(let i=0;i<=600;i++){const p=camera.update(frame(i/30));if(i%60===0)travelled.push(p.position)}
 expect(Math.max(...travelled.map(p=>p[2]))-Math.min(...travelled.map(p=>p[2]))).toBeGreaterThan(10)
 state.setPersistentValue(pid('cameraMode'),'manual');const still=camera.update(frame(21)).position
 state.setPersistentValue(pid('cameraHeading'),90);const turned=camera.update(frame(21.1)).position;expect(Math.hypot(...turned.map((v,k)=>v-still[k]!))).toBeGreaterThan(20)
 camera.dispose()
})
