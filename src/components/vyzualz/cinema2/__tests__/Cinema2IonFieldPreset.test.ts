import * as THREE from 'three'
import { IonStormClouds } from '../modules/ionField/IonStormClouds'
import { describe, expect, it } from 'vitest'
import { CINEMA2_ION_FIELD_PRESET_MANIFEST as manifest } from '../presets/Cinema2IonFieldPreset'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { CINEMA2_AUTO_COVERAGE_EXEMPT } from '../presets/Cinema2AutoCoverageExemptions'
import { CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS } from '../presets/Cinema2FirstPartyPresetCatalog'
import { ION_FIELD_PALETTE, ionFieldFit } from '../modules/ionField/IonFieldDomain'
import { ION_FIELD_PATTERNS, ionFieldPatternWeights, ionFieldProgram } from '../modules/ionField/IonFieldPatterns'
import { ION_ARC_MAX_PER_SECOND, IonArcScheduler, type IonArcInput } from '../modules/ionField/IonArcScheduler'
import { IonFieldScene } from '../modules/ionField/IonFieldScene'
import type { IonFieldPerformance } from '../modules/ionField/IonFieldPerformance'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'

const param = (name: string) => manifest.parameters!.find(p => p.id === `ion-field-${name}`)!

describe('ION FIELD preset', () => {
  it('compiles, passes the authoring gate, is in the catalog and covers Auto Performance', () => {
    const covered = withCinema2AutoCoverage(manifest, { exempt: CINEMA2_AUTO_COVERAGE_EXEMPT['ion-field'] })
    for (const m of [manifest, covered]) {
      expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest: m }).diagnostics).toEqual([])
      expect(compileCinema2NativePreset(m).diagnostics).toEqual([])
      expect(m.modules![0]!.parameterBindings?.userModel.$ref).toBe('ion-field-model')
    }
    expect(CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS.some(d => d.manifest.id === manifest.id)).toBe(true)
  })
  it('defaults to the environment colours and exposes the user model and Motion Safety', () => {
    for (const key of ['background', 'primary', 'secondary', 'accent'] as const) expect(param(key).defaultValue).toEqual(ION_FIELD_PALETTE[key])
    expect(param('model').exposure).toBe('hidden')
    expect(param('motion-safety').options!.map(o => o.value)).toEqual(['full', 'reduced', 'lockoff'])
    expect(param('pattern').options).toEqual(ION_FIELD_PATTERNS)
  })
  it('authors an unrestricted shared 360-degree camera orbit', () => {
    expect(manifest.cameras![0]!.rig).toMatchObject({kind:'orbit',radius:5.8,angularVelocityDegreesPerSecond:12})
    expect(manifest.cameras![0]!.safety?.minPosition?.[2]).toBeLessThan(-5)
    expect(manifest.cameras![0]!.safety?.maxPosition?.[2]).toBeGreaterThan(5)
  })
  it('fits the model to about 55% of the frame', () => {
    const fit = ionFieldFit({ x: 2, y: 1, z: .3 })
    expect(fit * 2).toBeGreaterThan(0); expect(ionFieldFit({ x: 4, y: 2, z: .6 })).toBeCloseTo(fit / 2, 5)
  })
  it('gives every pattern its own program', () => {
    const programs = ION_FIELD_PATTERNS.map(p => JSON.stringify(ionFieldProgram(ionFieldPatternWeights(p.value, p.value, 1, undefined))))
    expect(new Set(programs).size).toBe(ION_FIELD_PATTERNS.length)
  })
})

