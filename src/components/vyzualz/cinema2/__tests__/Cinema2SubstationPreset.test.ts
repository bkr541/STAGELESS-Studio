import { describe, expect, it } from 'vitest'
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { CINEMA2_SUBSTATION_PRESET_ID, CINEMA2_SUBSTATION_PRESET_MANIFEST as manifest } from '../presets/Cinema2SubstationPreset'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS } from '../presets/Cinema2FirstPartyPresetCatalog'
import { cinema2NativeModuleRegistry } from '../modules/Cinema2ModuleRegistry'
import { CINEMA2_SUBSTATION_MODULE_TYPE_ID } from '../modules/Cinema2SubstationNativeModule'
import {
  SUBSTATION_DEFAULT_CONTROLS, SUBSTATION_NO_EVENTS, SUBSTATION_PATTERN_IDS, SUBSTATION_SILENT_SIGNALS, SubstationChoreography,
  type SubstationEvents, type SubstationPattern, type SubstationStepInput,
} from '../modules/substation/SubstationChoreography'
import { buildSubstationNetwork, substationNetwork, substationPath, substationPointAt, substationTerminals } from '../modules/substation/SubstationNetwork'
import { SubstationScene } from '../modules/substation/SubstationScene'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'
import { resolvePresetScope, EMPTY_PRESET_CATALOG } from '../../../../features/presetCatalog/presetScope'

const parameter = (key: string) => manifest.parameters!.find(p => p.id === `substation-${key}`)!
const net = substationNetwork()
const busy = { energy: 0.7, bass: 0.6, mid: 0.5, high: 0.4, vocal: 0, transient: 0.3, build: 0, kickAvailable: true }

/** Runs a deterministic fixture: `beats` beats at `fps` frames per beat; events fire on the listed beats. */
function run(pattern: SubstationPattern, options: { beats?: number; events?: (beat: number) => Partial<SubstationEvents>; signals?: Partial<SubstationStepInput['signals']>; controls?: Partial<SubstationStepInput['controls']>; seed?: number; active?: boolean } = {}) {
  const c = new SubstationChoreography(net, options.seed ?? 0.37), fps = 30, total = (options.beats ?? 8) * fps
  const frames: Float32Array[] = []
  for (let f = 0; f <= total; f++) {
    const beat = f / fps, whole = f % fps === 0 ? f / fps : -1
    const events = { ...SUBSTATION_NO_EVENTS, ...(whole >= 0 ? options.events?.(whole) ?? {} : {}) }
    frames.push(new Float32Array(c.step({ beat, dtSec: 0.5 / fps, pattern, active: options.active ?? true, events, signals: { ...busy, ...options.signals }, controls: { ...SUBSTATION_DEFAULT_CONTROLS, ...options.controls } })))
  }
  return { c, frames, last: frames[frames.length - 1]! }
}
const kicks = (beat: number) => ({ kick: true, beat: true, snare: beat % 2 === 1, bar: beat % 4 === 0, downbeat: beat % 4 === 0 })
const sum = (a: Float32Array) => a.reduce((s, v) => s + v, 0)

