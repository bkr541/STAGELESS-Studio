import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { CINEMA2_CROSSBAULT_PRESET_MANIFEST as manifest } from '../presets/Cinema2CrossbaultPreset'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { CINEMA2_AUTO_COVERAGE_EXEMPT } from '../presets/Cinema2AutoCoverageExemptions'
import { CROSSBAULT_PALETTE, CROSSBAULT_PATTERNS, crossbaultPose, type CrossbaultInput } from '../modules/crossbault/CrossbaultGeometry'
import { CrossbaultScene } from '../modules/crossbault/CrossbaultScene'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { CrossbaultPerformance } from '../modules/crossbault/CrossbaultPerformance'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'

const input: CrossbaultInput = { pattern: 'docked', blend: 1, phase: 2.3, routePhase: .2, safety: 1, amount: .55, articulation: .45, deployment: .35, armor: .3, jaw: .25, rear: .35, bass: 0, mid: 0, kick: 0, snare: 0, build: 0, drop: 0, vocal: 0 }
const param = (key: string) => manifest.parameters!.find(p => p.id === `crossbault-${key}`)!
const read = { n: (_key: string, fallback: number) => fallback, on: () => true, color: (key: keyof typeof CROSSBAULT_PALETTE) => CROSSBAULT_PALETTE[key] }

