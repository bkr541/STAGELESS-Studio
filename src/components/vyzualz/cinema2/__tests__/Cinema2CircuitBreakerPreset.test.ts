import { describe, expect, it } from 'vitest'
import * as T from 'three'
import { CINEMA2_CIRCUIT_BREAKER_PRESET_ID, CINEMA2_CIRCUIT_BREAKER_PRESET_MANIFEST as manifest } from '../presets/Cinema2CircuitBreakerPreset'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS } from '../presets/Cinema2FirstPartyPresetCatalog'
import { cinema2NativeModuleRegistry } from '../modules/Cinema2ModuleRegistry'
import { CINEMA2_CIRCUIT_BREAKER_MODULE_TYPE_ID } from '../modules/Cinema2CircuitBreakerNativeModule'
import { circuitBoard } from '../modules/circuitBreaker/CircuitBreakerBoard'
import {
  CIRCUIT_DEFAULT_CONTROLS, CIRCUIT_LIGHT_STRIDE, CIRCUIT_NO_EVENTS, CIRCUIT_PATTERN_IDS, CIRCUIT_PROGRAMS, CIRCUIT_SILENT_SIGNALS,
  CircuitBreakerChoreography, type CircuitPattern, type CircuitStepInput,
} from '../modules/circuitBreaker/CircuitBreakerChoreography'
import { CircuitBreakerScene } from '../modules/circuitBreaker/CircuitBreakerScene'
import { CIRCUIT_HEIGHT } from '../modules/circuitBreaker/CircuitBreakerRelief'
import { CircuitBreakerPerformance } from '../modules/circuitBreaker/CircuitBreakerPerformance'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'

const board = circuitBoard()
const busy = { energy: 0.7, bass: 0.6, mid: 0.5, high: 0.4, vocal: 0, transient: 0.3, build: 0, kickAvailable: true }

/** `beats` beats at 30 frames per beat with a kick on every beat. */
function run(pattern: CircuitPattern, options: { beats?: number; controls?: Partial<CircuitStepInput['controls']>; active?: boolean; silent?: boolean; drop?: number } = {}) {
  const c = new CircuitBreakerChoreography(), frames: Float32Array[] = []
  for (let f = 0; f <= (options.beats ?? 4) * 30; f++) {
    const hit = f % 30 === 0
    frames.push(new Float32Array(c.step({
      beat: f / 30, dtSec: 1 / 60, pattern, active: options.active ?? true, silent: options.silent,
      events: { ...CIRCUIT_NO_EVENTS, kick: hit, beat: hit, drop: hit && f / 30 === options.drop },
      signals: options.active === false ? CIRCUIT_SILENT_SIGNALS : busy, controls: { ...CIRCUIT_DEFAULT_CONTROLS, flicker: 0, ...options.controls },
    })))
  }
  return { c, frames }
}
/** Total lit wire length, 0 when the board is dark. */
const lit = (light: Float32Array) => {
  let total = 0
  for (let p = 0; p < board.paths.length; p++) for (const at of [0, 3]) {
    const base = p * CIRCUIT_LIGHT_STRIDE + at
    total += Math.max(0, light[base + 1]! - light[base]!) * light[base + 2]!
  }
  return total
}
const total = (frames: Float32Array[]) => frames.reduce((s, f) => s + lit(f), 0)

