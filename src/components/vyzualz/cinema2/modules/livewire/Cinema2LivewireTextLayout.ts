import {
  resolveCinema2SayItTextLayout, sanitizeCinema2SayItText,
  type Cinema2SayItLayoutGlyph, type Cinema2SayItLayoutOptions, type Cinema2SayItTextInput,
  type Cinema2SayItTextLayout,
} from '../sayIt/Cinema2SayItTextLayout'
import { LIVEWIRE_GLYPH_METRICS } from './Cinema2LivewireGlyphs'
import { livewireTextGroups } from './Cinema2LivewireTextGroups'

export const LIVEWIRE_FLOOR_Y = -0.91
export const LIVEWIRE_TEXT_BOTTOM = LIVEWIRE_FLOOR_Y + 0.027
export const LIVEWIRE_LAYOUT_OPTIONS = [
  { value: 'unified', label: 'Unified' }, { value: 'depth', label: 'Depth' },
  { value: 'offset', label: 'Offset' }, { value: 'sequential', label: 'Sequential' },
  { value: 'orbit', label: 'Orbit' },
] as const
export type LivewireLayoutMode = typeof LIVEWIRE_LAYOUT_OPTIONS[number]['value']
export const readLivewireLayout = (value: unknown): LivewireLayoutMode =>
  LIVEWIRE_LAYOUT_OPTIONS.find(option => option.value === value)?.value ?? 'unified'

type Glyph = Readonly<Cinema2SayItLayoutGlyph>
type Vec3 = readonly [number, number, number]
const metric = (glyph: Glyph) => LIVEWIRE_GLYPH_METRICS.glyphs[glyph.codePoint]!
const halfDepth = 0.30

/** Exact conservative XYZ envelope, including rotated metal extrusion. */
export function livewireGlyphBounds(glyphs: readonly Glyph[]): { min: Vec3; max: Vec3 } {
  if (!glyphs.length) return { min: [0, LIVEWIRE_TEXT_BOTTOM, 0], max: [0, LIVEWIRE_TEXT_BOTTOM, 0] }
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
  for (const glyph of glyphs) {
    const m = metric(glyph), yaw = glyph.layoutYaw ?? 0, c = Math.cos(yaw), s = Math.sin(yaw)
    for (const x of [m.minX - m.centerX, m.maxX - m.centerX])
      for (const y of [m.minY - m.centerY, m.maxY - m.centerY])
        for (const z of [-halfDepth, halfDepth]) {
          const point = [glyph.position[0] + (x * c + z * s) * glyph.scale,
            glyph.position[1] + y * glyph.scale, glyph.position[2] + (-x * s + z * c) * glyph.scale]
          for (let axis = 0; axis < 3; axis++) {
            min[axis] = Math.min(min[axis]!, point[axis]!)
            max[axis] = Math.max(max[axis]!, point[axis]!)
          }
        }
  }
  return { min: [min[0]!, min[1]!, min[2]!], max: [max[0]!, max[1]!, max[2]!] }
}

/** Lay out independent text groups on the same physical floor, never in stacked Y rows.
 * A populated second input is a group boundary; otherwise split a multi-word first input
 * at its first space. Remaining words stay together, so no accepted text is discarded. */
