import {cinema2StableId,type Cinema2ModuleTypeId} from '../contracts/Cinema2NativePresetManifest'
import {createCinema2ThreeSceneModuleDefinition} from './Cinema2ThreeSceneModule'
import {CentrifugeModelController} from './centrifuge/CentrifugeModelController'
export const CINEMA2_CENTRIFUGE_MODULE_TYPE_ID=cinema2StableId<Cinema2ModuleTypeId>('centrifuge-native-render')
export const cinema2CentrifugeNativeModuleDefinition=createCinema2ThreeSceneModuleDefinition({
 typeId:CINEMA2_CENTRIFUGE_MODULE_TYPE_ID,version:1,resourceKey:'centrifuge:three-bridge',
 createModelController:(library,context)=>new CentrifugeModelController(library,context),
})
