import { describe, expect, it } from 'vitest'
import { CINEMA2_WORD_SALAD_PRESET_ID, CINEMA2_WORD_SALAD_PRESET_MANIFEST as manifest, wordSaladParameterId } from '../presets/Cinema2WordSaladPreset'
import { cinema2NativePresetRegistry } from '../presets/Cinema2PresetRegistry'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { createCinema2SourceInputModel, createCinema2DesignParentGroupModel } from '../parameters/Cinema2InspectorModel'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { createTextDraft, textContentError, textLines, textParameters, validateTextParameters, applySavedText } from '../text/Cinema2TextConfiguration'
import { WORD_SALAD_PATTERNS, wordSaladLines, wordSaladMotion, wordSaladTextError, wordSaladWaveFit } from '../modules/wordSalad/WordSaladGeometry'
import { WordSaladPerformance } from '../modules/wordSalad/WordSaladPerformance'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import type { Cinema2Runtime } from '../runtime/Cinema2Runtime'
import type { Cinema2AfterhoursTriggerId } from '../modules/Cinema2AfterhoursNativeModule'

describe('WORD SALAD Cinema scene', () => {
  it('compiles through the production catalog with canonical controls, palette, mood policy and source placement', () => {
    expect(validateCinema2PresetAuthoringConventions({ role: 'keeper', manifest }).diagnostics).toEqual([])
    expect(compileCinema2NativePreset(manifest).diagnostics).toEqual([])
    const compiled = cinema2NativePresetRegistry.compile(CINEMA2_WORD_SALAD_PRESET_ID)
    expect(compiled.ok).toBe(true)
    if (!compiled.ok) return
    const state = new Cinema2ParameterState(compiled.plan.parameters)
    const find = (key: string) => compiled.plan.parameters.definitions.find(p => p.id === wordSaladParameterId(key))!
    expect(find('pattern').options).toEqual(WORD_SALAD_PATTERNS)
    expect(find('trigger').options).toEqual(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS)
    expect(find('pattern-change').defaultValue).toBe(false)
    expect(find('auto-performance').metadata?.moodPolicy).toBe('autoPerformance')
    expect(find('bpm-sync').designParentGroup).toBe('master-controls')
    expect(compiled.plan.parameters.definitions.filter(p => p.designParentGroup === 'palette' && p.type === 'color')).toHaveLength(4)
    expect(createCinema2SourceInputModel(compiled.plan, state.getSnapshot()).map(c => c.role)).toEqual(['line-count', 'line', 'line', 'line', 'font'])
    state.setPersistentValue(wordSaladParameterId('auto-performance'), true)
    const parents = createCinema2DesignParentGroupModel(compiled.plan, state.getSnapshot())
    for (const parent of parents) for (const c of [...parent.controls, ...parent.groups.flatMap(g => g.controls)]) {
      const editable = parent.id === 'palette' || ['Auto Performance', 'BPM Sync'].includes(c.definition.label)
      expect(c.enabled, c.definition.label).toBe(editable)
    }
  })

  it('preserves case, spaces, active line identity and an explicit empty result', () => {
    expect(wordSaladLines(['Hello  World', '', 'Étage!'], 'three')).toEqual([{ text: 'Hello  World', index: 0 }, { text: 'Étage!', index: 2 }])
    expect(wordSaladLines(['', 'SECOND', 'THIRD'], 'one')).toEqual([])
    expect(wordSaladTextError(['Hello, Étage!'])).toBeNull()
    expect(wordSaladTextError(['🚀'])).toContain('Unsupported')
    expect(wordSaladTextError(['a'.repeat(49)])).toContain('48')
    expect(wordSaladMotion(0, 1, 0)).toBe(0)
  })

  it('keeps three-line waves inside the camera aperture at maximum motion, scale and audio energy', () => {
    const halfTan = Math.tan(42 * Math.PI / 360)
    for (const lines of [1, 2, 3]) for (const motion of [0, .65, 1.22]) for (const spacing of [.65, 1.25]) {
      const fit = wordSaladWaveFit(1.15, 3.7, .9, lines, spacing, motion, 1, 1.3)
      const depth = 2.2 * motion
      const y = (lines - 1) * .65 * spacing + depth + .9 * .5 * 1.3 + .25 * motion
      expect(y * fit / (11.8 - depth * fit)).toBeLessThan(halfTan)
      expect(3.7 * fit / (11.8 - depth * fit)).toBeLessThan(halfTan)
    }
  })

  it('saves and recalls all three lines, inactive input, typography and colors without changing performance settings', () => {
    const presetId = 'drmvyz.cinema2.word-salad' as const
    const draft = createTextDraft(presetId)
    expect(draft.setPersistentValues({ 'word-salad-line-mode': 'three', 'word-salad-text': 'ONE', 'word-salad-line-2': 'Two', 'word-salad-line-3': 'Étage', 'word-salad-font': 'light' }).ok).toBe(true)
    const parameters = textParameters(presetId, draft)
    expect(textLines(presetId, parameters)).toEqual(['ONE', 'Two', 'Étage'])
    expect(textLines(presetId, { ...parameters, 'word-salad-line-mode': 'one' }, true)).toEqual(['ONE', 'Two', 'Étage'])
    expect(textContentError(presetId, parameters)).toBeNull()
    expect(validateTextParameters(presetId, parameters)).toEqual(parameters)
    const target = createTextDraft(presetId)
    target.setPersistentValue(wordSaladParameterId('speed'), 1.5)
    applySavedText({ getCompiledPresetPlan: () => ({ presetId }), getParameterState: () => target } as unknown as Cinema2Runtime,
      { id: 'test', name: 'Three lines', schemaVersion: 1, createdAt: '2026-12-09', presetId, parameters })
    expect(textParameters(presetId, target)).toEqual(parameters)
    expect(target.getValue(wordSaladParameterId('speed'))).toBe(1.5)
  })

  it('freezes pause and zero motion, responds to tempo permissions, and clears stale motion on source/seek discontinuities', () => {
    const run = (bpm: number, sync = true, hostSync = true) => {
      const p = new WordSaladPerformance(i => i / 10)
      const values: Record<string, unknown> = { pattern: 'globe', 'bpm-sync': sync, motion: .65 }
      const update = (time: number, paused = false, trackId = 'track') => p.update({ parameters: { get: (key: string) => values[key] }, frame: {
        frameId: Math.round(time * 60), contextGeneration: 1, timestampMs: time * 1000, elapsedTimeSec: time, deltaTimeSec: 1 / 30,
        audio: null, director: null, mood: null, transport: { trackId, timeSec: time, sourcePresent: true, playing: !paused, paused, animationActive: !paused, bpmSync: hostSync, bpm },
      } } as unknown as Cinema2ModuleUpdateContext)
      for (let i = 0; i <= 30; i++) update(i / 30)
      return { p, update, values }
    }
    expect(run(180).p.phase).toBeGreaterThan(run(60).p.phase * 2)
    expect(run(60, false).p.phase).toBeCloseTo(run(180, false).p.phase)
    expect(run(60, true, false).p.phase).toBeCloseTo(run(180, false).p.phase)
    const { p, update, values } = run(120), held = p.phase
    update(1.04, true); expect(p.phase).toBe(held)
    values.motion = 0; update(1.08); expect(p.phase).toBe(held)
    values.motion = .65; values.pattern = 'wave'; update(1.12); expect(p.pattern).toBe('wave')
    update(.1); expect(p.phase).toBe(0)
    update(.14, false, 'new-track'); expect(p.phase).toBe(0)
  })

  it.each(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS.map(t => t.value as Cinema2AfterhoursTriggerId))('%s advances once per fresh shared event and preserves a manual edit', trigger => {
    const p = new WordSaladPerformance(i => i / 10)
    const values: Record<string, unknown> = { pattern: 'globe', 'pattern-change': true, trigger }
    let revision = 0
    const update = (time: number, event: string | null = null) => {
      const hit = event ? { id: event } : null
      const frame = {
        contextGeneration: 1, frameId: Math.round(time * 60), timestampMs: time * 1000, elapsedTimeSec: time, deltaTimeSec: .1,
        transport: { trackId: 'track', timeSec: time, sourcePresent: true, playing: true, paused: false, animationActive: true, bpmSync: false },
        director: null, mood: null,
        audio: { upstream: { sourceId: 'source', publisherId: 'publisher', timeSec: time }, discontinuity: { generation: 0 },
          rhythm: { beat: hit, kick: hit, snare: hit, downbeat: hit, beatIndex: { available: true, value: 32 }, barIndex: { available: true, value: 8 },
            fixedClocks: { 4: { boundary: hit }, 16: { boundary: hit } } },
          structure: { analyzedPhrases: { available: false }, semanticMoments: { available: true, value: event ? [{ id: event, timeSec: .15, type: 'drop' }] : [] } } },
      }
      p.update({ parameters: { get: (key: string) => values[key], getEditRevision: () => revision }, frame } as unknown as Cinema2ModuleUpdateContext)
    }
    update(0); update(.1); update(.2, 'first')
    expect(p.basePattern).not.toBe('globe')
    const advanced = p.basePattern
    update(.3, 'first'); expect(p.basePattern).toBe(advanced)
    values.pattern = 'wave'; revision++; update(.4, 'first')
    expect(p.basePattern).toBe('wave'); expect(values['pattern-change']).toBe(true)
    update(.5, 'first'); expect(p.basePattern).toBe('wave')
  })
})
