import fontMetrics from './Cinema2AfterburnMetrics.generated.json'
import monumentFonts from '../monument/MonumentFonts.generated.json'
import { LIVEWIRE_FLOOR_Y, LIVEWIRE_LAYOUT_OPTIONS, readLivewireLayout } from '../livewire/Cinema2LivewireTextLayout'
import type { Cinema2CameraFraming } from '../../spatial/Cinema2CameraRuntime'
import type { Cinema2ParameterState } from '../../parameters/Cinema2ParameterState'
import type { Cinema2ParameterId } from '../../contracts/Cinema2NativePresetManifest'
export { LIVEWIRE_LAYOUT_OPTIONS as AFTERBURN_LAYOUT_OPTIONS, LIVEWIRE_FLOOR_Y as AFTERBURN_FLOOR_Y }
/** Authored cap-height presentation; applied to placement, bounds, meshes and projected shadows alike. */
export const AFTERBURN_CAP_HEIGHT = 1.6
export type AfterburnFont = 'progress' | 'anton' | 'moka'
export const readAfterburnFont = (value: unknown): AfterburnFont => value === 'anton' || value === 'moka' ? value : 'progress'
export type Commands = readonly (readonly (string | number)[])[]
export interface AfterburnMetric { advance: number; bounds: readonly number[] }
const progress: Readonly<Record<string, AfterburnMetric>> = fontMetrics.glyphs
export const anton: Readonly<Record<string, { advance: number; commands: Commands }>> = monumentFonts.anton.glyphs
export const moka: typeof anton = monumentFonts.moka.glyphs
const outlineMetrics = (glyphs: typeof anton) => Object.fromEntries(Object.entries(glyphs).map(([c, g]) => {
  const xs: number[] = [], ys: number[] = []
  for (const command of g.commands) for (let i = 1; i < command.length; i += 2) { xs.push(command[i] as number); ys.push(command[i + 1] as number) }
  return [c, { advance: g.advance, bounds: xs.length ? [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] : [0, 0, 0, 0] }]
}))
const antonMetrics = outlineMetrics(anton), mokaMetrics = outlineMetrics(moka)
export function afterburnMetric(character: string, font: AfterburnFont): AfterburnMetric & { key: string; fallback: boolean } {
  const own = font === 'progress' ? progress[character] : font === 'moka' ? mokaMetrics[character] : antonMetrics[character]
  const fallback = own ? null : antonMetrics[character] ?? antonMetrics['?']!
  return { ...(own ?? fallback!), key: own ? `${font}:${character}` : `anton:${antonMetrics[character] ? character : '?'}`, fallback: !own && character.trim().length > 0 }
}
export interface AfterburnGlyph { key: string; character: string; index: number; word: number; x: number; y: number; z: number; yaw: number; scale: number; metric: AfterburnMetric }
export interface AfterburnTextSettings { text: string; font: AfterburnFont; tracking: number; spacing: number; size: number; layout: unknown }
export function afterburnWords(text: string): readonly string[] { return text.trim().split(/\s+/u).filter(Boolean) }
export function resolveAfterburnLayout(settings: AfterburnTextSettings) {
  const characters = Array.from(settings.text).slice(0, 64)
  const text = characters.join(''), words = afterburnWords(text), mode = words.length > 1 ? readLivewireLayout(settings.layout) : 'unified'
  const glyphs: AfterburnGlyph[] = []
  let replacementCount = 0, index = 0
  const groups = (mode === 'unified' ? [text] : words).map((word, wi) => {
    let pen = 0, previous = ''
    const group: AfterburnGlyph[] = []
    for (const c of word) {
      const m = afterburnMetric(c, settings.font)
      if (m.fallback) replacementCount++
      const kern = settings.font === 'progress' ? (fontMetrics.kerning as Record<string, number>)[`${previous}:${c}`] ?? 0 : 0
      pen += kern
      if (c.trim() && m.bounds[2]! > m.bounds[0]!) group.push({ key: m.key, character: c, index, word: wi, x: pen + (m.bounds[0]! + m.bounds[2]!) / 2, y: (m.bounds[1]! + m.bounds[3]!) / 2, z: 0, yaw: 0, scale: 1, metric: m })
      pen += m.advance + settings.tracking + (/\s/u.test(c) ? settings.spacing * .4 : 0)
      previous = c; index++
    }
    const left = Math.min(...group.map(g => g.x - (g.metric.bounds[2]! - g.metric.bounds[0]!) / 2))
    const right = Math.max(...group.map(g => g.x + (g.metric.bounds[2]! - g.metric.bounds[0]!) / 2))
    const bottom = Math.min(...group.map(g => g.metric.bounds[1]!))
    const width = group.length ? right - left : 0
    const scale = Math.min(settings.size, (mode === 'orbit' ? 7.5 / Math.max(2, words.length) : mode === 'offset' ? 5.4 : 7.5) / Math.max(.01, width), 2 / Math.max(.01, ...group.map(g => (g.metric.bounds[3]! - bottom) * AFTERBURN_CAP_HEIGHT)))
    return { group, left, right, bottom, scale, width }
  })
  for (const [wi, { group, left, right, bottom, scale }] of groups.entries()) {
    const t = groups.length < 2 ? 0 : wi / (groups.length - 1) * 2 - 1
    const yaw = mode === 'orbit' ? -t * .28 : 0
    const x = mode === 'offset' ? t * 1.1 : mode === 'orbit' ? t * 2 : 0
    const z = mode === 'depth' || mode === 'offset' ? t * (1.35 + settings.spacing * .22) : mode === 'orbit' ? .4 - .7 * t * t : 0
    for (const glyph of group) {
      const local = (glyph.x - (left + right) / 2) * scale
      glyphs.push({ ...glyph, x: x + local * Math.cos(yaw), y: LIVEWIRE_FLOOR_Y + .027 + (glyph.y - bottom) * scale * AFTERBURN_CAP_HEIGHT, z: z - local * Math.sin(yaw), yaw, scale })
    }
  }
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
  for (const g of glyphs) for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-.7, .7]) {
    const dx = x * ((g.metric.bounds[2]! - g.metric.bounds[0]!) / 2 + .08) * g.scale
    const dy = y * ((g.metric.bounds[3]! - g.metric.bounds[1]!) / 2 + .08) * g.scale * AFTERBURN_CAP_HEIGHT
    const p = [g.x + dx * Math.cos(g.yaw) + z * g.scale * Math.sin(g.yaw), g.y + dy, g.z - dx * Math.sin(g.yaw) + z * g.scale * Math.cos(g.yaw)]
    for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a]!, p[a]!); max[a] = Math.max(max[a]!, p[a]!) }
  }
  if (!glyphs.length) { min.splice(0, 3, -.5, LIVEWIRE_FLOOR_Y, -.5); max.splice(0, 3, .5, LIVEWIRE_FLOOR_Y + 1, .5) }
  return { glyphs, words, mode, replacementCount, truncated: Array.from(settings.text).length > 64,
    bounds: { min: min as [number, number, number], max: max as [number, number, number] } }
}
export function createAfterburnCameraFraming(state: Cinema2ParameterState): () => Readonly<Cinema2CameraFraming> {
  let revision = -1, cached: Readonly<Cinema2CameraFraming>
  const get = (name: string) => state.getValue(`afterburn-${name}` as Cinema2ParameterId)
  return () => {
    if (revision === state.getPersistentRevision()) return cached
    revision = state.getPersistentRevision()
    const result = resolveAfterburnLayout({ text: String(get('text') ?? ''), font: readAfterburnFont(get('font')), tracking: Number(get('tracking')), spacing: Number(get('word-spacing')), size: Number(get('glyph-scale')), layout: get('layout') })
    const { min, max } = result.bounds
    cached = { min, max, target: [(min[0] + max[0]) / 2, min[1] + (max[1] - min[1]) * .9, (min[2] + max[2]) / 2],
      basePosition: result.mode === 'depth' || result.mode === 'offset' ? [0, 4.5, 7.6] : [.18, .85, 6.5], ...(result.mode === 'orbit' ? { orbitArcDegrees: 9 } : {}) }
    return cached
  }
}
