import { blockshiftAudioFixture, type BlockshiftAudioProfile } from './Cinema2BlockshiftAudioFixtures'
import { createCinemaMockWebGL } from './CinemaWebGLTestUtils'
import { Cinema2AudioIntelligenceBridge } from '../../components/vyzualz/cinema2/audio/Cinema2AudioIntelligenceBridge'
import { Cinema2ChoreographyRuntime } from '../../components/vyzualz/cinema2/choreography/Cinema2ChoreographyRuntime'
import { Cinema2VisualDirector } from '../../components/vyzualz/cinema2/director/Cinema2VisualDirector'
import { cinema2FinalBossNativeModuleDefinition, FINAL_BOSS_INTENT_ACTION, type FinalBossModuleInstance } from '../../components/vyzualz/cinema2/modules/Cinema2FinalBossNativeModule'
import type { Cinema2ModuleCreateContext, Cinema2ModuleFrameReadContext } from '../../components/vyzualz/cinema2/modules/Cinema2ModuleContracts'
import { Cinema2ModuleResourceScope } from '../../components/vyzualz/cinema2/modules/Cinema2ModuleResources'
import { Cinema2ParameterState } from '../../components/vyzualz/cinema2/parameters/Cinema2ParameterState'
import { Cinema2FinalValueResolver } from '../../components/vyzualz/cinema2/parameters/Cinema2TargetRuntime'
import { CINEMA2_FINAL_BOSS_PRESET_MANIFEST as manifest, finalBossParameterId } from '../../components/vyzualz/cinema2/presets/Cinema2FinalBossPreset'
import { compileCinema2NativePreset } from '../../components/vyzualz/cinema2/presets/Cinema2PresetCompiler'

export interface FinalBossFrameOptions {
  /** Re-publish the previous frame with a new host frame id (same event ids): a repeated publication. */
  readonly repeat?: boolean
  readonly paused?: boolean
  readonly noSource?: boolean
  readonly track?: string
  readonly bpmSync?: boolean
  /** Seconds the host clock advances; defaults to a 60 FPS frame. */
  readonly delta?: number
  /** The music time the host reports. Defaults to continuing from the last frame by `delta`. */
  readonly time?: number
  /** Bump the host's context generation (a WebGL context restore). */
  readonly contextGeneration?: number
  /** Overall level of the frame. Event profiles carry none of their own, so they default to a playing level; `silence` is always zero. */
  readonly level?: number
}

/**
 * The real FINAL BOSS preset: compiled manifest, real parameter state, real shared choreography and the real native module, fed by explicit synthetic
 * upstream publications (test fixtures, never a detector). Used by the Phase 3 audio and transport tests.
 */
export function finalBossHarness(initial: Readonly<Record<string, number | string | boolean>> = {}) {
  const compiled = compileCinema2NativePreset(manifest)
  if (!compiled.ok) throw new Error(JSON.stringify(compiled.diagnostics))
  const plan = compiled.plan
  const state = new Cinema2ParameterState(plan.parameters)
  for (const [name, value] of Object.entries(initial)) { const result = state.setPersistentValue(finalBossParameterId(name), value); if (!result.ok) throw new Error(`Cannot set ${name}: ${JSON.stringify(result)}`) }
  let instance!: FinalBossModuleInstance
  const resolver = new Cinema2FinalValueResolver(plan.targets, {
    resolveBaseValue: target => target.parameterId ? state.getValue(target.parameterId) : target.authoredBaseValue,
    dispatchAction: event => instance.handleAction?.(FINAL_BOSS_INTENT_ACTION, event),
  })
  const targets = new Map(plan.targets.targets.filter(target => target.kind === 'module').map(target => [target.property, target]))
  const unused = () => { throw new Error('Unused test facet') }
  const context: Cinema2ModuleCreateContext = {
    module: manifest.modules![0]!,
    resources: new Cinema2ModuleResourceScope(createCinemaMockWebGL(), () => {}),
    parameters: {
      get: name => { const target = targets.get(name); return target ? resolver.resolve(target.id).value : undefined },
      getAuthored: unused,
      resolve: name => { const target = targets.get(name); return target ? resolver.resolve(target.id) : null },
    },
    targets: { getTarget: () => null, resolve: unused, dispatch: unused },
    media: { get: () => null, getSlot: () => null },
    randomness: { sample: unused, probability: unused, stream: unused, eventStream: unused },
  }
  instance = cinema2FinalBossNativeModuleDefinition.create(context) as FinalBossModuleInstance
  const choreography = new Cinema2ChoreographyRuntime(plan, state, resolver)
  const director = new Cinema2VisualDirector()

  let source = blockshiftAudioFixture('silence', 0, 1)
  let sequence = 1, visualId = 0, time = 0, generation = 1
  const bridge = new Cinema2AudioIntelligenceBridge({
    getFrame: () => source,
    getPublicationMeta: () => ({ sequence, publishedAtMs: source.timeSec * 1000, publisherId: 'final-boss-test', kind: 'frame' }),
  })

  /** Advances one host frame carrying `profile`, runs the shared choreography and then the module, as the runtime does. */
  const frame = (profile: BlockshiftAudioProfile, options: FinalBossFrameOptions = {}) => {
    const delta = options.delta ?? 1 / 60
    time = options.time ?? time + delta
    if (options.contextGeneration !== undefined) generation = options.contextGeneration
    if (!options.repeat) {
      source = blockshiftAudioFixture(profile, time, source.frameId + 1, options.track ?? source.trackId ?? undefined)
      const level = options.level ?? (profile === 'silence' ? 0 : Math.max(0.6, source.energy.instant))
      source = { ...source, energy: { ...source.energy, instant: level } }
    } else source = { ...source, timeSec: time }
    sequence += 1
    const audio = bridge.capture(++visualId)
    const read: Cinema2ModuleFrameReadContext = {
      frameId: visualId,
      timestampMs: time * 1000,
      elapsedTimeSec: time,
      deltaTimeSec: options.paused || options.noSource ? 0 : delta,
      contextGeneration: generation,
      viewport: { width: 960, height: 540, dpr: 1 },
      audio: options.noSource ? null : audio,
      director: director.capture(audio),
      transport: {
        sourcePresent: !options.noSource,
        playing: !options.paused && !options.noSource,
        paused: !!options.paused,
        animationActive: !options.paused && !options.noSource,
        analysisActive: !options.noSource,
        trackId: options.noSource ? null : source.trackId!,
        timeSec: time,
        bpm: 120,
        bpmSync: options.bpmSync ?? true,
      },
    }
    choreography.update(read)
    instance.lifecycle.update({ frame: read, parameters: context.parameters, targets: context.targets })
    return instance.inspect()
  }

  return { state, instance, frame, choreography, manifest, get time() { return time } }
}
