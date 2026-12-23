import { resolve } from 'node:path'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { beforeAll, describe, expect, it } from 'vitest'
import { validMusicalAuthoring } from '../choreography/musical/MusicalChoreography'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'
import { RAWR_PATTERNS, RAWR_VIEW_KEYS, RAWR_VIEWS } from '../modules/rawr/RawrDomain'
import { rawrMouthGap } from '../modules/rawr/RawrDinosaur'
import { RAWR_CAMERA_REACH } from '../modules/rawr/RawrJungle'
import { RAWR_MUSICAL_AUTHORING } from '../modules/rawr/RawrMusicalAuthoring'
import { RawrPerformance } from '../modules/rawr/RawrPerformance'
import { RawrScene, type RawrTemplates } from '../modules/rawr/RawrScene'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { CINEMA2_RAWR_PRESET_MANIFEST as manifest } from '../presets/Cinema2RawrPreset'

const label = (name: string) => manifest.parameters!.find(p => p.label === name)!

let templates: Omit<RawrTemplates, 'trex'> & { trex: THREE.Object3D }
let joints = 0
beforeAll(async () => {
  await MeshoptDecoder.ready; await MeshoptEncoder.ready
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
  // Node has no image decoder, so the shipped files are parsed without their textures.
  const load = async (name: string) => {
    const document = await io.read(resolve(`public/cinema2/models/${name}.glb`))
    if (name === 'rawr-trex') joints = document.getRoot().listSkins()[0]!.listJoints().length
    for (const texture of document.getRoot().listTextures()) texture.dispose()
    for (const extension of document.getRoot().listExtensionsUsed()) if (extension.extensionName === 'EXT_texture_webp') extension.dispose()
    const bytes = await io.writeBinary(document)
    const loader = new GLTFLoader()
    loader.setMeshoptDecoder(MeshoptDecoder)
    return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, '')
  }
  const [trex, banyan, foliage] = [await load('rawr-trex'), await load('rawr-banyan'), await load('rawr-foliage')]
  templates = { trex: trex.scene, clip: trex.animations[0]!, banyan: banyan.scene, foliage: foliage.scene }
})

interface Options { values?: Record<string, unknown>; playing?: boolean; paused?: boolean; moments?: readonly { id: string; timeSec: number; type: string }[]; revision?: number }
let clock = 0
function context({ values = {}, playing = true, paused = false, moments, revision = 0 }: Options): Cinema2ModuleUpdateContext {
  return {
    frame: {
      frameId: 1, timestampMs: clock * 1000, elapsedTimeSec: clock, deltaTimeSec: 0.05, contextGeneration: 1, viewport: { width: 1600, height: 900, dpr: 1 },
      audio: {
        upstream: { sourceId: 'file', trackId: 'track', timeSec: clock }, discontinuity: { generation: 0 },
        rhythm: { bpm: { available: true, value: 120 }, kick: null, snare: null, beat: null, downbeat: null, fixedClocks: { 4: { boundary: null } }, barIndex: { available: false }, beatIndex: { available: false } },
        structure: { semanticMoments: { available: !!moments, value: moments ?? [] } },
      } as never,
      director: null,
      transport: { sourcePresent: playing || paused, playing: playing && !paused, paused, analysisActive: true, animationActive: playing && !paused, timeSec: clock, trackId: 'track' },
    },
    parameters: { get: (name: string) => values[name] as never, getEditRevision: () => revision, getAuthored: () => undefined, resolve: () => null },
    targets: {} as never,
  }
}
/** 120 BPM: two beats a second. */
const run = (performance: RawrPerformance, seconds: number, options: Options = {}) => {
  for (let i = 0; i < Math.round(seconds / 0.05); i++) { clock = Math.round((clock + 0.05) * 1000) / 1000; performance.update(context(options)) }
}
const started = (options: Options = {}) => { const performance = new RawrPerformance(); clock = 0; run(performance, 2, options); return performance }

