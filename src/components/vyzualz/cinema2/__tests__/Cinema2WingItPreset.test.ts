import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { describe, expect, it } from 'vitest'
import { validMusicalAuthoring } from '../choreography/musical/MusicalChoreography'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import {
  WI_MIN_BUTTERFLIES, WI_POOL, WING_IT_PATTERNS, wingItPlace, wingItSpeciesOf, wingItVoiceOf, type WingItPlace,
} from '../modules/wingIt/WingItDomain'
import { WING_IT_MUSICAL_AUTHORING } from '../modules/wingIt/WingItMusicalAuthoring'
import { WingItPerformance, WI_ROAMING } from '../modules/wingIt/WingItPerformance'
import { WingItScene } from '../modules/wingIt/WingItScene'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { CINEMA2_WING_IT_PRESET_MANIFEST as manifest } from '../presets/Cinema2WingItPreset'

const label = (name: string) => manifest.parameters!.find(p => p.label === name)!

interface Options { time: number; values?: Record<string, unknown>; playing?: boolean; paused?: boolean; arrangement?: unknown }
function context({ time, values = {}, playing = true, paused = false, arrangement = null }: Options): Cinema2ModuleUpdateContext {
  return {
    frame: {
      frameId: 1, timestampMs: time * 1000, elapsedTimeSec: time, deltaTimeSec: 0.05, contextGeneration: 1, viewport: { width: 1600, height: 900, dpr: 1 },
      audio: { arrangement, upstream: { sourceId: 'file', trackId: 'track', timeSec: time }, discontinuity: { generation: 0 }, rhythm: { bpm: { available: true, value: 120 }, kick: null, snare: null, beat: null, downbeat: null, fixedClocks: { 4: { boundary: null } }, barIndex: { available: false }, beatIndex: { available: false } } } as never,
      director: null,
      transport: { sourcePresent: playing || paused, playing: playing && !paused, paused, analysisActive: true, animationActive: playing && !paused, timeSec: time, trackId: 'track' },
    },
    parameters: { get: (name: string) => values[name] as never, getEditRevision: () => 0, getAuthored: () => undefined, resolve: () => null },
    targets: {} as never,
  }
}
let clock = 0
const run = (performance: WingItPerformance, seconds: number, options: Omit<Options, 'time'> | ((time: number) => Omit<Options, 'time'>) = {}, each?: () => void) => {
  for (let i = 0; i < Math.round(seconds / 0.05); i++) {
    clock += 0.05
    performance.update(context({ time: clock, ...(typeof options === 'function' ? options(clock) : options) }))
    each?.()
  }
}
const start = (values: Record<string, unknown> = {}) => { const performance = new WingItPerformance(); clock = 0; run(performance, 1, { values }); return performance }
const sound = (lane: string, familyId: string, startSec: number) => ({ lane, familyId, startSec, endSec: startSec + 0.2, normalizedPeakLevel: 0.9 })
const arrangement = (time: number, sounds: unknown[], motifs: string[] = []) => ({ activeSoundEvents: sounds, activeMotifIds: motifs, activeRestIds: [], timeSec: time })

describe('WING IT manifest', () => {
  it('compiles cleanly with the shared control contract and native arrangement authoring', () => {
    expect(compileCinema2NativePreset(manifest).diagnostics).toEqual([])
    expect(compileCinema2NativePreset(withCinema2AutoCoverage(manifest)).diagnostics).toEqual([])
    expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest }).diagnostics).toEqual([])
    expect(label('Pattern').options).toHaveLength(8)
    expect(label('Pattern Change').defaultValue).toBe(false)
    expect(label('Trigger').options).toEqual(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS)
    expect(label('Butterfly Count')).toMatchObject({ min: WI_MIN_BUTTERFLIES, defaultValue: 52, max: 72 })
    expect(label('BPM Sync').designParentGroup).toBe('master-controls')
    expect(manifest.parameters!.filter(p => p.designParentGroup === 'palette' && p.type === 'color')).toHaveLength(5)
    expect(label('Auto Performance').metadata).toMatchObject({ moodPolicy: 'autoPerformance' })
    expect(validMusicalAuthoring(WING_IT_MUSICAL_AUTHORING)).toBe(true)
  })
})

