/** Historical filename retained for import stability. The Crown Observatory is completely replaced by an architectural chamber. */
import { CANOPY_CENTER_Z, CANOPY_MOUNT_Y, CANOPY_OUTER_RADIUS, CANOPY_PANEL_COUNT } from './Cinema2CanopyDomain'
import { CANOPY_INSTANCE_FLOATS, CANOPY_KIND } from './Cinema2CanopyLayout'
export const CANOPY_OBSERVATORY_LIGHT_GROUPS = ['iris-transverse', 'iris-radial', 'chamber-reflection', 'recessed-media'] as const
export const CANOPY_OBSERVATORY_SCREEN_KIND = CANOPY_KIND.screen
export const CANOPY_OBSERVATORY_SCREEN_BANDS = [{ minY: .5, maxY: 4.5 }] as const
export function buildCanopyObservatory() {
  const data: number[] = []
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0, kind: number = CANOPY_KIND.architecture, bank = 0, pitch = 0) =>
    data.push(x, y, z, kind, w, h, d, 0, 0, bank, yaw, pitch)
  // Continuous heavy steel mount; small overlapping segments close the circumference without a decorative light ring.
  const count = 96
  for (let i = 0; i < count; i++) {
    const a = (i + .5) * Math.PI * 2 / count
    box(Math.sin(a) * CANOPY_OUTER_RADIUS, CANOPY_MOUNT_Y, CANOPY_CENTER_Z + Math.cos(a) * CANOPY_OUTER_RADIUS, .32, .36, 2 * CANOPY_OUTER_RADIUS * Math.tan(Math.PI / count) * 1.03, a + Math.PI / 2)
  }
  for (let i = 0; i < CANOPY_PANEL_COUNT; i++) {
    const a = i * Math.PI / 8, x = Math.sin(a), z = Math.cos(a)
    box(x * CANOPY_OUTER_RADIUS, 10.4, CANOPY_CENTER_Z + z * CANOPY_OUTER_RADIUS, .18, 3.2, .22, a)
    box(x * CANOPY_OUTER_RADIUS, CANOPY_MOUNT_Y, CANOPY_CENTER_Z + z * CANOPY_OUTER_RADIUS, .72, .46, .66, a)
  }
  // Enclosed faceted chamber, recessed surfaces and tall angular buttresses.
  const radius = 11.6, segments = 24
  for (let i = 0; i < segments; i++) {
    const a = (i + .5) * Math.PI * 2 / segments, x = Math.sin(a), z = Math.cos(a), yaw = a + Math.PI / 2
    const w = 2 * radius * Math.tan(Math.PI / segments)
    box(x * radius, 6, CANOPY_CENTER_Z + z * radius, w + .04, 12, .35, yaw)
    box(x * (radius - .24), 6, CANOPY_CENTER_Z + z * (radius - .24), .11, 12, .48, yaw)
    for (const y of [.18, 4.75, 9.5]) box(x * (radius - .3), y, CANOPY_CENTER_Z + z * (radius - .3), w, .12, .2, yaw)
    // Media surfaces replace only the recessed lower wall; without a source they shade as dark architecture.
    box(x * (radius - .20), 2.5, CANOPY_CENTER_Z + z * (radius - .20), w - .25, 4, .045, yaw, CANOPY_KIND.screen)
    if (i % 3 === 0) box(x * (radius - .6), 6, CANOPY_CENTER_Z + z * (radius - .6), .38, 11.8, .55, a, CANOPY_KIND.architecture, i % 2, .08)
  }
  box(0, -.14, CANOPY_CENTER_Z, 25, .25, 25, 0, CANOPY_KIND.floor)
  box(0, 12.1, CANOPY_CENTER_Z, 25, .25, 25)
  return { instances: new Float32Array(data), boxCount: data.length / CANOPY_INSTANCE_FLOATS, rodCount: 0 }
}
