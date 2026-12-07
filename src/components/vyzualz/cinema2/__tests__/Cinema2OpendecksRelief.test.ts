import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CINEMA2_ASSET_RECORDS } from '../assets/Cinema2AssetManifest.generated'
import { CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS } from '../presets/Cinema2FirstPartyPresetCatalog'
import { CINEMA2_OPENDECKS_ASSET_ID, CINEMA2_OPENDECKS_PARTS, CINEMA2_OPENDECKS_PRESET_MANIFEST as manifest } from '../presets/Cinema2OpendecksReliefPreset'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { cinema2NativePresetRegistry } from '../presets/Cinema2PresetRegistry'
import type { Cinema2ModuleFrameReadContext, Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import {
  CINEMA2_OPENDECKS_MODULE_TYPE_ID, CINEMA2_OPENDECKS_TEXT_WINDOW, OPENDECKS_TEXT_IN_BEATS, OPENDECKS_TEXT_MIN_LEAD_BEATS, OpendecksBeatPosition, OpendecksTextSequencer,
  buildOpendecksLetters, cinema2OpendecksModuleDefinition, normalizeOpendecksText, opendecksLetterHeight,
} from '../modules/Cinema2OpendecksTextModule'
import { Cinema2OpendecksController } from '../modules/Cinema2OpendecksTextModule'
import { loadCinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'
// @ts-expect-error The generator is plain ESM shared with the asset pipeline.
import { OPTIONS, buildReliefLayers, buildLightField, buildUsb, contoursOf, nestContours, usbBounds, usbWindow } from '../../../../../scripts/cinema2-assets/generate-opendecks.mjs'

interface Glb { nodes: { name: string; mesh: number }[]; meshes: { primitives: { attributes: Record<string, number> }[] }[]; accessors: { count: number }[] }
function readGlb(path: string): Glb {
  const buffer = readFileSync(path)
  const length = buffer.readUInt32LE(12)
  return JSON.parse(buffer.subarray(20, 20 + length).toString('utf8')) as Glb
}
const glbNodeNames = (path: string) => readGlb(path).nodes.map(node => node.name)

describe('OPENDECKS (first pass)', () => {
  it('is a registered keeper preset named OPENDECKS that passes authoring and native compilation', () => {
    expect(manifest.metadata.name).toBe('OPENDECKS')
    expect(cinema2NativePresetRegistry.get(manifest.id)).toBeTruthy()
    expect(CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS.find(declaration => declaration.manifest.id === manifest.id)?.role).toBe('keeper')
    expect(validateCinema2PresetAuthoringConventions({ role: 'keeper', manifest }).diagnostics).toEqual([])
    const compilation = compileCinema2NativePreset(manifest, { availableCapabilities: ['render.webgl2', 'render.depth', 'scene.3d', 'camera.world', 'lighting', 'music.downbeat', 'music.rhythm-events', 'music.drop'] })
    expect(compilation.diagnostics.filter(item => item.severity === 'error')).toEqual([])
    expect(compilation.ok).toBe(true)
  })

  it('rests almost black and is lit selectively by the music: Auto Performance, BPM Sync, a dim resting key light and beat/drop/build rules', () => {
    const parameters = manifest.parameters ?? []
    expect(parameters.filter(parameter => ['Auto Performance', 'BPM Sync'].includes(parameter.label ?? '')).map(parameter => parameter.designParentGroup)).toEqual(['master-controls', 'master-controls'])
    expect(manifest.choreography?.tempoSyncParameter).toEqual({ $ref: 'opendecks-bpm-sync' })
    expect(manifest.environment?.backgroundColor?.slice(0, 3).every(channel => channel <= .01)).toBe(true)
    const key = manifest.lighting?.lights?.find(light => light.id === 'opendecks-key') ?? { intensity: 99 }
    expect(key.intensity).toBeLessThan(.5)
    const rules = (manifest.choreography?.rules ?? []).map(rule => String(rule.id))
    for (const expected of ['opendecks-key-downbeat-hit', 'opendecks-key-drop-drop-hit', 'opendecks-pop-kick', 'opendecks-pop-drop']) expect(rules, expected).toContain(expected)
    expect(rules.some(id => id.startsWith('opendecks-key-build'))).toBe(true)
  })

  it('puts the USB outline and its letters in the choreography: segment roles, the Auto Performance pattern and a beat-driven pop', () => {
    const module = manifest.modules![0]!
    expect(module.config?.segments).toMatchObject({ usb: 'feed', text: 'core' })
    expect(module.parameterBindings).toMatchObject({ segmentAuto: { $ref: 'opendecks-auto-performance' }, segmentSync: { $ref: 'opendecks-bpm-sync' }, segmentReactivity: { $ref: 'opendecks-reactivity' } })
    const popTargets = (manifest.choreography?.rules ?? []).flatMap(rule => rule.actions).filter(action => (action.target as { property?: string }).property === 'letterPop')
    expect(popTargets.length).toBeGreaterThanOrEqual(3)
  })

  it('ships one generated model whose part names match the preset config', () => {
    expect(manifest.modules?.[0]?.config?.instances).toEqual([{ asset: CINEMA2_OPENDECKS_ASSET_ID, node: 'opendecks-model' }])
    const asset = CINEMA2_ASSET_RECORDS.find(record => record.id === CINEMA2_OPENDECKS_ASSET_ID)!
    expect(asset.kind).toBe('model')
    expect(asset.license).toBe('generated-in-house')
    expect(glbNodeNames('public/cinema2/models/opendecks.glb').sort()).toEqual([...CINEMA2_OPENDECKS_PARTS].sort())
  })
})

describe('OPENDECKS lit background', () => {
  it('lights the dots and rings with the shared segment lighting, from a pattern the Inspector can change', () => {
    const config = manifest.modules?.[0]?.config as { segments?: Record<string, string>; parts?: string[] }
    expect(config.segments).toEqual({ dots: 'field', rings: 'field', usb: 'feed', text: 'core' })
    for (const part of Object.keys(config.segments ?? {})) expect(config.parts).toContain(part)
    const bindings = manifest.modules?.[0]?.parameterBindings as Record<string, { $ref: string }>
    for (const name of ['segmentPattern', 'segmentStrength', 'segmentColor']) expect(manifest.parameters?.some(parameter => parameter.id === bindings[name]?.$ref), name).toBe(true)
    expect(manifest.parameters?.find(parameter => parameter.id === 'opendecks-pattern')?.options?.length).toBe(6)
  })

  it('ships the dots and rings with a _SEGMENT and _GLOW_PHASE value on every vertex', () => {
    const glb = readGlb('public/cinema2/models/opendecks.glb')
    for (const name of ['dots', 'rings']) {
      const attributes = glb.meshes[glb.nodes.find(node => node.name === name)!.mesh]!.primitives[0]!.attributes
      expect(Object.keys(attributes), name).toEqual(expect.arrayContaining(['POSITION', '_SEGMENT', '_GLOW_PHASE']))
      const count = glb.accessors[attributes.POSITION!]!.count
      expect(glb.accessors[attributes._SEGMENT!]!.count, name).toBe(count)
      expect(glb.accessors[attributes._GLOW_PHASE!]!.count, name).toBe(count)
    }
  })
})

describe('OPENDECKS relief generator', () => {
  it('reads every colour layer of the master SVG, with the outline as one shape and only closed contours', () => {
    const { parts, stats, size } = buildReliefLayers(OPTIONS)
    expect(parts.map((part: { name: string }) => part.name)).toEqual(['outline', 'sunburst', 'open', 'decks', 'cable', 'bulldog'])
    expect(stats.outline.shapes).toBe(1)
    expect(stats.outline.contours).toBeGreaterThan(stats.outline.shapes)
    expect(size[0] / size[1]).toBeCloseTo(1752 / 897, 3)
    for (const part of parts as { positions: Float32Array }[]) expect(part.positions.every(Number.isFinite)).toBe(true)
  })

  it('stacks layers: the outline is lowest, the lettering and plug rise above it, and the bulldog line art sits just proud of the black slab', () => {
    const { heights } = OPTIONS
    expect(heights.outline).toBeLessThan(heights.sunburst)
    expect(heights.sunburst).toBeLessThan(heights.open)
    expect(heights.open).toBeLessThan(heights.cable)
    expect(heights.bulldog).toBeGreaterThan(heights.outline)
    expect(heights.bulldog - heights.outline).toBeLessThan(0.2)
  })

  it('nests contours by even-odd fill: a square with a square hole is one shape with one hole', () => {
    const square = (min: number, max: number) => [[min, min], [max, min], [max, max], [min, max]]
    const shapes = nestContours([square(0, 10), square(3, 7), square(4, 6)])
    expect(shapes).toHaveLength(2)
    expect(shapes[0].holes).toHaveLength(1)
    expect(contoursOf('M 0 0 L 4 0 L 4 4 Z M 1 1 C 2 0 3 0 3 1 L 3 3 Z')).toHaveLength(2)
  })
})

const frame = (over: Partial<Cinema2ModuleFrameReadContext> = {}): Cinema2ModuleFrameReadContext => ({
  frameId: 1, timestampMs: 0, deltaTimeSec: 1 / 60, elapsedTimeSec: 0, viewport: { width: 1920, height: 1080, pixelRatio: 1 } as never, contextGeneration: 1,
  audio: null, director: null, transport: { sourcePresent: false, playing: false, analysisActive: false, paused: false, animationActive: true, trackId: null, timeSec: 0, textTransitions: true }, ...over,
})
const typed = (text: string) => ({ text, font: 'anton' as const })

describe('OPENDECKS typed text: the left window input', () => {
  it('declares Text and Font as Source inputs, bound to the module, and uses its own module type', () => {
    const text = manifest.parameters?.find(parameter => parameter.id === 'opendecks-text')
    expect(text?.metadata).toEqual({ sourceInput: 'text' })
    expect(text?.type).toBe('string')
    expect(text?.modulatable).toBe(false)
    expect(manifest.parameters?.find(parameter => parameter.id === 'opendecks-font')?.metadata).toEqual({ sourceInput: 'font' })
    const module = manifest.modules![0]!
    expect(module.typeId).toBe(CINEMA2_OPENDECKS_MODULE_TYPE_ID)
    expect(module.parameterBindings).toMatchObject({ text: { $ref: 'opendecks-text' }, font: { $ref: 'opendecks-font' } })
    expect(cinema2OpendecksModuleDefinition.typeId).toBe(CINEMA2_OPENDECKS_MODULE_TYPE_ID)
  })

  it('clamps typed text to 24 characters and strips control characters', () => {
    expect(normalizeOpendecksText('  DVYDRM \n')).toBe('DVYDRM')
    expect(Array.from(normalizeOpendecksText('x'.repeat(80)))).toHaveLength(24)
    expect(normalizeOpendecksText(undefined)).toBe('DVYDRM')
  })
})

describe('OPENDECKS typed text changes on the beat', () => {
  it('shows the first text at once, and every text at once while Animate Text Changes is off', () => {
    const sequencer = new OpendecksTextSequencer()
    expect(sequencer.update(typed('DVYDRM'), 0.3, true)).toMatchObject({ text: 'DVYDRM', phase: 'idle', progress: 1 })
    expect(sequencer.update(typed('NEW'), 0.4, false)).toMatchObject({ text: 'NEW', phase: 'idle' })
  })

  it('never swaps the letters before a beat: the old text retracts, then changes over exactly when the next beat arrives', () => {
    const sequencer = new OpendecksTextSequencer()
    sequencer.update(typed('DVYDRM'), 4.1, true)
    const first = sequencer.update(typed('NEW'), 4.3, true)
    // Typed 0.3 beats into beat 4: the change lands on beat 5 and the old text is still on stage.
    expect(first).toMatchObject({ text: 'DVYDRM', phase: 'out', swapBeat: 5, progress: 0 })
    const middle = sequencer.update(typed('NEW'), 4.65, true)
    expect(middle).toMatchObject({ text: 'DVYDRM', phase: 'out' })
    expect(middle.progress).toBeGreaterThan(0.4)
    expect(sequencer.update(typed('NEW'), 4.999, true).text).toBe('DVYDRM')
    const landed = sequencer.update(typed('NEW'), 5.02, true)
    expect(landed).toMatchObject({ text: 'NEW', phase: 'in' })
    expect(landed.progress).toBeLessThan(0.1)
    expect(sequencer.update(typed('NEW'), 5 + OPENDECKS_TEXT_IN_BEATS + 0.01, true)).toMatchObject({ text: 'NEW', phase: 'idle' })
  })

  it('waits for the following beat when a change is typed too close to one to retract in time', () => {
    const sequencer = new OpendecksTextSequencer()
    sequencer.update(typed('A'), 8, true)
    const view = sequencer.update(typed('B'), 8.9, true)
    expect(view.swapBeat).toBe(10)
    expect(view.swapBeat! - 8.9).toBeGreaterThanOrEqual(OPENDECKS_TEXT_MIN_LEAD_BEATS)
  })

  it('changes over to the latest text when typing continues during the retraction, and retracts again if typed while rising', () => {
    const sequencer = new OpendecksTextSequencer()
    sequencer.update(typed('A'), 1, true)
    sequencer.update(typed('AB'), 1.2, true)
    expect(sequencer.update(typed('ABC'), 1.5, true).text).toBe('A')
    expect(sequencer.update(typed('ABC'), 2.05, true)).toMatchObject({ text: 'ABC', phase: 'in' })
    const again = sequencer.update(typed('ABCD'), 2.3, true)
    expect(again).toMatchObject({ text: 'ABC', phase: 'out', swapBeat: 3 })
  })

  it('treats a font change like a text change', () => {
    const sequencer = new OpendecksTextSequencer()
    sequencer.update(typed('DVYDRM'), 0.1, true)
    expect(sequencer.update({ text: 'DVYDRM', font: 'stageless' }, 0.2, true)).toMatchObject({ font: 'anton', phase: 'out' })
  })

  it('raises letters one after another from the plug end, flat at the swap and standing when idle', () => {
    expect(opendecksLetterHeight({ phase: 'idle', progress: 1 }, 0, 6)).toBe(1)
    expect(opendecksLetterHeight({ phase: 'out', progress: 1 }, 5, 6)).toBe(0)
    expect(opendecksLetterHeight({ phase: 'in', progress: 0 }, 0, 6)).toBe(0)
    expect(opendecksLetterHeight({ phase: 'in', progress: 0.5 }, 0, 6)).toBeGreaterThan(opendecksLetterHeight({ phase: 'in', progress: 0.5 }, 5, 6))
  })

  it('counts beats at the 120 BPM reference with no music, and keeps counting while playback is paused', () => {
    const position = new OpendecksBeatPosition()
    let beat = 0
    for (let i = 0; i < 60; i++) beat = position.update(frame({ frameId: i, timestampMs: i * 1000 / 60, elapsedTimeSec: i / 60 }), true)
    expect(beat).toBeGreaterThan(1.5)
    const paused = frame({ transport: { sourcePresent: true, playing: false, analysisActive: false, paused: true, animationActive: false, trackId: 't', timeSec: 3, textTransitions: true } })
    const before = position.update(paused, true)
    let after = before
    // A stopped transport reports a zero frame delta; only the wall clock (timestampMs) moves.
    for (let i = 0; i < 30; i++) after = position.update({ ...paused, frameId: 100 + i, deltaTimeSec: 0, elapsedTimeSec: 1, timestampMs: 1000 + (i * 1000) / 60 }, true)
    expect(after - before).toBeGreaterThan(0.9)
  })
})

describe('OPENDECKS USB outline and typed letters', () => {
  it('keeps the preset constants equal to the generator, so the letters fit the outline it ships', () => {
    const window = usbWindow(OPTIONS), bounds = usbBounds(OPTIONS)
    expect(CINEMA2_OPENDECKS_TEXT_WINDOW.centre[0]).toBeCloseTo(window.centre[0], 6)
    expect(CINEMA2_OPENDECKS_TEXT_WINDOW.centre[1]).toBeCloseTo(window.centre[1], 6)
    expect(CINEMA2_OPENDECKS_TEXT_WINDOW.width).toBeCloseTo(window.width, 6)
    expect(CINEMA2_OPENDECKS_TEXT_WINDOW.height).toBeCloseTo(window.height, 6)
    expect(CINEMA2_OPENDECKS_TEXT_WINDOW.depth).toBe(OPTIONS.usb.height)
    expect(CINEMA2_OPENDECKS_TEXT_WINDOW.phaseSpan).toEqual([bounds.x0, bounds.x1])
  })

  it('builds the USB with segment-lighting attributes on every vertex, below the DECKS lettering', () => {
    const usb = buildUsb(OPTIONS)
    const count = usb.positions.length / 3
    expect(usb.segment.length).toBe(count * 4)
    expect(usb.phase.length).toBe(count)
    expect(usb.phase.every((value: number) => value >= 0 && value <= 1)).toBe(true)
    expect(new Set(usb.segment.filter((_: number, index: number) => index % 4 === 1)).size).toBeGreaterThan(8)
    // Below the DECKS lettering (the cable's hook hangs lower, off to the left, so the logo's own bounding box is not the measure).
    const decks = buildReliefLayers(OPTIONS).parts.find((part: { name: string }) => part.name === 'decks') as { positions: Float32Array }
    let logoBottom = Infinity
    for (let v = 0; v < decks.positions.length / 3; v++) logoBottom = Math.min(logoBottom, decks.positions[v * 3 + 1]!)
    let top = -Infinity
    for (let v = 0; v < count; v++) top = Math.max(top, usb.positions[v * 3 + 1])
    expect(top).toBeLessThan(logoBottom)
    // The lit field is not cut away behind the stick: dots and arcs continue under and around it.
    const behind = usbBounds(OPTIONS)
    for (const name of ['dots', 'rings']) {
      const part = (buildLightField(OPTIONS) as { name: string; positions: Float32Array }[]).find(item => item.name === name)!
      let inside = 0
      for (let v = 0; v < part.positions.length / 3; v++) { const x = part.positions[v * 3]!, y = part.positions[v * 3 + 1]!; if (x > behind.x0 && x < behind.x1 && y > behind.y0 && y < behind.y1) inside++ }
      expect(inside, name).toBeGreaterThan(0)
    }
  })

  it('ships the usb and a stand-in text part with the lighting attributes', () => {
    const glb = readGlb('public/cinema2/models/opendecks.glb')
    for (const name of ['usb', 'text']) {
      const attributes = glb.meshes[glb.nodes.find(node => node.name === name)!.mesh]!.primitives[0]!.attributes
      expect(Object.keys(attributes), name).toEqual(expect.arrayContaining(['POSITION', '_SEGMENT', '_GLOW_PHASE']))
    }
  })

  it('fits the typed letters inside the USB window, one lit segment group per letter, and builds nothing for blank text', async () => {
    const library = await loadCinema2ThreeLibrary()
    const w = CINEMA2_OPENDECKS_TEXT_WINDOW
    for (const text of ['DVYDRM', 'A', 'THE QUICK BROWN FOX JUMPS', 'gypsy']) {
      const letters = buildOpendecksLetters(library, typed(text.slice(0, 24)))
      const p = letters.geometry.getAttribute('position')
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, maxZ = -Infinity
      for (let v = 0; v < p.count; v++) { minX = Math.min(minX, p.getX(v)); maxX = Math.max(maxX, p.getX(v)); minY = Math.min(minY, p.getY(v)); maxY = Math.max(maxY, p.getY(v)); maxZ = Math.max(maxZ, p.getZ(v)) }
      expect(minX, text).toBeGreaterThanOrEqual(w.centre[0] - w.width / 2 - 1e-3)
      expect(maxX, text).toBeLessThanOrEqual(w.centre[0] + w.width / 2 + 1e-3)
      expect(minY, text).toBeGreaterThanOrEqual(w.centre[1] - w.height / 2 - 1e-3)
      expect(maxY, text).toBeLessThanOrEqual(w.centre[1] + w.height / 2 + 1e-3)
      expect(maxZ).toBeCloseTo(w.depth, 4)
      expect(letters.geometry.getAttribute('_segment').count).toBe(p.count)
      expect(letters.geometry.getAttribute('_glow_phase').count).toBe(p.count)
    }
    expect(buildOpendecksLetters(library, typed('DVYDRM')).count).toBe(6)
    expect(buildOpendecksLetters(library, typed('')).count).toBe(0)
    expect(buildOpendecksLetters(library, typed('   ')).count).toBe(0)
  })

  it('swaps the stand-in mesh for the letters on the beat, through the real controller', async () => {
    const library = await loadCinema2ThreeLibrary()
    const { THREE } = library
    const root = new THREE.Group()
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial()); mesh.name = 'text'
    root.add(mesh)
    const controller = new Cinema2OpendecksController(library)
    let text = 'DVYDRM'
    const update = (i: number) => {
      const context = { frame: frame({ frameId: i, timestampMs: i * 1000 / 60, elapsedTimeSec: i / 60 }), parameters: { get: (name: string) => name === 'text' ? text : name === 'font' ? 'anton' : undefined } } as unknown as Cinema2ModuleUpdateContext
      controller.update(context)
    }
    controller.attach(root)
    update(0)
    expect(controller.inspect()).toMatchObject({ text: 'DVYDRM', textPhase: 'idle', letterCount: 6 })
    expect(mesh.geometry.getAttribute('position').count).toBeGreaterThan(100)
    text = 'NEW'
    update(1)
    const typedAt = controller.inspect()
    expect(typedAt).toMatchObject({ text: 'DVYDRM', textPhase: 'out', letterCount: 6 })
    // 120 BPM reference: a beat is 30 frames. Still the old text one frame before the swap beat, the new one right after.
    const swapFrame = Math.round(typedAt.swapBeat! * 30)
    for (let i = 2; i < swapFrame; i++) update(i)
    expect(controller.inspect().text).toBe('DVYDRM')
    update(swapFrame); update(swapFrame + 1)
    expect(controller.inspect()).toMatchObject({ text: 'NEW', textPhase: 'in', letterCount: 3 })
    controller.dispose()
  })

  it('stands the USB outline and the letters forward when the choreography raises letterPop, and settles back', async () => {
    const library = await loadCinema2ThreeLibrary()
    const { THREE } = library
    const root = new THREE.Group()
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial()); mesh.name = 'text'
    const usb = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial()); usb.name = 'usb'; usb.scale.set(1, 1, 2)
    root.add(mesh, usb)
    const controller = new Cinema2OpendecksController(library)
    let pop = 0
    const update = (i: number) => controller.update({ frame: frame({ frameId: i, timestampMs: i * 1000 / 60, elapsedTimeSec: i / 60 }), parameters: { get: (name: string) => name === 'text' ? 'DVYDRM' : name === 'font' ? 'anton' : name === 'letterPop' ? pop : undefined } } as unknown as Cinema2ModuleUpdateContext)
    const topZ = () => { const position = mesh.geometry.getAttribute('position'); let max = 0; for (let i = 0; i < position.count; i++) max = Math.max(max, position.getZ(i)); return max }
    controller.attach(root)
    update(0)
    const rest = topZ()
    pop = 1; update(1)
    expect(topZ()).toBeGreaterThan(rest * 1.5)
    expect(usb.scale.z).toBeGreaterThan(2 * 1.5)
    expect(controller.inspect().pop).toBe(1)
    pop = 0; update(2)
    expect(topZ()).toBeCloseTo(rest, 5)
    expect(usb.scale.z).toBeCloseTo(2, 5)
    controller.dispose()
  })
})
