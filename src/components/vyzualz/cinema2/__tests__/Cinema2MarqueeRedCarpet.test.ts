import { describe, expect, it } from 'vitest'
import { Cinema2MarqueeFlashBank } from '../modules/marquee/Cinema2MarqueePhotography'
import { CINEMA2_MARQUEE_ZERO_IMPULSES, CINEMA2_MARQUEE_ZERO_SIGNALS, evaluateCinema2MarqueeCrowdFlash, type Cinema2MarqueePerformanceFrame, type Cinema2MarqueeFixtureAddress } from '../modules/marquee/Cinema2MarqueeDomain'
import { MARQUEE_LOOK } from '../modules/marquee/Cinema2MarqueeLook'
import { CINEMA2_MARQUEE_PRESET_MANIFEST as manifest, CINEMA2_MARQUEE_PARAMETER_IDS as P } from '../presets/Cinema2MarqueePreset'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { Cinema2FinalValueResolver } from '../parameters/Cinema2TargetRuntime'
import { Cinema2SpatialRuntime } from '../spatial/Cinema2SpatialRuntime'
import { Cinema2CameraRuntime } from '../spatial/Cinema2CameraRuntime'

const addresses: Cinema2MarqueeFixtureAddress[] = Array.from({ length: 73 }, (_, i) => ({ kind: 'crowd-flash', progress: i / 72, row: (i * 37 % 73) / 73, side: i < 36 ? -1 : 1, depth: i % 36 / 35, seed: (i + 1) / 74 }))
const performance: Cinema2MarqueePerformanceFrame = { pattern: 'premiere-burst', beats: 4, patternBeats: 4, signals: { ...CINEMA2_MARQUEE_ZERO_SIGNALS, overall: .8, bass: .7, mid: .7, high: .6, build: .7 }, impulses: CINEMA2_MARQUEE_ZERO_IMPULSES }
const cue = { epoch: 1, serial: 1, timeSec: 0, active: true, events: { ...CINEMA2_MARQUEE_ZERO_IMPULSES, drop: 1 } }

describe('MARQUEE red carpet photography', () => {
  it('stages a deterministic, bounded drop burst and releases without retriggering old events', () => {
    expect(MARQUEE_LOOK.fixturePeak['crowd-flash']).toBe(45)
    const bank = new Cinema2MarqueeFlashBank(addresses)
    expect(Math.max(...bank.update(cue, performance, false))).toBeGreaterThan(.8)
    const active = bank.update({ ...cue, timeSec: .075 }, performance, false).filter(v => v > 0).length
    expect(active).toBeGreaterThanOrEqual(10)
    expect(active).toBeLessThanOrEqual(32)
    expect(bank.update({ ...cue, timeSec: .4 }, performance, false).every(v => v === 0)).toBe(true)
    expect(bank.update({ ...cue, serial: 2, timeSec: .5, active: false }, performance, false).every(v => v === 0)).toBe(true)
  })
  it('honors the reduced flash cap, reset and pause', () => {
    const bank = new Cinema2MarqueeFlashBank(addresses)
    expect(Math.max(...bank.update(cue, performance, true))).toBeLessThanOrEqual(.18)
    expect(bank.update({ ...cue, timeSec: .06 }, performance, true).filter(v => v > 0).length).toBeLessThanOrEqual(8)
    expect(bank.update({ ...cue, epoch: 2, serial: 0, events: CINEMA2_MARQUEE_ZERO_IMPULSES }, performance, true).every(v => v === 0)).toBe(true)
  })
  it('targets the bank the shared camera is looking toward in Sidelight', () => {
    const shot = { ...performance, pattern: 'sidelight' as const, impulses: { ...CINEMA2_MARQUEE_ZERO_IMPULSES, snare: 1 }, viewer: { z: 15, lookX: -3 } }
    const left = addresses.slice(0, 36).reduce((sum, address) => sum + evaluateCinema2MarqueeCrowdFlash(address, shot, 3), 0)
    const right = addresses.slice(36).reduce((sum, address) => sum + evaluateCinema2MarqueeCrowdFlash(address, shot, 3), 0)
    expect(left).toBeGreaterThan(right * 2)
  })
})

describe('MARQUEE shared pedestrian camera', () => {
  it('compiles, keeps continuous route progress, respects bounds and freezes during pause and zero motion', () => {
    const compiled = compileCinema2NativePreset(manifest)
    if (!compiled.ok) throw new Error(JSON.stringify(compiled.diagnostics))
    const state = new Cinema2ParameterState(compiled.plan.parameters)
    const resolver = new Cinema2FinalValueResolver(compiled.plan.targets, { resolveBaseValue: target => target.parameterId == null ? target.authoredBaseValue : state.getValue(target.parameterId) })
    const spatial = new Cinema2SpatialRuntime(compiled.plan.scene, compiled.plan.targets.targets, resolver)
    const camera = new Cinema2CameraRuntime(compiled.plan, state, resolver, spatial)
    let time = 0
    const tick = (paused = false) => {
      time += .033
      return camera.update({ frameId: Math.round(time * 1000), timestampMs: time * 1000, elapsedTimeSec: time, deltaTimeSec: .033, viewport: { width: 1600, height: 900, dpr: 1 }, contextGeneration: 1, audio: null, director: null, transport: { sourcePresent: true, playing: !paused, paused, animationActive: !paused, analysisActive: false, trackId: 'red-carpet-test', timeSec: time, bpm: 120, bpmSync: false } })
    }
    let previous = tick(), minZ = previous.position[2], maxZ = previous.position[2]
    for (let i = 0; i < 1800; i++) {
      const current = tick()
      expect(current.position.every(Number.isFinite)).toBe(true)
      expect(Math.hypot(...current.position.map((v, j) => v - previous.position[j]!))).toBeLessThan(.2)
      expect(current.target[2]).toBeLessThan(2)
      expect(current.position[0]).toBeGreaterThanOrEqual(-.65)
      expect(current.position[0]).toBeLessThanOrEqual(.65)
      minZ = Math.min(minZ, current.position[2]); maxZ = Math.max(maxZ, current.position[2]); previous = current
    }
    expect(minZ).toBeLessThan(11); expect(maxZ).toBeGreaterThan(18)
    const paused = tick(true)
    for (let i = 0; i < 10; i++) expect(tick(true).position).toEqual(paused.position)
    state.setPersistentValue(P.cameraMotion, 0)
    const held = tick()
    for (let i = 0; i < 10; i++) expect(tick().position).toEqual(held.position)
    camera.dispose()
  })
})
