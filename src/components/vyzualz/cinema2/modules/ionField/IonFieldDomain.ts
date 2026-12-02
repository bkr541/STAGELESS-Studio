import { cinema2StableId, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'
import { CINEMA2_PREVIEW_FILL, cinema2PreviewFitScale } from '../../model/Cinema2PreviewFit'

/**
 * ION FIELD: the user's own 3D model in a dark environment of thin electrical filaments, with now and then an arc that strikes the model
 * and lights its metal. Electric blue, ice white, deep black. The model is whichever the user picked (the shipped DVYDRM logo until then),
 * fitted to the same share of the frame as the other model presets.
 */
export const CINEMA2_ION_FIELD_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('ion-field-native')

export const ION_FIELD_PALETTE = {
  background: [.006, .009, .016, 1],
  primary: [.12, .42, 1, 1],
  secondary: [.92, .97, 1, 1],
  accent: [.62, .91, 1, 1],
} as const
export type IonFieldColor = keyof typeof ION_FIELD_PALETTE

/** The same camera distance and field of view the model fit is computed for (Cinema2PreviewFit). */
export const ION_FIELD_CAMERA = { position: [0, .35, 5.8], target: [0, 0, 0], fovDegrees: 38 } as const
export const ION_FIELD_FILL = CINEMA2_PREVIEW_FILL
/** The scale that makes a model of this rest-pose size fill the frame's share (a 16:9 frame; wider frames only add room). */
export const ionFieldFit = (size: { x: number; y: number; z: number }) => cinema2PreviewFitScale(size, 16 / 9, ION_FIELD_FILL)

/** The unit the environment is built in: about the on-screen height of the fitted model (world units). */
export const ION_FIELD_UNIT = 3.1
