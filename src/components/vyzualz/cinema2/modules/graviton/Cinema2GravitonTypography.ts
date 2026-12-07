import fontMetrics from './Cinema2GravitonMetrics.generated.json'
import monumentFonts from '../monument/MonumentFonts.generated.json'
import { LIVEWIRE_LAYOUT_OPTIONS, readLivewireLayout } from '../livewire/Cinema2LivewireTextLayout'
import type { Cinema2CameraFraming } from '../../spatial/Cinema2CameraRuntime'
import type { Cinema2ParameterState } from '../../parameters/Cinema2ParameterState'
import type { Cinema2ParameterId } from '../../contracts/Cinema2NativePresetManifest'
export { LIVEWIRE_LAYOUT_OPTIONS as GRAVITON_LAYOUT_OPTIONS }
export const GRAVITON_FLOOR_Y = -2.4
export type GravitonFont = 'metal-vengeance' | 'anton'
export type Commands = readonly (readonly (string | number)[])[]
export interface GravitonMetric { advance: number; bounds: readonly number[] }
const metalVengeance: Readonly<Record<string, GravitonMetric>> = fontMetrics.glyphs
export const anton: Readonly<Record<string, { advance: number; commands: Commands }>> = monumentFonts.anton.glyphs
const antonMetrics = Object.fromEntries(Object.entries(anton).map(([c, g]) => {
  const xs: number[] = [], ys: number[] = []
  for (const command of g.commands) for (let i = 1; i < command.length; i += 2) { xs.push(command[i] as number); ys.push(command[i + 1] as number) }
  return [c, { advance: g.advance, bounds: xs.length ? [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] : [0, 0, 0, 0] }]
}))
export function gravitonMetric(character: string, font: GravitonFont): GravitonMetric & { key: string; fallback: boolean } {
  const own = font === 'metal-vengeance' ? metalVengeance[character] : antonMetrics[character]
  const fallback = own ? null : antonMetrics[character] ?? antonMetrics['?']!
  return { ...(own ?? fallback!), key: own ? `${font}:${character}` : `anton:${antonMetrics[character] ? character : '?'}`, fallback: !own && character.trim().length > 0 }
}
export interface GravitonGlyph { key: string; character: string; index: number; word: number; x: number; y: number; z: number; yaw: number; scale: number; metric: GravitonMetric }
export interface GravitonTextSettings { text: string; font: GravitonFont; tracking: number; spacing: number; size: number; layout: unknown }
/** Default control values. Fit-to-stage is measured with these, so spacing and scale edits change the picture instead of being fitted away. */
const FIT = { tracking: .04, spacing: .84, size: .65 }
/** Extra advance per whitespace; opens faster above the default. */
const wordGap = (spacing: number) => spacing <= FIT.spacing ? spacing * .4 : FIT.spacing * .4 + (spacing - FIT.spacing) * 1.4
/** Letter Scale relative to the fitted size: about half at minimum, 1 at default, double at maximum. */
const sizeGain = (size: number) => size <= FIT.size ? size / FIT.size : 1 + (size - FIT.size) / (1.5 - FIT.size)
export function gravitonWords(text: string): readonly string[] { return text.trim().split(/\s+/u).filter(Boolean) }
export function resolveGravitonLayout(settings: GravitonTextSettings) {
  const characters = Array.from(settings.text).slice(0, 64)
  const text = characters.join(''), words = gravitonWords(text), mode = words.length > 1 ? readLivewireLayout(settings.layout) : 'unified'
  const glyphs: GravitonGlyph[] = []
  let replacementCount = 0, index = 0
  const place = (word: string, wi: number, tracking: number, spacing: number) => {
    let pen = 0, previous = '', replaced = 0, position = index
    const group: GravitonGlyph[] = []
    for (const c of word) {
      const m = gravitonMetric(c, settings.font)
      if (m.fallback) replaced++
      const kern = settings.font === 'metal-vengeance' ? (fontMetrics.kerning as Record<string, number>)[`${previous}:${c}`] ?? 0 : 0
      pen += kern
      if (c.trim() && m.bounds[2]! > m.bounds[0]!) group.push({ key: m.key, character: c, index: position, word: wi, x: pen + (m.bounds[0]! + m.bounds[2]!) / 2, y: (m.bounds[1]! + m.bounds[3]!) / 2, z: 0, yaw: 0, scale: 1, metric: m })
      pen += m.advance + tracking + (/\s/u.test(c) ? wordGap(spacing) : 0)
      previous = c; position++
    }
    const left = group.length ? Math.min(...group.map(g => g.x - (g.metric.bounds[2]! - g.metric.bounds[0]!) / 2)) : 0
    const right = group.length ? Math.max(...group.map(g => g.x + (g.metric.bounds[2]! - g.metric.bounds[0]!) / 2)) : 0
    const bottom = group.length ? Math.min(...group.map(g => g.metric.bounds[1]!)) : 0
    const height = group.length ? Math.max(...group.map(g => g.metric.bounds[3]!)) - bottom : 0
    return { group, left, right, bottom, height, width: right - left, replaced, end: position }
  }
  const groups = (mode === 'unified' ? [text] : words).map((word, wi) => {
    const fit = place(word, wi, FIT.tracking, FIT.spacing)
    const placed = place(word, wi, settings.tracking, settings.spacing)
    index = placed.end; replacementCount += placed.replaced
    const fitted = Math.min(FIT.size, (mode === 'orbit' ? 6.2 / Math.max(2, words.length) : 6.2) / Math.max(.01, fit.width), 1.5 / Math.max(.01, fit.height))
    const scale = fitted * sizeGain(settings.size)
    // The word grows and shrinks about its fitted centre, not up from its baseline.
    return { ...placed, scale, baseline: -.65 - (scale - fitted) * placed.height / 2 }
  })
  const apart = settings.spacing - FIT.spacing
  for (const [wi, { group, left, right, bottom, scale, baseline }] of groups.entries()) {
    const t = groups.length < 2 ? 0 : wi / (groups.length - 1) * 2 - 1
    const yaw = mode === 'orbit' ? -t * .28 : 0
    const x = mode === 'offset' ? t * (1.1 + apart * 1.1) : mode === 'orbit' ? t * (2 + apart * 1.1) : 0
    const z = mode === 'depth' || mode === 'offset' ? t * (1.535 + apart * .8) : mode === 'orbit' ? .4 - .7 * t * t : 0
    for (const glyph of group) {
      const local = (glyph.x - (left + right) / 2) * scale
      glyphs.push({ ...glyph, x: x + local * Math.cos(yaw), y: baseline + (glyph.y - bottom) * scale, z: z - local * Math.sin(yaw), yaw, scale })
    }
  }
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
  for (const g of glyphs) for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-.7, .7]) {
    const dx = x * ((g.metric.bounds[2]! - g.metric.bounds[0]!) / 2 + .08) * g.scale
    const dy = y * ((g.metric.bounds[3]! - g.metric.bounds[1]!) / 2 + .08) * g.scale
    const p = [g.x + dx * Math.cos(g.yaw) + z * g.scale * Math.sin(g.yaw), g.y + dy, g.z - dx * Math.sin(g.yaw) + z * g.scale * Math.cos(g.yaw)]
    for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a]!, p[a]!); max[a] = Math.max(max[a]!, p[a]!) }
  }
  if (!glyphs.length) { min.splice(0, 3, -.5, -.65, -.5); max.splice(0, 3, .5, .35, .5) }
  return { glyphs, words, mode, replacementCount, truncated: Array.from(settings.text).length > 64,
    bounds: { min: min as [number, number, number], max: max as [number, number, number] } }
}
export function createGravitonCameraFraming(state: Cinema2ParameterState): () => Readonly<Cinema2CameraFraming> {
  let revision = -1, cached: Readonly<Cinema2CameraFraming>
  const get = (name: string) => state.getValue(`graviton-${name}` as Cinema2ParameterId)
  return () => {
    if (revision === state.getPersistentRevision()) return cached
    revision = state.getPersistentRevision()
    const result = resolveGravitonLayout({ text: String(get('text') ?? ''), font: get('font') === 'anton' ? 'anton' : 'metal-vengeance', tracking: Number(get('tracking')), spacing: Number(get('word-spacing')), size: FIT.size, layout: get('layout') })
    const { min, max } = result.bounds
    // Include the field/impact envelope and every text layout in the shared camera fit. Letter Scale, Gravity Strength and Capture Distance are left out
    // on purpose: fitting them would zoom the camera and cancel the change the user asked for.
    const extent = Number(get('field-radius') ?? .6)
    const x = Math.max(3.8 + extent * 1.2 + .37, (max[0]-min[0])/2 + 1.4), y = Math.max(2.15, (max[1]-min[1])/2 + 1.4)
    cached = { min: [-x,-y,-2.8], max: [x,y,2.8], target: [0,0,0],
      basePosition: result.mode === 'depth' || result.mode === 'offset' ? [.25,3.6,10.5] : [.85,.8,9.5], orbitArcDegrees: 6 }
    return cached
  }
}
