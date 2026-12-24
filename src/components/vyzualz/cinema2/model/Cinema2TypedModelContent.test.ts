import { CINEMA2_CRYSTAL_DUST_PRESET_MANIFEST } from '../presets/Cinema2CrystalDustPreset'
import { CINEMA2_GRAVITY_FIELD_PRESET_MANIFEST } from '../presets/Cinema2GravityFieldPreset'
import { CINEMA2_ION_FIELD_PRESET_MANIFEST } from '../presets/Cinema2IonFieldPreset'
import * as THREE from 'three'
import { bundledGlyphMetric, bundledGlyphShapes } from '../modules/typography/Cinema2BundledGlyphContours'
import { describe, expect, it, vi } from 'vitest'
import type { Cinema2JsonValue } from '../contracts/Cinema2NativePresetManifest'
import type { Cinema2ModuleFrameReadContext, Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'
import { cinema2UserModelPreviewParameterId, createCinema2UserModelPreset } from '../presets/Cinema2UserModelPresetFactory'
import { Cinema2UserModelPreviewEffects } from './Cinema2UserModelPreviewEffects'
import { prepareCinema2UserModel } from './Cinema2UserModelPreparation'
import {
  CINEMA2_TYPED_MODEL_TIMING, Cinema2TypedModelContent, buildCinema2TypedTextAsset, normalizeCinema2TypedLine, readCinema2TypedModelContent,
} from './Cinema2TypedModelContent'

const library = { THREE } as unknown as Cinema2ThreeLibrary
type Values = Record<string, Cinema2JsonValue>
const params = (values: Values) => ({ get: (name: string) => values[name] })
const frame = (ms: number, over: Partial<Cinema2ModuleFrameReadContext> = {}): Cinema2ModuleFrameReadContext => ({
  frameId: ms, timestampMs: ms, deltaTimeSec: 0, elapsedTimeSec: ms / 1000, viewport: { width: 1920, height: 1080, pixelRatio: 1 } as never, contextGeneration: 1, audio: null, director: null,
  transport: { sourcePresent: false, playing: false, analysisActive: false, paused: false, animationActive: false, trackId: null, timeSec: 0, textTransitions: true }, ...over,
})
const text = (line1: string, line2 = '', extra: Values = {}) => ({ contentType: 'text', text: line1, line2, font: 'anton', ...extra })
const model = (binding = 'default-model') => ({ contentType: 'model', userModel: binding, text: 'DVYDRM' })

describe('3D DUST typed content: what is on stage', () => {
  it('has typed text or a model, never both, and keeps the other as a saved setting', () => {
    expect(readCinema2TypedModelContent(params(model()))).toMatchObject({ kind: 'model', binding: 'default-model' })
    expect(readCinema2TypedModelContent(params({ ...model('user-model:abc:2'), text: 'KEEP ME' }))).toMatchObject({ kind: 'model', binding: 'user-model:abc:2' })
    expect(readCinema2TypedModelContent(params(text('HELLO')))).toMatchObject({ kind: 'text', lines: ['HELLO'], font: 'anton' })
    expect(readCinema2TypedModelContent(params({ userModel: 'user-model:abc:2' }))).toMatchObject({ kind: 'model' })
  })

  it('limits typed text to two lines of 24 characters, drops blank lines and strips control characters', () => {
    expect(readCinema2TypedModelContent(params(text('  ONE  ', 'TWO')))).toMatchObject({ lines: ['ONE', 'TWO'] })
    expect(readCinema2TypedModelContent(params(text('', 'ONLY SECOND')))).toMatchObject({ lines: ['ONLY SECOND'] })
    expect(Array.from(normalizeCinema2TypedLine('x'.repeat(90)))).toHaveLength(24)
    expect(normalizeCinema2TypedLine('A\nB\t')).toBe('A B')
    expect(readCinema2TypedModelContent(params(text('A', 'B', { font: 'stageless' })))).toMatchObject({ font: 'stageless' })
    expect(readCinema2TypedModelContent(params(text('A', 'B', { font: 'moka' })))).toMatchObject({ font: 'moka' })
    expect(readCinema2TypedModelContent(params(text('A', 'B', { font: 'comic-sans' })))).toMatchObject({ font: 'anton' })
    expect(readCinema2TypedModelContent(params(text('A', 'B'))).key).not.toBe(readCinema2TypedModelContent(params(text('A', 'C'))).key)
  })
})

describe('3D DUST typed text as a model', () => {
  it('builds a real 3D asset the model pipeline accepts, taller with two lines than with one', () => {
    const one = buildCinema2TypedTextAsset(library, ['DVYDRM'], 'anton')!, two = buildCinema2TypedTextAsset(library, ['DVYDRM', 'LIVE SET'], 'stageless')!
    expect(one.triangleCount).toBeGreaterThan(100)
    const size = (asset: typeof one) => new THREE.Box3().setFromObject(asset.scene).getSize(new THREE.Vector3())
    expect(size(two).y).toBeGreaterThan(size(one).y * 1.8)
    expect(size(one).z).toBeGreaterThan(0.2)
    // The same preparation every model goes through (surface sampling for the dust) accepts it.
    const prepared = prepareCinema2UserModel(library, one.scene)
    expect(prepared.triangleCount).toBe(one.triangleCount)
    expect(prepared.samplePositions.length).toBeGreaterThan(0)
    expect(buildCinema2TypedTextAsset(library, [], 'anton')).toBeNull()
    expect(buildCinema2TypedTextAsset(library, ['   '], 'anton')).toBeNull()
  })
})

describe('Moka letter outlines', () => {
  it('give every capital and digit a solid shape with its counters open, and draw lowercase as capitals', () => {
    const counters = (character: string) => bundledGlyphShapes(THREE, bundledGlyphMetric(character, 'moka').metric).reduce((sum, shape) => sum + shape.holes.length, 0)
    for (const character of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') {
      const { metric, fallback } = bundledGlyphMetric(character, 'moka')
      expect(fallback).toBe(false)
      expect(bundledGlyphShapes(THREE, metric).length).toBeGreaterThan(0)
    }
    expect(['O', 'D', 'P', 'A', 'B', '8', 'C', 'T'].map(counters)).toEqual([1, 1, 1, 1, 2, 2, 0, 0])
    expect(bundledGlyphMetric('a', 'moka').metric.commands).toEqual(bundledGlyphMetric('A', 'moka').metric.commands)
  })
})

describe('3D DUST typed content changes on the beat', () => {
  function stage() {
    const host = { selectModel: vi.fn(), showText: vi.fn() }
    return { host, content: new Cinema2TypedModelContent(library, host) }
  }
  /** The runtime reports a zero frame delta and a standing clock while no music plays; the beat position then follows the wall clock at 120 BPM (500 ms a beat). */
  const run = (content: Cinema2TypedModelContent, values: Values, fromMs: number, toMs: number, step = 20, over: Partial<Cinema2ModuleFrameReadContext> = {}) => {
    let amount = 0
    for (let ms = fromMs; ms <= toMs; ms += step) amount = content.update(frame(ms, over), params(values))
    return amount
  }

  it('shows the first content at once, then dissolves typed changes into the next beat instead of swapping instantly', () => {
    const { host, content } = stage()
    run(content, text('DVYDRM'), 0, 100)
    expect(host.showText).toHaveBeenCalledTimes(1)
    expect(content.textActive).toBe(true)
    host.showText.mockClear()
    // Typed 100 ms into the first beat: the swap beat is the next one at least a full beat away, 1000 ms.
    let amount = run(content, text('NEW LINE'), 120, 500)
    expect(host.showText).not.toHaveBeenCalled()
    expect(amount).toBeGreaterThan(0.2)
    amount = run(content, text('NEW LINE'), 520, 980)
    expect(host.showText).not.toHaveBeenCalled()
    expect(amount).toBeGreaterThan(0.9)
    amount = run(content, text('NEW LINE'), 1000, 1060)
    expect(host.showText).toHaveBeenCalledTimes(1)
    expect(amount).toBeGreaterThan(0.9)
    // The new text then gathers back over the following beats.
    const gathered = run(content, text('NEW LINE'), 1080, 1000 + CINEMA2_TYPED_MODEL_TIMING.inBeats * 500 + 60)
    expect(gathered).toBe(0)
  })

  it('goes from a model to typed text, and from typed text back to a model, through the same beat-timed dissolve', () => {
    const { host, content } = stage()
    run(content, model('user-model:abc:1'), 0, 100)
    expect(host.selectModel).toHaveBeenCalledTimes(1)
    expect(content.textActive).toBe(false)
    run(content, text('HELLO'), 120, 900)
    expect(host.showText).not.toHaveBeenCalled()
    expect(content.textActive).toBe(false)
    run(content, text('HELLO'), 920, 1100)
    expect(host.showText).toHaveBeenCalledTimes(1)
    expect(content.textActive).toBe(true)
    host.selectModel.mockClear()
    run(content, model('user-model:abc:1'), 2200, 2400)
    expect(host.selectModel).not.toHaveBeenCalled()
    run(content, model('user-model:abc:1'), 2420, 3300)
    // The slot already holds that binding behind the text, so it is asked to show it again.
    expect(host.selectModel).toHaveBeenCalledWith('user-model:abc:1', true)
    expect(content.textActive).toBe(false)
  })

  it('changes a model for another model at once, as before', () => {
    const { host, content } = stage()
    run(content, model('user-model:abc:1'), 0, 100)
    host.selectModel.mockClear()
    const amount = run(content, model('user-model:def:1'), 120, 140)
    expect(host.selectModel).toHaveBeenCalledWith('user-model:def:1', false)
    expect(amount).toBe(0)
  })

  it('changes at once while Animate Text Changes is off', () => {
    const { host, content } = stage()
    const off = { transport: { ...frame(0).transport!, textTransitions: false } }
    run(content, text('A'), 0, 100, 20, off)
    host.showText.mockClear()
    const amount = run(content, text('B'), 120, 140, 20, off)
    expect(host.showText).toHaveBeenCalledTimes(1)
    expect(amount).toBe(0)
  })

  it('swaps in the latest text when typing continues during the dissolve', () => {
    const { host, content } = stage()
    run(content, text('A'), 0, 100)
    host.showText.mockClear()
    run(content, text('AB'), 120, 300)
    run(content, text('ABC'), 320, 1100)
    expect(host.showText).toHaveBeenCalledTimes(1)
    expect(content.inspect().contentKey).toBe('text:anton:ABC')
  })
})

describe('3D DUST dissolves into particles for a content change', () => {
  const context = (values: Values): Cinema2ModuleUpdateContext => ({ frame: frame(0), parameters: params(values) } as unknown as Cinema2ModuleUpdateContext)
  it('holds the dissolve at least as far as the content change has got, even with no music, and not at all without one', () => {
    const root = new THREE.Group(); root.add(new THREE.Mesh(new THREE.BoxGeometry(2, .8, 1), new THREE.MeshStandardMaterial()))
    const effects = new Cinema2UserModelPreviewEffects(library, 'dust'); effects.attach(root, true)
    effects.update(context({ effectPose: 'logo-cycle', pattern: 'Rising Drift' }))
    expect(effects.logoEffectAmount()).toBe(0)
    effects.update(context({ effectPose: 'logo-cycle', pattern: 'Rising Drift', contentTransition: 0.6 }))
    expect(effects.logoEffectAmount()).toBeCloseTo(0.6, 5)
    effects.update(context({ effectPose: 'logo-cycle', pattern: 'Rising Drift', contentTransition: 1 }))
    expect(effects.logoEffectAmount()).toBe(1)
  })
})

describe('3D DUST manifest', () => {
  const dust = createCinema2UserModelPreset('dust'), id = (key: string) => cinema2UserModelPreviewParameterId('dust', key)
  it('puts typed text in the left window Source > Input only while typed text is the content, and keeps Content out of the Design tab', () => {
    const find = (key: string) => dust.parameters!.find(parameter => parameter.id === id(key))!
    expect(find('contentType')).toMatchObject({ defaultValue: 'model', exposure: 'hidden', persistence: 'preset' })
    for (const key of ['text', 'line2']) expect(find(key)).toMatchObject({ type: 'string', metadata: { sourceInput: 'line' }, modulatable: false, choreographable: false, visibleWhen: [{ kind: 'parameter-equals', parameterId: id('contentType'), value: 'text' }] })
    expect(find('font')).toMatchObject({ metadata: { sourceInput: 'font' }, visibleWhen: [{ parameterId: id('contentType'), value: 'text' }] })
    expect(find('font').options?.map(option => option.value)).toEqual(['anton', 'stageless', 'moka'])
    const module = dust.modules![0]!
    expect(module.config?.userModel).toMatchObject({ typed: true })
    expect(module.parameterBindings).toMatchObject({ contentType: { $ref: id('contentType') }, text: { $ref: id('text') }, line2: { $ref: id('line2') }, font: { $ref: id('font') }, userModel: { $ref: id('model') } })
    expect(module.parameters).toMatchObject({ contentType: 'model', text: 'DVYDRM', line2: '', font: 'anton' })
  })
  it('offers the same typed settings in SHATTER and SLICES', () => {
    for (const kind of ['shatter', 'slices'] as const) {
      const module = createCinema2UserModelPreset(kind).modules![0]!
      expect(module.config?.userModel).toMatchObject({ typed: true })
      expect(module.parameters).toMatchObject({ contentType: 'model', text: 'DVYDRM', line2: '', font: 'anton' })
    }
  })
  it('wires typed text into Crystal Dust, Gravity Field and Ion Field', () => {
    for (const [manifest, prefix] of [[CINEMA2_CRYSTAL_DUST_PRESET_MANIFEST, 'crystal-dust'], [CINEMA2_GRAVITY_FIELD_PRESET_MANIFEST, 'gravity-field'], [CINEMA2_ION_FIELD_PRESET_MANIFEST, 'ion-field']] as const) {
      const module = manifest.modules![0]!
      expect(module.config?.userModel).toMatchObject({ typed: true })
      expect(module.parameters).toMatchObject({ contentType: 'model', text: 'DVYDRM', line2: '', font: 'anton', bpmSync: true })
      expect(module.parameterBindings).toMatchObject({ contentType: { $ref: `${prefix}-content-type` }, text: { $ref: `${prefix}-text` }, line2: { $ref: `${prefix}-line-2` }, font: { $ref: `${prefix}-font` }, bpmSync: { $ref: `${prefix}-bpm-sync` } })
      expect(readCinema2TypedModelContent(params({ ...module.parameters as Values, contentType: 'text', text: 'HELLO' }))).toMatchObject({ kind: 'text', lines: ['HELLO'] })
    }
  })
  it('adds nothing to the other model scenes', () => {
    for (const kind of ['form', 'hologram', 'voxel'] as const) {
      expect(createCinema2UserModelPreset(kind).parameters!.some(parameter => parameter.metadata?.sourceInput !== undefined)).toBe(false)
      expect(createCinema2UserModelPreset(kind).modules![0]!.config?.userModel).not.toHaveProperty('typed')
    }
  })
})
