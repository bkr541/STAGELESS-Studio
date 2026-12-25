/**
 * The android's hands. The source rig has no finger joints and an open, relaxed hand, so the claw is shaped into this instance's copy of the
 * mesh once, and at run time only the forearm roll and a small wrist flex move. "side" is -1 for the arm on the left of the screen.
 */
import type * as Three from 'three'

/** How far the fingertips curl toward the palm, in radians. */
export const BRAIN_DRAIN_CLAW_CURL = 1.15
/** Where along the hand the fingers start, as a share of wrist-to-fingertip length. */
const KNUCKLES = .48

/** Curls the fingers of the hand skinned to `joint`, whose wrist rests at `wrist`. The source palm faces the body. */
export function curlBrainDrainClaw(T: typeof Three, geometry: Three.BufferGeometry, joint: number, wrist: Three.Vector3, side: number) {
  const positions = geometry.getAttribute('position'), normals = geometry.getAttribute('normal')
  const joints = geometry.getAttribute('skinIndex'), weights = geometry.getAttribute('skinWeight')
  const hand: number[] = []
  for (let i = 0; i < positions.count; i++) for (let k = 0; k < 4; k++) if (joints.getComponent(i, k) === joint && weights.getComponent(i, k) > .5) hand.push(i)
  if (!hand.length) return 0
  const point = new T.Vector3(), along = new T.Vector3()
  for (const i of hand) along.add(point.fromBufferAttribute(positions, i).sub(wrist))
  along.normalize()
  const palm = new T.Vector3(-side, 0, 0).addScaledVector(along, side * along.x).normalize()
  let length = 0
  for (const i of hand) length = Math.max(length, point.fromBufferAttribute(positions, i).sub(wrist).dot(along))
  const start = length * KNUCKLES, curvature = BRAIN_DRAIN_CLAW_CURL / (length - start), radius = 1 / curvature
  let curled = 0
  for (const i of hand) {
    point.fromBufferAttribute(positions, i).sub(wrist)
    const s = point.dot(along), v = point.dot(palm)
    if (s <= start) continue
    const angle = curvature * (s - start), c = Math.cos(angle), sn = Math.sin(angle)
    point.addScaledVector(along, start + (radius - v) * sn - s).addScaledVector(palm, radius - (radius - v) * c - v).add(wrist)
    positions.setXYZ(i, point.x, point.y, point.z)
    if (normals) {
      point.fromBufferAttribute(normals, i)
      const na = point.dot(along), np = point.dot(palm)
      point.addScaledVector(along, na * c - np * sn - na).addScaledVector(palm, na * sn + np * c - np)
      normals.setXYZ(i, point.x, point.y, point.z)
    }
    curled++
  }
  positions.needsUpdate = true
  if (normals) normals.needsUpdate = true
  return curled
}

/**
 * Turns one hand so its palm faces `toward` (in the body's frame) as nearly as the pose allows, then flexes it (positive) toward the palm or
 * back from it. Call after the shoulder and elbow are posed. The roll is shared between elbow and wrist so neither skin pinches.
 */
export function createBrainDrainHandTurner(T: typeof Three) {
  const axis = new T.Vector3(), rest = new T.Vector3(), want = new T.Vector3(), hinge = new T.Vector3()
  const arm = new T.Quaternion(), roll = new T.Quaternion(), flexion = new T.Quaternion()
  return (shoulder: Three.Object3D, elbow: Three.Object3D, wrist: Three.Object3D, side: number, toward: Three.Vector3, flex: number) => {
    axis.copy(wrist.position).normalize()
    rest.set(-side, 0, 0).addScaledVector(axis, side * axis.x).normalize()
    arm.copy(shoulder.quaternion).multiply(elbow.quaternion).invert()
    want.copy(toward).applyQuaternion(arm)
    want.addScaledVector(axis, -want.dot(axis))
    // Where the wanted direction runs along the forearm there is no roll that helps, so the roll fades out instead of flipping.
    const reach = Math.min(1, want.length() / (toward.length() || 1) * 2)
    const turn = Math.max(-2, Math.min(2, Math.atan2(hinge.crossVectors(rest, want).dot(axis), rest.dot(want)))) * reach
    roll.setFromAxisAngle(axis, turn / 2)
    elbow.quaternion.multiply(roll)
    wrist.quaternion.copy(roll).multiply(flexion.setFromAxisAngle(hinge.crossVectors(axis, rest).normalize(), flex))
  }
}
