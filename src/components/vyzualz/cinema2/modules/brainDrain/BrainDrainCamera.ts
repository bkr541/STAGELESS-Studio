import { cinema2Ref, cinema2StableId, type Cinema2CameraId, type Cinema2CameraManifest, type Cinema2CameraRigManifest, type Cinema2ChoreographyActionId, type Cinema2ChoreographyRuleId, type Cinema2ChoreographyRuleManifest, type Cinema2ParameterId, type Cinema2Vector3 } from '../../contracts/Cinema2NativePresetManifest'

const camera=cinema2StableId<Cinema2CameraId>('brain-drain-camera')
const bind=(key:string)=>cinema2Ref(cinema2StableId<Cinema2ParameterId>(`brain-drain-${key}`))
export const BRAIN_DRAIN_CAMERA_SHOTS=[{value:'music-directed',label:'Music Directed'},{value:'hero',label:'Frontal Hero'},{value:'orbit',label:'Three-Quarter Orbit'},{value:'face',label:'Face Study'}] as const
const shot=(position:Cinema2Vector3,target:Cinema2Vector3,fovDegrees:number)=>({position,target,fovDegrees})
// Far enough back to show the android floating clear of the platform, inside the chamber's entry bulkhead.
const HERO=shot([0,.3,14.5],[0,.6,0],46)
const hold=(point:ReturnType<typeof shot>):Cinema2CameraRigManifest=>({kind:'path',points:[point,point],durationSeconds:32,loop:true})
export const BRAIN_DRAIN_CAMERA: Cinema2CameraManifest={
 id:camera,label:'Neural chamber cinematic camera',projection:'perspective',fovDegrees:46,minAspect:16/9,near:.08,far:90,
 transform:{position:[...HERO.position]},target:[...HERO.target],rig:hold(HERO),
 rigVariants:{
  'music-directed':hold(HERO),
  hero:hold(HERO),
  orbit:{kind:'path',durationSeconds:32,loop:true,points:[HERO,shot([8,1.4,12.5],[0,.6,0],46),HERO,shot([-8,1.4,12.5],[0,.6,0],46)]},
  face:hold(shot([0,1.85,2.7],[0,2.62,.05],43)),
 },
 motion:{idleMotion:true,preservePoseOnDiscontinuity:true,interpolation:'spline',constantSpeed:true,tempo:{referenceBpm:120,flightSpeed:true,weave:.11,bob:.012,fov:.12},drift:{position:.025,target:.008,rollDegrees:.12,fovDegrees:.15,speed:.045,seed:918},fovRateLimitDegreesPerSecond:7},
 smoothingMs:850,
 controls:{rigMode:bind('camera-shot'),motionEnabled:bind('camera-motion'),masterMotionAmount:bind('camera-amount'),motionAmount:bind('camera-amount'),motionSafety:bind('motion-safety'),tempoSync:bind('bpm-sync')},
 safety:{minPosition:[-10,-2.5,2.4],maxPosition:[10,4,16.4],maxPositionOffset:[8,2.7,13],maxTargetOffset:[.6,2.7,.5],minFovDegrees:29,maxFovDegrees:49},
}
const enabledWhen=[{kind:'parameter-equals' as const,parameterId:bind('camera-shot').$ref,value:'music-directed'}]
const action=(name:string,property:string,value:number|Cinema2Vector3)=>({id:cinema2StableId<Cinema2ChoreographyActionId>(`brain-drain-camera-${name}`),target:{kind:'camera' as const,ref:cinema2Ref(camera),property},operation:'add' as const,value})
/** Shared Audio Intelligence/Director evidence changes the composition; the shared camera owns all matrices, smoothing, permission and transport. */
export const BRAIN_DRAIN_CAMERA_RULES:readonly Cinema2ChoreographyRuleManifest[]=[
 {
  id:cinema2StableId<Cinema2ChoreographyRuleId>('brain-drain-camera-build'),priority:40,enabledWhen,enabledParameter:bind('camera-motion'),strengthParameter:bind('reactivity'),
  source:{signal:'continuous',path:'director.build',capability:'visual-director.significance',clamp:[0,1],smoothingMs:900},
  conditions:[{kind:'not-silent'},{kind:'director-phase',phases:['rising','building']}],
  actions:[action('build-push','transform.position',[0,2.17,-12.4]),action('build-look','target',[0,2.15,0]),action('build-lens','fovDegrees',-17)],
 },
 {
  id:cinema2StableId<Cinema2ChoreographyRuleId>('brain-drain-camera-vocal'),priority:40,enabledWhen,enabledParameter:bind('camera-motion'),strengthParameter:bind('reactivity'),
  source:{signal:'continuous',path:'audio.features.vocalPresence',capability:'audio.features',clamp:[0,1],smoothingMs:1200},
  conditions:[{kind:'not-silent'},{kind:'director-phase',phases:['low','release']}],
  actions:[action('vocal-push','transform.position',[0,2.32,-12.9]),action('vocal-look','target',[0,2.45,0]),action('vocal-lens','fovDegrees',-18)],
 },
 {
  id:cinema2StableId<Cinema2ChoreographyRuleId>('brain-drain-camera-groove'),priority:30,enabledWhen,enabledParameter:bind('camera-motion'),strengthParameter:bind('reactivity'),
  source:{signal:'continuous',path:'audio.features.overallEnergy',capability:'audio.features',clamp:[0,1],smoothingMs:1600},
  conditions:[{kind:'not-silent'},{kind:'director-phase',phases:['steady','peak']}],
  actions:[action('groove-orbit','transform.position',[7.5,.8,-2])],
 },
 {
  id:cinema2StableId<Cinema2ChoreographyRuleId>('brain-drain-camera-phrase'),priority:45,enabledWhen,enabledParameter:bind('camera-motion'),strengthParameter:bind('reactivity'),
  source:{signal:'phrase',capability:'music.phrase'},conditions:[{kind:'once-per-event'},{kind:'not-silent'},{kind:'director-phase',phases:['steady','peak']}],
  actions:[{...action('phrase-orbit','transform.position',[-10.5,.45,-.7]),operation:'envelope',composition:'add',envelope:{attack:2,hold:2,release:8,unit:'beats'},retrigger:'restart'}],
 },
 {
  id:cinema2StableId<Cinema2ChoreographyRuleId>('brain-drain-camera-drop'),priority:110,enabledWhen,enabledParameter:bind('camera-motion'),strengthParameter:bind('reactivity'),source:{signal:'drop',capability:'music.drop'},conditions:[{kind:'once-per-event'}],
  actions:[{...action('drop-reveal','transform.position',[0,-.3,1.8]),operation:'envelope',composition:'add',envelope:{attack:1.5,hold:2,release:5,unit:'beats'},retrigger:'restart'},{...action('drop-lens','fovDegrees',3),operation:'envelope',composition:'add',envelope:{attack:1.5,hold:2,release:5,unit:'beats'},retrigger:'restart'}],
 },
]
