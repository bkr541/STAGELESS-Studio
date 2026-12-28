import { describe, expect, it } from 'vitest'
import type { Cinema2MoodFrame } from '../conductor/Cinema2MoodConductor'
import { Cinema2CameraViewResolver } from '../conductor/Cinema2CameraView'
import { cinema2CameraViewMetadata, validateCinema2MoodPolicyParameters } from '../conductor/Cinema2MoodPolicy'
import { resolveCinema2LiveCameraView } from '../../react/Cinema2LiveValues'
import type { Cinema2ModuleFrameReadContext } from '../modules/Cinema2ModuleContracts'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { Cinema2FinalValueResolver } from '../parameters/Cinema2TargetRuntime'
import { CINEMA2_CROSSVAULT_PRESET_MANIFEST } from '../presets/Cinema2CrossvaultPreset'
import { CINEMA2_NEEDLE_ARRAY_PRESET_MANIFEST } from '../presets/Cinema2NeedleArrayPreset'
import { CINEMA2_FIVE_AM_PRESET_MANIFEST } from '../presets/Cinema2FiveAmPreset'
import { CINEMA2_DEADLOCK_PRESET_MANIFEST } from '../presets/Cinema2DeadlockPreset'
import { CINEMA2_METROPOLIS_PRESET_MANIFEST } from '../presets/Cinema2MetropolisPreset'
import { CINEMA2_BITCRUSH_PRESET_MANIFEST } from '../presets/Cinema2BitcrushPreset'
import { CINEMA2_CARDSTORM_PRESET_MANIFEST } from '../presets/Cinema2CardstormPreset'
import { CINEMA2_WING_IT_PRESET_MANIFEST } from '../presets/Cinema2WingItPreset'
import { CINEMA2_TYPEFAULT_PRESET_MANIFEST } from '../presets/Cinema2TypefaultPreset'
import { CINEMA2_TYPEPOP_PRESET_MANIFEST } from '../presets/Cinema2TypepopPreset'
import { CINEMA2_SHARDS_PRESET_MANIFEST } from '../presets/Cinema2ShardsPreset'
import { CINEMA2_RAWR_PRESET_MANIFEST } from '../presets/Cinema2RawrPreset'
import { CINEMA2_HOLLOWKING_PRESET_MANIFEST } from '../presets/Cinema2HollowkingPreset'
import { CINEMA2_BLACKBLOOM_PRESET_MANIFEST } from '../presets/Cinema2BlackbloomPreset'
import { CINEMA2_ROOTMAW_PRESET_MANIFEST } from '../presets/Cinema2RootmawPreset'
import { CINEMA2_THORNWAKE_PRESET_MANIFEST } from '../presets/Cinema2ThornwakePreset'
import { CINEMA2_BRIARSTORM_PRESET_MANIFEST } from '../presets/Cinema2BriarstormPreset'
import { CINEMA2_THUNDER_GOD_PRESET_MANIFEST } from '../presets/Cinema2ThunderGodPreset'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { Cinema2CameraRuntime } from '../spatial/Cinema2CameraRuntime'
import { Cinema2SpatialRuntime } from '../spatial/Cinema2SpatialRuntime'

const VIEWS = { calm: ['a', 'b'], driving: ['b', 'c'], tense: ['c', 'd'], peak: ['d', 'a'] } as const
const available = new Set(['a', 'b', 'c', 'd'])
const mood = (feel: Cinema2MoodFrame['feel'], boundary: Cinema2MoodFrame['boundary'] = null) => ({ feel, boundary } as unknown as Cinema2MoodFrame)
const step = (resolver: Cinema2CameraViewResolver, over: Partial<Parameters<Cinema2CameraViewResolver['update']>[0]> = {}) =>
  resolver.update({ saved: 'a', available, views: VIEWS, autoPerformance: true, mood: mood('driving'), deltaTimeSec: 1, seed: 'track', ...over })