describe('Circuit Breaker manifest', () => {
  it('compiles with the shared controls, palette, camera and Auto Performance tags', () => {
    expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest }).diagnostics).toEqual([])
    for (const value of [manifest, withCinema2AutoCoverage(manifest)]) { const result = compileCinema2NativePreset(value); expect(result.diagnostics).toEqual([]); expect(result.ok).toBe(true) }
    const parameter = (key: string) => manifest.parameters!.find(p => p.id === `circuit-breaker-${key}`)!
    expect(new Set(manifest.parameters!.filter(p => p.exposure === 'primary').map(p => p.designParentGroup))).toEqual(new Set(['master-controls', 'design', 'effects', 'palette']))
    expect(manifest.parameters!.filter(p => p.designParentGroup === 'palette' && p.type === 'color')).toHaveLength(4)
    expect(parameter('pattern').options!.map(o => o.value)).toEqual([...CIRCUIT_PATTERN_IDS])
    expect(parameter('trigger').options).toEqual(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS)
    expect(parameter('auto-performance').metadata).toMatchObject({ moodPolicy: 'autoPerformance' })
    expect(manifest.cameras![0]!.controls).toBeDefined()
    expect(cinema2NativeModuleRegistry.get(CINEMA2_CIRCUIT_BREAKER_MODULE_TYPE_ID, 1)).not.toBeNull()
    expect(CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS.filter(e => e.manifest.id === CINEMA2_CIRCUIT_BREAKER_PRESET_ID)).toHaveLength(1)
  })
})

describe('Circuit Breaker patterns', () => {
  it('only name real buses, and no program starts everything at the processor', () => {
    for (const [pattern, steps] of Object.entries(CIRCUIT_PROGRAMS)) {
      const origins = new Set<string>()
      let fromProcessor = 0, count = 0
      for (const leg of steps.flat()) {
        const bus = board.buses[board.busIndex[leg.bus]!]!
        expect(bus, `${pattern}: ${leg.bus}`).toBeDefined()
        const source = leg.dir === 1 ? bus.from : bus.to
        const point = leg.dir === 1 ? bus.points[0]! : bus.points[bus.points.length - 1]!
        origins.add(point.join(','))
        count++; if (source === 'cpu') fromProcessor++
      }
      expect(origins.size, pattern).toBeGreaterThanOrEqual(6)
      expect(fromProcessor / count, pattern).toBeLessThan(0.5)
    }
  })
  it('gives eight different pictures that fill and then drain', () => {
    const pictures = CIRCUIT_PATTERN_IDS.map(pattern => run(pattern, { beats: 1 }).frames[9]!)
    for (let i = 0; i < pictures.length; i++) for (let j = i + 1; j < pictures.length; j++) expect(pictures[i]).not.toEqual(pictures[j])
    const c = new CircuitBreakerChoreography()
    const at = (beat: number, kick = false) => lit(c.step({ beat, dtSec: 1 / 60, pattern: 'corner-surge', active: true, events: { ...CIRCUIT_NO_EVENTS, kick }, signals: busy, controls: { ...CIRCUIT_DEFAULT_CONTROLS, flicker: 0 } }))
    expect(at(0, true)).toBe(0)
    const early = at(0.1), full = at(0.45)
    expect(early).toBeGreaterThan(0); expect(full).toBeGreaterThan(early)
    expect(at(2.5)).toBe(0)
  })
  it('responds to every signal control, a drop, silence and no track', () => {
    const reference = total(run('cross-traffic').frames)
    expect(total(run('cross-traffic', { controls: { master: 0 } }).frames)).toBe(0)
    expect(total(run('cross-traffic', { controls: { density: 0 } }).frames)).toBeLessThan(reference)
    expect(total(run('cross-traffic', { controls: { length: 1 } }).frames)).toBeGreaterThan(reference)
    expect(total(run('cross-traffic', { controls: { speed: 1 } }).frames)).toBeLessThan(reference)
    expect(total(run('cross-traffic', { controls: { flicker: 1 } }).frames)).toBeLessThan(reference)
    expect(total(run('cross-traffic', { drop: 2 }).frames)).toBeGreaterThan(reference)
    expect(run('cross-traffic', { drop: 2, controls: { dropIntensity: 0 } }).frames).toEqual(run('cross-traffic').frames)
    expect(total(run('cross-traffic', { silent: true }).frames)).toBe(0)
    const idle = total(run('cross-traffic', { active: false }).frames)
    expect(idle).toBeGreaterThan(0); expect(idle).toBeLessThan(reference * 0.4)
  })
  it('is deterministic and clears on reset', () => {
    const a = run('short-circuit'), b = run('short-circuit')
    expect(a.frames).toEqual(b.frames)
    a.c.reset()
    expect(lit(a.c.light)).toBe(0)
  })
})

