import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { publishArrangement } from '../../../../features/musicIntelligence/arrangement/runtime'
import { syntheticArrangement } from '../../../../features/musicIntelligence/arrangement/__tests__/fixtures'
import { setArrangementChoreographyEnabled } from '../../../../lib/arrangementChoreography'
import { ifritMusicFixture } from '../../../../test/support/IfritMusicFixture'
import { Cinema2AudioIntelligenceBridge } from '../audio/Cinema2AudioIntelligenceBridge'
import { Cinema2ArrangementChoreography, getCinema2ArrangementBindings } from '../choreography/musical/Cinema2ArrangementChoreography'
import { getMusicalPerformance, publishMusicalPerformance } from '../choreography/musical/integration'
import { validMusicalAuthoring } from '../choreography/musical/MusicalChoreography'
import type { Cinema2ModuleFrameReadContext } from '../modules/Cinema2ModuleContracts'
import type { Cinema2ParameterId } from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS } from '../presets/Cinema2FirstPartyPresetCatalog'
import { CINEMA2_MAINFRAME_PRESET_MANIFEST } from '../presets/Cinema2MainframePreset'
import { Cinema2FinalValueResolver } from '../parameters/Cinema2TargetRuntime'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { Cinema2CameraRuntime } from '../spatial/Cinema2CameraRuntime'
import { Cinema2SpatialRuntime } from '../spatial/Cinema2SpatialRuntime'
import { moodStage } from './support/MoodMigrationHarness'

const { artifact } = syntheticArrangement()
// 'reference' + 'static' scenes (OPENDECKS) author no Auto Performance or choreography, so there is nothing for the arrangement writer to bind.
const selectable = CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS.filter(value => !value.manifest.metadata.tags?.includes('internal') && !(value.role === 'reference' && value.manifest.metadata.tags?.includes('static')))
const mainframe = selectable.find(value => value.manifest.id === CINEMA2_MAINFRAME_PRESET_MANIFEST.id)!.manifest

function frame(timeSec: number, options: { paused?: boolean; stopped?: boolean; revision?: string; sync?: boolean } = {}): Cinema2ModuleFrameReadContext {
  const published = ifritMusicFixture({ timeSec, frameId: Math.round(timeSec * 60), trackId: artifact.trackId, revision: options.revision ?? artifact.baseAnalysisRevision })
  const bridge = new Cinema2AudioIntelligenceBridge({ getFrame: () => published, getPublicationMeta: () => ({ sequence: published.frameId, publishedAtMs: timeSec * 1000, publisherId: 'arrangement-test', kind: 'frame' }) })
  return {
    frameId: published.frameId, timestampMs: timeSec * 1000, deltaTimeSec: options.paused ? 0 : 1 / 60, elapsedTimeSec: timeSec,
    viewport: { width: 1280, height: 720, dpr: 1 }, contextGeneration: 1,
    transport: { sourcePresent: true, playing: !options.paused && !options.stopped, paused: !!options.paused, animationActive: !options.paused && !options.stopped, analysisActive: true, trackId: artifact.trackId, timeSec, bpm: 120, bpmSync: options.sync !== false },
    audio: bridge.capture(published.frameId), director: null, mood: null,
  }
}

beforeEach(() => { setArrangementChoreographyEnabled(true); publishArrangement(artifact) })
afterEach(() => { setArrangementChoreographyEnabled(false); publishArrangement(null); publishMusicalPerformance(null) })

