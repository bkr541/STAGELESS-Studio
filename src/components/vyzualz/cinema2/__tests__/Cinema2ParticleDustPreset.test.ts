import { moodTwin } from './support/MoodMigrationHarness'
import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { CINEMA2_PARTICLE_DUST_PRESET_ID, CINEMA2_PARTICLE_DUST_PRESET_MANIFEST as manifest } from '../presets/Cinema2ParticleDustPreset'
import { cinema2NativePresetRegistry } from '../presets/Cinema2PresetRegistry'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { createCinema2SourceInputModel } from '../parameters/Cinema2InspectorModel'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { buildParticleDustGlyphAsset, PARTICLE_DUST_GLYPH_MESHES, PARTICLE_DUST_GLYPH_METRICS } from '../modules/particleDust/ParticleDustGlyphs'
import { resolveCinema2SayItTextLayout } from '../modules/sayIt/Cinema2SayItTextLayout'
import { PARTICLE_DUST_EXTENT, PARTICLE_DUST_PATTERNS, particleDustCycle, resolveParticleDustLayout, sampleParticleDustSurface } from '../modules/particleDust/ParticleDustDomain'
import { cinema2DustPosition } from '../model/Cinema2UserModelFormDust'
import { PARTICLE_DUST_MODEL_SIZE, ParticleDustModel } from '../modules/particleDust/ParticleDustModel'
import { resolveCinema2SourcePanels } from '../../react/Cinema2ModelSourcePanel'

