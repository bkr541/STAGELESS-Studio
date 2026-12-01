/** Native LIL BOY programs. Values define choreography, not another musical detector. */
export const LIL_BOY_PATTERNS = [
  { value: 'patrol', label: 'Patrol' }, { value: 'crossfire', label: 'Crossfire' },
  { value: 'lock-on', label: 'Lock On' }, { value: 'rotor-barrage', label: 'Rotor Barrage' },
  { value: 'lift-off', label: 'Lift Off' }, { value: 'siege', label: 'Siege' },
  { value: 'overload', label: 'Overload' }, { value: 'redline', label: 'Redline' },
] as const
export type LilBoyPattern = typeof LIL_BOY_PATTERNS[number]['value']
export interface LilBoyProgram {
  lift: number; hover: number; yaw: number; spin: number; recoil: number; thrust: number
  escortLift: number; bank: number; spread: number; depth: number; camera: number
  cross: number; sweep: number; targetY: number; barrage: number; charge: number; emission: number
}
const program = (overrides: Partial<LilBoyProgram>): LilBoyProgram => ({ lift: 0, hover: 1, yaw: 1, spin: 1, recoil: 1, thrust: 1, escortLift: 0, bank: 0, spread: 0, depth: 0, camera: 0, cross: 0, sweep: 0, targetY: 0, barrage: 0, charge: 0, emission: 1, ...overrides })
const PROGRAMS: Record<LilBoyPattern, LilBoyProgram> = {
  patrol: program({}),
  crossfire: program({ hover: .7, yaw: 1.35, cross: 1, bank: .18, depth: .25, recoil: 1.2 }),
  'lock-on': program({ hover: .35, yaw: .2, camera: 1, spread: -.12, charge: .3, emission: 1.1 }),
  'rotor-barrage': program({ hover: .8, spin: 1.8, recoil: 1.4, sweep: 1, bank: -.12, barrage: 1, emission: .9 }),
  'lift-off': program({ lift: .32, hover: 1.3, thrust: 1.25, escortLift: .45, depth: -.25, targetY: 2.3, yaw: .65 }),
  siege: program({ lift: -.12, hover: .25, spin: .5, recoil: 1.6, escortLift: -.28, sweep: .4, targetY: -1.8, thrust: .8 }),
  overload: program({ hover: .4, yaw: .4, spin: 1.4, spread: -.22, bank: .12, charge: .85, camera: .6, targetY: .6, emission: .7 }),
  redline: program({ lift: .12, hover: 1.4, spin: 1.6, recoil: 1.5, thrust: 1.2, spread: .15, bank: -.2, cross: .5, sweep: .6, barrage: 1, emission: 1.15 }),
}
export function lilBoyPatternWeights(pattern: LilBoyPattern, previous: LilBoyPattern, blend: number, from?: readonly number[]) {
  const t = Math.max(0, Math.min(1, blend)), k = t * t * (3 - 2 * t)
  return LIL_BOY_PATTERNS.map(({ value }, i) => (1 - k) * (from?.[i] ?? (value === previous ? 1 : 0)) + (value === pattern ? k : 0))
}
export function lilBoyProgram(weights: readonly number[]): LilBoyProgram {
  const result = program({})
  for (const key of Object.keys(result) as (keyof LilBoyProgram)[]) result[key] = 0
  for (const [i, { value }] of LIL_BOY_PATTERNS.entries()) for (const key of Object.keys(result) as (keyof LilBoyProgram)[]) result[key] += PROGRAMS[value][key] * (weights[i] ?? 0)
  return result
}
