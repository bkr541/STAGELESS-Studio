import { blockshiftAudioFixture, type BlockshiftAudioProfile } from './Cinema2BlockshiftAudioFixtures'
import { createCinemaMockWebGL } from './CinemaWebGLTestUtils'
import { Cinema2AudioIntelligenceBridge } from '../../components/vyzualz/cinema2/audio/Cinema2AudioIntelligenceBridge'
import { Cinema2MoodConductor } from '../../components/vyzualz/cinema2/conductor/Cinema2MoodConductor'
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
  /** The tempo of the published grid and the host transport; it holds for the following frames. Default 120. */
  readonly bpm?: number
  /** Imported beat-grid playback can lack live kick/snare detections. */
  readonly rhythmEvents?: boolean
  readonly section?: { type: 'build' | 'drop' | 'verse'; label: string; startSec: number; endSec: number }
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
    readEditRevision: target => (target.parameterId ? state.getEditRevision(target.parameterId) : 0),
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
      getEditRevision: name => { const target = targets.get(name); return target ? resolver.getEditRevision(target.id) : 0 },
      resolve: name => { const target = targets.get(name); return target ? resolver.resolve(target.id) : null },
    },
    targets: { getTarget: () => null, resolve: unused, dispatch: unused },
    media: { get: () => null, getSlot: () => null },
    randomness: { sample: unused, probability: unused, stream: unused, eventStream: unused },
  }
  instance = cinema2FinalBossNativeModuleDefinition.create(context) as FinalBossModuleInstance
  const choreography = new Cinema2ChoreographyRuntime(plan, state, resolver)
  const director = new Cinema2VisualDirector()
  const moodConductor = new Cinema2MoodConductor()

  let source = blockshiftAudioFixture('silence', 0, 1)
  let sequence = 1, visualId = 0, time = 0, generation = 1, bpm = 120
  const bridge = new Cinema2AudioIntelligenceBridge({
    getFrame: () => source,
    getPublicationMeta: () => ({ sequence, publishedAtMs: source.timeSec * 1000, publisherId: 'final-boss-test', kind: 'frame' }),
  })

  /** Advances one host frame carrying `profile`, runs the shared choreography and then the module, as the runtime does. */
  const frame = (profile: BlockshiftAudioProfile, options: FinalBossFrameOptions = {}) => {
    const delta = options.delta ?? 1 / 60
    time = options.time ?? time + delta
    if (options.contextGeneration !== undefined) generation = options.contextGeneration
    if (options.bpm !== undefined) bpm = options.bpm
    if (!options.repeat) {
      source = blockshiftAudioFixture(profile, time, source.frameId + 1, options.track ?? source.trackId ?? undefined)
      const level = options.level ?? (profile === 'silence' ? 0 : Math.max(0.6, source.energy.instant))
      // A real grid at the requested tempo (the fixture's own is fixed at 120 BPM).
      const beats = time * bpm / 60
      source = {
        ...source,
        capabilities: { ...source.capabilities!, rhythmEvents: options.rhythmEvents ?? true },
        energy: { ...source.energy, instant: level },
        rhythm: { ...source.rhythm, bpm, beatIndex: Math.floor(beats), beatPhase: beats % 1, beatInBar: Math.floor(beats) % 4, barIndex: Math.floor(beats / 4) },
      }
      if (options.section) source = {
        ...source,
        section: { ...source.section, ...options.section, source: 'rekordbox', progress: Math.max(0, Math.min(1, (time - options.section.startSec) / (options.section.endSec - options.section.startSec))) },
      }
    } else source = { ...source, timeSec: time }
    sequence += 1
    const audio = bridge.capture(++visualId)
    const directorFrame = director.capture(audio)
    const read: Cinema2ModuleFrameReadContext = {
      frameId: visualId,
      timestampMs: time * 1000,
      elapsedTimeSec: time,
      deltaTimeSec: options.paused || options.noSource ? 0 : delta,
      contextGeneration: generation,
      viewport: { width: 960, height: 540, dpr: 1 },
      audio: options.noSource ? null : audio,
      director: directorFrame,
      mood: options.noSource ? null : moodConductor.capture(audio, directorFrame, options.paused ? 0 : delta),
      transport: {
        sourcePresent: !options.noSource,
        playing: !options.paused && !options.noSource,
        paused: !!options.paused,
        animationActive: !options.paused && !options.noSource,
        analysisActive: !options.noSource,
        trackId: options.noSource ? null : source.trackId!,
        timeSec: time,
        bpm,
        bpmSync: options.bpmSync ?? true,
      },
    }
    choreography.update(read)
    instance.lifecycle.update({ frame: read, parameters: context.parameters, targets: context.targets })
    return instance.inspect()
  }

  return { state, instance, frame, choreography, manifest, get time() { return time }, get bpm() { return bpm } }
}

