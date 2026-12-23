import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { beforeAll, describe, expect, it } from 'vitest'
import { validMusicalAuthoring } from '../choreography/musical/MusicalChoreography'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import { SH_SCREEN_AREA, SHARDS_PATTERNS, SHARDS_VIEW_KEYS, shardShowsScreen } from '../modules/shards/ShardsDomain'
import { emptyShardPose, shardsFormation, SH_FEATURED } from '../modules/shards/ShardsFormations'
import { readShardsWindow, shardPaneUv, type ShardsWindow } from '../modules/shards/ShardsGeometry'
import { SHARDS_MUSICAL_AUTHORING } from '../modules/shards/ShardsMusicalAuthoring'
import { ShardsPerformance } from '../modules/shards/ShardsPerformance'
import { ShardsScene, type ShardsFeed } from '../modules/shards/ShardsScene'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { CINEMA2_SHARDS_PRESET_MANIFEST as manifest } from '../presets/Cinema2ShardsPreset'

const label = (name: string) => manifest.parameters!.find(p => p.label === name)!

let window_: ShardsWindow
let model: THREE.Group
beforeAll(async () => {
  const bytes = readFileSync(resolve('public/cinema2/models/shards-window.glb'))
  const loader = new GLTFLoader()
  loader.setMeshoptDecoder(MeshoptDecoder)
  model = (await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, '')).scene
  window_ = readShardsWindow(model)
})

interface Options { values?: Record<string, unknown>; playing?: boolean; paused?: boolean; present?: boolean; revision?: number }
let clock = 0
function context({ values = {}, playing = true, paused = false, present = true, revision = 0 }: Options): Cinema2ModuleUpdateContext {
  return {
    frame: {
      frameId: 1, timestampMs: clock * 1000, elapsedTimeSec: clock, deltaTimeSec: 0.05, contextGeneration: 1, viewport: { width: 1600, height: 900, dpr: 1 },
      audio: { upstream: { sourceId: 'file', trackId: 'track', timeSec: clock }, discontinuity: { generation: 0 }, rhythm: { bpm: { available: true, value: 120 }, kick: null, snare: null, beat: null, downbeat: null, fixedClocks: { 4: { boundary: null } }, barIndex: { available: false }, beatIndex: { available: false } } } as never,
      director: null,
      transport: { sourcePresent: present && (playing || paused), playing: playing && !paused, paused, analysisActive: true, animationActive: playing && !paused, timeSec: clock, trackId: 'track' },
    },
    parameters: { get: (name: string) => values[name] as never, getEditRevision: () => revision, getAuthored: () => undefined, resolve: () => null },
    targets: {} as never,
  }
}
/** 120 BPM: two beats a second. */
const run = (performance: ShardsPerformance, seconds: number, options: Options = {}) => {
  for (let i = 0; i < Math.round(seconds / 0.05); i++) { clock += 0.05; performance.update(context(options)) }
}
const started = (values: Record<string, unknown> = {}) => { const performance = new ShardsPerformance(); clock = 0; run(performance, 2, { values }); return performance }
const broken = (values: Record<string, unknown> = {}) => {
  const performance = started(values)
  run(performance, 0.1, { values: { ...values, drop: 1 } })
  return performance
}

describe('SHARDS manifest', () => {
  it('compiles cleanly with the shared control contract, a media slot and six views', () => {
    expect(compileCinema2NativePreset(manifest).diagnostics).toEqual([])
    expect(compileCinema2NativePreset(withCinema2AutoCoverage(manifest)).diagnostics).toEqual([])
    expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest }).diagnostics).toEqual([])
    expect(manifest.mediaSlots).toEqual([{ id: 'shards-window-media', label: 'Window Media', accepts: ['image', 'video', 'svg'] }])
    expect(label('Camera View').options).toHaveLength(6)
    expect(Object.keys(manifest.cameras![0]!.rigVariants!)).toEqual(SHARDS_VIEW_KEYS)
    expect(label('Pattern').options).toHaveLength(8)
    expect(label('Pattern Change').defaultValue).toBe(false)
    expect(label('Trigger').options).toEqual(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS)
    expect(label('Media Fill').options!.map(o => o.label)).toEqual(['Puzzle Then Screens', 'Glitch Swap', 'Puzzle Pieces', 'Mini Screens'])
    expect(label('BPM Sync').designParentGroup).toBe('master-controls')
    expect(new Set(manifest.parameters!.map(p => p.designParentGroup).filter(Boolean))).toEqual(new Set(['master-controls', 'design', 'effects', 'palette']))
    expect(manifest.parameters!.filter(p => p.designParentGroup === 'palette' && p.type === 'color').length).toBeGreaterThanOrEqual(4)
    expect(label('Auto Performance').metadata).toMatchObject({ moodPolicy: 'autoPerformance' })
    expect(validMusicalAuthoring(SHARDS_MUSICAL_AUTHORING)).toBe(true)
  })
})