describe('RAWR manifest', () => {
  it('compiles cleanly with the shared control contract, five views and eight patterns', () => {
    expect(compileCinema2NativePreset(manifest).diagnostics).toEqual([])
    expect(compileCinema2NativePreset(withCinema2AutoCoverage(manifest)).diagnostics).toEqual([])
    expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest }).diagnostics).toEqual([])
    expect(label('Camera View').options).toHaveLength(5)
    expect(Object.keys(manifest.cameras![0]!.rigVariants!)).toEqual(RAWR_VIEW_KEYS)
    expect(label('Pattern').options).toHaveLength(8)
    expect(label('Pattern Change').defaultValue).toBe(false)
    expect(label('Trigger').options).toEqual(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS)
    expect(label('Chomp On').options!.map(o => o.label)).toEqual(['Drops & Major Impacts', 'Drops Only', 'Every Phrase'])
    expect(new Set(manifest.parameters!.map(p => p.designParentGroup).filter(Boolean))).toEqual(new Set(['master-controls', 'design', 'effects', 'palette']))
    expect(manifest.parameters!.filter(p => p.designParentGroup === 'palette' && p.type === 'color').length).toBeGreaterThanOrEqual(4)
    expect(label('Auto Performance').metadata).toMatchObject({ moodPolicy: 'autoPerformance' })
    expect(validMusicalAuthoring(RAWR_MUSICAL_AUTHORING)).toBe(true)
    // Every view stands inside the ring of undergrowth and trees.
    for (const view of RAWR_VIEW_KEYS) expect(RAWR_VIEWS[view].radius).toBeLessThan(RAWR_CAMERA_REACH)
  })
})

describe('RAWR chomp timing', () => {
  it('winds up ahead of an analyzed drop and shuts its jaws on it', () => {
    const moments = [{ id: 'drop', timeSec: 6, type: 'drop_impact' }]
    const performance = started({ moments })
    run(performance, 2.4, { moments })
    expect(performance.chomp).toBeNull()
    run(performance, 0.3, { moments })
    expect(performance.chomp).toMatchObject({ kind: 'big', shutAt: 6 })
    run(performance, 1.25, { moments })
    expect(performance.chomps).toBe(0)
    expect(performance.lunge).toBeGreaterThan(0.9)
    run(performance, 0.05, { moments })
    expect(clock).toBeCloseTo(6, 5)
    expect([performance.chomps, performance.lunge, performance.biteTime]).toEqual([1, 1, 1.5])
    // The engine reporting the same drop as it passes does not bite a second time.
    run(performance, 0.1, { moments, values: { drop: 1 } })
    run(performance, 2, { moments })
    expect([performance.chomps, performance.chomp, performance.lunge]).toEqual([1, null, 0])
  })

  it('without analysis shuts on the beat after the drop', () => {
    const performance = started()
    run(performance, 0.15)
    run(performance, 0.05, { values: { drop: 1 } })
    const shutAt = performance.chomp!.shutAt
    expect(shutAt).toBeGreaterThan(clock + 0.2)
    expect(Math.abs(shutAt * 2 - Math.round(shutAt * 2))).toBeLessThan(0.1)
    run(performance, 1.5)
    expect(performance.chomps).toBe(1)
  })

  it('follows Chomp On, and reactivity zero never bites', () => {
    const moments = [{ id: 'impact', timeSec: 5, type: 'major_impact' }]
    const impacts = started({ moments })
    run(impacts, 4, { moments })
    expect(impacts.chomps).toBe(1)
    const drops = started({ moments, values: { 'chomp-on': 'drops' } })
    run(drops, 4, { moments, values: { 'chomp-on': 'drops' } })
    expect(drops.chomps).toBe(0)
    const phrases = started({ values: { 'chomp-on': 'phrases' } })
    run(phrases, 0.05, { values: { 'chomp-on': 'phrases', phrase: 1 } })
    run(phrases, 2, { values: { 'chomp-on': 'phrases' } })
    expect(phrases.chomps).toBe(1)
    const still = started({ values: { reactivity: 0 } })
    run(still, 0.05, { values: { reactivity: 0, drop: 1 } })
    expect(still.chomp).toBeNull()
  })

  it('snaps every second beat in Snap Series, freezes on pause and resets on a seek', () => {
    const values = { pattern: 'snaps' }
    const performance = started({ values })
    const before = performance.chomps
    // Eight beats and a little: four snaps, each with a wind-up long enough to see.
    run(performance, 4.2, { values })
    expect(performance.chomps - before).toBe(4)
    // The next one (shutting at beat 14) is booked half a second ahead of it.
    run(performance, 0.35, { values })
    expect(performance.chomp!.shutAt).toBeCloseTo(7, 1)
    expect(performance.chomp!.shutAt - performance.chomp!.startAt).toBeGreaterThan(0.4)
    run(performance, 0.1, { values, paused: true })
    const held = JSON.stringify(performance.inspect())
    run(performance, 2, { values, paused: true })
    expect(JSON.stringify(performance.inspect())).toBe(held)
    clock = 1
    run(performance, 0.05, { values })
    expect(performance.chomps - before).toBe(4)
    expect(performance.lunge).toBe(0)
  })

  it('holds each pattern differently and sways only with Camera Motion', () => {
    const stances = RAWR_PATTERNS.map(({ value }) => {
      const performance = started({ values: { pattern: value } })
      // A quarter into the roar, creep and sweep cycles.
      run(performance, 2.25, { values: { pattern: value } })
      expect(performance.pattern).toBe(value)
      return Object.values(performance.stance).map(n => n.toFixed(1)).join(',')
    })
    expect(new Set(stances).size).toBeGreaterThanOrEqual(7)
    expect(Math.abs(started().sway)).toBeGreaterThan(0.01)
    expect(started({ values: { 'camera-motion': false } }).sway).toBe(0)
  })
})

