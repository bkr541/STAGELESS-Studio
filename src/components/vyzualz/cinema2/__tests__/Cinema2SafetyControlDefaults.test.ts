import { describe, expect, it } from 'vitest'
import { CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS } from '../presets/Cinema2FirstPartyPresetCatalog'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { cinema2NativePresetRegistry } from '../presets/Cinema2NativePresetRegistry'
import { CINEMA2_OPTICAL_PRESET_ID } from '../presets/Cinema2OpticalPreset'

type Param = { id: string; label?: string; type?: string; defaultValue?: unknown; max?: number; exposure?: string; options?: readonly { value: string }[] }
const presets = CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS.map(d => ({ id: String(d.manifest.id), params: (d.manifest.parameters ?? []) as readonly Param[] }))
const isMotionSafety = (p: Param) => p.type === 'enum' && ['full', 'reduced', 'lockoff'].every(v => p.options?.some(o => o.value === v))
const isFlashAccents = (p: Param) => p.label === 'Flash Accents'

describe('Cinema 2.0 safety controls ship at their strongest setting', () => {
  it('every Full / Reduced / Lock Off motion control defaults to Full and is hidden from the inspector', () => {
    const found = presets.flatMap(preset => preset.params.filter(isMotionSafety).map(p => ({ preset: preset.id, id: p.id, defaultValue: p.defaultValue, exposure: p.exposure })))
    expect(found.length).toBeGreaterThan(30)
    expect(found.filter(p => p.defaultValue !== 'full' || p.exposure !== 'hidden')).toEqual([])
  })

  it('every Flash Accents control defaults to Full (menus) or its maximum (sliders) or on (toggles)', () => {
    const found = presets.flatMap(preset => preset.params.filter(isFlashAccents).map(p => ({ preset: preset.id, p })))
    expect(found.length).toBeGreaterThan(10)
    const wrong = found.filter(({ p }) => p.type === 'enum' ? p.defaultValue !== 'full' : p.type === 'boolean' ? p.defaultValue !== true : p.defaultValue !== p.max)
    expect(wrong.map(w => w.preset)).toEqual([])
  })

  it.each([
    ['drmvyz.cinema2.ion-field', 'Arc Intensity'],
    ['drmvyz.cinema2.electric-storm', 'Flash Intensity'],
    ['drmvyz.cinema2.crate-wireframe-portal', 'Strobe'],
    ['drmvyz.cinema2.final-boss', 'Impact Flash'],
  ])('%s: %s defaults to its maximum', (presetId, label) => {
    const p = presets.find(x => x.id === presetId)?.params.find(x => x.label === label)
    expect(p, `${presetId} ${label}`).toBeDefined()
    expect(p!.defaultValue).toBe(p!.max)
  })

  it('Marquee keeps Reduced Flash off', () => {
    const p = presets.find(x => x.id === 'drmvyz.cinema2.marquee')?.params.find(x => x.label === 'Reduced Flash')
    expect(p?.defaultValue).toBe(false)
  })

  it('a state saved with Reduced before the control was hidden still plays Full', () => {
    const compiled = cinema2NativePresetRegistry.compile(CINEMA2_OPTICAL_PRESET_ID)
    if (!compiled.ok) throw new Error('Optical did not compile')
    const motion = compiled.plan.parameters.definitions.find(d => d.type === 'enum' && ['full', 'reduced', 'lockoff'].every(v => d.options?.some(o => o.value === v)))!
    const state = new Cinema2ParameterState(compiled.plan.parameters)
    expect(state.setPersistentValue(motion.id, 'reduced').ok).toBe(true)
    const restored = new Cinema2ParameterState(compiled.plan.parameters)
    expect(restored.restore(state.serialize()).ok).toBe(true)
    expect(restored.getValue(motion.id)).toBe('full')
  })
})