describe('SHARDS window asset', () => {
  it('holds 130 shards that tile the 16 by 9 pane, ordered outward from the impact, with crack lines and the file burst', () => {
    const { shards } = window_
    expect(shards).toHaveLength(130)
    expect(shards.reduce((sum, shard) => sum + shard.area, 0)).toBeCloseTo(1, 2)
    let previous = 0
    for (const shard of shards) {
      expect(shard.distance).toBeGreaterThanOrEqual(previous - 1e-4)
      previous = shard.distance
      if (shard.area > 0.001) expect(shard.outline.length).toBeGreaterThanOrEqual(12)
      for (const [x, y] of [[shard.box[0], shard.box[1]], [shard.box[2], shard.box[3]]]) {
        const [u, v] = shardPaneUv(shard, x!, y!)
        expect(Math.min(u, v)).toBeGreaterThan(-0.002)
        expect(Math.max(u, v)).toBeLessThan(1.002)
      }
      // The clip starts from the rest pane and flies toward the viewer.
      expect(shard.burstPositions[0]).toBeCloseTo(shard.x, 1)
      expect(shard.burstPositions[1]).toBeCloseTo(shard.y, 1)
    }
    const last = window_.burstTimes.length - 1
    expect(Math.max(...shards.map(shard => shard.burstPositions[last * 3 + 2]!))).toBeGreaterThan(2)
    expect(shards.filter(shard => shard.area >= SH_SCREEN_AREA).length).toBeGreaterThan(SH_FEATURED)
  })
})

describe('SHARDS choreography', () => {
  it('cracks further with each hit and stays whole until a drop or the limit', () => {
    const performance = started()
    const before = performance.damage
    expect(performance.stage).toBe('intact')
    for (let i = 0; i < 4; i++) { run(performance, 0.05, { values: { kick: 1 } }); run(performance, 0.3) }
    expect(performance.damage).toBeGreaterThan(before + 0.15)
    expect(performance.reveal).toBeGreaterThan(before)
    expect(performance.stage).toBe('intact')
    run(performance, 0.1, { values: { drop: 1 } })
    expect(performance.stage).toBe('breaking')
    expect(performance.breaks).toBe(1)

    const worn = started({ 'crack-speed': 3 })
    run(worn, 12, { values: { 'crack-speed': 3 } })
    expect(worn.breaks).toBeGreaterThan(0)
  })

  it('floats, closes again after the float length and repeats', () => {
    const values = { 'float-bars': 2, 'reassembly-beats': 4 }
    const performance = broken(values)
    run(performance, 4.5, { values })
    expect(performance.stage).toBe('floating')
    expect(performance.screens).toBeGreaterThan(0.5)
    run(performance, 2.1, { values })
    expect(performance.stage).toBe('closing')
    run(performance, 2.2, { values })
    expect(performance.stage).toBe('intact')
    expect(performance.damage).toBeLessThan(0.2)
    // A fresh pane stands for at least two beats before a drop can take it.
    run(performance, 1.5, { values })
    run(performance, 0.1, { values: { ...values, drop: 1 } })
    expect(performance.breaks).toBe(2)
  })

  it('freezes on pause, waits without a source, and obeys the glass hold', () => {
    const performance = broken()
    run(performance, 1.5)
    run(performance, 0.1, { paused: true, playing: false })
    const held = [performance.stage, performance.stageBeats, performance.time, performance.damage]
    run(performance, 3, { paused: true, playing: false })
    expect([performance.stage, performance.stageBeats, performance.time, performance.damage]).toEqual(held)

    const idle = new ShardsPerformance()
    run(idle, 30, { playing: false, present: false })
    expect([idle.stage, idle.damage, idle.time]).toEqual(['intact', 0, 0])
    run(idle, 4, { playing: false, present: false, values: { glass: 'shattered' } })
    expect(idle.stage).toBe('floating')
    expect(idle.time).toBeGreaterThan(0)

    const whole = started({ glass: 'intact' })
    run(whole, 0.1, { values: { glass: 'intact', drop: 1 } })
    run(whole, 40, { values: { glass: 'intact' } })
    expect(whole.stage).toBe('intact')
    expect(whole.damage).toBeCloseTo(0.8, 5)
  })

  it('swaps puzzle pieces and mini screens in Glitch Swap, on the beat', () => {
    const values = { 'media-fill': 'glitch', 'glitch-rate': 2 }
    const performance = broken(values)
    run(performance, 4, { values })
    const before = performance.glitchStep
    run(performance, 2, { values })
    expect(performance.glitchStep).toBeGreaterThan(before)
    const big = [SH_SCREEN_AREA * 2, 0.2] as const
    expect(shardShowsScreen('glitch', big[0], big[1], 1, 0)).not.toBe(shardShowsScreen('glitch', big[0], big[1], 1, 1))
    expect(shardShowsScreen('glitch', SH_SCREEN_AREA / 2, 0.2, 1, 1)).toBe(0)
    expect(shardShowsScreen('puzzle', ...big, 1, 1)).toBe(0)
    expect(shardShowsScreen('screens', ...big, 0, 0)).toBe(1)
    expect([shardShowsScreen('both', ...big, 0, 0), shardShowsScreen('both', ...big, 1, 0)]).toEqual([0, 1])
  })

  it('gives each formation its own arrangement, and follows the pattern controls', () => {
    const shapes = SHARDS_PATTERNS.filter(p => p.value !== 'burst').map(({ value }) => window_.shards.slice(0, 60).map(shard => {
      const pose = shardsFormation(emptyShardPose(), value as 'orbit', shard, 3)
      for (const n of Object.values(pose)) expect(Number.isFinite(n)).toBe(true)
      return `${pose.x.toFixed(1)},${pose.y.toFixed(1)},${pose.z.toFixed(1)}`
    }).join('|'))
    expect(new Set(shapes).size).toBe(7)
    const performance = broken({ pattern: 'orbit' })
    run(performance, 4, { values: { pattern: 'orbit' } })
    expect(performance.pattern).toBe('orbit')
    run(performance, 0.1, { values: { pattern: 'gallery' }, revision: 1 })
    expect(performance.pattern).toBe('gallery')
    expect(performance.morph).toBeLessThan(1)
  })
})

