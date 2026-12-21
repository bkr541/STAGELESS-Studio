import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { CINEMA2_POP_PRESET_MANIFEST as manifest } from '../presets/Cinema2PopPreset'
import { validMusicalAuthoring } from '../choreography/musical/MusicalChoreography'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import {
  POP_LOOKS, POP_LOOK_OPTIONS, POP_PATTERNS, popEase, popGlyphs, popLayout, popOutline, popWords, type PopShape,
} from '../modules/pop/PopDomain'
import { PopPerformance, POP_IDLE_STEP_SEC } from '../modules/pop/PopPerformance'
import { PopScene, popLayerPoints, popLetterLayout } from '../modules/pop/PopScene'
import { POP_MUSICAL_AUTHORING } from '../modules/pop/PopMusicalAuthoring'

interface Options { time: number; values?: Record<string, unknown>; playing?: boolean; paused?: boolean; present?: boolean; kick?: string; revision?: number }
function context({ time, values = {}, playing = true, paused = false, present = true, kick, revision = 0 }: Options): Cinema2ModuleUpdateContext {
  return {
    frame: {
      frameId: 1, timestampMs: time * 1000, elapsedTimeSec: time, deltaTimeSec: 0.1, contextGeneration: 1, viewport: { width: 1600, height: 900, dpr: 1 },
      audio: { upstream: { sourceId: 'file', trackId: 'track', timeSec: time }, discontinuity: { generation: 0 }, rhythm: { kick: kick ? { id: kick, strength: 1 } : null, snare: null, beat: null, downbeat: null, fixedClocks: { 4: { boundary: null } }, barIndex: { available: false }, beatIndex: { available: false } } } as never,
      director: null,
      transport: { sourcePresent: present, playing: playing && !paused, paused, analysisActive: true, animationActive: playing && !paused, timeSec: time, trackId: 'track' },
    },
    parameters: { get: (name: string) => values[name] as never, getEditRevision: () => revision, getAuthored: () => undefined, resolve: () => null },
    targets: {} as never,
  }
}
const run = (performance: PopPerformance, from: number, to: number, options: Omit<Options, 'time'> = {}) => {
  for (let time = from; time <= to + 1e-6; time += 0.1) performance.update(context({ time, ...options }))
}
const fresh = () => new PopPerformance(() => 0.5)

describe('POP! manifest', () => {
  const byLabel = (label: string) => manifest.parameters!.find(p => p.label === label)!
  it('compiles cleanly, authored and with Auto coverage, with the shared control contract', () => {
    expect(compileCinema2NativePreset(manifest).diagnostics).toEqual([])
    expect(compileCinema2NativePreset(withCinema2AutoCoverage(manifest)).diagnostics).toEqual([])
    expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest }).diagnostics).toEqual([])
    expect(byLabel('Pattern').options).toHaveLength(6)
    expect(byLabel('Pattern Change').defaultValue).toBe(false)
    expect(byLabel('Trigger').options).toEqual(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS)
    expect(byLabel('Trigger').visibleWhen).toEqual([{ kind: 'parameter-equals', parameterId: 'pop-pattern-change', value: true }])
    expect(byLabel('BPM Sync').defaultValue).toBe(true)
    expect(manifest.parameters!.filter(p => p.designParentGroup === 'palette' && p.type === 'color')).toHaveLength(5)
    expect(manifest.parameters!.some(p => /motion safety/i.test(p.label ?? ''))).toBe(false)
    expect(validMusicalAuthoring(POP_MUSICAL_AUTHORING)).toBe(true)
  })
  it('takes up to five words through the shared Source input', () => {
    expect(byLabel('Word Count').metadata).toMatchObject({ sourceInput: 'line-count' })
    expect(byLabel('Word Count').options).toHaveLength(5)
    for (let n = 1; n <= 5; n++) expect(byLabel(`Word ${n}`)).toMatchObject({ type: 'string', metadata: { sourceInput: 'line' } })
  })
})