describe('shared Cinema 2.0 arrangement choreography', () => {
  it(`supports all ${selectable.length} selectable scenes with real targets, rest cameras, and a sampled score through the production writer`, () => {
    expect(selectable.length).toBeGreaterThan(50)
    for (const { manifest } of selectable) {
      const stage = moodStage(manifest)
      const bindings = getCinema2ArrangementBindings(stage.plan)
      expect(validMusicalAuthoring(bindings.authoring), String(manifest.id)).toBe(true)
      const authoring = bindings.authoring!
      stage.state.setPersistentValue(authoring.autoPerformanceParameterId as Cinema2ParameterId, true)
      const saved = stage.state.serialize()
      stage.choreography.update(frame(.55))
      expect(getMusicalPerformance()?.score.presetId, String(manifest.id)).toBe(manifest.id)
      expect(getMusicalPerformance()?.score.cues.some(cue => cue.source === 'detected_onset'), String(manifest.id)).toBe(true)
      expect(stage.choreography.getSnapshot().diagnostics.filter(value => value.code.startsWith('CINEMA2_TARGET_')), String(manifest.id)).toEqual([])
      if (!manifest.musicalChoreography) {
        expect(bindings.targets.length, String(manifest.id)).toBeGreaterThan(0)
        for (const binding of authoring.bindings) for (const id of binding.targetIds) expect(stage.plan.targets.targets.some(target => target.id === id), `${manifest.id}: ${id}`).toBe(true)
        expect(bindings.targets.some(target => stage.resolver.getTransientContributions(target.id).some(value => value.contributorId.startsWith('choreography:arrangement:'))), String(manifest.id)).toBe(true)
        const spatial = new Cinema2SpatialRuntime(stage.plan.scene, stage.plan.targets.targets, stage.resolver)
        const camera = new Cinema2CameraRuntime(stage.plan, stage.state, stage.resolver, spatial)
        const rest = camera.update(frame(9.7))
        const held = camera.update(frame(9.9))
        expect(held.position, `${manifest.id}: rest camera position`).toEqual(rest.position)
        expect(held.target, `${manifest.id}: rest camera target`).toEqual(rest.target)
        camera.dispose()
      }
      expect(stage.state.serialize(), String(manifest.id)).toBe(saved)
      stage.state.setPersistentValue(authoring.autoPerformanceParameterId as Cinema2ParameterId, false)
      stage.choreography.update(frame(.6))
      expect(getMusicalPerformance(), `${manifest.id}: Auto Performance off`).toBeNull()
      stage.choreography.dispose()
    }
  })

  it('requires both gates, preserves persistent settings, and clears contributions immediately on disable', () => {
    const stage = moodStage(mainframe)
    const bindings = getCinema2ArrangementBindings(stage.plan)
    const auto = bindings.authoring!.autoPerformanceParameterId as Cinema2ParameterId
    const runtime = new Cinema2ArrangementChoreography(stage.plan, stage.state)
    stage.state.setPersistentValue(auto, false)
    expect(runtime.update(frame(.55))).toEqual([])
    stage.state.setPersistentValue(auto, true)
    const saved = stage.state.serialize()
    setArrangementChoreographyEnabled(false)
    expect(runtime.update(frame(.55))).toEqual([])
    setArrangementChoreographyEnabled(true)
    expect(runtime.update(frame(.55)).length).toBeGreaterThan(0)
    stage.choreography.update(frame(.55))
    setArrangementChoreographyEnabled(false)
    stage.choreography.update(frame(.6))
    expect(bindings.targets.flatMap(target => stage.resolver.getTransientContributions(target.id)).some(value => value.contributorId.startsWith('choreography:arrangement:'))).toBe(false)
    expect(getMusicalPerformance()).toBeNull()
    expect(stage.state.serialize()).toBe(saved)
  })

  it('reconstructs pause, seeks, rests and impacts from media time, and rejects stale/missing analysis or stopped playback', () => {
    const stage = moodStage(mainframe)
    const bindings = getCinema2ArrangementBindings(stage.plan)
    stage.state.setPersistentValue(bindings.authoring!.autoPerformanceParameterId as Cinema2ParameterId, true)
    const runtime = new Cinema2ArrangementChoreography(stage.plan, stage.state)
    const first = runtime.update(frame(.55))
    runtime.update(frame(8.55))
    expect(runtime.update(frame(.55))).toEqual(first)
    expect(runtime.update(frame(.55, { paused: true }))).toEqual(first)
    const rest = runtime.update(frame(9.8))
    expect(getMusicalPerformance()?.performance.rest).toBe(true)
    expect(rest.some(value => value.contribution.operation === 'multiply' && Number(value.contribution.value) < .5)).toBe(true)
    runtime.update(frame(10.05))
    expect(getMusicalPerformance()?.performance.impact).toBeGreaterThan(0)
    runtime.update(frame(11))
    expect(getMusicalPerformance()?.performance.impact).toBe(0)
    expect(runtime.update(frame(4, { revision: 'stale' }))).toEqual([])
    expect(runtime.update(frame(4, { stopped: true }))).toEqual([])
    publishArrangement(null)
    expect(runtime.update(frame(4))).toEqual([])
  })

  it('lets a manual pattern edit win until the next arrangement chapter without changing the saved pattern', () => {
    const stage = moodStage(mainframe)
    const bindings = getCinema2ArrangementBindings(stage.plan)
    expect(bindings.pattern).not.toBeNull()
    stage.state.setPersistentValue(bindings.authoring!.autoPerformanceParameterId as Cinema2ParameterId, true)
    const runtime = new Cinema2ArrangementChoreography(stage.plan, stage.state)
    expect(runtime.update(frame(.55)).some(value => value.contribution.operation === 'replace')).toBe(true)
    const parameter = bindings.pattern!.parameterId!
    const definition = stage.state.getDefinition(parameter)!
    const value = definition.options!.find(option => option.value !== stage.state.getValue(parameter))!.value
    stage.state.setPersistentValue(parameter, value)
    expect(runtime.update(frame(.6)).some(value => value.targetId === bindings.pattern!.id)).toBe(false)
    expect(runtime.update(frame(.7)).some(value => value.targetId === bindings.pattern!.id)).toBe(false)
    expect(runtime.update(frame(8.55)).some(value => value.targetId === bindings.pattern!.id)).toBe(true)
    expect(stage.state.getValue(parameter)).toBe(value)
  })

  it('uses the preset BPM Sync switch to suppress only scheduled subdivisions', () => {
    const stage = moodStage(mainframe)
    const bindings = getCinema2ArrangementBindings(stage.plan)
    stage.state.setPersistentValue(bindings.authoring!.autoPerformanceParameterId as Cinema2ParameterId, true)
    const sync = stage.plan.parameters.definitions.find(value => value.type === 'boolean' && value.label === 'BPM Sync')!
    const runtime = new Cinema2ArrangementChoreography(stage.plan, stage.state)
    runtime.update(frame(8.7))
    const score = getMusicalPerformance()!.score
    const scheduled = score.cues.find(value => value.source === 'scheduled_subdivision')
    expect(scheduled).toBeTruthy()
    const time = scheduled!.startSec + .005
    runtime.update(frame(time))
    expect(getMusicalPerformance()!.performance.activeCueIds).toContain(scheduled!.id)
    stage.state.setPersistentValue(sync.id, false)
    runtime.update(frame(time))
    expect(getMusicalPerformance()!.performance.activeCueIds).not.toContain(scheduled!.id)
    runtime.update(frame(.55))
    expect(getMusicalPerformance()!.performance.activeCueIds.length).toBeGreaterThan(0)
  })

  it('uses bounded targets and keeps zero-valued manual controls off', () => {
    const stage = moodStage(mainframe)
    const bindings = getCinema2ArrangementBindings(stage.plan)
    stage.state.setPersistentValue(bindings.authoring!.autoPerformanceParameterId as Cinema2ParameterId, true)
    const target = bindings.targets.find(value => value.parameterId && stage.state.getDefinition(value.parameterId)?.min === 0)!
    expect(target).toBeTruthy()
    stage.state.setPersistentValue(target.parameterId!, 0)
    stage.choreography.update(frame(10.05))
    expect(stage.resolver.resolve(target.id).value).toBe(0)
    for (const target of bindings.targets) {
      const resolved = stage.resolver.resolve(target.id)
      if (!resolved.ok) continue
      expect(Number.isFinite(Number(resolved.value))).toBe(true)
      if (target.min != null) expect(Number(resolved.value)).toBeGreaterThanOrEqual(target.min)
      if (target.max != null) expect(Number(resolved.value)).toBeLessThanOrEqual(target.max)
    }
  })

  it('makes generic camera rest intent available beyond LIMIT BREAK and removes it with the global gate', () => {
    const stage = moodStage(mainframe)
    const bindings = getCinema2ArrangementBindings(stage.plan)
    expect(bindings.authoring!.camera?.id).toBe(mainframe.cameras![0].id)
    stage.state.setPersistentValue(bindings.authoring!.autoPerformanceParameterId as Cinema2ParameterId, true)
    const resolver = new Cinema2FinalValueResolver(stage.plan.targets, { resolveBaseValue: target => target.parameterId ? stage.state.getValue(target.parameterId) : target.authoredBaseValue })
    const state: Cinema2ParameterState = stage.state
    const spatial = new Cinema2SpatialRuntime(stage.plan.scene, stage.plan.targets.targets, resolver)
    const camera = new Cinema2CameraRuntime(stage.plan, state, resolver, spatial)
    const first = camera.update(frame(9.7))
    expect(camera.update(frame(9.9)).position).toEqual(first.position)
    setArrangementChoreographyEnabled(false)
    expect(() => camera.update(frame(10.05))).not.toThrow()
  })
})
