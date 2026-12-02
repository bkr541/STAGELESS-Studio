/** Native ION FIELD programs. Values define choreography (how busy, how tight, how bright), not another musical detector. */
export const ION_FIELD_PATTERNS = [
  { value: 'drift', label: 'Drift' }, { value: 'convergence', label: 'Convergence' },
  { value: 'storm', label: 'Storm Front' }, { value: 'strike', label: 'Strike' },
  { value: 'cascade', label: 'Cascade' }, { value: 'stillness', label: 'Stillness' },
] as const
export type IonFieldPattern = typeof ION_FIELD_PATTERNS[number]['value']
/** Every field multiplies the matching control (1 = as set); `converge` is added pull toward the model (0 to 1). */
export interface IonFieldProgram {
  density: number; spread: number; speed: number; arcs: number; sweep: number
  key: number; rim: number; under: number; fog: number; converge: number
}
const program = (overrides: Partial<IonFieldProgram>): IonFieldProgram => ({ density: 1, spread: 1, speed: 1, arcs: 1, sweep: 1, key: 1, rim: 1, under: 1, fog: 1, converge: 0, ...overrides })
const PROGRAMS: Record<IonFieldPattern, IonFieldProgram> = {
  drift: program({ speed: .85, arcs: .6, sweep: .25, rim: .85, under: .7 }),
  convergence: program({ density: 1.25, spread: .8, speed: 1.1, arcs: .9, sweep: .5, key: 1.05, under: .7, fog: 1.05, converge: .5 }),
  storm: program({ density: 1.5, spread: 1.15, speed: 1.6, arcs: 1.5, sweep: .9, key: .9, rim: 1.25, under: .9, fog: 1.2 }),
  strike: program({ density: .8, spread: .95, speed: .8, arcs: 2, sweep: .35, key: 1.25, rim: 1.1, under: .6, fog: .9, converge: .2 }),
  cascade: program({ density: 1.2, spread: 1.05, speed: 1.35, arcs: .9, sweep: 1.2, key: .9, rim: .95, under: .8, fog: 1.1 }),
  stillness: program({ density: .5, spread: 1.15, speed: .35, arcs: .15, sweep: 0, key: .8, rim: .55, under: .45, fog: .85 }),
}
export function ionFieldPatternWeights(pattern: IonFieldPattern, previous: IonFieldPattern, blend: number, from?: readonly number[]) {
  const t = Math.max(0, Math.min(1, blend)), k = t * t * (3 - 2 * t)
  return ION_FIELD_PATTERNS.map(({ value }, i) => (1 - k) * (from?.[i] ?? (value === previous ? 1 : 0)) + (value === pattern ? k : 0))
}
export function ionFieldProgram(weights: readonly number[]): IonFieldProgram {
  const result = program({})
  for (const key of Object.keys(result) as (keyof IonFieldProgram)[]) result[key] = 0
  for (const [i, { value }] of ION_FIELD_PATTERNS.entries()) for (const key of Object.keys(result) as (keyof IonFieldProgram)[]) result[key] += PROGRAMS[value][key] * (weights[i] ?? 0)
  return result
}