describe('ION FIELD arc flash safety', () => {
  const run = (motion: IonArcInput['motion'], seconds = 30) => {
    const scheduler = new IonArcScheduler(); const fired: number[] = []; const seen = new Set<number>()
    for (let t = 0; t < seconds; t += 1 / 60) {
      const arcs = scheduler.update({ dt: 1 / 60, activity: 1, kick: Math.floor(t * 8) % 2 ? 1 : 0, dropAge: t % 10 < .1 ? 0 : t % 10, pull: .5, rate: 1, motion, music: true })
      for (const a of arcs) if (!seen.has(a.id)) { seen.add(a.id); fired.push(t) }
    }
    return fired
  }
  const worst = (times: number[]) => Math.max(0, ...times.map(t => times.filter(u => u >= t && u < t + 1).length))
  it('never exceeds three arcs in any rolling second, even under constant maximum stimulation', () => {
    const fired = run('full'); expect(fired.length).toBeGreaterThan(5); expect(worst(fired)).toBeLessThanOrEqual(ION_ARC_MAX_PER_SECOND)
  })
  it('is softer under Reduced and silent under Lock Off', () => {
    expect(worst(run('reduced'))).toBeLessThanOrEqual(1); expect(run('lockoff')).toEqual([])
  })
})

describe('ION FIELD scene', () => {
  const library = { THREE } as unknown as Cinema2ThreeLibrary
  const params = new Map<string, unknown>()
  const performance = (time: number, response: Record<string, number> = {}) => ({
    time, phase: time * 2, response, motion: 'full', safety: 1, musicActive: true, program: ionFieldProgram(ionFieldPatternWeights('drift', 'drift', 1, undefined)),
    n: (k: string, d: number) => (params.get(k) as number | undefined) ?? d, text: (_k: string, d: string) => d, color: (k: keyof typeof ION_FIELD_PALETTE) => ION_FIELD_PALETTE[k],
  }) as unknown as IonFieldPerformance
  it('builds, poses a model at the fitted size, animates and disposes without throwing', () => {
    const root = new THREE.Group(), scene = new IonFieldScene(library, root)
    const model = new THREE.Mesh(new THREE.BoxGeometry(8, 2, .5), new THREE.MeshStandardMaterial()); root.add(model)
    scene.attachModel(model)
    for (let t = 0; t < 4; t += .1) scene.apply(performance(t, { energy: .8, kick: t % .5 < .1 ? 1 : 0 }), 'high')
    const state = scene.inspect()
    expect(state.heroAttached).toBe(true); expect(state.heroFit).toBeCloseTo(ionFieldFit({ x: 8, y: 2, z: .5 }), 5); expect(state.filaments).toBeGreaterThan(0)
    expect(scene.estimateGpuBytes()).toBeGreaterThan(0)
    scene.apply(performance(5, { build: .95 }), 'low'); expect(scene.inspect().levels.blackout).toBeGreaterThan(.5)
    scene.dispose(); scene.dispose()
  })
})

describe('ION FIELD cloud transmittance',()=>{
  it('places fog in front/behind the model and restores material hooks without replacing textures',()=>{
    const root=new THREE.Group(),clouds=new IonStormClouds({THREE} as Cinema2ThreeLibrary,root)
    const texture=new THREE.Texture(),material=new THREE.MeshPhysicalMaterial({map:texture}),mesh=new THREE.Mesh(new THREE.BoxGeometry(),material),compile=material.onBeforeCompile,key=material.customProgramCacheKey
    clouds.attach(mesh);expect(material.onBeforeCompile).not.toBe(compile);expect(material.map).toBe(texture)
    const shader={uniforms:{},vertexShader:'#include <project_vertex>',fragmentShader:'#include <lights_fragment_end>'}
    material.onBeforeCompile(shader as unknown as Parameters<typeof compile>[0],{} as THREE.WebGLRenderer)
    expect(shader.fragmentShader).toContain('reflectedLight.directSpecular*=ionTransmission')
    clouds.update(1,.8,'high',{position:[0,0,5.8]})
    const volumes=root.getObjectByName('IonStormCloudVolumes') as THREE.InstancedMesh,m=new THREE.Matrix4(),z=[]
    for(let i=0;i<volumes.count;i++){volumes.getMatrixAt(i,m);z.push(m.elements[14]!)}
    expect(Math.min(...z)).toBeLessThan(-1);expect(Math.max(...z)).toBeGreaterThan(1)
    clouds.detach();expect(material.onBeforeCompile).toBe(compile);expect(material.customProgramCacheKey).toBe(key);clouds.dispose()
  })
})