describe('Circuit Breaker module', () => {
  it('builds, applies a look and disposes without leaking nodes', () => {
    const parent = new T.Group()
    const scene = new CircuitBreakerScene({ THREE: T } as unknown as Cinema2ThreeLibrary, parent)
    scene.apply(new CircuitBreakerPerformance(() => 0.5).look, 'high')
    expect(scene.ready).toBe(true)
    scene.dispose()
    expect(parent.children).toHaveLength(0)
  })

  it('takes only SVG artwork, fits it on the processor die in place of the dot grid and gives the die back', () => {
    expect(manifest.mediaSlots).toEqual([{ id: 'circuit-breaker-chip-art', label: 'Chip Logo', accepts: ['svg'] }])
    expect(manifest.modules![0]!.media).toEqual({ chipArt: { $ref: 'circuit-breaker-chip-art' } })
    const parent = new T.Group()
    const scene = new CircuitBreakerScene({ THREE: T } as unknown as Cinema2ThreeLibrary, parent)
    const look = new CircuitBreakerPerformance(() => 0.5).look
    const logo = scene.root.getObjectByName('circuit-breaker-logo') as T.Mesh
    const dots = scene.root.getObjectByName('circuit-breaker-chips') as T.Mesh
    const uLogo = () => (dots.material as T.ShaderMaterial).uniforms.uLogo!.value
    const art = (width: number, height: number) => ({ width, height, texture: {} }) as unknown as Parameters<typeof scene.apply>[2]

    // A wide wordmark fills the die's width; a tall mark fills its height. Neither is stretched.
    scene.apply(look, 'high', art(800, 200))
    expect(scene.customLogo).toBe(true); expect(uLogo()).toBe(1)
    expect(logo.scale.x).toBeCloseTo(2.7 * 0.5 * 0.86, 5); expect(logo.scale.x / logo.scale.y).toBeCloseTo(4, 5)
    scene.apply(look, 'high', art(100, 400))
    expect(logo.scale.y).toBeCloseTo(2.9 * 0.72 * 0.86, 5); expect(logo.scale.x / logo.scale.y).toBeCloseTo(0.25, 5)
    scene.apply(look, 'high', null)
    expect(scene.customLogo).toBe(false); expect(uLogo()).toBe(0); expect(logo.visible).toBe(false)
    scene.dispose()
  })

  it('stands off the board: real raised geometry that writes depth, with the signals drawn above the wire channels', () => {
    const parent = new T.Group()
    const scene = new CircuitBreakerScene({ THREE: T } as unknown as Cinema2ThreeLibrary, parent)
    const mesh = (name: string) => scene.root.getObjectByName(`circuit-breaker-${name}`) as T.Mesh
    const heights = (name: string) => {
      const position = mesh(name).geometry.getAttribute('position')
      return Array.from({ length: position.count }, (_, i) => position.getZ(i))
    }
    const relief = heights('relief')
    expect(Math.min(...relief)).toBe(0)
    expect(Math.max(...relief)).toBeCloseTo(CIRCUIT_HEIGHT.cpu + CIRCUIT_HEIGHT.die, 5)
    expect((mesh('relief').material as T.ShaderMaterial).depthWrite).toBe(true)
    // One surface for board and chips: no separately coloured package or background meshes are left.
    expect(scene.root.children.map(child => child.name).every(name => name.startsWith('circuit-breaker-'))).toBe(true)
    expect(mesh('background')).toBeUndefined()
    expect(Math.min(...heights('traces'))).toBeGreaterThan(CIRCUIT_HEIGHT.wire)
    scene.dispose()
  })
})