describe('Camera View chosen by Auto Performance', () => {
  it('keeps the saved view with Auto Performance off, with no mood, and before the first boundary', () => {
    const resolver = new Cinema2CameraViewResolver()
    expect(step(resolver, { autoPerformance: false, mood: mood('peak', { id: 'x', kind: 'drop' }) })).toMatchObject({ view: 'a', automatic: false })
    expect(step(resolver, { mood: null })).toMatchObject({ view: 'a', automatic: false })
    expect(step(resolver)).toMatchObject({ view: 'a', automatic: false })
  })

  it('chooses a view that suits the feel on a boundary, never repeats it, holds it and is repeatable', () => {
    const run = () => {
      const resolver = new Cinema2CameraViewResolver(), seen: string[] = []
      for (let t = 0; t < 80; t++) {
        const boundary = t % 4 === 3 ? { id: `p${t}`, kind: 'phrase' as const } : null
        const feel = t < 40 ? 'driving' as const : 'peak' as const
        const state = step(resolver, { mood: mood(feel, boundary) })
        // A view is only ever chosen for the feel at the boundary it changed on (it is then held through the feels that follow).
        if (seen.at(-1) !== state.view) { seen.push(state.view); if (seen.length > 1) expect(VIEWS[feel]).toContain(state.view) }
      }
      return seen
    }
    const first = run()
    expect(first.length).toBeGreaterThan(3)
    expect(first.every((view, i) => i === 0 || view !== first[i - 1])).toBe(true)
    expect(run()).toEqual(first)
  })

  it('holds a view for at least ten seconds except on a drop, and ignores views the preset has no rig for', () => {
    const resolver = new Cinema2CameraViewResolver()
    step(resolver, { mood: mood('calm', { id: 's1', kind: 'section' }), deltaTimeSec: 11 })
    const held = step(resolver, { mood: mood('calm') }).view
    expect(step(resolver, { mood: mood('calm', { id: 'p1', kind: 'phrase' }), deltaTimeSec: 3 }).view).toBe(held)
    expect(step(resolver, { mood: mood('calm', { id: 'p2', kind: 'phrase' }), deltaTimeSec: 9 }).view).not.toBe(held)
    const before = step(resolver).view
    expect(step(resolver, { mood: mood('peak', { id: 'd1', kind: 'drop' }), deltaTimeSec: .1 }).view).not.toBe(before)
    const limited = new Cinema2CameraViewResolver()
    const only = step(limited, { available: new Set(['a', 'b']), mood: mood('peak', { id: 'd', kind: 'drop' }), deltaTimeSec: 20 })
    expect(['a', 'b']).toContain(only.view)
  })

  it('returns to the saved view when Auto Performance turns off or the track changes', () => {
    const resolver = new Cinema2CameraViewResolver()
    const chosen = step(resolver, { mood: mood('tense', { id: 'd', kind: 'drop' }), deltaTimeSec: 20 })
    expect(chosen.automatic).toBe(true)
    expect(step(resolver, { autoPerformance: false })).toMatchObject({ view: 'a', automatic: false })
    expect(step(resolver, { mood: mood('tense'), seed: 'other' })).toMatchObject({ view: 'a', automatic: false })
  })

  it('validates the tag: an enum, every listed view an option, every feel covered, Auto Performance tagged', () => {
    const options = ['a', 'b', 'c', 'd'].map(value => ({ value, label: value }))
    const auto = { type: 'boolean', metadata: { moodPolicy: 'autoPerformance' } }
    const view = { type: 'enum', options, metadata: cinema2CameraViewMetadata(VIEWS) }
    expect(validateCinema2MoodPolicyParameters([auto, view])).toEqual([])
    expect(validateCinema2MoodPolicyParameters([view]).map(d => d.code)).toEqual(['CINEMA2_PRESET_MOOD_POLICY_INCOMPLETE'])
    expect(validateCinema2MoodPolicyParameters([auto, { ...view, metadata: cinema2CameraViewMetadata({ ...VIEWS, calm: ['zzz'] }) }]).map(d => d.code)).toEqual(['CINEMA2_PRESET_MOOD_POLICY_CAMERA_VIEWS'])
    expect(validateCinema2MoodPolicyParameters([auto, { ...view, metadata: cinema2CameraViewMetadata({ ...VIEWS, peak: [] }) }]).map(d => d.code)).toEqual(['CINEMA2_PRESET_MOOD_POLICY_CAMERA_VIEWS'])
    expect(validateCinema2MoodPolicyParameters([auto, { ...view, type: 'string' }]).map(d => d.code)).toEqual(['CINEMA2_PRESET_MOOD_POLICY_CAMERA_VIEWS'])
  })

  it.each([
    ['CROSSVAULT', CINEMA2_CROSSVAULT_PRESET_MANIFEST], ['THUNDER GOD', CINEMA2_THUNDER_GOD_PRESET_MANIFEST], ['NEEDLE ARRAY', CINEMA2_NEEDLE_ARRAY_PRESET_MANIFEST], ['5AM', CINEMA2_FIVE_AM_PRESET_MANIFEST], ['BITCRUSH', CINEMA2_BITCRUSH_PRESET_MANIFEST], ['CARDSTORM', CINEMA2_CARDSTORM_PRESET_MANIFEST], ['WING IT', CINEMA2_WING_IT_PRESET_MANIFEST], ['TYPEFAULT', CINEMA2_TYPEFAULT_PRESET_MANIFEST], ['SHARDS', CINEMA2_SHARDS_PRESET_MANIFEST], ['RAWR', CINEMA2_RAWR_PRESET_MANIFEST], ['HOLLOWKING', CINEMA2_HOLLOWKING_PRESET_MANIFEST], ['BLACKBLOOM', CINEMA2_BLACKBLOOM_PRESET_MANIFEST], ['ROOTMAW', CINEMA2_ROOTMAW_PRESET_MANIFEST], ['THORNWAKE', CINEMA2_THORNWAKE_PRESET_MANIFEST], ['BRIARSTORM', CINEMA2_BRIARSTORM_PRESET_MANIFEST], ['TYPEPOP', CINEMA2_TYPEPOP_PRESET_MANIFEST], ['DEADLOCK', CINEMA2_DEADLOCK_PRESET_MANIFEST], ['METROPOLIS', CINEMA2_METROPOLIS_PRESET_MANIFEST],
  ])('%s opts in with views that all exist, and the camera eases into a view the music chooses', (_name, manifest) => {
    const compiled = compileCinema2NativePreset(manifest)
    expect(compiled.diagnostics).toEqual([])
    const plan = compiled.plan!
    const camera = manifest.cameras![0]!
    const rigModeId = camera.controls!.rigMode!.$ref
    const definition = plan.parameters.definitions.find(value => value.id === rigModeId)!
    expect((definition.metadata as { moodPolicy?: string }).moodPolicy).toBe('cameraView')
    const state = new Cinema2ParameterState(plan.parameters)
    const resolver = new Cinema2FinalValueResolver(plan.targets, { resolveBaseValue: target => target.parameterId == null ? target.authoredBaseValue : state.getValue(target.parameterId) })
    const runtime = new Cinema2CameraRuntime(plan, state, resolver, new Cinema2SpatialRuntime(plan.scene, plan.targets.targets, resolver))
    const autoId = plan.parameters.definitions.find(value => (value.metadata as { moodPolicy?: string } | undefined)?.moodPolicy === 'autoPerformance')!.id
    let t = 0
    const frame = (frameMood: Cinema2MoodFrame | null): Cinema2ModuleFrameReadContext => {
      t += 1 / 30
      return { frameId: Math.round(t * 30) + 1, timestampMs: t * 1000, deltaTimeSec: 1 / 30, elapsedTimeSec: t, viewport: { width: 1600, height: 900, dpr: 1 }, contextGeneration: 1, audio: null, director: null, mood: frameMood } as unknown as Cinema2ModuleFrameReadContext
    }
    const position = () => [...runtime.getFrame().position]
    const distance = (a: number[], b: number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!)
    // Auto Performance off: the saved view stands even through a drop.
    for (let i = 0; i < 20; i++) runtime.update(frame(mood('peak', i === 10 ? { id: 'off', kind: 'drop' } : null)))
    expect(runtime.getCameraViewChoice()).toMatchObject({ automatic: false, view: state.getValue(rigModeId as never) })
    // BITCRUSH's views orbit; slow that to a crawl so only the change of view moves the camera here.
    if (_name === 'BITCRUSH') state.setPersistentValue('bitcrush-camera-motion-intensity' as never, 0.01)
    state.setPersistentValue(autoId, true)
    for (let i = 0; i < 20; i++) runtime.update(frame(mood('driving')))
    const saved = String(state.getValue(rigModeId as never)), before = position()
    for (let i = 0; i < 400; i++) runtime.update(frame(mood('driving')))
    expect(runtime.getCameraViewChoice()?.view).toBe(saved)
    runtime.update(frame(mood('driving', { id: 'drop-1', kind: 'drop' })))
    const choice = runtime.getCameraViewChoice()!
    expect(choice).toMatchObject({ automatic: true, reason: 'driving' })
    expect(choice.view).not.toBe(saved)
    expect(Object.keys(camera.rigVariants!)).toContain(choice.view)
    // Continuous: the first frames after the choice move only a little, then the camera settles into the new view.
    const settledBefore = position()
    runtime.update(frame(mood('driving')))
    const first = distance(position(), settledBefore)
    for (let i = 0; i < 24; i++) runtime.update(frame(mood('driving')))
    const early = distance(position(), settledBefore)
    for (let i = 0; i < 200; i++) runtime.update(frame(mood('driving')))
    const late = distance(position(), settledBefore)
    expect(distance(before, settledBefore)).toBeLessThan(1.5)
    expect(first).toBeLessThan(1)
    expect(late).toBeGreaterThan(early)
    expect(late).toBeGreaterThan(1)
    // Turning Auto Performance off returns to the saved view.
    state.setPersistentValue(autoId, false)
    for (let i = 0; i < 10; i++) runtime.update(frame(mood('driving')))
    expect(runtime.getCameraViewChoice()).toMatchObject({ view: saved, automatic: false })
  })

  it('shows the music\'s view in the Inspector dropdown only while Auto Performance is on and the music has chosen', () => {
    const controls = [{ id: 'cam', policy: 'cameraView' as const, options: [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }] }]
    const choice = { parameterId: 'cam', view: 'b', automatic: true, reason: 'peak' }
    expect(resolveCinema2LiveCameraView(controls, true, choice).get('cam')).toMatchObject({ value: 'b', text: 'Auto Performance is choosing: Beta for a peak' })
    expect(resolveCinema2LiveCameraView(controls, false, choice).size).toBe(0)
    expect(resolveCinema2LiveCameraView(controls, true, { ...choice, automatic: false }).size).toBe(0)
    expect(resolveCinema2LiveCameraView(controls, true, null).size).toBe(0)
  })
})
