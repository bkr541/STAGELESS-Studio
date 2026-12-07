import { cinema2StableId, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'
import { CINEMA2_PREVIEW_REFERENCE_DISTANCE, cinema2PreviewFitScale } from '../../model/Cinema2PreviewFit'
export const CINEMA2_CRYSTAL_DUST_MODULE_TYPE_ID=cinema2StableId<Cinema2ModuleTypeId>('crystal-dust-native')
export const CRYSTAL_DUST_PALETTE={background:[.003,.003,.003,1],primary:[.68,.7,.72,1],secondary:[.82,.84,.86,1],accent:[.96,.97,1,1],ember:[1,.27,.045,1],outline:[1,.58,.2,1],hologram:[.42,.95,1,1]} as const
export type CrystalDustColor=keyof typeof CRYSTAL_DUST_PALETTE
export const CRYSTAL_DUST_CAMERA={position:[0,.5,7.5],target:[0,0,0],fovDegrees:38} as const
export function crystalDustFit(size:{x:number;y:number;z:number}){const ratio=Math.hypot(.5,7.5)/CINEMA2_PREVIEW_REFERENCE_DISTANCE;return cinema2PreviewFitScale({x:size.x/ratio,y:size.y/ratio,z:size.z/ratio},16/9)}
export const CRYSTAL_DUST_LIMITS={low:{crystals:1200,embers:160},medium:{crystals:2800,embers:320},high:{crystals:6000,embers:640}} as const