describe('WING IT swarm', () => {
  it('keeps the full count in the air while butterflies come and go', () => {
    const performance = start({ 'butterfly-count': 40 })
    let fewest = WI_POOL
    run(performance, 90, { values: { 'butterfly-count': 40 } }, () => {
      let roaming = 0
      for (let i = 0; i < WI_POOL; i++) if (performance.status[i] === WI_ROAMING) roaming++
      fewest = Math.min(fewest, roaming)
    })
    expect(fewest).toBeGreaterThanOrEqual(40)
    expect(performance.arrivals).toBeGreaterThan(60)
    expect(performance.departures).toBeGreaterThan(60)
    expect([...performance.position, ...performance.quat, ...performance.flap, ...performance.light].every(Number.isFinite)).toBe(true)
  })

  it('gives eight different flight patterns that stay finite', () => {
    const shapes = WING_IT_PATTERNS.map(({ value }) => {
      const out: WingItPlace = { u: 0, v: 0, d: 0, wraps: 0 }, values: string[] = []
      for (const phase of [0.4, 33]) for (let i = 0; i < 40; i++) {
        wingItPlace(value, i, phase, out)
        expect([out.u, out.v, out.d].every(Number.isFinite)).toBe(true)
        values.push(out.u.toFixed(1), out.v.toFixed(1))
      }
      return values.join()
    })
    expect(new Set(shapes).size).toBe(8)
  })

  it('always gives a sound family to the same voice of the species that owns its lane', () => {
    const performance = start()
    const lit = (lane: string, family: string) => {
      performance.reset(); run(performance, 1)
      const at = clock + 0.05
      run(performance, 0.05, time => ({ arrangement: arrangement(time, [sound(lane, family, at)]) }))
      const members = new Set<string>()
      for (let i = 0; i < WI_POOL; i++) if (performance.status[i] === WI_ROAMING && performance.light[i * 4 + 1]! > 0) members.add(`${wingItSpeciesOf(i)}:${wingItVoiceOf(i)}`)
      return [...members]
    }
    const first = lit('low', 'bass-riff')
    expect(first).toHaveLength(1)
    expect(first[0]!.startsWith('0:')).toBe(true)
    expect(lit('low', 'bass-riff')).toEqual(first)
    expect(lit('percussion', 'hat')[0]!.startsWith('3:')).toBe(true)
    expect(lit('tonal', 'lead')[0]!.startsWith('2:')).toBe(true)
    expect(performance.motifDriven).toBe(true)
  })

  it('draws the same formation every time a motif returns, and holds still on pause', () => {
    const performance = start()
    const playing = (ids: string[]) => (time: number) => ({ arrangement: arrangement(time, [], ids) })
    run(performance, 2, playing(['motif-a']))
    const shape = performance.inspect().formations
    expect(shape.filter(Boolean)).toHaveLength(1)
    run(performance, 8, playing([]))
    expect(performance.inspect().formations.filter(Boolean)).toHaveLength(0)
    run(performance, 1, playing(['motif-a']))
    expect(performance.inspect().formations).toEqual(shape)
    run(performance, 0.1, { paused: true, playing: false })
    const held = [...performance.position]
    run(performance, 1, { paused: true, playing: false })
    expect([...performance.position]).toEqual(held)
  })

  it('answers live kicks without analysed motifs, and zero reactivity stays quiet', () => {
    const performance = start()
    run(performance, 0.05, { values: { kick: 1 } })
    expect(performance.motifDriven).toBe(false)
    expect(performance.light.some((value, i) => i % 4 === 1 && value > 0)).toBe(true)
    const quiet = start({ reactivity: 0 })
    run(quiet, 0.05, { values: { reactivity: 0, kick: 1, drop: 1 } })
    expect(quiet.light.every((value, i) => i % 4 !== 1 || value === 0)).toBe(true)
  })
})

describe('WING IT scene', () => {
  it('flies the built asset in one draw per species, draws only those in the air and releases everything', async () => {
    const bytes = readFileSync('src/components/vyzualz/cinema2/modules/wingIt/noctiluca.glb')
    const { scene: asset } = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')
    const parent = new THREE.Group()
    const scene = new WingItScene({ THREE } as never, parent)
    expect(scene.ready).toBe(false)
    scene.adopt(asset)
    expect(scene.ready).toBe(true)
    const performance = start()
    scene.apply(performance)
    expect(scene.root.children).toHaveLength(5)
    expect(scene.drawn()).toBe(52)
    expect(scene.triangles()).toBeLessThan(900_000)
    scene.dispose(); scene.dispose()
    expect(parent.children).toHaveLength(0)
  })
})
