import type { Cinema2ParameterId } from '../../contracts/Cinema2NativePresetManifest'
import type { Cinema2ParameterState } from '../../parameters/Cinema2ParameterState'
import type { Cinema2CameraFraming } from '../../spatial/Cinema2CameraRuntime'
import { livewireGlyphBounds, readLivewireLayout, resolveLivewireTextLayout } from './Cinema2LivewireTextLayout'

/** Use the very same spatial layout as the glyph renderer, including both
 * sequential words, so the shared camera never crops or jumps at a handoff. */
export function createLivewireCameraFraming(state: Cinema2ParameterState): () => Readonly<Cinema2CameraFraming> {
  let revision = -1
  let cached: Readonly<Cinema2CameraFraming>
  const get = (name: string) => state.getValue(`livewire-${name}` as Cinema2ParameterId)
  const number = (name: string, fallback: number) => {
    const value = get(name)
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback
  }
  return () => {
    const next = state.getPersistentRevision()
    if (next === revision) return cached
    revision = next
    const layout = resolveLivewireTextLayout({ line1: get('text'), line2: get('line-2-text') }, {
      alignment: 'center', lineMode: get('line-mode') === 'one' ? 'one' : 'two',
      tracking: number('tracking', 0.04), lineSpacing: number('line-spacing', 0.84), glyphScale: number('glyph-scale', 0.42),
    }, get('layout'))
    const bounds = livewireGlyphBounds(layout.glyphs)
    const mode = layout.lines.length > 1 ? readLivewireLayout(get('layout')) : 'unified'
    const spatial = mode === 'depth' || mode === 'offset'
    cached = {
      ...bounds,
      target: [(bounds.min[0] + bounds.max[0]) / 2, bounds.min[1] + layout.height * 0.43, (bounds.min[2] + bounds.max[2]) / 2],
      ...(spatial ? { basePosition: [0, 4.05, 6.9] as const }
        : mode === 'orbit' ? { basePosition: [0, 1.15, 6.9] as const, orbitArcDegrees: 13 } : {}),
    }
    return cached
  }
}
