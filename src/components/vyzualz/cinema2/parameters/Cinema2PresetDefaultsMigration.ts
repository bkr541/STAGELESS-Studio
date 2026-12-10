import { MOSAIC_COLORS, mosaicPattern } from '../modules/mosaic/MosaicDomain'
import { LIL_BOY_PALETTE } from '../modules/lilBoy/LilBoyDomain'

const MOSAIC = 'drmvyz.cinema2.mosaic'
const CONSTELLATION = 'drmvyz.cinema2.constellation'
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
  return (preset === LIL_BOY || preset === CONSTELLATION || preset === MOSAIC) && revision === 1 ? 1 : 0
}
/** One-time stock-default repair. Custom colors and subsequently saved white palettes stay authoritative. */
export function migrateCinema2PresetDefaults(preset: string, revision: number, values: Record<string, unknown>, version: unknown): Record<string, unknown> {
  if (cinema2PresetDefaultsVersion(preset, revision) !== 1 || (typeof version === 'number' && version >= 1)) return values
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
