/**
 * Auto-fit for the four Cinema 2.0 model previews: whatever logo or model is loaded, its rest pose fills the middle area of the
 * Stage instead of keeping a fixed two-unit longest side (which left wide or small logos tiny on a wide Stage).
 *
 * The preview camera is fixed (vertical field of view and distance), so the visible rectangle at the model is known from the
 * Stage aspect. The fit is the largest uniform scale that keeps the model's footprint inside `fill` of that rectangle. Model
 * Scale and Camera Distance still apply on top, so the operator can pull the logo in or out from this framing.
 */

export const CINEMA2_PREVIEW_FOV_DEGREES = 38
/** The authored camera distance (the Camera Distance control's default); the fit is computed for it so zooming stays meaningful. */
export const CINEMA2_PREVIEW_REFERENCE_DISTANCE = Math.hypot(.35, 5.8)
/** Share of the visible width or height the model's rest pose fills. About half: the rest of the frame belongs to the environment around the model, and leaves a margin for pattern motion and yaw. */
export const CINEMA2_PREVIEW_FILL = .55
const MIN_FIT = .25
const MAX_FIT = 8

export interface Cinema2PreviewFitSize { readonly x: number; readonly y: number; readonly z: number }

/** Visible world size at the camera's target distance for a Stage aspect (width / height). */
export function cinema2PreviewVisibleSize(aspect: number, distance = CINEMA2_PREVIEW_REFERENCE_DISTANCE, fovDegrees = CINEMA2_PREVIEW_FOV_DEGREES): { width: number; height: number } {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 16 / 9
  const height = 2 * distance * Math.tan(fovDegrees * Math.PI / 360)
  return { width: height * safeAspect, height }
}

/**
 * The uniform scale that makes a model of rest-pose `size` fill the Stage. A model that is already large is scaled down to fit
 * as well, so it is never cropped. The horizontal footprint includes depth (a turning model sweeps through it), so a deep model
 * stays inside the frame as it rotates; a flat logo is unaffected by that.
 */
export function cinema2PreviewFitScale(size: Cinema2PreviewFitSize, aspect: number, fill = CINEMA2_PREVIEW_FILL): number {
  const width = Math.hypot(Math.max(size.x, 0), Math.max(size.z, 0)), height = Math.max(size.y, 0)
  if (!(width > 1e-6) && !(height > 1e-6)) return 1
  // The nearest face is a little closer to the camera than the centre, so the visible rectangle is a little smaller there. That
  // depends on the fitted depth, so settle it over a few passes (it converges at once for a flat logo).
  let fit = 1
  for (let pass = 0; pass < 4; pass++) {
    const nearest = Math.max(1, CINEMA2_PREVIEW_REFERENCE_DISTANCE - Math.max(size.z, 0) * fit / 2)
    const visible = cinema2PreviewVisibleSize(aspect, nearest)
    const byWidth = width > 1e-6 ? fill * visible.width / width : Infinity, byHeight = height > 1e-6 ? fill * visible.height / height : Infinity
    fit = Math.min(byWidth, byHeight)
    if (!Number.isFinite(fit)) return 1
    fit = Math.max(MIN_FIT, Math.min(MAX_FIT, fit))
  }
  return fit
}

/**
 * The fit for a model whose rest-pose bounds are measured in its root's local space, where the root itself may be scaled (a model
 * file in other units is normalised by scaling its root). The fit is a multiplier on the model's world size, so it is the same
 * whatever units the file was authored in, and it applies directly to the pivot scale.
 */
export function cinema2PreviewFitForRoot(localSize: Cinema2PreviewFitSize, rootWorldScale: number, aspect: number, fill = CINEMA2_PREVIEW_FILL): number {
  const k = Number.isFinite(rootWorldScale) && rootWorldScale > 0 ? rootWorldScale : 1
  return cinema2PreviewFitScale({ x: localSize.x * k, y: localSize.y * k, z: localSize.z * k }, aspect, fill)
}