describe('POP! words and looks', () => {
  it('counts words across the fields, capitalises them and drops what cannot be drawn', () => {
    expect(popWords(['oh my', 'gosh!', '', 'café', 'six seven'])).toEqual(['OH', 'MY', 'GOSH!', 'CAFE', 'SIX'])
    expect(popWords(['x'.repeat(30)])[0]).toHaveLength(14)
    expect(popWords([undefined, '   ', '🔥'])).toEqual(['?'])
  })
  it('offers fourteen distinct looks plus Mix', () => {
    expect(POP_LOOKS).toHaveLength(14)
    expect(new Set(POP_LOOKS.map(look => look.id)).size).toBe(14)
    expect(new Set(POP_LOOKS.map(look => `${look.background}${look.face}${look.layers.map(l => l.shape + l.color).join()}`)).size).toBe(14)
    expect(POP_LOOK_OPTIONS).toHaveLength(15)
  })
  it('has every capital, digit and mark in both fonts', () => {
    for (const font of ['bangers', 'lucky'] as const) for (let code = 33; code < 127; code++) {
      const character = String.fromCharCode(code)
      if (!/[a-z]/.test(character)) expect(popGlyphs(font)[character]!.commands.length, `${font} ${character}`).toBeGreaterThan(0)
    }
  })
  it('keeps even the longest word to the width of its sticker', () => {
    for (const look of POP_LOOKS) for (const word of ['I', 'LOL', 'WWWWWWWWWWWWWW']) {
      for (const letter of popLetterLayout(word, look)) {
        expect(Math.abs(letter.x)).toBeLessThan(2.2)
        expect(letter.size).toBeLessThanOrEqual(1.55)
      }
    }
  })
  it('draws finite, closed burst outlines of every shape', () => {
    const shapes: PopShape[] = ['spiky', 'curved', 'zigzag', 'cloud', 'bubble', 'bolt', 'splat', 'heart', 'scallop', 'jagged', 'disc']
    for (const shape of shapes) {
      const points = popOutline(shape, 12, 0.6, 3)
      expect(points.length, shape).toBeGreaterThan(5)
      expect(points.flat().every(Number.isFinite), shape).toBe(true)
      expect(popLayerPoints({ shape, size: [1, 1], points: 12, inner: 0.6, color: '#fff' }, 1, 3)).toEqual(popLayerPoints({ shape, size: [1, 1], points: 12, inner: 0.6, color: '#fff' }, 1, 3))
    }
  })
})

describe('POP! patterns', () => {
  it('gives six different stagings that stay inside the frame for one to five words', () => {
    const shapes = new Set<string>()
    for (const { value } of POP_PATTERNS) {
      for (let count = 1; count <= 5; count++) for (let step = 0; step < 7; step++) {
        for (const s of popLayout({ pattern: value, count, step, age: 1, time: 3 })) {
          expect(s.word).toBeLessThan(count)
          expect(s.turn).toBeGreaterThanOrEqual(0)
          // Half the visible width and height at the sticker's depth, seen by the front camera.
          const half = Math.tan(20 * Math.PI / 180) * (16 - s.z)
          if (value !== 'rush') { expect(Math.abs(s.x), value).toBeLessThan(half * 16 / 9); expect(Math.abs(s.y), value).toBeLessThan(half) }
        }
      }
      shapes.add(JSON.stringify(popLayout({ pattern: value, count: 5, step: 3, age: 1, time: 3 }).map(s => [s.x.toFixed(2), s.y.toFixed(2), s.scale.toFixed(2)])))
      expect(popLayout({ pattern: value, count: 0, step: 3, age: 1, time: 3 })).toEqual([])
    }
    expect(shapes.size).toBe(6)
    expect(popEase(0)).toBe(0)
    expect(popEase(1)).toBe(1)
  })
})

