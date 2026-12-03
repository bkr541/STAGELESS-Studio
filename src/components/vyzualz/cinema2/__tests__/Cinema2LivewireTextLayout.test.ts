import { describe, expect, it } from 'vitest'
import { livewireTextGroups } from '../modules/livewire/Cinema2LivewireTextGroups'
import { LIVEWIRE_LAYOUT_OPTIONS, LIVEWIRE_TEXT_BOTTOM, livewireGlyphBounds, livewireGlyphGroup, livewirePatternCoordinate, livewireSequentialWord, resolveLivewireTextLayout } from '../modules/livewire/Cinema2LivewireTextLayout'
import { resolveCinema2SayItGlyphPoses } from '../modules/sayIt/Cinema2SayItMotion'
import { createCinema2DesignParentGroupModel } from '../parameters/Cinema2InspectorModel'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { CINEMA2_LIVEWIRE_PRESET_ID } from '../presets/Cinema2LivewirePreset'
import { cinema2NativePresetRegistry } from '../presets/Cinema2PresetRegistry'

const options = { alignment: 'center', lineMode: 'two', tracking: 0.04, lineSpacing: 0.84, glyphScale: 1.36 } as const
const input = { line1: 'LINE 1', line2: 'LINE 2' }
const make = (mode: string) => resolveLivewireTextLayout(input, options, mode)
const bank = (mode: string, index: number) => livewireGlyphBounds(make(mode).glyphs.filter(g => g.lineIndex === index))

describe('LIVEWIRE multi-word layout', () => {
  it('recognizes visible text rather than the existence of a second field', () => {
    expect(livewireTextGroups({ line1: 'LIVEWIRE', line2: '   ' }, 'two')).toEqual(['LIVEWIRE'])
    expect(livewireTextGroups({ line1: 'LIVEWIRE', line2: 'HIDDEN' }, 'one')).toEqual(['LIVEWIRE'])
    expect(livewireTextGroups({ line1: 'ONE TWO' }, 'one')).toEqual(['ONE', 'TWO'])
    expect(livewireTextGroups(input, 'two')).toEqual(['LINE 1', 'LINE 2'])
  })
  it.each(LIVEWIRE_LAYOUT_OPTIONS.map(option => option.value))('grounds both groups in %s and retains all glyphs', mode => {
    const layout = make(mode)
    expect(layout.glyphs).toHaveLength(10)
    expect(new Set(layout.glyphs.map(g => g.id)).size).toBe(10)
    for (const index of [0, 1]) expect(bank(mode, index).min[1]).toBeCloseTo(LIVEWIRE_TEXT_BOTTOM, 8)
    expect(layout.glyphs.every(g => g.position.every(Number.isFinite) && g.scale > 0)).toBe(true)
  })
  it('separates Unified along X, Depth along Z, and Offset along both axes', () => {
    expect(bank('unified', 0).max[0]).toBeLessThan(bank('unified', 1).min[0])
    expect(make('unified').width).toBeLessThanOrEqual(5.40001)
    expect(bank('depth', 0).max[2]).toBeLessThan(bank('depth', 1).min[2])
    expect(bank('offset', 0).max[2]).toBeLessThan(bank('offset', 1).min[2])
    expect(make('offset').glyphs[0]!.position[0]).toBeLessThan(make('depth').glyphs[0]!.position[0])
    const orbit = make('orbit')
    expect(orbit.glyphs.some(g => g.layoutYaw !== 0)).toBe(true)
    const poses = resolveCinema2SayItGlyphPoses(0, { cycleSeconds: 4, motionAmount: 0, spread: 0 }, orbit.glyphs)
    expect(poses.map(p => p.rotation[1])).toEqual(orbit.glyphs.map(g => g.layoutYaw))
  })
  it('keeps a single word in the same position regardless of the selected layout', () => {
    const text = { line1: 'ONE', line2: '' }
    expect(resolveLivewireTextLayout(text, options, 'orbit')).toEqual(resolveLivewireTextLayout(text, options, 'unified'))
  })
  it('hands off on four-beat boundaries and uses actual word IDs for pattern banks', () => {
    expect([0, 3.99, 4, 7.99, 8].map(beat => livewireSequentialWord(beat, true).group)).toEqual([0, 0, 1, 1, 0])
    expect(livewireSequentialWord(12, false).group).toBe(0)
    expect(livewireGlyphGroup('out:glyph-1-3')).toBe(1)
    expect(livewirePatternCoordinate('depth', 2, 0, 1, 0.8)).toBeLessThan(0.5)
    expect(livewirePatternCoordinate('depth', 2, 1, 0, 0.2)).toBeGreaterThanOrEqual(0.5)
    expect(livewirePatternCoordinate('sequential', 1, 1, 0.4, 0.8)).toBe(0.4)
  })
  it('projects Layout only for multiple visible words and restores legacy saved values', () => {
    const compiled = cinema2NativePresetRegistry.compile(CINEMA2_LIVEWIRE_PRESET_ID)
    if (!compiled.ok) throw new Error(JSON.stringify(compiled.diagnostics))
    const state = new Cinema2ParameterState(compiled.plan.parameters)
    const controls = () => createCinema2DesignParentGroupModel(compiled.plan, state.getSnapshot()).flatMap(parent => [...parent.controls, ...parent.groups.flatMap(group => group.controls)]).map(control => String(control.definition.id))
    expect(controls()).not.toContain('livewire-alignment')
    expect(controls()).not.toContain('livewire-layout')
    expect(state.setPersistentValues({ 'livewire-line-mode': 'two', 'livewire-line-2-text': '  ' }).ok).toBe(true)
    expect(controls()).not.toContain('livewire-layout')
    expect(state.setPersistentValues({ 'livewire-line-2-text': 'TWO' }).ok).toBe(true)
    expect(controls()).toContain('livewire-layout')
    expect(state.setPersistentValues({ 'livewire-layout': 'sequential' }).ok).toBe(true)
    expect(controls()).not.toContain('livewire-line-spacing')
    expect(state.setPersistentValues({ 'livewire-line-mode': 'one', 'livewire-text': 'ONE TWO' }).ok).toBe(true)
    expect(controls()).toContain('livewire-layout')
    const legacy = JSON.parse(state.serialize())
    delete legacy.values['livewire-layout']
    legacy.values['livewire-alignment'] = 'right'
    expect(state.restore(legacy).ok).toBe(true)
    expect(state.getSnapshot().persistentValues['livewire-layout']).toBe('unified')
  })
})