describe('SUBSTATION manifest and catalog', () => {
  it('compiles with the standard four groups, authored defaults and shared authority contracts', () => {
    expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest }).diagnostics).toEqual([])
    for (const value of [manifest, withCinema2AutoCoverage(manifest)]) { const result = compileCinema2NativePreset(value); expect(result.diagnostics).toEqual([]); expect(result.ok).toBe(true) }
    const visible = manifest.parameters!.filter(p => p.exposure === 'primary')
    expect(new Set(visible.map(p => p.designParentGroup))).toEqual(new Set(['master-controls', 'design', 'effects', 'palette']))
    expect(new Set(manifest.parameters!.map(p => p.id)).size).toBe(manifest.parameters!.length)
    expect(parameter('pattern').options!.map(o => o.value)).toEqual([...SUBSTATION_PATTERN_IDS])
    expect(parameter('trigger').options).toEqual(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS)
    expect(parameter('trigger').visibleWhen).toEqual([{ kind: 'parameter-equals', parameterId: 'substation-pattern-change', value: true }])
    expect(parameter('pattern-change')).toMatchObject({ defaultValue: false, metadata: { moodPolicy: 'patternChange', userEditSetParameters: { 'substation-auto-performance': false } } })
    expect(parameter('pattern').metadata).toMatchObject({ userEditSetParameters: { 'substation-auto-performance': false } })
    expect(Object.fromEntries(['auto-performance', 'master-intensity', 'bpm-sync', 'camera-movement', 'zoom-on-kick', 'route-density', 'pulse-width', 'drop-intensity', 'flicker', 'sector-activity', 'distribution-density'].map(k => [k, parameter(k).defaultValue])))
      .toEqual({ 'auto-performance': true, 'master-intensity': 1, 'bpm-sync': true, 'camera-movement': 0.5, 'zoom-on-kick': true, 'route-density': 0.55, 'pulse-width': 0.45, 'drop-intensity': 1, flicker: 0.15, 'sector-activity': 0.65, 'distribution-density': 0.55 })
    for (const p of manifest.parameters!.filter(p => p.type === 'float' && p.designParentGroup === 'effects')) expect([p.min, p.max]).toEqual([0, 1])
    expect(manifest.parameters!.filter(p => p.designParentGroup === 'palette').map(p => p.id)).toEqual(['substation-energy-color'])
    expect((parameter('energy-color').defaultValue as number[]).slice(0, 3).map(v => Math.round(v * 255))).toEqual([0x65, 0xdd, 0xf6])
    expect(manifest.render?.passes).toHaveLength(5)
    expect(manifest.mediaSlots ?? []).toEqual([])
  })
  it('registers the native module and a discoverable first-party entry that is public under SYSTEM with no holdings', () => {
    expect(cinema2NativeModuleRegistry.get(CINEMA2_SUBSTATION_MODULE_TYPE_ID, 1)).not.toBeNull()
    const entries = CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS.filter(entry => entry.manifest.id === CINEMA2_SUBSTATION_PRESET_ID)
    expect(entries).toHaveLength(1)
    expect(entries[0]!.role).toBe('reference')
    expect(entries[0]!.discoverable).not.toBe(false)
    expect(resolvePresetScope(EMPTY_PRESET_CATALOG, 'cinema2', CINEMA2_SUBSTATION_PRESET_ID)).toBe('system')
  })
})