describe('POP! performance', () => {
  const words = (p: PopPerformance) => p.stickers.map(s => s.text)
  it('takes turns slowly with nothing playing and pops on the beat grid while playing', () => {
    const idle = fresh()
    run(idle, 0, 0.5, { playing: false, present: false })
    expect(words(idle)).toEqual(['POP!'])
    run(idle, 0.6, POP_IDLE_STEP_SEC + 0.6, { playing: false, present: false })
    expect(words(idle)[0]).toBe('BANG!')
    expect(idle.engage).toBe(0)
    const live = fresh()
    run(live, 0, 4.05, { values: { 'pop-timing': 'beat2' } })
    expect(live.inspect().step).toBe(4)
    expect(live.engage).toBeGreaterThan(0.9)
  })
  it('follows kicks in Kick timing and holds perfectly still on pause', () => {
    const performance = fresh(), values = { 'pop-timing': 'kick' }
    run(performance, 0, 0.5, { values, kick: 'k0' })
    const before = performance.inspect().step
    performance.update(context({ time: 0.6, values, kick: 'k1' }))
    expect(performance.inspect().step).toBe(before + 1)
    performance.update(context({ time: 0.6, values, paused: true }))
    const held = JSON.stringify(performance.stickers)
    for (let i = 0; i < 5; i++) performance.update(context({ time: 0.6, values, paused: true }))
    expect(JSON.stringify(performance.stickers)).toBe(held)
  })
  it('shows an edited word at once and honours Word Count', () => {
    const performance = fresh()
    const values: Record<string, unknown> = { 'line-mode': 'three', 'line-1': 'ONE', 'line-2': 'TWO', 'line-3': 'THREE', 'line-4': 'HIDDEN' }
    performance.update(context({ time: 0, values }))
    expect(performance.words).toEqual(['ONE', 'TWO', 'THREE'])
    performance.update(context({ time: 0.1, values: { ...values, 'line-3': 'NEW' } }))
    expect(words(performance)[0]).toBe('NEW')
    // Once the previous pop has left the page, only the one counted word remains.
    for (const time of [0.2, 0.3, 0.4, 0.5]) performance.update(context({ time, values: { ...values, 'line-mode': 'one' } }))
    expect(words(performance)).toEqual(['ONE'])
  })
  it('mixes looks from pop to pop and keeps a chosen look', () => {
    const mixed = fresh(), seen = new Set<string>()
    for (let time = 0; time < 30; time += 0.1) { mixed.update(context({ time, values: { 'pop-timing': 'beat', look: 'mix' } })); seen.add(mixed.inspect().looks[0]!) }
    expect(seen.size).toBe(14)
    const fixed = fresh()
    run(fixed, 0, 3, { values: { look: 'kaboom', pattern: 'wall' } })
    expect(new Set(fixed.inspect().looks)).toEqual(new Set(['kaboom']))
  })
  it('throws the layers apart and pops a new word on a drop', () => {
    const performance = fresh()
    run(performance, 0, 1)
    const step = performance.inspect().step
    performance.update(context({ time: 1.1, values: { drop: 1 } }))
    expect(performance.inspect().step).toBe(step + 1)
    expect(performance.explode).toBeGreaterThan(0.5)
    run(performance, 1.2, 4)
    expect(performance.explode).toBeLessThan(0.05)
  })
  it('advances patterns only when Pattern Change is on and a new trigger event arrives', () => {
    const performance = fresh()
    const values = { pattern: 'wall', trigger: 'kick', 'pattern-change': false }
    run(performance, 0, 1, { values, kick: 'k0' })
    performance.update(context({ time: 1.1, values, kick: 'k1' }))
    expect(performance.pattern).toBe('wall')
    const on = { ...values, 'pattern-change': true }
    performance.update(context({ time: 1.2, values: on }))
    performance.update(context({ time: 1.3, values: on, kick: 'k2' }))
    expect(performance.pattern).not.toBe('wall')
    performance.update(context({ time: 1.4, values: { ...on, pattern: 'orbit' }, revision: 1 }))
    expect(performance.pattern).toBe('orbit')
  })
})

describe('POP! geometry', () => {
  it('builds all fourteen looks with finite geometry, recolours, dims and releases everything', () => {
    const parent = new THREE.Group()
    const scene = new PopScene({ THREE } as never, parent)
    for (const look of POP_LOOKS) {
      const performance = fresh()
      run(performance, 0, 0.6, { values: { look: look.id, pattern: 'wall' } })
      scene.apply(performance, 'high')
      expect(scene.stickerCount, look.id).toBe(5)
    }
    scene.root.traverse(node => {
      const mesh = node as THREE.Mesh
      if (mesh.isMesh) expect(Array.from(mesh.geometry.attributes.position!.array).every(Number.isFinite)).toBe(true)
    })
    // Burst fronts are painted in the look's true colour: only the side walls are shaded.
    const slab = scene.root.getObjectByName('pop-layer')!.children[0] as THREE.Mesh
    const normals = slab.geometry.attributes.normal!, colors = slab.geometry.attributes.color!
    for (let i = 0; i < normals.count; i++) if (normals.getZ(i) > 0.9) expect(colors.getX(i)).toBe(1)
    const performance = fresh()
    run(performance, 0, 0.6, { values: { look: 'big-laugh' } })
    scene.apply(performance, 'high')
    const ink = () => scene.backdropColor.getHexString()
    for (let i = 1; i <= 20; i++) { performance.time += 0.1; scene.apply(performance, 'high') }
    expect(ink()).toBe('4789a6')
    Object.assign(performance, { usePalette: true })
    performance.palette.bg = [1, 0, 0, 1]
    for (let i = 1; i <= 20; i++) { performance.time += 0.1; scene.apply(performance, 'high') }
    expect(ink()).toBe('ff0000')
    performance.intensity = 0
    for (let i = 1; i <= 20; i++) { performance.time += 0.1; scene.apply(performance, 'low') }
    expect(scene.backdropColor.r).toBeLessThan(0.06)
    scene.dispose(); scene.dispose()
    expect(parent.children).toHaveLength(0)
  })
})