describe('SHARDS scene', () => {
  const feed = (id: string, width = 1920, height = 1080) => ({ source: { id }, texture: {}, width, height }) as unknown as ShardsFeed
  const uniforms = (scene: ShardsScene, i: number) => (scene.meshes[i]!.material.uniforms.uShard!.value as THREE.Vector4)

  it('keeps the whole pane in place, flies apart, fills screens from several feeds and closes exactly', () => {
    const parent = new THREE.Group()
    const scene = new ShardsScene({ THREE } as never, parent, window_)
    const values: Record<string, unknown> = { 'media-fill': 'screens', 'float-bars': 2, 'reassembly-beats': 2 }
    const performance = started(values)
    const feeds = [feed('a'), feed('b'), feed('c', 1000, 1000)]
    scene.apply(performance, [0, 0, 11.9], feeds)
    expect(scene.meshes).toHaveLength(130)
    expect(scene.backdrop.visible).toBe(false)
    for (const { shard, mesh } of scene.meshes) expect(Math.hypot(mesh.position.x - shard.x, mesh.position.y - shard.y)).toBeLessThan(0.2)

    run(performance, 0.1, { values: { ...values, drop: 1 } })
    run(performance, 4.5, { values })
    scene.apply(performance, [0, 0, 11.9], feeds)
    expect(scene.backdrop.visible).toBe(true)
    const moved = scene.meshes.filter(({ shard, mesh }) => mesh.position.distanceTo(new THREE.Vector3(shard.x, shard.y, 0)) > 1)
    expect(moved.length).toBeGreaterThan(100)
    const screens = scene.meshes.map((_, i) => uniforms(scene, i)).filter(u => u.x === 1)
    expect(screens.length).toBeGreaterThan(SH_FEATURED)
    expect(new Set(screens.map(u => u.y))).toEqual(new Set([0, 1, 2]))

    run(performance, 4, { values })
    expect(performance.stage).toBe('intact')
    scene.apply(performance, [0, 0, 11.9], feeds)
    for (const { shard, mesh } of scene.meshes) expect(Math.hypot(mesh.position.x - shard.x, mesh.position.y - shard.y)).toBeLessThan(0.2)

    // The pool never replaces the chosen media behind the glass; without one, each closed window takes the next pool picture.
    const behind = () => new Set(scene.meshes.map((_, i) => uniforms(scene, i).y))
    scene.apply(performance, [0, 0, 11.9], feeds, true)
    expect(behind()).toEqual(new Set([0]))
    scene.apply(performance, [0, 0, 11.9], feeds, false)
    expect(behind()).toEqual(new Set([performance.cycle % 3]))
    expect(performance.cycle).toBe(1)

    // A travelling camera never sees the whole pane edge-on.
    for (const azimuth of [0, 1.2, Math.PI / 2, 2.6, Math.PI, -2]) {
      scene.apply(performance, [Math.sin(azimuth) * 14, 0, Math.cos(azimuth) * 14], feeds)
      const relative = Math.atan2(Math.sin(azimuth - scene.yaw), Math.cos(azimuth - scene.yaw))
      expect(Math.abs(relative)).toBeLessThanOrEqual(0.701)
    }
    expect(scene.triangles()).toBeLessThan(120000)
    scene.dispose(); scene.dispose()
    expect(parent.children).toHaveLength(0)
  })
})