describe('SUBSTATION network', () => {
  it('is deterministic, fully connected, and has a symmetric central transformer with seven terminals', () => {
    expect(JSON.stringify(buildSubstationNetwork())).toBe(JSON.stringify(net))
    expect(net.sectors).toHaveLength(5)
    expect(net.sectors[2]!.x).toBe(0)
    expect(net.sectors[2]!.height).toBe(Math.max(...net.sectors.map(s => s.height)))
    for (const i of [0, 1]) {
      expect(net.sectors[i]!.x).toBe(-net.sectors[4 - i]!.x)
      expect(net.sectors[i]!.height).toBe(net.sectors[4 - i]!.height)
      expect(net.sectors[i]!.z).toBe(net.sectors[4 - i]!.z)
    }
    const terminals = substationTerminals(net.sectors)
    expect(terminals).toHaveLength(7)
    expect(terminals[3]!.x).toBe(0)
    expect(terminals.every(t => t.top > t.base)).toBe(true)
    for (const id of ['substation-floor-route-ring-outer', 'substation-floor-route-ring-inner', 'substation-bus-ring']) {
      const arcs = net.edges.filter(e => e.id.startsWith(`${id}-arc-`))
      expect(arcs).toHaveLength(8)
      expect(arcs.every(e => e.points.length === 9)).toBe(true)
      expect(arcs[7]!.to).toBe(arcs[0]!.from)
    }
    for (const row of net.distance) expect([...row].every(Number.isFinite)).toBe(true)
    expect(net.edges.every(e => e.length > 0)).toBe(true)
  })
  it('connects every tower by floor and by busbar, with at least two depth-crossing branches and alternate routes', () => {
    const floorMask = new Uint8Array(net.edges.length), busMask = new Uint8Array(net.edges.length)
    net.edges.forEach(e => { if (e.kind === 'floor') floorMask[e.index] = 1; if (e.kind === 'bus' || e.kind === 'riser') busMask[e.index] = 1 })
    for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) if (a !== b) {
      expect(substationPath(net, net.sectorNodes[a]!.intake, net.sectorNodes[b]!.intake, floorMask).length).toBeGreaterThan(0)
      expect(substationPath(net, net.sectorNodes[a]!.terminal, net.sectorNodes[b]!.terminal, busMask).length).toBeGreaterThan(0)
    }
    const cross = net.edges.filter(e => e.kind === 'floor' && e.id.includes('cross'))
    expect(cross).toHaveLength(2)
    for (const e of cross) expect(Math.abs(e.points[0]![2] - e.points[e.points.length - 1]![2])).toBeGreaterThan(6)
    // Removing the main busbar between towers 1 and 3 still leaves an overhead route through the rear rail.
    const withoutMain = new Uint8Array(busMask); net.edges.forEach(e => { if (e.id.startsWith('substation-bus-main')) withoutMain[e.index] = 0 })
    expect(substationPath(net, net.sectorNodes[0]!.terminal, net.sectorNodes[2]!.terminal, withoutMain).length).toBeGreaterThan(0)
    // All floor routes, including ring circuits, stay on the floor plane.
    expect(net.edges.filter(e => e.kind === 'floor').every(e => e.points.every(p => p[1] === 0))).toBe(true)
  })
  it('places every LED on physical hardware with stable names and full sector coverage', () => {
    const ids = net.segments.map(s => s.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(net.segments.length).toBeGreaterThan(400)
    for (const kind of ['floor', 'bus', 'row', 'side', 'junction', 'vent', 'wall'] as const) expect(net.segments.some(s => s.kind === kind)).toBe(true)
    for (const s of net.sectors) {
      expect(net.segments.filter(seg => seg.kind === 'row' && seg.sector === s.index)).toHaveLength(s.rows * s.columns)
      expect(ids.some(id => id.startsWith(`substation-sector-led-${s.index + 1}-`))).toBe(true)
    }
    // Segments on an edge sit on that edge's polyline (floor windows at floor level, busbar windows just below the bar).
    for (const seg of net.segments.filter(s => s.kind === 'floor' || s.kind === 'bus')) {
      const edge = net.edges[seg.edge]!, on = substationPointAt(edge.points, seg.along).position
      expect(Math.hypot(on[0] - seg.position[0], on[2] - seg.position[2])).toBeLessThan(0.2)
      expect(seg.along).toBeGreaterThanOrEqual(0); expect(seg.along).toBeLessThanOrEqual(edge.length)
    }
    // Rows climb their tower edge in height order.
    for (const s of net.sectors) {
      const rows = net.segments.filter(seg => seg.kind === 'row' && seg.sector === s.index && seg.lateral === -1)
      expect(rows.map(r => r.along)).toEqual([...rows.map(r => r.along)].sort((a, b) => a - b))
    }
    expect(net.edges.map(e => e.id).filter(id => id.startsWith('substation-bus') || id.startsWith('substation-floor-route')).length).toBeGreaterThan(20)
    expect(net.junctions.every(j => j.id.startsWith('substation-junction-'))).toBe(true)
  })
})