describe('RAWR scene', () => {
  const eye = (view: keyof typeof RAWR_VIEWS): [number, number, number] => {
    const { azimuth, elevation, radius } = RAWR_VIEWS[view], a = azimuth * Math.PI / 180, e = elevation * Math.PI / 180
    return [Math.sin(a) * Math.cos(e) * radius, 3 + Math.sin(e) * radius, Math.cos(a) * Math.cos(e) * radius]
  }

  it('keeps the T-Rex in the clearing and brings its mouth to the lens from every view', () => {
    expect(joints).toBe(72)
    const parent = new THREE.Group()
    const scene = new RawrScene({ THREE } as never, parent, { ...templates, trex: cloneSkinned(templates.trex) })
    const mouth = new THREE.Vector3()
    const moments = [{ id: 'drop', timeSec: 6, type: 'drop_impact' }]
    const performance = started({ moments, values: { 'camera-motion': false } })

    // Through the whole calm clip it stays over the middle of the clearing: the clip's own walking is held.
    for (let time = 3.8; time <= 10.8; time += 0.5) {
      performance.prowlTime = time
      scene.apply(performance, 'high', eye('eye'))
      scene.dinosaur.mouthPosition(mouth)
      expect(Math.hypot(mouth.x, mouth.z)).toBeLessThan(10)
      // Facing the lens, the head is in front of the hips.
      expect(mouth.z).toBeGreaterThan(1)
    }

    run(performance, 4, { moments, values: { 'camera-motion': false } })
    expect(performance.lunge).toBe(1)
    for (const view of RAWR_VIEW_KEYS) {
      const camera = eye(view)
      scene.apply(performance, 'high', camera)
      scene.dinosaur.mouthPosition(mouth).sub(scene.root.position)
      const lens = new THREE.Vector3(...camera), forward = new THREE.Vector3(0, 3, 0).sub(lens).normalize()
      const to = mouth.clone().sub(lens)
      expect(to.length(), view).toBeLessThan(rawrMouthGap(0.8) + 1.6)
      // Near the middle of the frame: within the lens's half angle.
      expect(to.normalize().angleTo(forward), view).toBeLessThan(0.34)
      expect(mouth.y, view).toBeGreaterThan(0)
    }
    expect(scene.triangles()).toBeLessThan(1_200_000)
    scene.apply(performance, 'low', eye('eye'))
    const low = scene.triangles()
    scene.apply(performance, 'high', eye('eye'))
    expect(low).toBeLessThan(scene.triangles())
    scene.dispose(); scene.dispose()
    expect(parent.children).toHaveLength(0)
  })
})