export function resolveLivewireTextLayout(input: Cinema2SayItTextInput, options: Readonly<Cinema2SayItLayoutOptions>, variant: unknown): Readonly<Cinema2SayItTextLayout> {
  const sanitized = sanitizeCinema2SayItText(input, options.lineMode === 'one' ? 1 : 2)
  const lines = livewireTextGroups(input, options.lineMode)
  const mode = lines.length > 1 ? readLivewireLayout(variant) : 'unified'
  const groups = lines.map(line => resolveCinema2SayItTextLayout({ line1: line }, {
    ...options, alignment: 'center', lineMode: 'one',
  }, LIVEWIRE_GLYPH_METRICS))
  const spacing = Math.min(1.2, Math.max(0.55, options.lineSpacing))
  const separation = (spacing - 0.55) / 0.65
  const gap = 0.18 + separation * 0.36
  const scale = Math.min(...groups.flatMap(group => group.glyphs.map(glyph => glyph.scale)))
  const widths = groups.map(group => group.width * (scale / (group.glyphs[0]?.scale ?? scale)))
  const fit = mode === 'unified' && groups.length > 1
    ? Math.min(1, (5.4 - gap) / Math.max(0.01, widths.reduce((a, b) => a + b, 0))) : 1
  const joinedWidth = widths.reduce((a, b) => a + b * fit, 0) + (groups.length - 1) * gap
  let cursor = -joinedWidth / 2
  const glyphs: Glyph[] = []
  for (const [index, group] of groups.entries()) {
    const rear = index === 0
    const oldScale = group.glyphs[0]?.scale ?? scale
    const factor = mode === 'unified' && groups.length > 1 ? scale / oldScale * fit
      : mode === 'depth' || mode === 'offset'
        ? Math.min(1, (rear ? 0.88 : 1.12) / Math.max(0.01, group.height), (mode === 'offset' ? (rear ? 3.1 : 3.7) : 5.4) / Math.max(0.01, group.width))
        : mode === 'orbit' ? Math.min(1, 2.38 / Math.max(0.01, group.width), 1.25 / Math.max(0.01, group.height)) : 1
    const width = group.width * factor
    let x = 0, z = 0, yaw = 0
    if (mode === 'unified' && groups.length > 1) { x = cursor + width / 2; cursor += width + gap }
    if (mode === 'depth' || mode === 'offset') {
      z = (rear ? -1 : 1) * (1.4 + separation * 0.22)
      if (mode === 'offset') x = (rear ? -1 : 1) * (0.85 + separation * 0.18)
    }
    if (mode === 'orbit') {
      x = (rear ? -1 : 1) * (1.35 + separation * 0.12)
      z = rear ? -0.50 : 0.50
      yaw = rear ? 0.24 : -0.24
    }
    const bottom = livewireGlyphBounds(group.glyphs).min[1]
    for (const glyph of group.glyphs) {
      const localX = glyph.position[0] * factor
      glyphs.push({ ...glyph, id: `glyph-${index}-${glyph.characterIndex}`, lineIndex: index,
        characterIndex: index * 12 + glyph.characterIndex,
        position: [x + localX * Math.cos(yaw), LIVEWIRE_TEXT_BOTTOM + (glyph.position[1] - bottom) * factor, z - localX * Math.sin(yaw)],
        scale: glyph.scale * factor, layoutYaw: yaw })
    }
  }
  const bounds = livewireGlyphBounds(glyphs)
  return { text: lines.join('\n'), lines, glyphs, width: bounds.max[0] - bounds.min[0], height: bounds.max[1] - bounds.min[1],
    truncated: sanitized.truncated, replacementCount: sanitized.replacementCount }
}

export function livewireGlyphGroup(id: string): number {
  return /^(?:out:)?glyph-1-/.test(id) ? 1 : 0
}

/** A deterministic bar-length handoff; the shared beat clock freezes on pause.
 * No audio source means the first group is displayed. No independent timer. */
export function livewireSequentialWord(absoluteBeat: number, playing: boolean): { group: number; gain: number } {
  const beat = playing && Number.isFinite(absoluteBeat) ? Math.max(0, absoluteBeat) : 0
  const bar = Math.floor(beat / 4), within = beat % 4
  const gain = !playing ? 1 : Math.min(1, 0.25 + within * 3, 0.25 + (4 - within) * 3)
  return { group: bar % 2, gain }
}

/** Pattern coordinate respects actual word boundaries instead of splitting a glyph list in half. */
export function livewirePatternCoordinate(mode: LivewireLayoutMode, pattern: number, group: number, local: number, global: number, groupCount = 2): number {
  if (groupCount < 2) return global
  if (mode === 'unified') return pattern === 2 ? (group + local * 0.98) / 2 : global
  if (mode === 'sequential') return local
  if (pattern === 2 || pattern === 0 || pattern === 1) return (group + local * 0.98) / 2
  return local
}