describe('SUBSTATION choreography', () => {
  it('produces six materially different spatial programs, each deterministic and bounded', () => {
    const signatures = new Map<string, Float32Array>()
    for (const pattern of SUBSTATION_PATTERN_IDS) {
      const a = run(pattern, { events: kicks }), b = run(pattern, { events: kicks })
      expect(a.last).toEqual(b.last)
      expect([...a.last].every(v => Number.isFinite(v) && v >= 0 && v <= 3)).toBe(true)
      signatures.set(pattern, a.last)
    }
    const list = [...signatures.values()]
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      let diff = 0; for (let k = 0; k < list[i]!.length; k++) diff += Math.abs(list[i]![k]! - list[j]![k]!)
      expect(diff / list[i]!.length).toBeGreaterThan(0.01)
    }
  })
  it('hands a relay through the physical route: nearer segments light before farther ones, never a distant jump', () => {
    const c = new SubstationChoreography(net, 0.37)
    const step = (beat: number, events: Partial<SubstationEvents> = {}) => c.step({ beat, dtSec: 1 / 60, pattern: 'sector-relay', active: true, events: { ...SUBSTATION_NO_EVENTS, ...events }, signals: busy, controls: { ...SUBSTATION_DEFAULT_CONTROLS, routeDensity: 0, flicker: 0 } })
    step(0); step(0.01, { kick: true })
    const firstLit = new Map<number, number>()
    for (let f = 1; f <= 240; f++) {
      const beat = 0.01 + f / 60, glow = step(beat)
      net.segments.forEach(s => { if (s.kind === 'floor' && glow[s.index]! > 0.5 && !firstLit.has(s.index)) firstLit.set(s.index, beat) })
    }
    expect(firstLit.size).toBeGreaterThan(3)
    // Along one edge, lighting order follows physical order (either direction), without gaps.
    const byEdge = new Map<number, { along: number; t: number }[]>()
    for (const [i, t] of firstLit) { const s = net.segments[i]!; byEdge.set(s.edge, [...(byEdge.get(s.edge) ?? []), { along: s.along, t }]) }
    for (const list of byEdge.values()) if (list.length > 2) {
      const sorted = list.sort((a, b) => a.along - b.along).map(x => x.t)
      const ascending = sorted.every((t, i) => i === 0 || t >= sorted[i - 1]! - 1e-6), descending = sorted.every((t, i) => i === 0 || t <= sorted[i - 1]! + 1e-6)
      expect(ascending || descending).toBe(true)
    }
  })
  it('stages a multi-branch drop: separate feeds, then tower climbs and overhead transfer, then a broad release that decays', () => {
    const baseline = run('sector-relay', { beats: 12, events: b => (b === 2 ? { drop: true } : {}), controls: { flicker: 0 } })
    const lit = (f: Float32Array, kind: string) => net.segments.filter(s => s.kind === kind && f[s.index]! > 0.6).length
    const at = (beat: number) => baseline.frames[Math.round(beat * 30)]!
    expect(lit(at(2.5), 'floor')).toBeGreaterThan(lit(at(1.9), 'floor'))
    expect(lit(at(4), 'bus')).toBeGreaterThan(lit(at(2.2), 'bus'))
    const release = sum(at(6.5)), late = sum(at(12))
    expect(release).toBeGreaterThan(late)
    // Different drops lead from different sectors.
    const leads = new Set<number>()
    const c = new SubstationChoreography(net, 0.37)
    for (let d = 0; d < 3; d++) { c.step({ beat: d * 20, dtSec: 0.02, pattern: 'power-surge', active: true, events: { ...SUBSTATION_NO_EVENTS, drop: true }, signals: busy, controls: SUBSTATION_DEFAULT_CONTROLS }); leads.add(c.inspect().dropLead) }
    expect(leads.size).toBe(3)
    // Drop Intensity 0: a drop adds nothing.
    const none = run('sector-relay', { beats: 8, events: b => (b === 2 ? { drop: true } : {}), controls: { dropIntensity: 0, flicker: 0 } })
    const quietRun = run('sector-relay', { beats: 8, controls: { flicker: 0 } })
    expect(none.last).toEqual(quietRun.last)
  })
  it('every control visibly changes the output', () => {
    const reference = run('power-surge', { events: kicks, controls: { flicker: 0 } }).last
    const changed = (controls: Partial<SubstationStepInput['controls']>) => { const out = run('power-surge', { events: kicks, controls: { flicker: 0, ...controls } }).last; let d = 0; for (let i = 0; i < out.length; i++) d += Math.abs(out[i]! - reference[i]!); return d }
    for (const control of [{ master: 0.3 }, { routeDensity: 1 }, { pulseWidth: 1 }, { sectorActivity: 0 }, { distributionDensity: 0 }, { flicker: 1 }]) expect(changed(control)).toBeGreaterThan(0.5)
    expect(changed({ dropIntensity: 0 })).toBe(0)
  })
  it('holds a steady service pose at zero intensity, with no track, and keeps dark areas at high energy', () => {
    const maxDiff = (a: Float32Array, b: Float32Array) => a.reduce((m, v, i) => Math.max(m, Math.abs(v - b[i]!)), 0)
    const zero = run('power-surge', { events: kicks, controls: { master: 0 } })
    expect(maxDiff(zero.frames[1]!, zero.last)).toBe(0)
    expect(zero.last.some(v => v > 0.3)).toBe(true) // the utility strips keep the room readable
    const idle = run('grid-sweep', { active: false, signals: SUBSTATION_SILENT_SIGNALS, events: kicks })
    expect(maxDiff(idle.frames[200]!, idle.last)).toBeLessThan(1e-3) // the sector levels settle into the resting pose
    const peak = run('power-surge', { events: b => ({ ...kicks(b), drop: b === 1 }), signals: { energy: 1, build: 1 } })
    const dark = net.segments.filter(s => s.kind !== 'wall' && peak.frames[150]![s.index]! < 0.15).length
    expect(dark / net.segments.length).toBeGreaterThan(0.15)
  })
  it('quiet and vocal passages light fewer sectors than driving ones; a build connects more', () => {
    const sectorsLit = (r: ReturnType<typeof run>) => r.c.inspect().sectorLevel.filter(v => v > 0.5).length
    const quiet = run('sector-relay', { beats: 12, signals: { energy: 0.1, vocal: 0.8 } })
    const driving = run('sector-relay', { beats: 12, signals: { energy: 0.8 }, controls: { sectorActivity: 0.65 } })
    const build = run('sector-relay', { beats: 12, signals: { energy: 0.8, build: 1 }, controls: { sectorActivity: 0.25 } })
    const thin = run('sector-relay', { beats: 12, signals: { energy: 0.8, build: 0 }, controls: { sectorActivity: 0.25 } })
    expect(sectorsLit(quiet)).toBeLessThanOrEqual(2)
    expect(sectorsLit(driving)).toBeGreaterThan(sectorsLit(quiet))
    expect(sectorsLit(build)).toBeGreaterThan(sectorsLit(thin))
  })
  it('resets to the same resting state, bounds concurrent waves, and blends pattern changes', () => {
    const c = new SubstationChoreography(net, 0.37), fresh = new SubstationChoreography(net, 0.37)
    for (let f = 0; f < 600; f++) c.step({ beat: f / 30, dtSec: 1 / 60, pattern: 'power-surge', active: true, events: { ...SUBSTATION_NO_EVENTS, kick: true, snare: true, drop: f % 90 === 0 }, signals: busy, controls: { ...SUBSTATION_DEFAULT_CONTROLS, distributionDensity: 1 } })
    expect(c.inspect().waves).toBeLessThanOrEqual(16)
    expect(c.inspect().pending).toBeLessThanOrEqual(12)
    c.reset()
    const input = { beat: 0, dtSec: 0.02, pattern: 'sector-relay' as const, active: true, events: SUBSTATION_NO_EVENTS, signals: busy, controls: SUBSTATION_DEFAULT_CONTROLS }
    expect(c.step(input)).toEqual(fresh.step(input))
    // A pattern change crossfades: the first frame after the switch stays close to the previous frame.
    const before = new Float32Array(c.step({ ...input, beat: 1, pattern: 'load-balance' }))
    const after = c.step({ ...input, beat: 1.01, dtSec: 1 / 120, pattern: 'grid-sweep' })
    let jump = 0; for (let i = 0; i < after.length; i++) jump = Math.max(jump, Math.abs(after[i]! - before[i]!))
    expect(jump).toBeLessThan(0.2)
  })
  it('uses the beat as the primary route when the track gives no kick events, and never fires routes while inactive', () => {
    const withoutKicks = run('sector-relay', { signals: { kickAvailable: false }, events: b => ({ beat: true, bar: b % 4 === 0 }), controls: { flicker: 0 } })
    const nothing = run('sector-relay', { signals: { kickAvailable: false }, controls: { flicker: 0 } })
    expect(sum(withoutKicks.last)).not.toBeCloseTo(sum(nothing.last), 1)
    const paused = run('power-surge', { active: false, events: kicks })
    expect(paused.c.inspect().waves).toBe(0)
  })
})

