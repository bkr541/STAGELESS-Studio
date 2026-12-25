import type * as Three from 'three'
/** The screen outline of the figure and its wings: centre height and half sizes of the ellipse near objects fly around. */
const WINGS = { y: 2.2, width: 9.5, height: 5 } as const
/** Objects homed behind the figure never come closer than this; the column is the clear strip each near object keeps to its side of it. */
const BEHIND = -6, COLUMN = 2.2

/** A maximum without the corner, so a path bends around a limit instead of kinking on it. */
const softMax = (a: number, b: number, sharpness: number) => Math.max(a, b) + Math.log1p(Math.exp(-sharpness * Math.abs(a - b))) / sharpness

/** Whether a home point is screened by the wings or body, so its object flies behind them. Fixed per object, never per frame. */
export function arcAngelFliesBehind(home: Three.Vector3) {
  return home.z < -5 || Math.hypot(home.x / WINGS.width, (home.y - WINGS.y) / WINGS.height) < .9
}

/**
 * One object's flight: two layered loops of its own around its home point, so it travels through the scene without ever jumping.
 * Objects behind the figure roam freely at depth; objects in front of that slide around the outline of the wings, never through it.
 */
export function arcAngelFlight(out: Three.Vector3, home: Three.Vector3, seed: number, index: number, time: number, travel: number) {
  const speed = .18 + .014 * (index % 9), side = index % 2 ? -1 : 1
  const loop = (rate: number, offset: number) => Math.sin(time * speed * rate * side + offset) + .35 * Math.sin(time * speed * rate * 2.3 + offset * 3)
  const behind = arcAngelFliesBehind(home)
  out.set(
    home.x + travel * 6 * loop(1, seed),
    home.y + travel * 4.5 * loop(1.37, seed * 1.9),
    (behind && home.z > BEHIND - 2 ? home.z + BEHIND - 2 : home.z) + travel * 6 * loop(.79, seed * .6))
  if (behind) out.z = -softMax(-out.z, -BEHIND, 1.5)
  else {
    const flank = home.x < 0 ? -1 : 1
    out.x = flank * softMax(out.x * flank, COLUMN, 2)
    const x = out.x / WINGS.width, y = (out.y - WINGS.y) / WINGS.height, radius = Math.hypot(x, y)
    const push = softMax(radius, 1.02, 6) / radius
    out.x *= push; out.y = WINGS.y + (out.y - WINGS.y) * push
  }
  return out
}

/** Turns an object about its own tilted axis; `amount` is the permitted spin, zero holding its starting attitude. */
export function arcAngelSpin(object: Three.Object3D, axis: Three.Vector3, seed: number, index: number, time: number, amount: number) {
  axis.set(Math.sin(seed * 3.1) * .7, 1, Math.cos(seed * 5.3) * .7).normalize()
  object.rotation.set(seed, seed * 1.7, seed * .4)
  object.rotateOnWorldAxis(axis, time * (2.2 + .4 * (index % 5)) * amount * (index % 2 ? -1 : 1))
}
