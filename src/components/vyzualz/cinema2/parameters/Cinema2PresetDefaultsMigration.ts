import { MOSAIC_COLORS, mosaicPattern } from '../modules/mosaic/MosaicDomain'
import { HAUMEA_PALETTE } from '../modules/haumea/HaumeaDomain'
import { LIL_BOY_PALETTE } from '../modules/lilBoy/LilBoyDomain'

const HAUMEA = 'drmvyz.cinema2.haumea'
const MOSAIC = 'drmvyz.cinema2.mosaic'
const CONSTELLATION = 'drmvyz.cinema2.constellation'
const TYPEPOP = 'drmvyz.cinema2.typepop'
/** Stock values of TYPEPOP's first build. A workspace that opened it saved them, and they would override the current lens, lettering and palette. */
const TYPEPOP_FIRST_DEFAULTS: Readonly<Record<string, number | string | readonly number[]>> = {
  'typepop-fov': 42, 'typepop-font': 'anton', 'typepop-bloom': .45, 'typepop-body-color': [.11, .09, .24, 1], 'typepop-pool-color': [1, .55, .16, 1],
}
const RELAY_DEFAULTS = {
  background: [[.002,.001,.006,1],[.017,.028,.052,1]],
  primary: [[.9,.06,.22,1],[.23,.58,.94,1]],
  secondary: [[.82,.04,.52,1],[.38,.28,.82,1]],
  accent: [[1,.42,.46,1],[1,.43,.10,1]],
  highlight: [[1,.95,.97,1],[1,.88,.65,1]],
  stars: [.12,.85], trails: [.38,.05],
} as const
const LIL_BOY = 'drmvyz.cinema2.lil-boy'
const CLAY_PALETTE = {
  background: [.2, .205, .215, 1], body: [.72, .73, .75, 1], trim: [.48, .5, .53, 1],
  glow: [.92, .96, 1, 1], flame: [1, .98, .94, 1],
} as const
export function cinema2PresetDefaultsVersion(preset: string, revision: number): number {
  return (preset === LIL_BOY || preset === CONSTELLATION || preset === MOSAIC || preset === HAUMEA || preset === TYPEPOP) && revision === 1 ? 1 : 0
}
/** One-time stock-default repair. Custom colors and subsequently saved white palettes stay authoritative. */
export function migrateCinema2PresetDefaults(preset: string, revision: number, values: Record<string, unknown>, version: unknown): Record<string, unknown> {
  if (cinema2PresetDefaultsVersion(preset, revision) !== 1 || (typeof version === 'number' && version >= 1)) return values
  if (preset === HAUMEA) {
    const migrated = { ...values }
    const defaults: Record<string, readonly [number, number]> = {
      'animation-speed': [1, .25], 'moon-light': [.45, .12], 'star-count': [320, 0],
      'camera-amount': [.35, .5], 'camera-distance': [8, 1.32], 'camera-heading': [0, 3], 'camera-elevation': [12, -9],
      'key-light': [2.2, 6], 'rim-light': [1, .035], 'ring-light': [.7, 1.15], 'ring-size': [.008, .0035],
      bloom: [.2, .8], finish: [.25, .8],
    }
    for (const [key, [old, next]] of Object.entries(defaults)) {
      const saved = values[`haumea-${key}`]
      if (typeof saved === 'number' && Math.abs(saved - old) < 1e-6) migrated[`haumea-${key}`] = next
    }
    const palette = { background: [.002, .004, .009, 1], key: [1, .98, .94, 1], rim: [.6, .78, 1, 1], ring: [.83, .9, 1, 1] }
    for (const key of Object.keys(palette) as (keyof typeof palette)[]) {
      const saved = values[`haumea-${key}`]
      if (Array.isArray(saved) && saved.length === 4 && saved.every((value, i) => typeof value === 'number' && Math.abs(value - palette[key][i]!) < 1e-6)) migrated[`haumea-${key}`] = [...HAUMEA_PALETTE[key]]
    }
    return migrated
  }
  if (preset === TYPEPOP) {
    // A dropped value restores as the current authored default; anything the user changed is kept.
    return Object.fromEntries(Object.entries(values).filter(([key, saved]) => {
      const old = TYPEPOP_FIRST_DEFAULTS[key]
      return old === undefined || JSON.stringify(saved) !== JSON.stringify(old)
    }))
  }
  if (preset === MOSAIC) {
    const migrated={...values}
    delete migrated['mosaic-columns'];delete migrated['mosaic-rows']
    if ('mosaic-pattern' in values) migrated['mosaic-pattern']=mosaicPattern(values['mosaic-pattern'])
    // Stock rectangular settings are migrated to the new authored default. Custom settings retain their IDs.
    const defaults:Record<string,readonly [number,number]>={gap:[.018,.10],thickness:[.1,.44],'frame-width':[.025,.055],rotation:[12,33],scatter:[.35,1]}
    for(const [key,[old,next]] of Object.entries(defaults))if(typeof values[`mosaic-${key}`]==='number'&&Math.abs((values[`mosaic-${key}`] as number)-old)<1e-6)migrated[`mosaic-${key}`]=next
    const stockPalette={background:[8/255,12/255,18/255,1],structural:[37/255,49/255,59/255,1],primary:[0,216/255,229/255,1],secondary:[132/255,96/255,1,1],accent:[231/255,246/255,1,1]}
    for(const key of Object.keys(stockPalette) as (keyof typeof stockPalette)[]){const saved=values[`mosaic-${key}`];if(Array.isArray(saved)&&saved.length===4&&saved.every((v,i)=>typeof v==='number'&&Math.abs(v-stockPalette[key][i]!)<1e-6))migrated[`mosaic-${key}`]=[...MOSAIC_COLORS[key]]}
    return migrated
  }
  if (preset === CONSTELLATION) {
    const migrated = {...values}
    for (const [key,[oldValue,newValue]] of Object.entries(RELAY_DEFAULTS)) {
      const id=`constellation-${key}`,saved=values[id]
      const matches=typeof oldValue==='number'?typeof saved==='number'&&Math.abs(saved-oldValue)<1e-6:Array.isArray(saved)&&saved.length===4&&saved.every((v,i)=>typeof v==='number'&&Math.abs(v-oldValue[i]!)<1e-6)
      if(matches)migrated[id]=typeof newValue==='number'?newValue:[...newValue]
    }
    return migrated
  }
  const stock = Object.entries(CLAY_PALETTE).every(([key, color]) => {
    const saved = values[`lil-boy-${key}`]
    return Array.isArray(saved) && saved.length === 4 && saved.every((v, i) => typeof v === 'number' && Math.abs(v - color[i]!) < 1e-6)
  })
  if (!stock) return values
  return { ...values, ...Object.fromEntries(Object.entries(LIL_BOY_PALETTE).map(([key, color]) => [`lil-boy-${key}`, [...color]])), ...(values['lil-boy-reflection'] === .25 ? { 'lil-boy-reflection': .12 } : {}) }
}
