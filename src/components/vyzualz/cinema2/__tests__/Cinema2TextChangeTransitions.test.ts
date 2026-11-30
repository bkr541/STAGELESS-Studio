import { describe, expect, it, vi } from 'vitest'
import type { Cinema2JsonValue } from '../contracts/Cinema2NativePresetManifest'
import { Cinema2TextChangeTracker, cinema2TextTransitionsEnabled, staggered } from '../modules/Cinema2TextChangeTransition'
import { transitionCinema2SayItPoses, type Cinema2SayItTextTransitionStyle } from '../modules/sayIt/Cinema2SayItTextTransition'
import type { Cinema2SayItGlyphPose } from '../modules/sayIt/Cinema2SayItMotion'
import { cinema2MarqueeLetterboard } from '../modules/marquee/Cinema2MarqueeSceneController'
import { nightshiftNeonStrike } from '../modules/nightshift/Cinema2NightshiftSign'
import { monumentRise } from '../modules/monument/MonumentScene'
import { createCinema2SayItNativeModuleDefinition } from '../modules/Cinema2SayItNativeModule'
import type { Cinema2ModuleCreateContext, Cinema2ModuleFrameReadContext } from '../modules/Cinema2ModuleContracts'
import { CINEMA2_SAY_IT_PRESET_MANIFEST } from '../presets/Cinema2SayItPreset'

describe('typed-text change timing', () => {
  it('shows the first text at once, animates later changes on the wall clock, and lets styling edits flow into the arriving text', () => {
    const tracker = new Cinema2TextChangeTracker<string>(2)
    expect(tracker.update('A', 'A', 10, true)).toBeNull()
    expect(tracker.update('B', 'B', 11, true)).toEqual({ from: 'A', to: 'B', progress: 0 })
    expect(tracker.update('B', 'B (bold)', 12, true)).toEqual({ from: 'A', to: 'B (bold)', progress: 0.5 })
    expect(tracker.update('B', 'B', 13, true)).toBeNull()
  })

  it('changes at once with Animate text changes off, and when the host predates the setting', () => {
    const tracker = new Cinema2TextChangeTracker<string>(2)
    tracker.update('A', 'A', 0, false)
    expect(tracker.update('B', 'B', 1, false)).toBeNull()
    expect(cinema2TextTransitionsEnabled({ transport: undefined })).toBe(false)
    expect(cinema2TextTransitionsEnabled({ transport: { textTransitions: true } as never })).toBe(true)
  })

  it('staggers items across the window in order', () => {
    expect(staggered(0, 0, 4)).toBe(0)
    expect(staggered(1, 3, 4)).toBeCloseTo(1)
    expect(staggered(0.3, 0, 4)).toBeGreaterThan(staggered(0.3, 3, 4))
  })
})

const pose = (id: string, x: number): Readonly<Cinema2SayItGlyphPose> => ({ id, character: id, mesh: id, position: [x, 0.2, 0], rotation: [0, 0, 0], scale: 1 })

describe('SAY IT family transitions', () => {
  const outgoing = [pose('a', -1), pose('b', 1)]
  const incoming = [pose('c', -1), pose('d', 0), pose('e', 1)]
  it.each(['tumble', 'sink', 'orbit', 'power'] as const)('%s: keeps one stable glyph set with the new word first, leaving and arriving over the change', (style: Cinema2SayItTextTransitionStyle) => {
    const at = (progress: number) => transitionCinema2SayItPoses(outgoing, incoming, progress, style, 3)
    for (const progress of [0, 0.3, 0.6, 0.99]) expect(at(progress).map(item => item.id)).toEqual(['c', 'd', 'e', 'out:a', 'out:b'])
    // Start: the old word in place, the new word not yet visible.
    expect(at(0).slice(3).map(item => item.scale)).toEqual([1, 1])
    expect(at(0).slice(0, 3).every(item => item.scale < 0.2)).toBe(true)
    // End: the old word gone, the new word assembled where its layout puts it.
    expect(at(0.999).slice(3).every(item => item.scale < 0.01)).toBe(true)
    for (const [index, item] of at(0.999).slice(0, 3).entries()) {
      expect(item.position[0]).toBeCloseTo(incoming[index]!.position[0], 1)
      expect(item.scale).toBeGreaterThan(0.95)
    }
  })
  it('LIVEWIRE (power) never moves letters below their floor line', () => {
    for (const progress of [0.1, 0.4, 0.7]) for (const item of transitionCinema2SayItPoses(outgoing, incoming, progress, 'power', 3)) expect(item.position[1]).toBe(0.2)
  })
})

