import { LIL_BOY_PALETTE } from '../modules/lilBoy/LilBoyDomain'

const LIL_BOY = 'drmvyz.cinema2.lil-boy'
const CLAY_PALETTE = {
  background: [.2, .205, .215, 1], body: [.72, .73, .75, 1], trim: [.48, .5, .53, 1],
  glow: [.92, .96, 1, 1], flame: [1, .98, .94, 1],
} as const
export function cinema2PresetDefaultsVersion(preset: string, revision: number): number {
  return preset === LIL_BOY && revision === 1 ? 1 : 0
}
/** One-time stock-default repair. Custom colors and subsequently saved white palettes stay authoritative. */
export function migrateCinema2PresetDefaults(preset: string, revision: number, values: Record<string, unknown>, version: unknown): Record<string, unknown> {
  if (cinema2PresetDefaultsVersion(preset, revision) !== 1 || (typeof version === 'number' && version >= 1)) return values
  const stock = Object.entries(CLAY_PALETTE).every(([key, color]) => {
    const saved = values[`lil-boy-${key}`]
    return Array.isArray(saved) && saved.length === 4 && saved.every((v, i) => typeof v === 'number' && Math.abs(v - color[i]!) < 1e-6)
  })
  if (!stock) return values
  return { ...values, ...Object.fromEntries(Object.entries(LIL_BOY_PALETTE).map(([key, color]) => [`lil-boy-${key}`, [...color]])), ...(values['lil-boy-reflection'] === .25 ? { 'lil-boy-reflection': .12 } : {}) }
}
