import { cinema2StableId, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'
import { CINEMA2_PREVIEW_REFERENCE_DISTANCE, cinema2PreviewFitScale } from '../../model/Cinema2PreviewFit'
export const CINEMA2_GRAVITY_FIELD_MODULE_TYPE_ID=cinema2StableId<Cinema2ModuleTypeId>('gravity-field-native')
export const GRAVITY_FIELD_PALETTE={background:[.004,.004,.004,1],primary:[.19,.20,.22,1],secondary:[.36,.38,.41,1],accent:[.85,.87,.9,1],'lightning-blue':[0,.17,1,1],'lightning-amber':[1,.49,.032,1]} as const
export type GravityFieldColor=keyof typeof GRAVITY_FIELD_PALETTE
export const GRAVITY_FIELD_CAMERA={position:[0,.5,7.5],target:[0,0,0],fovDegrees:38} as const
export function gravityFieldFit(size:{x:number;y:number;z:number}){const ratio=Math.hypot(.5,7.5)/CINEMA2_PREVIEW_REFERENCE_DISTANCE;return cinema2PreviewFitScale({x:size.x/ratio,y:size.y/ratio,z:size.z/ratio},16/9)}
export const GRAVITY_FRAGMENT_LIMITS={low:36,medium:72,high:120} as const
