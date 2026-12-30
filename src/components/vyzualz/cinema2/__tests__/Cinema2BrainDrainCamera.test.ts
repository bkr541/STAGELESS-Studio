import { expect, it } from 'vitest'
import { CINEMA2_BRAIN_DRAIN_PRESET_MANIFEST as manifest } from '../presets/Cinema2BrainDrainPreset'
import { cinema2StableId, type Cinema2ParameterId } from '../contracts/Cinema2NativePresetManifest'
import { Cinema2CameraRuntime } from '../spatial/Cinema2CameraRuntime'
import { Cinema2SpatialRuntime } from '../spatial/Cinema2SpatialRuntime'
import { moodMusic, moodStage } from './support/MoodMigrationHarness'

const pid=(name:string)=>cinema2StableId<Cinema2ParameterId>(`brain-drain-${name}`)
function setup(){
 const stage=moodStage(manifest),music=moodMusic()
 const camera=new Cinema2CameraRuntime(stage.plan,stage.state,stage.resolver,new Cinema2SpatialRuntime(stage.plan.scene,stage.plan.targets.targets,stage.resolver))
 const play=(options:Parameters<typeof music.next>[0],seconds=6)=>{let pose;for(let i=0;i<seconds*30;i++){const frame=music.next(options);stage.choreography.update(frame);pose=camera.update(frame)}return pose!}
 return {...stage,camera,music,play,set:(key:string,value:unknown)=>stage.state.setPersistentValue(pid(key),value)}
}
it('uses Audio Intelligence for distinct groove orbit, low build angle and quiet vocal framing without changing saved values',()=>{
 const s=setup(),saved=s.state.serialize()
 const quiet=s.play({energy:.08,vocal:0,section:'intro'})
 const groove=s.play({energy:.9,bass:.7,section:'chorus'})
 const build=s.play({energy:.7,build:.95,section:'build'})
 const vocal=s.play({energy:.08,vocal:1,build:0,section:'breakdown'},10)
 expect(Math.abs(groove.position[0]-quiet.position[0])).toBeGreaterThan(.5)
 // The build drops low and looks up at it; the vocal eases in. Neither crops the android.
 expect(build.position[1]).toBeLessThan(quiet.position[1]-.8)
 expect(vocal.position[2]).toBeLessThan(quiet.position[2]-.4)
 expect(vocal.fovDegrees).toBeLessThan(quiet.fovDegrees-1)
 expect(s.state.serialize()).toBe(saved)
 for(const p of [quiet,groove,build,vocal]){expect(p.viewMatrix.every(Number.isFinite)).toBe(true);expect(p.position[2]).toBeGreaterThanOrEqual(2.4)}
 s.camera.dispose()
})
it('provides the reference shots manually and honors disabled motion, zero amount/reactivity, pause and lockoff',()=>{
 for(const permission of ['camera-motion','camera-amount','reactivity','motion-safety']){
  const s=setup();s.set(permission,permission==='motion-safety'?'lockoff':permission==='camera-motion'?false:0)
  const quiet=s.play({energy:.08,vocal:0}),build=s.play({energy:.8,build:1})
  expect(Math.abs(quiet.position[2]-build.position[2])).toBeLessThan(.04)
  s.camera.dispose()
 }
 const s=setup();s.set('camera-shot','face');const face=s.play({energy:.8,build:1})
 expect(face.position[2]).toBeCloseTo(4.6,1);expect(face.target[1]).toBeCloseTo(5.05,1)
 s.set('camera-shot','orbit');const orbit=s.play({energy:.5},12);expect(Math.abs(orbit.position[0])).toBeGreaterThan(1)
 const source=s.music.next({energy:.5}),frame={...source,transport:{...source.transport!,playing:false,paused:true,animationActive:false}}
 s.choreography.update(frame);const paused=s.camera.update(frame)
 for(let i=0;i<30;i++){const held=s.camera.update({...frame,timestampMs:frame.timestampMs+i*33,elapsedTimeSec:frame.elapsedTimeSec+i*.033});expect(held.position).toEqual(paused.position)}
 s.camera.dispose()
})
