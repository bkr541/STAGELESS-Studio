export interface LilBoyClearancePath {
  readonly visible: boolean
  readonly firing: boolean
  readonly charging: boolean
  readonly power: number
  readonly origin: readonly number[]
  readonly aimTarget: readonly number[]
}
/** The authored central flight corridor, independent of incidental camera projection. */
export function lilBoyClearanceTarget(paths: readonly LilBoyClearancePath[]) {
  let crossing = false, low = true
  for (const p of paths) {
    if (!p.visible || p.power <= 0 || (!p.firing && !p.charging)) continue
    const [x, y] = p.origin, [tx, ty] = p.aimTarget
    if (x == null || y == null || tx == null || ty == null || ![x,y,tx,ty].every(Number.isFinite)) continue
    if ((x < -2.7 && tx < -2.7) || (x > 2.7 && tx > 2.7)) continue
    crossing = true
    const t = Math.abs(tx - x) < .001 ? .5 : Math.max(0, Math.min(1, -x / (tx - x)))
    if (y + (ty - y) * t > -.6) low = false
  }
  return !crossing ? { mode: 'hold' as const, y: 0, z: 0 }
    : low ? { mode: 'climb' as const, y: 1, z: -3.2 }
      : { mode: 'retreat' as const, y: .12, z: -3.8 }
}
