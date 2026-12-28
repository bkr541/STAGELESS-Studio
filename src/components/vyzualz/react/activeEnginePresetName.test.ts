import { describe, expect, it } from 'vitest'
import { resolveActiveEnginePresetName, resolveStageIdentity, type ActiveEnginePresetInput } from './activeEnginePresetName'

const base: ActiveEnginePresetInput = {
  engineId: 'canvas',
  cinema2PresetId: null,
  selectedCanvasPresetId: null,
  activeReactPresetId: null,
  reactPresets: [
    { id: 'sd-1', engine: 'oscilloscope', name: 'Neon Lissajous' },
    { id: 'pg-1', engine: 'pixGrid', name: 'Wall Sweep' },
  ],
}
const name = (patch: Partial<ActiveEnginePresetInput>) => resolveActiveEnginePresetName({ ...base, ...patch })

describe('active engine preset name (Engine dropdown)', () => {
  it('names the selected preset of every engine that has presets', () => {
    expect(name({ engineId: 'cinema2', cinema2PresetId: 'drmvyz.cinema2.reliquary' as never })).toBe('RELIQUARY')
    expect(name({ engineId: 'canvas', selectedCanvasPresetId: 'canvas-bass-bloom' })).toBe('Bass Bloom')
    expect(name({ engineId: 'oscilloscope', activeReactPresetId: 'sd-1' })).toBeNull() // the retired Sound Drawing engine names nothing
    expect(name({ engineId: 'pixGrid', activeReactPresetId: 'pg-1' })).toBe('Wall Sweep')
  })

  it('shows nothing when nothing is selected, when the selection belongs to another engine, or when the engine has no presets', () => {
    expect(name({ engineId: 'cinema2', cinema2PresetId: 'not-a-preset' as never })).toBeNull()
    expect(name({ engineId: 'pixGrid', activeReactPresetId: 'sd-1' })).toBeNull() // a Sound Drawing preset is not a PixGrid selection
    expect(name({ engineId: 'oscilloscope', activeReactPresetId: null })).toBeNull()
    expect(name({ engineId: 'headliner', activeReactPresetId: 'sd-1' })).toBeNull()
  })

})

describe('stage identity (what starts a transition)', () => {
  const id = (patch: Partial<ActiveEnginePresetInput>) => resolveStageIdentity({ ...base, ...patch })

  it('changes when the preset changes inside an engine, for every engine that has presets', () => {
    expect(id({ engineId: 'cinema2', cinema2PresetId: 'a' as never })).not.toBe(id({ engineId: 'cinema2', cinema2PresetId: 'b' as never }))
    expect(id({ engineId: 'canvas', selectedCanvasPresetId: 'canvas-bass-bloom' })).not.toBe(id({ engineId: 'canvas', selectedCanvasPresetId: 'canvas-fluidity' as never }))
    expect(id({ engineId: 'pixGrid', activeReactPresetId: 'pg-1' })).not.toBe(id({ engineId: 'pixGrid', activeReactPresetId: null }))
  })

  it('changes when the engine changes, even with the same preset id, and engines without presets are identified by the engine alone', () => {
    expect(id({ engineId: 'pixGrid', activeReactPresetId: 'pg-1' })).not.toBe(id({ engineId: 'oscilloscope', activeReactPresetId: 'pg-1' }))
    expect(id({ engineId: 'headliner' })).toBe('headliner:')
    expect(id({ engineId: 'headliner' })).not.toBe(id({ engineId: 'xyScope' }))
  })

  it('does not change for selections that belong to another engine, so an unrelated store change never starts a transition', () => {
    const before = id({ engineId: 'cinema2', cinema2PresetId: 'a' as never })
    expect(id({ engineId: 'cinema2', cinema2PresetId: 'a' as never, selectedCanvasPresetId: 'canvas-bass-bloom', activeReactPresetId: 'pg-1' })).toBe(before)
    expect(id({ engineId: 'pixGrid', activeReactPresetId: 'sd-1' })).toBe('pixGrid:')   // an oscilloscope preset is not a PixGrid selection
  })
})
