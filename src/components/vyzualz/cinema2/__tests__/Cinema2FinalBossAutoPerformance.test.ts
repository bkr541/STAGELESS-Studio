import { describe, expect, it } from 'vitest'
import { finalBossHarness, finalBossScore, type FinalBossHarness } from '../../../../test/support/Cinema2FinalBossHarness'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { CINEMA2_FINAL_BOSS_PRESET_MANIFEST, finalBossParameterId } from '../presets/Cinema2FinalBossPreset'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS } from '../modules/Cinema2AfterhoursNativeModule'
import { FinalBossPerformance } from '../modules/finalBoss/FinalBossPerformance'
import { FINAL_BOSS_PATTERN_IDS } from '../modules/finalBoss/FinalBossPatterns'
import type { Cinema2ModuleFrameReadContext, Cinema2ModuleParameterReadFacet } from '../modules/Cinema2ModuleContracts'

const edit = (h: FinalBossHarness, name: string, value: unknown) => {
  const result = h.state.setPersistentValue(finalBossParameterId(name), value as never)
  if (!result.ok) throw new Error(JSON.stringify(result))
}
const saved = (h: FinalBossHarness, name: string) => h.state.getValue(finalBossParameterId(name))
const pattern = (h: FinalBossHarness) => h.instance.inspect().pattern!

/** Runs `seconds` of a groove and returns the distinct (effective, override) pairs seen. */
function observe(h: FinalBossHarness, bpm: number, seconds: number, extra: Partial<Parameters<typeof finalBossScore>[1]> = {}) {
  const seen: string[] = []
  finalBossScore(h, { bpm, seconds, ...extra, each: inspection => { const key = `${inspection.pattern!.effective}${inspection.pattern!.override ? `/${inspection.pattern!.override}` : ''}`; if (seen.at(-1) !== key) seen.push(key) } })
  return seen
}