describe('SUBSTATION scene', () => {
  it('builds named towers, busbars, floor routes and one instanced LED per segment, then releases everything', () => {
    const parent = new T.Scene(), scene = new SubstationScene({ THREE: T } as Cinema2ThreeLibrary, mergeGeometries, parent)
    const names = new Set<string>(); parent.traverse(o => names.add(o.name))
    for (const s of net.sectors) expect(names.has(s.id)).toBe(true)
    for (const name of ['substation-bus', 'substation-floor-routes', 'substation-foundation', 'substation-insulators', 'substation-conduits', 'substation-overhead-ring', 'substation-arc-core', 'substation-arc-halo', 'substation-room', 'substation-led-segments']) expect(names.has(name)).toBe(true)
    const leds = parent.getObjectByName('substation-led-segments') as T.InstancedMesh
    expect(leds.count).toBe(net.segments.length)
    expect((leds.geometry.getAttribute('aGlow') as T.InstancedBufferAttribute).count).toBe(net.segments.length)
    let meshes = 0; parent.traverse(o => { if ((o as T.Mesh).isMesh) meshes++ })
    expect(meshes).toBeLessThan(80) // merged static geometry: a handful of draw calls per group
    let triangles = 0; parent.traverse(o => { const m = o as T.Mesh; if (m.isMesh && !(m as T.InstancedMesh).isInstancedMesh) triangles += (m.geometry.index ? m.geometry.index.count : m.geometry.getAttribute('position').count) / 3 })
    expect(triangles).toBeLessThan(400_000)
    const glow = new Float32Array(net.segments.length).fill(0.5)
    scene.apply({ glow, sectorLight: new Float32Array(5).fill(0.4), energyColor: [0.4, 0.87, 0.96, 1] as never, master: 1, pattern: 'sector-relay', energy: 0.5, drop: 0 }, 'high')
    expect((leds.geometry.getAttribute('aGlow').array as Float32Array)[3]).toBeCloseTo(0.5)
    const arcs = parent.getObjectByName('substation-arc-core') as T.InstancedMesh
    expect(arcs.visible).toBe(false)
    const arcLook = { glow, sectorLight: new Float32Array(5).fill(0.9), energyColor: [0.4, 0.87, 0.96, 1] as never, master: 1, pattern: 'sector-relay' as const, energy: 0.8, drop: 0, active: true, beat: 2, high: 0.9, transient: 0.9 }
    scene.apply(arcLook, 'high')
    expect(arcs.visible).toBe(true)
    const first = Array.from(arcs.instanceMatrix.array)
    expect(first.every(Number.isFinite)).toBe(true)
    scene.apply(arcLook, 'high')
    expect(Array.from(arcs.instanceMatrix.array)).toEqual(first)
    scene.apply({ ...arcLook, master: 0 }, 'high')
    expect(arcs.visible).toBe(false)
    scene.dispose()
    expect(parent.children).toHaveLength(0)
  })
})