export type FinalBossHarness = ReturnType<typeof finalBossHarness>
export type FinalBossProfile = Parameters<FinalBossHarness['frame']>[0]

export interface FinalBossScoreOptions {
  readonly bpm: number
  readonly seconds: number
  /** Host frame rate of the run. Default 30. */
  readonly fps?: number
  /** Which event a boundary of the beat grid carries: by default a phrase every 16 beats, a bar every 4 and a beat otherwise. */
  readonly grid?: (beat: number) => FinalBossProfile | null
  /** Which event falls on a half beat (the off-beat), by the beat it follows. By default a kick on even beats and a snare on odd ones. */
  readonly offBeat?: (beat: number) => FinalBossProfile | null
  /** An extra event at a time in seconds from the start of this call. */
  readonly at?: Readonly<Record<number, FinalBossProfile>>
  /** Called after every frame. Return false to stop. */
  readonly each?: (inspection: ReturnType<FinalBossHarness['instance']['inspect']>, profile: FinalBossProfile, beat: number) => boolean | void
  readonly frameOptions?: Omit<FinalBossFrameOptions, 'delta' | 'bpm'>
}

/**
 * A synthetic arrangement at any tempo: events fall where a real grid puts them (beats, bars and phrases on the grid, kicks and snares on the
 * off-beats), published one per host frame. Explicit test fixture, never a detector.
 */
export function finalBossScore(h: FinalBossHarness, options: Readonly<FinalBossScoreOptions>) {
  const fps = options.fps ?? 30
  const delta = 1 / fps
  const grid = options.grid ?? ((beat: number): FinalBossProfile => (beat % 16 === 0 ? 'phrase' : beat % 4 === 0 ? 'bar' : 'beat'))
  const offBeat = options.offBeat ?? ((beat: number): FinalBossProfile => (beat % 2 === 0 ? 'kick' : 'snare'))
  const extras = Object.entries(options.at ?? {}).map(([time, profile]) => [Number(time), profile] as const).sort((a, b) => a[0] - b[0])
  let elapsed = 0
  let last = h.instance.inspect()
  const frames = Math.round(options.seconds * fps)
  for (let index = 0; index < frames; index += 1) {
    const before = (h.time * options.bpm) / 60
    const after = ((h.time + delta) * options.bpm) / 60
    let profile: FinalBossProfile = 'verse'
    const extra = extras.find(([time]) => time > elapsed - 1e-9 && time <= elapsed + delta - 1e-9)
    if (extra) profile = extra[1]
    else if (Math.floor(after) !== Math.floor(before)) profile = grid(Math.floor(after)) ?? 'verse'
    else if (Math.floor(after + 0.5) !== Math.floor(before + 0.5)) profile = offBeat(Math.floor(after)) ?? 'verse'
    last = h.frame(profile, { ...options.frameOptions, delta, bpm: options.bpm })
    elapsed += delta
    if (options.each?.(last, profile, after) === false) break
  }
  return last
}
