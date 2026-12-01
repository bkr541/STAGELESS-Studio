import { cinema2StableId, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

export const CINEMA2_OPTICAL_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('optical-native')
export const OPTICAL_PATTERNS = [
  { value: 'radial-bloom', label: 'Radial Bloom' },
  { value: 'counter-rotation', label: 'Counter Rotation' },
  { value: 'helix', label: 'Helix' },
  { value: 'cross-sweep', label: 'Cross Sweep' },
  { value: 'sequential-chase', label: 'Sequential Chase' },
  { value: 'breathing-chamber', label: 'Breathing Chamber' },
  { value: 'mirror-fold', label: 'Mirror Fold' },
  { value: 'suspended-stillness', label: 'Suspended Stillness' },
] as const
export type OpticalPattern = typeof OPTICAL_PATTERNS[number]['value']
export const OPTICAL_PALETTE = {
  background: [.002, .008, .012, 1], structural: [.085, .17, .19, 1],
  primary: [.02, .94, 1, 1], secondary: [.13, .48, .71, 1],
  accent: [.82, .98, 1, 1], 'atmosphere-tint': [.015, .43, .49, 1],
} as const
export const OPTICAL_PROFILES = [
  { name: 'Ribbon', width: .055, thickness: .035 },
  { name: 'Bar', width: .14, thickness: .085 },
  { name: 'Batten', width: .28, thickness: .16 },
] as const
export const clamp01 = (n: number) => Math.max(0, Math.min(1, n))
const TAU = Math.PI * 2
export interface OpticalPose { x: number; y: number; z: number; rx: number; ry: number; rz: number; chase: number; light: number }
/** Native spatial programs in shared beat-space. No analysis or clock is owned here. */
export function opticalPose(pattern: OpticalPattern, phase: number, index: number): OpticalPose {
  const bank = Math.floor(index / 12), slot = index % 12, u = slot / 12, a = u * TAU
  const t = phase * .11, r = 1.35 + ((slot * 7 + bank * 3) % 11) / 10 * 3.8
  const pose: OpticalPose = { x: Math.cos(a) * r, y: Math.sin(a) * r, z: 1 - bank * 4, rx: -.28 + bank * .14, ry: Math.sin(a) * .6, rz: a - Math.PI / 2, chase: phase / 4 - u, light: .72 }
  switch (pattern) {
    case 'radial-bloom': {
      const radius = r * (.87 + .12 * Math.sin(phase * .38))
      pose.x = Math.cos(a + t * .3) * radius; pose.y = Math.sin(a + t * .3) * radius
      pose.rz = a + t * .3 - Math.PI / 2; pose.ry = .6 * Math.sin(phase * .17 + a); break
    }
    case 'counter-rotation': {
      const angle = a + t * (bank % 2 ? -.9 : .9)
      pose.x = Math.cos(angle) * r; pose.y = Math.sin(angle) * r; pose.rz = angle + .6
      pose.rx = .7 * Math.cos(angle); break
    }
    case 'helix': {
      const angle = a + bank * .85 + t
      pose.x = Math.cos(angle) * (2.3 + .5 * bank); pose.y = Math.sin(angle) * (2.3 + .5 * bank)
      pose.z += Math.sin(a + t) * 1.3; pose.rz = angle; pose.ry = .85; pose.chase = phase / 3 - u - bank * .2; break
    }
    case 'cross-sweep': {
      const axis = slot % 2, lane = Math.floor(slot / 2) - 2.5
      pose.x = axis ? lane * 1.2 : Math.sin(t + bank) * 2.4
      pose.y = axis ? Math.cos(t + bank) * 2.4 : lane * 1.2
      pose.rz = axis ? Math.PI / 2 : 0; pose.rx = Math.sin(t + slot) * .25; pose.ry = .3; break
    }
    case 'sequential-chase': {
      pose.x = Math.cos(a) * r; pose.y = Math.sin(a) * r; pose.rz = a
      pose.rx = .22; pose.ry = -.35; pose.light = .25 + .75 * Math.pow(.5 + .5 * Math.cos(a - phase * .7), 3)
      pose.chase = phase / 2 - u - bank / 3; break
    }
    case 'breathing-chamber': {
      const corner = slot % 4, edge = Math.floor(slot / 4) - 1, breath = .85 + .17 * Math.sin(phase * .27)
      pose.x = (corner < 2 ? (corner ? -3.5 : 3.5) : edge * 2) * breath
      pose.y = (corner >= 2 ? (corner === 2 ? -3.5 : 3.5) : edge * 2) * breath
      pose.rz = corner < 2 ? 0 : Math.PI / 2; pose.ry = .3 * Math.sin(t); break
    }
    case 'mirror-fold': {
      const side = slot % 2 ? -1 : 1, lane = Math.floor(slot / 2), fold = .5 + .5 * Math.sin(phase * .25)
      pose.x = side * (1.5 + lane * .48); pose.y = (lane - 2.5) * 1.15
      pose.z += side * Math.sin(fold * 1.1) * 1.25; pose.ry = side * (.25 + fold * 1.1)
      pose.rz = side * (.25 + .7 * fold); pose.light = .5 + .5 * fold; break
    }
    case 'suspended-stillness': {
      pose.x += .22 * Math.sin(t * .25 + slot); pose.y += .18 * Math.cos(t * .3 + slot)
      pose.rz = slot * 2.399 + t * .08; pose.rx = .45; pose.ry = -.5; pose.light = slot % 3 ? .18 : .8; pose.chase = phase / 12 - u; break
    }
  }
  return pose
}
export function opticalPatternWeights(pattern: OpticalPattern, previous: OpticalPattern, blend: number, from?: readonly number[]): number[] {
  const t = clamp01(blend), k = t * t * (3 - 2 * t)
  return OPTICAL_PATTERNS.map(({ value }, i) => (1 - k) * (from?.[i] ?? (value === previous ? 1 : 0)) + (value === pattern ? k : 0))
}
export function blendOpticalPose(weights: readonly number[], phase: number, index: number): OpticalPose {
  const result: OpticalPose = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, chase: 0, light: 0 }
  for (const [i, { value }] of OPTICAL_PATTERNS.entries()) {
    const w = weights[i] ?? 0; if (!w) continue
    const pose = opticalPose(value, phase, index)
    for (const key of Object.keys(result) as (keyof OpticalPose)[]) result[key] += pose[key] * w
  }
  return result
}
