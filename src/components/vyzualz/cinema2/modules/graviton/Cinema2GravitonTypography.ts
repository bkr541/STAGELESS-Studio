import fontMetrics from './Cinema2GravitonMetrics.generated.json'
import monumentFonts from '../monument/MonumentFonts.generated.json'
import { -.65, LIVEWIRE_LAYOUT_OPTIONS, readLivewireLayout } from '../livewire/Cinema2LivewireTextLayout'
import type { Cinema2CameraFraming } from '../../spatial/Cinema2CameraRuntime'
import type { Cinema2ParameterState } from '../../parameters/Cinema2ParameterState'
import type { Cinema2ParameterId } from '../../contracts/Cinema2NativePresetManifest'
export { LIVEWIRE_LAYOUT_OPTIONS as GRAVITON_LAYOUT_OPTIONS }
export const GRAVITON_FLOOR_Y = -2.4
export type GravitonFont = 'metal-vengeance' | 'anton'
export type Commands = readonly (readonly (string | number)[])[]
export interface GravitonMetric { advance: number; bounds: readonly number[] }
const metal-vengeance: Readonly<Record<string, GravitonMetric>> = fontMetrics.glyphs
export const anton: Readonly<Record<string, { advance: number; commands: Commands }>> = monumentFonts.anton.glyphs
const antonMetrics = Object.fromEntries(Object.entries(anton).map(([c, g]) => {
  const xs: number[] = [], ys: number[] = []
  for (const command of g.commands) for (let i = 1; i < command.length; i += 2) { xs.push(command[i] as number); ys.push(command[i + 1] as number) }
  return [c, { advance: g.advance, bounds: xs.length ? [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] : [0, 0, 0, 0] }]
}))
export function gravitonMetric(character: string, font: GravitonFont): GravitonMetric & { key: string; fallback: boolean } {
  const own = font === 'metal-vengeance' ? metal-vengeance[character] : antonMetrics[character]
  const fallback = own ? null : antonMetrics[character] ?? antonMetrics['?']!
  return { ...(own ?? fallback!), key: own ? `${font}:${character}` : `anton:${antonMetrics[character] ? character : '?'}`, fallback: !own && character.trim().length > 0 }
}
export interface GravitonGlyph { key: string; character: string; index: number; word: number; x: number; y: number; z: number; yaw: number; scale: number; metric: GravitonMetric }
export interface GravitonTextSettings { text: string; font: GravitonFont; tracking: number; spacing: number; size: number; layout: unknown }
export function gravitonWords(text: string): readonly string[] { return text.trim().split(/\s+/u).filter(Boolean) }
export function resolveGravitonLayout(settings: GravitonTextSettings) {
  const characters = Array.from(settings.text).slice(0, 64)
  const text = characters.join(''), words = gravitonWords(text), mode = words.length > 1 ? readLivewireLayout(settings.layout) : 'unified'
  const glyphs: GravitonGlyph[] = []
  let replacementCount = 0, index = 0
  const groups = (mode === 'unified' ? [text] : words).map((word, wi) => {
    let pen = 0, previous = ''
    const group: GravitonGlyph[] = []
    for (const c of word) {
      const m = gravitonMetric(c, settings.font)
      if (m.fallback) replacementCount++
      const kern = settings.font === 'metal-vengeance' ? (fontMetrics.kerning as Record<string, number>)[`${previous}:${c}`] ?? 0 : 0
      pen += kern
      if (c.trim() && m.bounds[2]! > m.bounds[0]!) group.push({ key: m.key, character: c, index, word: wi, x: pen + (m.bounds[0]! + m.bounds[2]!) / 2, y: (m.bounds[1]! + m.bounds[3]!) / 2, z: 0, yaw: 0, scale: 1, metric: m })
      pen += m.advance + settings.tracking + (/\s/u.test(c) ? settings.spacing * .4 : 0)
      previous = c; index++
    }
    const left = Math.min(...group.map(g => g.x - (g.metric.bounds[2]! - g.metric.bounds[0]!) / 2))
    const right = Math.max(...group.map(g => g.x + (g.metric.bounds[2]! - g.metric.bounds[0]!) / 2))
    const bottom = Math.min(...group.map(g => g.metric.bounds[1]!))
    const width = group.length ? right - left : 0
    const scale = Math.min(settings.size, (mode === 'orbit' ? 5.4 / Math.max(2, words.length) : 5.4) / Math.max(.01, width), 1.5 / Math.max(.01, ...group.map(g => g.metric.bounds[3]! - bottom)))
    return { group, left, right, bottom, scale, width }
  })
  for (const [wi, { group, left, right, bottom, scale }] of groups.entries()) {
    const t = groups.length < 2 ? 0 : wi / (groups.length - 1) * 2 - 1
    const yaw = mode === 'orbit' ? -t * .28 : 0
    const x = mode === 'offset' ? t * 1.1 : mode === 'orbit' ? t * 2 : 0
    const z = mode === 'depth' || mode === 'offset' ? t * (1.35 + settings.spacing * .22) : mode === 'orbit' ? .4 - .7 * t * t : 0
    for (const glyph of group) {
      const local = (glyph.x - (left + right) / 2) * scale
      glyphs.push({ ...glyph, x: x + local * Math.cos(yaw), y: -.65 + (glyph.y - bottom) * scale, z: z - local * Math.sin(yaw), yaw, scale })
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
    const result = resolveGravitonLayout({ text: String(get('text') ?? ''), font: get('font') === 'anton' ? 'anton' : 'metal-vengeance', tracking: Number(get('tracking')), spacing: Number(get('word-spacing')), size: Number(get('glyph-scale')), layout: get('layout') })
    const { min, max } = result.bounds
    // Include the maximum allowed field/impact envelope and every text layout in the shared camera fit.
    const extent = Number(get('field-radius') ?? .6), repulsion = Number(get('repulsion-strength') ?? .62)
    const x = Math.max(3.8 + extent * 1.2 + repulsion * .6, (max[0]-min[0])/2 + 1.4), y = Math.max(2.15, (max[1]-min[1])/2 + 1.4)
    cached = { min: [-x,-y,-2.8], max: [x,y,2.8], target: [0,0,0],
      basePosition: result.mode === 'depth' || result.mode === 'offset' ? [.25,3.6,10.5] : [.25,.7,10.5], orbitArcDegrees: 6 }
    return cached
  }
}
