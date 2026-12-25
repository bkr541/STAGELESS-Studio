import type {Cinema2CameraRigManifest,Cinema2Vector3} from '../contracts/Cinema2NativePresetManifest'

/** The saved values `reference`, `orbit` and `manual` keep their ids. */
export const BEAM_LATTICE_CAMERA_VIEWS=[
 {value:'orbit',label:'Fly Through'},
 {value:'reference',label:'Front Row'},
 {value:'sweep',label:'Orbit Sweep'},
 {value:'side',label:'Side Stage'},
 {value:'overhead',label:'Overhead'},
 {value:'floor',label:'Floor Up'},
 {value:'manual',label:'Manual Orbit'},
] as const

type Point={position:Cinema2Vector3;target:Cinema2Vector3}
const path=(points:readonly Point[],durationSeconds:number):Cinema2CameraRigManifest=>({kind:'path',points:[...points],durationSeconds,loop:true})
/** A slow closed drift around one viewpoint. */
const drift=([x,y,z]:Cinema2Vector3,target:Cinema2Vector3,[dx,dy,dz]:Cinema2Vector3,seconds=18)=>path(Array.from({length:8},(_,i)=>{
 const a=i*Math.PI/4
 return {position:[x+Math.sin(a)*dx,y+Math.sin(a*2)*dy,z+Math.cos(a)*dz] as Cinema2Vector3,target}
}),seconds)

/** Each view stands somewhere clearly different in the room (about x -18 to 18, floor at -9, ceiling at 11, back at -30). */
export const BEAM_LATTICE_CAMERA_RIGS:Readonly<Record<string,Cinema2CameraRigManifest>>={
 reference:drift([0,-3,19],[0,1,-10],[1.5,.6,.8]),
 // In among the beams: forward down one side, across the back and out along the other. It starts inside the room.
 orbit:path([
  {position:[6,1,5],target:[-2,1,-18]},{position:[4,4,-7],target:[-5,0,-22]},{position:[-1,2,-17],target:[0,1,-30]},
  {position:[-8,-3,-10],target:[4,2,-20]},{position:[-10,3,2],target:[2,0,-14]},{position:[-5,-4,10],target:[1,2,-12]},{position:[0,-1,15],target:[0,1,-12]},
 ],34),
 sweep:path(Array.from({length:12},(_,i)=>{
  const a=i*Math.PI/6,azimuth=Math.sin(a)*72*Math.PI/180
  return {position:[Math.sin(azimuth)*31,6+5*Math.cos(a),-10+Math.cos(azimuth)*31] as Cinema2Vector3,target:[0,0,-10] as Cinema2Vector3}
 }),30),
 side:drift([29,0,-7],[-6,1,-12],[1,1.5,5],22),
 overhead:drift([3,31,0],[0,-5,-13],[5,1,2],24),
 floor:drift([-4,-8,3],[2,5,-14],[4,.3,2],20),
 manual:{kind:'orbit',radius:30,azimuthDegrees:0,elevationDegrees:8,angularVelocityDegreesPerSecond:0},
}
