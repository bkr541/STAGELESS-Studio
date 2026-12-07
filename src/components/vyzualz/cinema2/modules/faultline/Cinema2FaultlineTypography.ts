import fonts from '../monument/MonumentFonts.generated.json'
import sayIt from '../sayIt/Cinema2SayItGlyphMetrics.generated.json'
import { LIVEWIRE_LAYOUT_OPTIONS, LIVEWIRE_FLOOR_Y, readLivewireLayout } from '../livewire/Cinema2LivewireTextLayout'
import type { Cinema2ParameterState } from '../../parameters/Cinema2ParameterState'
import type { Cinema2ParameterId } from '../../contracts/Cinema2NativePresetManifest'
import type { Cinema2CameraFraming } from '../../spatial/Cinema2CameraRuntime'
export { LIVEWIRE_LAYOUT_OPTIONS as FAULTLINE_LAYOUT_OPTIONS }
export const FAULTLINE_FLOOR = LIVEWIRE_FLOOR_Y
export type FaultlineFont = keyof typeof fonts
export type FaultlineCommands = readonly (readonly (string | number)[])[]
export interface FaultlineMetric { advance: number; commands: FaultlineCommands; minX: number; minY: number; maxX: number; maxY: number }
const metrics = new Map<string, FaultlineMetric>()
export function faultlineMetric(character: string, font: FaultlineFont) {
  const table = fonts[font].glyphs as Record<string, { advance: number; commands: FaultlineCommands }>
  const supported = table[character] != null, key = `${font}:${supported ? character : '?'}`
  let metric = metrics.get(key)
  if (!metric) {
    const data = table[supported ? character : '?']!, xs: number[] = [], ys: number[] = []
    for (const c of data.commands) for (let i = 1; i < c.length; i += 2) { xs.push(c[i] as number); ys.push(c[i + 1] as number) }
    metric = { ...data, minX: xs.length ? Math.min(...xs) : 0, maxX: xs.length ? Math.max(...xs) : 0,
      minY: ys.length ? Math.min(...ys) : 0, maxY: ys.length ? Math.max(...ys) : 0 }
    metrics.set(key, metric)
  }
  return { key, metric, fallback: !supported }
}
export interface FaultlineGlyph { key: string; character: string; index: number; word: number; x: number; y: number; z: number; yaw: number; scale: number; metric: FaultlineMetric }
export interface FaultlineTextSettings { text: string; font: FaultlineFont; tracking: number; spacing: number; size: number; layout: unknown }
export function resolveFaultlineLayout(settings: FaultlineTextSettings) {
  const text = Array.from(settings.text).slice(0, 64).join(''), words = text.trim().split(/\s+/u).filter(Boolean)
  const mode = words.length > 1 ? readLivewireLayout(settings.layout) : 'unified'
  const glyphs: FaultlineGlyph[] = []
  let replacementCount = 0, index = 0
  const groups = (mode === 'unified' ? [text] : words).map((word, wi) => {
    let pen = 0, previous = ''
    const group: FaultlineGlyph[] = []
    for (const c of word) {
      const { key, metric: m, fallback } = faultlineMetric(c, settings.font)
      if (fallback) replacementCount++
      const kerning = settings.font === 'anton' ? (sayIt.kerning as Record<string, number>)[`${previous.codePointAt(0)}:${c.codePointAt(0)}`] ?? 0 : 0
      pen += kerning / 2
      if (c.trim() && m.maxX > m.minX) group.push({ key, metric: m, character: c, index, word: wi,
        x: pen + (m.minX + m.maxX) / 2, y: (m.minY + m.maxY) / 2, z: 0, yaw: 0, scale: 1 })
      pen += m.advance + settings.tracking + (/\s/u.test(c) ? settings.spacing * .32 : 0)
      previous = c; index++
    }
    const left = Math.min(...group.map(g => g.x - (g.metric.maxX - g.metric.minX) / 2))
    const right = Math.max(...group.map(g => g.x + (g.metric.maxX - g.metric.minX) / 2))
    const bottom = Math.min(...group.map(g => g.metric.minY))
    const height = Math.max(...group.map(g => g.metric.maxY)) - bottom
    const scale = Math.min(settings.size * 2, (mode === 'orbit' ? 5 / Math.max(2, words.length) : 5.4) / Math.max(.01, right - left), 1.65 / Math.max(.01, height))
    return { group, left, right, bottom, scale }
  })
  for (const [wi, { group, left, right, bottom, scale }] of groups.entries()) {
    const t = groups.length < 2 ? 0 : wi / (groups.length - 1) * 2 - 1
    const yaw = mode === 'orbit' ? -t * .25 : 0
    const x = mode === 'offset' ? t * 1.05 : mode === 'orbit' ? t * 1.85 : 0
    const z = mode === 'depth' || mode === 'offset' ? t * (1.25 + settings.spacing * .2) : mode === 'orbit' ? .4 - .7 * t * t : 0
    for (const g of group) { const local = (g.x - (left + right) / 2) * scale
      glyphs.push({ ...g, x: x + local * Math.cos(yaw), y: FAULTLINE_FLOOR + .027 + (g.y - bottom) * scale,
        z: z - local * Math.sin(yaw), yaw, scale }) }
  }
  const min: [number, number, number] = [Infinity, Infinity, Infinity], max: [number, number, number] = [-Infinity, -Infinity, -Infinity]
  for (const g of glyphs) for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-.6, .6]) {
    const dx = x * (g.metric.maxX - g.metric.minX) / 2 * g.scale, dy = y * (g.metric.maxY - g.metric.minY) / 2 * g.scale
    const p = [g.x + dx * Math.cos(g.yaw) + z * g.scale * Math.sin(g.yaw), g.y + dy, g.z - dx * Math.sin(g.yaw) + z * g.scale * Math.cos(g.yaw)]
    for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a]!, p[a]!); max[a] = Math.max(max[a]!, p[a]!) }
  }
  if (!glyphs.length) { min.splice(0, 3, -.5, FAULTLINE_FLOOR, -.5); max.splice(0, 3, .5, FAULTLINE_FLOOR + 1, .5) }
  return { glyphs, words, mode, replacementCount, truncated: Array.from(settings.text).length > 64, bounds: { min, max } }
}
export function createFaultlineCameraFraming(state: Cinema2ParameterState): () => Readonly<Cinema2CameraFraming> {
  let revision = -1, cached: Readonly<Cinema2CameraFraming>
  const get = (name: string) => state.getValue(`faultline-${name}` as Cinema2ParameterId)
  const n = (name: string, fallback: number) => typeof get(name) === 'number' ? get(name) as number : fallback
  return () => {
    if (revision === state.getPersistentRevision()) return cached
    revision = state.getPersistentRevision()
    const l = resolveFaultlineLayout({ text: String(get('text') ?? ''), font: get('font') === 'stageless' ? 'stageless' : 'anton',
      tracking: n('tracking', .02), spacing: n('word-spacing', .84), size: n('glyph-scale', .85), layout: get('layout') })
    // Union of every allowed fragment/orbit pose. Framing never follows a single transient piece.
    const margin = .65 + n('fracture-spread', .52) * .35
    cached = { min: [l.bounds.min[0] - margin, FAULTLINE_FLOOR, l.bounds.min[2] - margin],
      max: [l.bounds.max[0] + margin, l.bounds.max[1] + margin, l.bounds.max[2] + margin],
      target: [(l.bounds.min[0] + l.bounds.max[0]) / 2, (l.bounds.min[1] + l.bounds.max[1]) / 2, 0],
      basePosition: l.mode === 'depth' || l.mode === 'offset' ? [.3, 4.1, 7.2] : [1.45, 1.0, 5.6], orbitArcDegrees: 10 }
    return cached
  }
}
