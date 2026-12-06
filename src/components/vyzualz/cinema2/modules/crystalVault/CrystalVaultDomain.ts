import { cinema2StableId, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

export const CINEMA2_CRYSTAL_VAULT_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('crystal-vault-native')
export const CRYSTAL_VAULT_PALETTE = { background: [.012,.018,.022,1], primary: [.57,.86,.19,1], secondary: [.93,.78,.28,1], accent: [.37,.62,.68,1] } as const
export type CrystalVaultColor = keyof typeof CRYSTAL_VAULT_PALETTE
export const CRYSTAL_VAULT_PATTERNS = [
  { value: 'containment', label: 'Containment' }, { value: 'circuit-chase', label: 'Circuit Chase' },
  { value: 'resonance', label: 'Resonance' }, { value: 'split-poles', label: 'Split Poles' },
  { value: 'spiral-charge', label: 'Spiral Charge' }, { value: 'core-release', label: 'Core Release' },
] as const
export type CrystalVaultPattern = typeof CRYSTAL_VAULT_PATTERNS[number]['value']
export interface CrystalVaultProgram { turn: number; sway: number; breathe: number; lift: number; release: number; chase: number }
const programs: Record<CrystalVaultPattern, CrystalVaultProgram> = {
  containment: { turn: .14, sway: .08, breathe: 0, lift: .2, release: 0, chase: 0 },
  'circuit-chase': { turn: .25, sway: .1, breathe: 0, lift: .15, release: 0, chase: 1 },
  resonance: { turn: .07, sway: 0, breathe: 1, lift: .12, release: 0, chase: .15 },
  'split-poles': { turn: .1, sway: 1, breathe: .1, lift: .15, release: 0, chase: .5 },
  'spiral-charge': { turn: .4, sway: .05, breathe: .15, lift: 1, release: .05, chase: 1.5 },
  'core-release': { turn: .3, sway: .15, breathe: .4, lift: .3, release: 1, chase: .8 },
}
export function crystalVaultPatternWeights(pattern: CrystalVaultPattern, previous: CrystalVaultPattern, blend: number, from?: readonly number[]): number[] {
  const t = Math.max(0, Math.min(1, blend)), k = t*t*(3-2*t)
  return CRYSTAL_VAULT_PATTERNS.map(({value},i) => (1-k)*(from?.[i] ?? (value===previous ? 1 : 0)) + (value===pattern ? k : 0))
}
export function crystalVaultProgram(weights: readonly number[]): CrystalVaultProgram {
  const result = { turn: 0, sway: 0, breathe: 0, lift: 0, release: 0, chase: 0 }
  for (const [i,{value}] of CRYSTAL_VAULT_PATTERNS.entries()) for (const key of Object.keys(result) as (keyof CrystalVaultProgram)[]) result[key] += programs[value][key]*(weights[i] ?? 0)
  return result
}