const parameter = (name: string) => manifest.parameters!.find(p => p.id === `particle-dust-${name}`)!
describe('Particle Dust', () => {
  it('compiles with standard authoring, text input, five palette roles and six canonical pattern choices', () => {
    const result = cinema2NativePresetRegistry.compile(CINEMA2_PARTICLE_DUST_PRESET_ID)
    expect(result.diagnostics).toEqual([])
    expect(result.ok).toBe(true)
    expect(validateCinema2PresetAuthoringConventions({ role: 'keeper', manifest }).diagnostics).toEqual([])
    expect(parameter('pattern').options).toEqual(PARTICLE_DUST_PATTERNS)
    expect(parameter('pattern-change')).toMatchObject({ defaultValue: false, designParentGroup: 'design', metadata: { moodPolicy: 'patternChange' } })
    expect(parameter('trigger')).toMatchObject({ options: CINEMA2_AFTERHOURS_TRIGGER_OPTIONS,
      visibleWhen: [{ kind: 'parameter-equals', parameterId: 'particle-dust-pattern-change', value: true }] })
    expect(manifest.parameters!.filter(p => p.type === 'color' && p.designParentGroup === 'palette')).toHaveLength(5)
    if (!result.ok) return
    const state = new Cinema2ParameterState(result.plan.parameters)
    const controls = createCinema2SourceInputModel(result.plan, state.getSnapshot())
    expect(controls.filter(c => c.role === 'line').map(c => c.value)).toEqual(['PARTICLE', 'DUST'])
    expect(state.setPersistentValues({ 'particle-dust-line-mode': 'one' }).ok).toBe(true)
    expect(createCinema2SourceInputModel(result.plan, state.getSnapshot()).filter(c => c.role === 'line')).toHaveLength(1)
  })
  it('keeps capital rows apart at minimum line spacing, and descenders apart at the default', () => {
    const gap = (line1: string, line2: string, lineSpacing: number) => {
    const layout = resolveCinema2SayItTextLayout({ line1, line2 }, { lineMode: 'two', alignment: 'center', tracking: .06, lineSpacing, glyphScale: 1 }, PARTICLE_DUST_GLYPH_METRICS)
    const range = (line: number) => {
      const glyphs = layout.glyphs.filter(g => g.lineIndex === line)
      return [Math.min(...glyphs.map(g => g.position[1] + (PARTICLE_DUST_GLYPH_METRICS.glyphs[g.codePoint]!.minY - PARTICLE_DUST_GLYPH_METRICS.glyphs[g.codePoint]!.centerY) * g.scale)), Math.max(...glyphs.map(g => g.position[1] + (PARTICLE_DUST_GLYPH_METRICS.glyphs[g.codePoint]!.maxY - PARTICLE_DUST_GLYPH_METRICS.glyphs[g.codePoint]!.centerY) * g.scale))]
    }
    return range(0)[0]! - range(1)[1]!
    }
    expect(gap('PARTICLE', 'DUST', .85)).toBeGreaterThan(0)
    expect(gap('QUEEN', 'DUST', .85)).toBeGreaterThan(0)
    expect(gap('glyph', 'bold', .95)).toBeGreaterThan(0)
  })
  it('draws every printable character in Christmas Fecsival, with its own lowercase and kerning', async () => {
    const meshOf = (character: string) => PARTICLE_DUST_GLYPH_METRICS.glyphs[character.charCodeAt(0)]!.mesh!
    for (let code = 33; code <= 126; code++) expect(meshOf(String.fromCharCode(code))).toBe(`christmas-fecsival-${code.toString(16)}`)
    expect(PARTICLE_DUST_GLYPH_METRICS.glyphs[32]!.mesh).toBeNull()
    expect(Object.keys(PARTICLE_DUST_GLYPH_METRICS.kerning).length).toBeGreaterThan(0)
    const asset = await buildParticleDustGlyphAsset({ THREE } as never, 'test')
    for (const name of PARTICLE_DUST_GLYPH_MESHES) {
      expect(asset.scene.getObjectByName(name)).toBeDefined()
      expect(asset.scene.getObjectByName(`${name}-led`)).toBeDefined()
    }
    const letter = asset.scene.getObjectByName(meshOf('P')) as THREE.Mesh
    letter.geometry.computeBoundingBox()
    const metric = PARTICLE_DUST_GLYPH_METRICS.glyphs[80]!, size = letter.geometry.boundingBox!.getSize(new THREE.Vector3())
    expect(size.x).toBeCloseTo(metric.maxX - metric.minX, 1)
    expect(size.y).toBeCloseTo(metric.maxY - metric.minY, 1)
    const triangles = [...'PARTICLEDUST'].reduce((sum, character) => sum + (asset.scene.getObjectByName(meshOf(character)) as THREE.Mesh).geometry.index!.count / 3, 0)
    expect(triangles).toBeLessThan(250_000)
  })
  it('applies Text Scale after the fit, so the whole range changes the size', () => {
    const at = (glyphScale: number) => resolveParticleDustLayout({ line1: 'PARTICLE', line2: 'DUST' }, { lineMode: 'two', alignment: 'center', tracking: .06, lineSpacing: .95, glyphScale })
    const normal = at(1)
    for (const scale of [.35, .8, 1.2, 1.5]) {
      expect(at(scale).width).toBeCloseTo(normal.width * scale)
      expect(at(scale).glyphs[0]!.scale).toBeCloseTo(normal.glyphs[0]!.scale * scale)
    }
    expect(parameter('glyph-scale')).toMatchObject({ label: 'Text Scale', defaultValue: 1, min: .35, max: 1.5 })
  })
  it('fixes the letter finish and the orbit, ignoring values saved for the removed controls', () => {
    expect(parameter('roughness')).toBeUndefined()
    expect(parameter('camera-motion')).toBeUndefined()
    expect(manifest.parameters!.some(p => p.group === 'Camera' || p.group === 'Material')).toBe(false)
    expect(manifest.modules![0]!.parameters).toMatchObject({ roughness: .24 })
    expect(manifest.modules![0]!.parameterBindings).not.toHaveProperty('roughness')
    expect(JSON.stringify(manifest.choreography)).not.toContain('roughness')
    const compiled = cinema2NativePresetRegistry.compile(CINEMA2_PARTICLE_DUST_PRESET_ID)
    if (!compiled.ok) throw new Error('did not compile')
    const state = new Cinema2ParameterState(compiled.plan.parameters), saved = JSON.parse(state.serialize())
    saved.values = { 'particle-dust-roughness': .9, 'particle-dust-camera-motion': false, 'particle-dust-haze': .2 }
    expect(state.restore(saved).ok).toBe(true)
    expect(state.getValue('particle-dust-haze' as never)).toBe(.2)
  })
  it('draws the typed text at twice the shared typography fit', () => {
    const input = { line1: 'PARTICLE', line2: 'DUST' }, options = { lineMode: 'two', alignment: 'center', tracking: .06, lineSpacing: .95, glyphScale: 1 } as const
    const shared = resolveCinema2SayItTextLayout(input, options, PARTICLE_DUST_GLYPH_METRICS), doubled = resolveParticleDustLayout(input, options)
    expect(doubled.width).toBeCloseTo(shared.width * 2)
    expect(doubled.height).toBeCloseTo(shared.height * 2)
    doubled.glyphs.forEach((glyph, i) => {
      expect(glyph.scale).toBeCloseTo(shared.glyphs[i]!.scale * 2)
      expect(glyph.position[0]).toBeCloseTo(shared.glyphs[i]!.position[0] * 2)
    })
  })
  it('holds solid in idle and zero motion, and returns exactly before reforming', () => {
    expect(particleDustCycle(12, 12, 1, false).dissolve).toBe(0)
    expect(particleDustCycle(12, 12, 0, true).dissolve).toBe(0)
    expect(particleDustCycle(12, 12, 1, true)).toMatchObject({ dissolve: 1, spread: 1 })
    const final = particleDustCycle(24 * .99, 12, 1, true)
    expect(final.dissolve).toBe(0)
    expect(final.spread).toBe(0)
    const rest = new THREE.Vector3(.6, .2, -.1)
    for (let pattern = 0; pattern < 6; pattern++) {
      const out = new THREE.Vector3()
      cinema2DustPosition(out, rest, 5, 41, pattern, 3, 0, 1, 0)
      expect(out.toArray()).toEqual(rest.toArray())
    }
  })
  it('uses genuinely distinct flows with bounded continuous particle travel', () => {
    const rest = new THREE.Vector3(.8, -.4, .1)
    const poses = Array.from({ length: 6 }, (_, pattern) => {
      const a = new THREE.Vector3(), b = new THREE.Vector3()
      cinema2DustPosition(a, rest, 5, 41, pattern, 3, 1, 1, .5)
      cinema2DustPosition(b, rest, 5, 41, pattern, 3.001, 1, 1, .5)
      expect(a.distanceTo(b)).toBeLessThan(.02)
      expect(a.length()).toBeLessThanOrEqual(4.6)
      return a
    })
    for (let i = 0; i < poses.length; i++) for (let j = i + 1; j < poses.length; j++) expect(poses[i]!.distanceTo(poses[j]!)).toBeGreaterThan(.05)
  })
  it('samples actual triangle surfaces deterministically with area weighting', () => {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([0,0,0, 1,0,0, 0,1,0, 10,0,0, 13,0,0, 10,3,0], 3))
    const samples = sampleParticleDustSurface(geometry, 2048)
    expect(samples).toEqual(sampleParticleDustSurface(geometry, 2048))
    let larger = 0
    for (let i = 0; i < samples.length; i += 3) {
      const x = samples[i]!, y = samples[i + 1]!
      expect(samples[i + 2]).toBe(0)
      expect(y).toBeGreaterThanOrEqual(0)
      if (x > 2) { larger++; expect(x - 10 + y).toBeLessThanOrEqual(3.00001) }
      else expect(x + y).toBeLessThanOrEqual(1.00001)
    }
    expect(larger / 2048).toBeGreaterThan(.87)
    expect(larger / 2048).toBeLessThan(.93)
    geometry.dispose()
  })
  it('keeps automatic drives bounded, baseline-relative, strength-scaled and transient', () => {
    const twin = moodTwin(manifest, parameter('auto-performance').id)
    const saved = twin.on.state.serialize()
    twin.play(6, { energy: .95, tension: .7, build: .8, section: 'drop' })
    expect(twin.on.read('particle-dust-glyphs', 'spread')).toBeGreaterThan(twin.off.read('particle-dust-glyphs', 'spread'))
    expect(twin.on.read('particle-dust-bloom-effect', 'intensity')).toBeGreaterThan(twin.off.read('particle-dust-bloom-effect', 'intensity'))
    for(const target of twin.on.plan.targets.targets) {
      if(target.channel !== 'value' || !target.parameterId) continue
      const definition = manifest.parameters!.find(p => p.id === target.parameterId)
      if(definition?.type !== 'float') continue
      const value = Number(twin.on.resolver.resolve(target.id).value)
      expect(value).toBeGreaterThanOrEqual(definition.min!)
      expect(value).toBeLessThanOrEqual(definition.max!)
    }
    expect(twin.on.state.serialize()).toBe(saved)
    const zero = moodTwin(manifest, parameter('auto-performance').id, parameter('motion').id, 0)
    zero.play(6, { energy: .95, section: 'drop' })
    for(const [entity, property] of [['particle-dust-glyphs','spread'], ['particle-dust-focus-effect','mix'], ['particle-dust-bloom-effect','intensity']])
      expect(zero.on.read(entity!,property!)).toBe(zero.off.read(entity!,property!))
    const disabled = moodTwin(manifest, parameter('auto-performance').id)
    disabled.on.state.setPersistentValues({ 'particle-dust-haze': 0, 'particle-dust-bloom': 0, 'particle-dust-spread': 0, 'particle-dust-storm': 0 })
    disabled.play(6, { energy: .95, section: 'drop' })
    for(const [entity, property] of [['particle-dust-glyphs','spread'], ['particle-dust-focus-effect','mix'], ['particle-dust-bloom-effect','intensity'], ['particle-dust-rim','intensity']])
      expect(disabled.on.read(entity!,property!)).toBe(0)
  })
  it('keeps the 3D model dust envelope in the shared camera frustum at every orbit heading', () => {
    const camera = new THREE.PerspectiveCamera(40, 16/9, .1, 60)
    for(let heading=0; heading<360; heading+=30) {
      camera.position.set(10*Math.sin(heading*Math.PI/180),1.2,10*Math.cos(heading*Math.PI/180)); camera.lookAt(0,0,0); camera.updateMatrixWorld()
      for(let latitude=-90; latitude<=90; latitude+=15) for(let longitude=0; longitude<360; longitude+=15) {
        const phi=latitude*Math.PI/180, theta=longitude*Math.PI/180, radius=PARTICLE_DUST_EXTENT*.92
        const point=new THREE.Vector3(radius*Math.cos(phi)*Math.cos(theta),radius*Math.sin(phi),radius*Math.cos(phi)*Math.sin(theta)).project(camera)
        expect(Math.abs(point.x)).toBeLessThan(.95); expect(Math.abs(point.y)).toBeLessThan(.95)
      }
    }
  })
  it('authors an always-on tempo-synced world orbit and depth-aware smoky atmosphere', () => {
    expect(manifest.cameras![0]).toMatchObject({ motion: { orbit: { center: [0,0,0], beatsPerRevolution: 60 } } })
    expect(manifest.cameras![0]!.controls).toEqual({ tempoSync: { $ref: 'particle-dust-bpm-sync' } })
    expect(manifest.effects![0]).toMatchObject({ typeId: 'volumetric-atmosphere', parameters: { smokeTexture: 'cinema2-smoke-volume' } })
  })
  it('declares the shared model slot without moving it into the Design tab', () => {
    expect(resolveCinema2SourcePanels(manifest).modelParameter).toBe('particle-dust-model')
    expect(parameter('model')).toMatchObject({ defaultValue: 'default-model', metadata: { editor: 'user-model-selector' } })
    expect(manifest.modules![0]!.parameterBindings).toMatchObject({ userModel: { $ref: 'particle-dust-model' }, contentType: { $ref: 'particle-dust-content-type' } })
  })
  it('fits a model into the wordmark space, samples its whole surface and returns what it borrowed', async () => {
    const source = new THREE.Group(), material = new THREE.MeshStandardMaterial()
    const wide = new THREE.Mesh(new THREE.BoxGeometry(20, 4, 2), material), small = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), material)
    small.position.x = 14
    source.add(wide, small)
    let released = 0
    const model = new ParticleDustModel({ THREE } as never, () => {}, {
      assets: { acquire: async () => ({ scene: source }) as never, release: () => { released++ } },
      subscribeAccount: () => () => {}, subscribeLibrary: () => () => {},
    })
    model.select('default-model', 'high')
    await new Promise(resolve => setTimeout(resolve))
    expect(model.meshes).toHaveLength(2)
    expect(model.meshes[0]!.material).not.toBe(model.meshes[1]!.material)
    expect(wide.material).toBe(material)
    const bounds = new THREE.Box3().setFromObject(model.root), size = bounds.getSize(new THREE.Vector3())
    expect(bounds.getCenter(new THREE.Vector3()).length()).toBeLessThan(1e-6)
    expect(Math.hypot(size.x, size.z)).toBeLessThanOrEqual(PARTICLE_DUST_MODEL_SIZE.width + 1e-6)
    expect(size.y).toBeLessThanOrEqual(PARTICLE_DUST_MODEL_SIZE.height + 1e-6)
    const points = model.sampleSurface(1200)
    expect(points.length / 3).toBeGreaterThan(1190)
    const xs = points.filter((_, i) => i % 3 === 0)
    for (const x of xs) expect(Math.abs(x)).toBeLessThanOrEqual(size.x / 2 + 1e-5)
    const smallStart = bounds.max.x - 2 * model.root.scale.x - 1e-5
    expect(xs.slice(0, 120).some(x => x >= smallStart)).toBe(true)
    expect(xs.slice(0, 120).some(x => x < 0)).toBe(true)
    model.dispose()
    expect(released).toBe(1)
    expect(model.root.children).toHaveLength(0)
  })
})
