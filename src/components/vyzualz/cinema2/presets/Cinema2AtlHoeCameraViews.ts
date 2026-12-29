import type { Cinema2CameraRigManifest, Cinema2Vector3 } from '../contracts/Cinema2NativePresetManifest'

/**
 * ATL HOE's authored views. The model is a layered stage set (flat sky at z = -34, shallow buildings), so every view stays in front of it,
 * and every view keeps the sign in frame. The sign runs diagonally, facing right of the camera: views from the right read it head on.
 */
export type Cinema2AtlHoeCameraView = 'front' | 'sign' | 'quarter' | 'street' | 'high'

export const CINEMA2_ATL_HOE_CAMERA_VIEWS: readonly { value: Cinema2AtlHoeCameraView; label: string }[] = Object.freeze([
  { value: 'front', label: 'Atlanta Night' },
  { value: 'sign', label: 'Sign Close-Up' },
  { value: 'quarter', label: 'Right Quarter' },
  { value: 'street', label: 'From The Street' },
  { value: 'high', label: 'Overlook' },
])

interface View { readonly position: Cinema2Vector3; readonly target: Cinema2Vector3; readonly fovDegrees: number }

export const CINEMA2_ATL_HOE_VIEWS: Readonly<Record<Cinema2AtlHoeCameraView, View>> = Object.freeze({
  front: { position: [0, 5.9, 20], target: [-0.4, 6.55, -8.4], fovDegrees: 42 },
  sign: { position: [3.6, 6.1, 19], target: [-1.6, 6.4, 8.4], fovDegrees: 40 },
  quarter: { position: [7.6, 6.8, 22.5], target: [-1.4, 6.6, -2], fovDegrees: 43 },
  street: { position: [1.5, 1.4, 21], target: [-0.6, 8, 0], fovDegrees: 44 },
  high: { position: [-3, 10.8, 26], target: [0.2, 6, -6], fovDegrees: 43 },
})

export const CINEMA2_ATL_HOE_CAMERA_BOUNDS = Object.freeze({
  min: [-5, 0.8, 15] as const,
  max: [10, 12.5, 28] as const,
})

/** A held view that creeps a little toward its subject and back. */
const held = ({ position, target, fovDegrees }: View): Cinema2CameraRigManifest => {
  const at = (k: number) => ({
    position: [position[0] + (target[0] - position[0]) * k, position[1] + (target[1] - position[1]) * k, position[2] + (target[2] - position[2]) * k] as const,
    target,
    fovDegrees,
  })
  return Object.freeze({ kind: 'path' as const, durationSeconds: 32, loop: true, points: [at(0), at(0.025), at(0)] })
}

export const CINEMA2_ATL_HOE_CAMERA_RIGS: Readonly<Record<string, Cinema2CameraRigManifest>> = Object.freeze(
  Object.fromEntries(CINEMA2_ATL_HOE_CAMERA_VIEWS.map(({ value }) => [value, held(CINEMA2_ATL_HOE_VIEWS[value])])),
)