describe('CROSSBAULT native scene', () => {
  it('compiles authored and production-covered manifests with canonical Source and Inspector ownership', () => {
    const covered = withCinema2AutoCoverage(manifest, { exempt: CINEMA2_AUTO_COVERAGE_EXEMPT.crossbault })
    for (const m of [manifest, covered]) {
      expect(compileCinema2NativePreset(m).diagnostics).toEqual([])
      expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest: m }).diagnostics).toEqual([])
      expect(m.modules![0].parameterBindings?.userModel.$ref).toBe('crossbault-model')
      expect(m.modules![0].config?.userModel).toMatchObject({ node: null, spin: false, neutralFloor: false })
      for (const color of Object.keys(CROSSBAULT_PALETTE)) expect(m.modules![0].parameterBindings?.[color].$ref).toBe(`crossbault-${color}`)
      const driven = m.choreography!.rules!.filter(r => r.enabledParameter?.$ref === 'crossbault-auto-performance').flatMap(r => r.actions)
      expect(driven.some(a => a.target.kind === 'module' && /^(model-|etch-depth)/.test(a.target.property))).toBe(false)
      expect(new Set(m.parameters!.filter(p => p.designParentGroup).map(p => p.designParentGroup))).toEqual(new Set(['master-controls', 'design', 'effects', 'palette']))
    }
    expect(param('model')).toMatchObject({ exposure: 'hidden', metadata: { editor: 'user-model-selector' } })
    expect(param('trigger').options).toEqual(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS)
    expect(param('trigger').visibleWhen).toEqual([{ kind: 'parameter-equals', parameterId: 'crossbault-pattern-change', value: true }])
    expect(param('pattern').options).toHaveLength(8)
    expect(param('pattern-change').metadata?.moodPolicy).toBe('patternChange')
    expect(param('auto-performance').defaultValue).toBe(false)
    expect(manifest.parameters!.filter(p => p.type === 'color' && p.designParentGroup === 'palette')).toHaveLength(6)
  })

  it('has eight distinct bounded mechanism programs, a real drop release and hard motion lock', () => {
    const signatures = CROSSBAULT_PATTERNS.map(({ value }) => JSON.stringify([0, 1, 2, 3].map(i => crossbaultPose(i, { ...input, pattern: value }))))
    expect(new Set(signatures).size).toBe(8)
    for (const { value } of CROSSBAULT_PATTERNS) for (let phase = 0; phase < 20; phase += .5) for (let index = 0; index < 4; index++) {
      const pose = crossbaultPose(index, { ...input, pattern: value, phase, bass: 1, mid: 1, kick: 1, snare: 1, build: 1, drop: 1 })
      for (const key of ['travel', 'elbow', 'jaw', 'light'] as const) { expect(pose[key]).toBeGreaterThanOrEqual(0); expect(pose[key]).toBeLessThanOrEqual(1) }
      expect(Math.abs(pose.rear)).toBeLessThanOrEqual(1)
      const locked = crossbaultPose(index, { ...input, pattern: value, phase, safety: 0, drop: 1 })
      expect(locked.travel).toBe(input.deployment); expect(locked.elbow).toBe(input.articulation); expect(locked.jaw).toBe(input.jaw); expect(locked.rear).toBeCloseTo(input.rear * .45)
    }
    expect(crossbaultPose(0, { ...input, drop: 1 }).travel).toBeGreaterThan(crossbaultPose(0, input).travel)
  })

  it('builds a closed instanced chamber with exactly four connected arms and a fixed etched plate', () => {
    const root = new THREE.Group(), scene = new CrossbaultScene({ THREE } as Cinema2ThreeLibrary, root)
    try {
      scene.enableFixtureColor(); scene.apply(read, input); root.updateMatrixWorld(true)
      const plate = root.getObjectByName('crossbault-stationary-etched-plate')!, held = plate.matrixWorld.clone()
      const staticArmor = root.getObjectByName('crossbault-static-armor') as THREE.InstancedMesh
      expect(staticArmor.count).toBeGreaterThan(50)
      const baseline = staticArmor.instanceMatrix.array.slice()
      for (const { value } of CROSSBAULT_PATTERNS) {
        scene.apply(read, { ...input, pattern: value, phase: 8, drop: 1 }); root.updateMatrixWorld(true)
        expect(plate.matrixWorld.equals(held)).toBe(true)
        expect(staticArmor.instanceMatrix.array).toEqual(baseline)
        for (let i = 0; i < 4; i++) {
          const armor = root.getObjectByName(`crossbault-armor-${i}`)!
          const bounds = new THREE.Box3().setFromObject(armor)
          const window = new THREE.Box3(new THREE.Vector3(-2.03, -1.34, .98), new THREE.Vector3(2.03, 1.34, 1.12))
          expect(bounds.intersectsBox(window)).toBe(false)
          expect(root.getObjectByName(`crossbault-arm-${i}`)).toBeDefined()
        }
      }
      expect(scene.estimateAdditionalGpuBytes()).toBeGreaterThan(8 * 1024 * 1024)
    } finally { scene.dispose(); scene.dispose() }
  })

  it('fits actual transformed wide/tall/deep multi-mesh fronts, hides the source and preserves materials', () => {
    const root = new THREE.Group(), scene = new CrossbaultScene({ THREE } as Cinema2ThreeLibrary, root)
    try {
      for (const proportions of [[12, 1, .5], [1, 12, 2], [2, 3, 18]]) {
        const material = new THREE.MeshStandardMaterial({ color: 0xfa2345, roughness: .73, metalness: .2 })
        const geometry = new THREE.BoxGeometry(...proportions as [number, number, number])
        const source = new THREE.Group(), mesh = new THREE.Mesh(geometry, material)
        mesh.position.set(4, -2, 3); mesh.rotation.z = .2; source.add(mesh)
        const second = new THREE.Mesh(geometry, material); second.position.set(-2, 1, 0); second.scale.setScalar(.4); source.add(second)
        scene.attachModel(source)
        scene.apply(read, input)
        expect(source.visible).toBe(false)
        expect(scene.etching.inspect()).toMatchObject({ stationary: true, front: '+Z', sourceAttached: true })
        expect(scene.etching.inspect().depth).toBeGreaterThan(0)
        for (const { value } of CROSSBAULT_PATTERNS) scene.apply(read, { ...input, pattern: value, drop: 1, phase: 12 })
        expect(material.color.getHex()).toBe(0xfa2345); expect(material.roughness).toBe(.73)
        expect(source.position.toArray()).toEqual([0, 0, 0]); expect(source.rotation.toArray().slice(0, 3)).toEqual([0, 0, 0])
        scene.detachModel(source); expect(scene.etching.inspect().sourceAttached).toBe(false)
        material.dispose(); geometry.dispose()
      }
    } finally { scene.dispose() }
  })

  it('round-trips pinned source and hidden Trigger state with authored reset semantics', () => {
    const plan = compileCinema2NativePreset(manifest).plan!
    const state = new Cinema2ParameterState(plan.parameters)
    expect(state.setPersistentValue(param('model').id, 'user-model:11111111-1111-4111-8111-111111111111:1').ok).toBe(true)
    state.setPersistentValue(param('trigger').id, 'snare')
    state.setPersistentValue(param('pattern-change').id, false)
    const restored = new Cinema2ParameterState(plan.parameters)
    expect(restored.restore(state.serialize()).ok).toBe(true)
    expect(restored.getSnapshot().persistentValues[param('trigger').id]).toBe('snare')
    expect(restored.getSnapshot().persistentValues[param('model').id]).toBe('user-model:11111111-1111-4111-8111-111111111111:1')
  })

  it('hard-locks mechanical poses even when resolved automatic controls continue changing', () => {
    const performance = new CrossbaultPerformance(() => .5)
    let live = .9
    const authored: Record<string, number> = { 'arm-articulation': .45, 'armor-deployment': .35, 'armor-articulation': .3, 'jaw-opening': .25, 'rear-travel': .35 }
    const parameters = { get: (key: string) => key === 'motion-safety' ? 'lockoff' : key in authored ? live : undefined, getAuthored: (key: string) => authored[key] }
    const frame = { contextGeneration: 1, timestampMs: 0, elapsedTimeSec: 0, deltaTimeSec: 0, audio: null, transport: null, mood: null }
    performance.update({ frame, parameters } as unknown as Cinema2ModuleUpdateContext)
    const held = crossbaultPose(0, performance.inputs)
    live = .1
    performance.update({ frame: { ...frame, timestampMs: 100, elapsedTimeSec: .1, deltaTimeSec: .1 }, parameters } as unknown as Cinema2ModuleUpdateContext)
    const current = crossbaultPose(0, performance.inputs)
    for (const key of ['travel','hinge','elbow','jaw','rear'] as const) expect(current[key]).toBe(held[key])
    expect(performance.phase).toBe(0)
  })
})
