import { cinema2Ref, cinema2StableId, type Cinema2CameraId, type Cinema2CameraManifest, type Cinema2ParameterId } from '../../contracts/Cinema2NativePresetManifest'
import route from './BackroomsRoute.generated.json'
const bind=(key:string)=>cinema2Ref(cinema2StableId<Cinema2ParameterId>(`backrooms-${key}`))
export const BACKROOMS_ROUTE=route.positions.map(p=>({position:[p[0]!,p[1]!,p[2]!] as const}))
const point=BACKROOMS_ROUTE[0]!
export const BACKROOMS_CAMERA:Cinema2CameraManifest={
 id:cinema2StableId<Cinema2CameraId>('backrooms-camera'),label:'Inside the Backrooms',projection:'perspective',fovDegrees:68,near:.06,far:90,
 transform:{position:point.position},target:BACKROOMS_ROUTE[1]!.position,rig:{kind:'path',points:BACKROOMS_ROUTE,speed:2.4,loop:true},
 motion:{povTraversal:true,povStepLength:.8,idleMotion:true,preservePoseOnDiscontinuity:true,interpolation:'spline',constantSpeed:true,tempo:{referenceBpm:90,flightSpeed:false},fovRateLimitDegreesPerSecond:3,yawRateLimitDegreesPerSecond:100},
 smoothingMs:80,controls:{motionEnabled:bind('camera-motion'),masterMotionAmount:bind('camera-amount'),motionAmount:bind('camera-amount'),motionSpeed:bind('walk-speed'),headBob:bind('head-bob'),tempoSync:bind('bpm-sync')},
 safety:{minPosition:[-54.5,1.4,-4.3],maxPosition:[6.4,1.6,15],maxPositionOffset:[.12,.08,.12],maxTargetOffset:[7,.08,7],minFovDegrees:64,maxFovDegrees:72},
}