describe('MARQUEE, NIGHTSHIFT and Monument transitions', () => {
  it('MARQUEE takes the old letters down in reading order, shows the bare board, then hangs the new letters', () => {
    expect(cinema2MarqueeLetterboard('OLD', 'NEW', 0)).toEqual({ text: 'OLD', hidden: new Set() })
    expect(cinema2MarqueeLetterboard('OLD', 'NEW', 0.3).hidden).toEqual(new Set([0, 1]))
    expect(cinema2MarqueeLetterboard('OLD', 'NEW', 0.5)).toEqual({ text: '', hidden: new Set() })
    expect(cinema2MarqueeLetterboard('OLD', 'NEW', 0.7)).toEqual({ text: 'NEW', hidden: new Set([1, 2]) })
    expect(cinema2MarqueeLetterboard('OLD', 'NEW', 1)).toEqual({ text: 'NEW', hidden: new Set() })
  })
  it('NIGHTSHIFT neon strikes from dark to full glow', () => {
    expect(nightshiftNeonStrike(0, 3)).toBe(0)
    expect(nightshiftNeonStrike(1, 3)).toBe(1)
    const levels = Array.from({ length: 16 }, (_, step) => nightshiftNeonStrike(step / 16 + 0.01, 3))
    expect(new Set(levels.map(level => level > 0.1)).size).toBe(2)
  })
  it('Monument lettering rises from the pedestal and settles at rest', () => {
    expect(monumentRise(0)).toBeCloseTo(0)
    expect(monumentRise(1)).toBeCloseTo(1)
    expect(Math.max(...Array.from({ length: 20 }, (_, i) => monumentRise(i / 20)))).toBeGreaterThan(1)
  })
})

describe('SAY IT module text change', () => {
  function harness() {
    const moduleManifest = CINEMA2_SAY_IT_PRESET_MANIFEST.modules![0]!
    const values = new Map<string, Cinema2JsonValue>(Object.entries(moduleManifest.parameters ?? {}))
    const parameters = { get: (name: string) => values.get(name), getAuthored: (name: string) => values.get(name), resolve: () => null }
    const draw = vi.fn()
    const bridge = { prewarm: vi.fn().mockReturnValue(true), draw, dispose: vi.fn(), estimateGpuBytes: () => 1 }
    const definition = createCinema2SayItNativeModuleDefinition({
      assets: { acquire: vi.fn().mockResolvedValue({ id: 'glyphs', scene: {} as never, triangleCount: 1, gpuBytes: 1 }), release: vi.fn() },
      loadLibrary: vi.fn().mockResolvedValue({} as never),
      createBridge: () => bridge,
      now: () => 0,
    })
    const instance = definition.create({
      module: moduleManifest, parameters, targets: {}, media: {}, randomness: {},
      resources: { acquire: (_k: string, _t: string, create: (gl: WebGL2RenderingContext) => unknown) => create({} as WebGL2RenderingContext), reportGpuBytes: vi.fn(), getSnapshot: () => ({}) },
    } as unknown as Cinema2ModuleCreateContext)
    const execution = { depthAvailable: true, lightingEnvironment: { quality: 'high' } } as never
    // The runtime's elapsed time holds still while nothing plays; only the frame timestamp moves, as in a stopped or paused set.
    const step = (seconds: number, textTransitions: boolean) => {
      const frame: Cinema2ModuleFrameReadContext = { frameId: Math.round(seconds * 60), timestampMs: seconds * 1000, deltaTimeSec: 0, elapsedTimeSec: 0,
        viewport: { width: 1280, height: 720, dpr: 1 }, contextGeneration: 1, audio: null, director: null,
        transport: { sourcePresent: false, playing: false, analysisActive: false, paused: true, animationActive: false, trackId: null, timeSec: 0, textTransitions } }
      instance.lifecycle.update({ frame, parameters, targets: {} as never })
      instance.render!.providers[0]!.execute(execution)
      return (draw.mock.calls.at(-1)?.[1]?.poses ?? []) as readonly Cinema2SayItGlyphPose[]
    }
    return { values, step, instance }
  }

  it('plays the change while paused when Animate text changes is on, then settles on the new word alone', async () => {
    const { values, step, instance } = harness()
    values.set('lineMode', 'one'); values.set('line1Text', 'HI')
    step(1, true)
    await vi.waitFor(() => expect(step(1.01, true).length).toBe(2))
    values.set('line1Text', 'YO')
    const during = step(1.5, true)
    expect(during.map(item => item.id.startsWith('out:'))).toEqual([false, false, true, true])
    expect(step(3.2, true).map(item => item.id.startsWith('out:'))).toEqual([false, false])
    instance.lifecycle.dispose()
  })

  it('changes at once with the setting off', async () => {
    const { values, step, instance } = harness()
    values.set('lineMode', 'one'); values.set('line1Text', 'HI')
    step(1, false)
    await vi.waitFor(() => expect(step(1.01, false).length).toBe(2))
    values.set('line1Text', 'YOU')
    expect(step(1.5, false).map(item => item.id.startsWith('out:'))).toEqual([false, false, false])
    instance.lifecycle.dispose()
  })
})