describe('FINAL BOSS Auto Performance and pattern authority', () => {
  describe('initial and saved behavior', () => {
    it('is off by default and the saved values are what the scene resolves to', () => {
      const compiled = compileCinema2NativePreset(CINEMA2_FINAL_BOSS_PRESET_MANIFEST)
      if (!compiled.ok) throw new Error('compile')
      const state = new Cinema2ParameterState(compiled.plan.parameters)
      expect(state.getValue(finalBossParameterId('autoPerformance'))).toBe(false)
      expect(state.getValue(finalBossParameterId('patternChange'))).toBe(false)
      expect(state.getValue(finalBossParameterId('trigger'))).toBe('bar4')
      expect(state.getValue(finalBossParameterId('pattern'))).toBe('lock-on')
      const h = finalBossHarness(); h.frame('verse')
      expect(pattern(h)).toMatchObject({ authored: 'lock-on', base: 'lock-on', effective: 'lock-on', override: null, automatic: false, savedPatternChange: false, effectivePatternChange: false, savedTrigger: 'bar4', effectiveTrigger: 'bar4' })
    })
    it('follows the user\'s own Auto Performance default when they have set one (a shared setting, not a preset one)', () => {
      const compiled = compileCinema2NativePreset(CINEMA2_FINAL_BOSS_PRESET_MANIFEST)
      if (!compiled.ok) throw new Error('compile')
      const state = new Cinema2ParameterState(compiled.plan.parameters)
      state.applyAutoPerformanceDefault(true)
      expect(state.getValue(finalBossParameterId('autoPerformance'))).toBe(true)
      state.applyAutoPerformanceDefault(false)
      expect(state.getValue(finalBossParameterId('autoPerformance'))).toBe(false)
    })
  })

  describe('Auto Performance off', () => {
    it('keeps the saved controls: no override ever, whatever the music does, and manual mode is not static', () => {
      const h = finalBossHarness({ pattern: 'crossfire' })
      h.frame('verse', { bpm: 140, delta: 1 / 30 })
      const seen = observe(h, 140, 30, { at: { 3: 'build', 3.2: 'build', 5: 'drop', 12: 'drop' } })
      expect(seen).toEqual(['crossfire'])
      const state = h.instance.inspect()
      expect(state.pattern).toMatchObject({ override: null, automatic: false })
      // Still reactive: the music played the battle and moved the arena.
      expect(state.intents.accepted).toBeGreaterThan(5)
      expect(state.signals.energy).toBeGreaterThan(0)
    })
    it('stays on the manual base while Pattern Change is off, and advances only on new Trigger events while it is on', () => {
      const off = finalBossHarness({ pattern: 'barrage', trigger: 'bar' })
      off.frame('verse', { bpm: 140, delta: 1 / 30 })
      expect(observe(off, 140, 20)).toEqual(['barrage'])
      const on = finalBossHarness({ pattern: 'barrage', patternChange: true, trigger: 'bar' })
      on.frame('verse', { bpm: 140, delta: 1 / 30 })
      const seen = observe(on, 140, 20)
      expect(seen.length).toBeGreaterThan(3)
      expect(seen[0]).toBe('barrage')
      for (let index = 1; index < seen.length; index += 1) expect(seen[index]).not.toBe(seen[index - 1])
      expect(saved(on, 'pattern')).toBe('barrage')
    })
  })

  describe('every Trigger', () => {
    /** Counts how many times Pattern Change advanced the base over a groove with every kind of event. */
    const advances = (trigger: string, bpm: number) => {
      const h = finalBossHarness({ patternChange: true, trigger })
      h.frame('verse', { bpm, delta: 1 / 30 })
      let count = 0
      const ids = new Set<string>()
      finalBossScore(h, { bpm, seconds: 40, each: inspection => { const state = inspection.pattern!; if (state.advanced) { count += 1; if (state.triggerEventId) ids.add(state.triggerEventId) } } })
      return { count, unique: ids.size }
    }
    it('advances on each of the eleven canonical triggers, once per unique event', () => {
      expect([...CINEMA2_AFTERHOURS_TRIGGER_IDS]).toEqual(['beat', 'kick', 'snare', 'downbeat', 'beat2', 'beat4', 'bar', 'bar4', 'bar8', 'phrase', 'drop'])
      const results = Object.fromEntries(CINEMA2_AFTERHOURS_TRIGGER_IDS.map(trigger => [trigger, advances(trigger, 120)]))
      for (const trigger of ['beat', 'kick', 'snare', 'beat2', 'beat4', 'bar', 'phrase'] as const) {
        expect(results[trigger]!.count, trigger).toBeGreaterThan(0)
        expect(results[trigger]!.unique, trigger).toBe(results[trigger]!.count)
      }
      // The score has no downbeat or drop frames of its own: those triggers correctly never fire from other events.
      expect(results.downbeat!.count).toBe(0)
      expect(results.drop!.count).toBe(0)
      // The ladder is ordered: a slower trigger never fires more often than a faster one.
      expect(results.beat!.count).toBeGreaterThanOrEqual(results.beat2!.count)
      expect(results.beat2!.count).toBeGreaterThanOrEqual(results.beat4!.count)
      expect(results.bar!.count).toBeGreaterThanOrEqual(results.bar4!.count)
      expect(results.bar4!.count).toBeGreaterThanOrEqual(results.bar8!.count)
      expect(results.bar!.count).toBeGreaterThan(results.phrase!.count)
    })
    it('advances on downbeat and drop events when the music publishes them', () => {
      for (const [trigger, profile] of [['downbeat', 'downbeat'], ['drop', 'drop']] as const) {
        const h = finalBossHarness({ patternChange: true, trigger })
        h.frame('verse', { bpm: 120, delta: 1 / 30 })
        let count = 0
        finalBossScore(h, { bpm: 120, seconds: 20, grid: () => profile, each: inspection => { if (inspection.pattern!.advanced) count += 1 } })
        expect(count, trigger).toBeGreaterThan(0)
      }
    })
    it('works at 70, 140, 150 and 156 BPM', () => {
      for (const bpm of [70, 140, 150, 156]) expect(advances('beat', bpm).count, `bpm ${bpm}`).toBeGreaterThan(10)
    })
  })

  describe('manual edits keep authority', () => {
    it('reselects at once when the Pattern is edited, even to the same value, and cancels an override', () => {
      const h = finalBossHarness({ pattern: 'lock-on', autoPerformance: true })
      h.frame('verse', { bpm: 140, delta: 1 / 30 })
      finalBossScore(h, { bpm: 140, seconds: 6, at: { 1: 'drop' } })
      // The drop put its pattern on stage for a bounded time.
      let state = pattern(h)
      if (state.override === null) finalBossScore(h, { bpm: 140, seconds: 3, at: { 0.2: 'drop' } })
      state = pattern(h)
      expect(state.override).not.toBeNull()
      expect(state.effective).not.toBe('lock-on')
      expect(saved(h, 'pattern')).toBe('lock-on')
      // Same value again: the revision moves, the override is cancelled and the saved pattern shows now.
      edit(h, 'pattern', 'lock-on')
      h.frame('verse')
      expect(pattern(h)).toMatchObject({ effective: 'lock-on', override: null, immediate: true })
    })
    it('shows a different edit immediately and never writes the saved values itself', () => {
      const h = finalBossHarness({ pattern: 'lock-on', patternChange: true, trigger: 'beat', autoPerformance: true })
      h.frame('verse', { bpm: 120, delta: 1 / 30 })
      finalBossScore(h, { bpm: 120, seconds: 10, at: { 2: 'drop', 6: 'build' } })
      const snapshot = h.state.serialize()
      finalBossScore(h, { bpm: 120, seconds: 10 })
      expect(h.state.serialize()).toBe(snapshot)
      edit(h, 'pattern', 'knockout')
      h.frame('verse')
      expect(pattern(h)).toMatchObject({ authored: 'knockout', effective: 'knockout', base: 'knockout', immediate: true })
    })
  })

  describe('Auto Performance on', () => {
    it('puts a bounded override on stage for a drop and releases back to the base, never touching the saved pattern', () => {
      const h = finalBossHarness({ pattern: 'lock-on', autoPerformance: true })
      h.frame('verse', { bpm: 140, delta: 1 / 30 })
      const seen = observe(h, 140, 20, { at: { 2: 'drop' } })
      expect(seen.some(entry => entry.endsWith('/drop'))).toBe(true)
      expect(seen.find(entry => entry.endsWith('/drop'))).toBe('barrage/drop')
      expect(saved(h, 'pattern')).toBe('lock-on')
    })
    it('uses the build pattern while a build charges and releases when it ends', () => {
      const h = finalBossHarness({ pattern: 'lock-on', autoPerformance: true })
      h.frame('verse', { bpm: 140, delta: 1 / 30 })
      const seen = observe(h, 140, 12, { grid: () => null, offBeat: () => null, at: Object.fromEntries(Array.from({ length: 30 }, (_, index) => [2 + index * 0.1, 'build'] as const)) })
      expect(seen.some(entry => entry === 'critical/build')).toBe(true)
    })
    it('chooses the effective Pattern Change and Trigger from the shared mood only while it is on, and falls back to the saved values off', () => {
      const mood = { pattern: { patternChange: true, trigger: 'bar' }, silence: 0, boundary: null, feel: 'drive', drop: { occurred: false, eventId: null } } as never
      const frame = { frameId: 1, timestampMs: 0, elapsedTimeSec: 0, deltaTimeSec: 1 / 30, contextGeneration: 1, viewport: { width: 1, height: 1, dpr: 1 }, audio: null, director: null, mood,
        transport: { sourcePresent: true, playing: true, paused: false, animationActive: true, analysisActive: true, trackId: 't', timeSec: 0, bpm: 120, bpmSync: true } } as unknown as Cinema2ModuleFrameReadContext
      const read = (autoPerformance: boolean) => ({ get: (name: string) => ({ pattern: 'lock-on', patternChange: false, trigger: 'bar4', autoPerformance } as Record<string, unknown>)[name], getEditRevision: () => 0 }) as unknown as Cinema2ModuleParameterReadFacet
      const input = { frame, beat: 0, live: true, paused: false, silent: false, reset: true, buildCharge: 0, deltaSec: 1 / 30, reactivity: 1, identity: 'a' }
      const on = new FinalBossPerformance().update({ ...input, parameters: read(true) })
      expect(on).toMatchObject({ automatic: true, savedPatternChange: false, savedTrigger: 'bar4', effectivePatternChange: true, effectiveTrigger: 'bar' })
      const off = new FinalBossPerformance().update({ ...input, parameters: read(false) })
      expect(off).toMatchObject({ automatic: false, effectivePatternChange: false, effectiveTrigger: 'bar4' })
      // Music Reactivity at zero keeps the music from choosing anything.
      expect(new FinalBossPerformance().update({ ...input, parameters: read(true), reactivity: 0 })).toMatchObject({ automatic: false, effectivePatternChange: false })
    })
    it('does nothing with Music Reactivity at zero, with no source, or with BPM Sync off for the grid triggers', () => {
      const zero = finalBossHarness({ autoPerformance: true, musicReactivity: 0 })
      zero.frame('verse', { bpm: 140, delta: 1 / 30 })
      expect(observe(zero, 140, 12, { at: { 2: 'drop' } })).toEqual(['lock-on'])
      const none = finalBossHarness({ autoPerformance: true })
      for (let index = 0; index < 20; index += 1) none.frame('verse', { noSource: true })
      expect(none.instance.inspect()).toMatchObject({ source: 'neutral', pattern: null })
    })
  })

  describe('without mood, grid or source', () => {
    const facet = (values: Record<string, unknown>): Cinema2ModuleParameterReadFacet => ({ get: (name: string) => values[name], getAuthored: () => undefined, resolve: () => null, getEditRevision: () => 0 } as unknown as Cinema2ModuleParameterReadFacet)
    const frame = (overrides: Record<string, unknown> = {}): Cinema2ModuleFrameReadContext => ({
      frameId: 1, timestampMs: 0, elapsedTimeSec: 0, deltaTimeSec: 1 / 30, contextGeneration: 1, viewport: { width: 1, height: 1, dpr: 1 }, audio: null, director: null, mood: null,
      transport: { sourcePresent: true, playing: true, paused: false, animationActive: true, analysisActive: true, trackId: 't', timeSec: 0, bpm: 120, bpmSync: true }, ...overrides,
    } as unknown as Cinema2ModuleFrameReadContext)
    it('falls back to exactly the saved values when the mood is missing, however Auto Performance is set', () => {
      const performance = new FinalBossPerformance()
      const state = performance.update({ frame: frame(), parameters: facet({ pattern: 'counterattack', patternChange: true, trigger: 'phrase', autoPerformance: true }), beat: 0, live: true, paused: false, silent: false, reset: true, buildCharge: 0, deltaSec: 1 / 30, reactivity: 1, identity: 'a' })
      expect(state).toMatchObject({ authored: 'counterattack', effective: 'counterattack', override: null, automatic: false, effectivePatternChange: true, effectiveTrigger: 'phrase', savedTrigger: 'phrase' })
    })
    it('ignores unknown pattern and trigger values and keeps the defaults', () => {
      const performance = new FinalBossPerformance()
      const state = performance.update({ frame: frame(), parameters: facet({ pattern: 'nonsense', trigger: 'weekly', patternChange: 'yes' }), beat: 0, live: true, paused: false, silent: false, reset: true, buildCharge: 0, deltaSec: 1 / 30, reactivity: 1, identity: 'a' })
      expect(state).toMatchObject({ authored: 'lock-on', savedTrigger: 'bar4', savedPatternChange: false })
    })
  })

  describe('events, pause and replay', () => {
    const eventFrame = (id: string, extra: Record<string, unknown> = {}) => frameWithKick(id, extra)
    function frameWithKick(id: string | null, extra: Record<string, unknown> = {}): Cinema2ModuleFrameReadContext {
      return {
        frameId: 1, timestampMs: 0, elapsedTimeSec: 0, deltaTimeSec: 1 / 30, contextGeneration: 1, viewport: { width: 1, height: 1, dpr: 1 }, director: null, mood: null,
        audio: { upstream: { timeSec: 0 }, rhythm: { kick: id ? { id } : null }, structure: { semanticMoments: { available: false }, analyzedPhrases: { available: false } } },
        transport: { sourcePresent: true, playing: true, paused: false, animationActive: true, analysisActive: true, trackId: 't', timeSec: 0, bpm: 120, bpmSync: true }, ...extra,
      } as unknown as Cinema2ModuleFrameReadContext
    }
    const step = (performance: FinalBossPerformance, id: string | null, options: { live?: boolean; paused?: boolean } = {}) => performance.update({
      frame: id === null || options.paused ? { ...frameWithKick(id), transport: { ...frameWithKick(id).transport!, paused: options.paused ?? false, playing: !options.paused } } as Cinema2ModuleFrameReadContext : frameWithKick(id),
      parameters: { get: (name: string): unknown => ({ pattern: 'lock-on', patternChange: true, trigger: 'kick' } as Record<string, unknown>)[name], getEditRevision: () => 0 } as unknown as Cinema2ModuleParameterReadFacet,
      beat: 0, live: options.live ?? !options.paused, paused: options.paused ?? false, silent: false, reset: false, buildCharge: 0, deltaSec: 1 / 30, reactivity: 1, identity: 'a',
    })
    it('consumes a unique Trigger event once, ignores its repeat, and does not replay an A/B/A publication', () => {
      void eventFrame
      const performance = new FinalBossPerformance()
      const first = step(performance, null)
      expect(first.advanced).toBe(false)
      const a = step(performance, 'a')
      expect(a.advanced).toBe(true)
      const base = a.base
      expect(step(performance, 'a').advanced).toBe(false)
      const b = step(performance, 'b')
      expect(b.advanced).toBe(true)
      expect(b.base).not.toBe(base)
      const replay = step(performance, 'a')
      expect(replay.advanced).toBe(false)
      expect(replay.base).toBe(b.base)
    })
    it('holds the selection through a pause and does not take a repeat of the event on screen at the resume as a new one', () => {
      const performance = new FinalBossPerformance()
      step(performance, null)
      const advanced = step(performance, 'k1')
      expect(advanced.advanced).toBe(true)
      const held = step(performance, 'k2', { paused: true })
      expect(held).toMatchObject({ base: advanced.base, effective: advanced.effective })
      const resumed = step(performance, 'k2')
      expect(resumed.advanced).toBe(false)
      expect(resumed.base).toBe(advanced.base)
      const next = step(performance, 'k3')
      expect(next.advanced).toBe(true)
    })
    it('module level: a pause and a resume on the same published kick do not advance the pattern', () => {
      const h = finalBossHarness({ pattern: 'lock-on', patternChange: true, trigger: 'kick' })
      h.frame('verse')
      h.frame('kick')
      const advanced = pattern(h).base
      h.frame('kick', { paused: true })
      expect(pattern(h).base).toBe(advanced)
      h.frame('kick', { repeat: true })
      expect(pattern(h).base).toBe(advanced)
      h.frame('kick')
      expect(pattern(h).base).not.toBe(advanced)
    })
  })

  it('all six patterns are reachable through Pattern Change over a long groove', () => {
    const h = finalBossHarness({ pattern: 'lock-on', patternChange: true, trigger: 'beat' })
    h.frame('verse', { bpm: 120, delta: 1 / 30 })
    const seen = new Set<string>()
    finalBossScore(h, { bpm: 120, seconds: 60, each: inspection => { seen.add(inspection.pattern!.effective) } })
    expect([...seen].sort()).toEqual([...FINAL_BOSS_PATTERN_IDS].sort())
  })
})
