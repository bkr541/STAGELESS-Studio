import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { CINEMA2_CROSSVAULT_PRESET_MANIFEST as manifest } from '../presets/Cinema2CrossvaultPreset'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { CINEMA2_AUTO_COVERAGE_EXEMPT } from '../presets/Cinema2AutoCoverageExemptions'
import { CROSSVAULT_PALETTE, CROSSVAULT_PATTERNS, crossvaultPose, type CrossvaultInput } from '../modules/crossvault/CrossvaultGeometry'
import { CrossvaultScene } from '../modules/crossvault/CrossvaultScene'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { CrossvaultPerformance } from '../modules/crossvault/CrossvaultPerformance'
import type { Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts'

const input: CrossvaultInput = { pattern: 'docked', blend: 1, phase: 2.3, routePhase: .2, safety: 1, amount: .55, articulation: .45, deployment: .35, armor: .3, jaw: .25, rear: .35, bass: 0, mid: 0, kick: 0, snare: 0, build: 0, drop: 0, vocal: 0 }
const param = (key: string) => manifest.parameters!.find(p => p.id === `crossvault-${key}`)!
const read = { n: (_key: string, fallback: number) => fallback, on: () => true, color: (key: keyof typeof CROSSVAULT_PALETTE) => CROSSVAULT_PALETTE[key], level: () => 0, held: () => 0 }
const build = (root: THREE.Object3D) => new CrossvaultScene({ THREE } as Cinema2ThreeLibrary, mergeGeometries, root)

describe('CROSSVAULT native scene', () => {
  it('compiles authored and production-covered manifests with canonical Source and Inspector ownership', () => {
    const covered = withCinema2AutoCoverage(manifest, { exempt: CINEMA2_AUTO_COVERAGE_EXEMPT.crossvault })
    for (const m of [manifest, covered]) {
      expect(compileCinema2NativePreset(m).diagnostics).toEqual([])
      expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest: m }).diagnostics).toEqual([])
      expect(m.modules![0].parameterBindings?.userModel.$ref).toBe('crossvault-model')
      expect(m.modules![0].config?.userModel).toMatchObject({ node: null, spin: false, neutralFloor: false })
      for (const color of Object.keys(CROSSVAULT_PALETTE)) expect(m.modules![0].parameterBindings?.[color].$ref).toBe(`crossvault-${color}`)
      const driven = m.choreography!.rules!.filter(r => r.enabledParameter?.$ref === 'crossvault-auto-performance').flatMap(r => r.actions)
      expect(driven.some(a => a.target.kind === 'module' && /^(model-|etch-depth)/.test(a.target.property))).toBe(false)
      expect(new Set(m.parameters!.filter(p => p.designParentGroup).map(p => p.designParentGroup))).toEqual(new Set(['master-controls', 'design', 'effects', 'palette']))
    }
    expect(param('model')).toMatchObject({ exposure: 'hidden', metadata: { editor: 'user-model-selector' } })
    expect(param('trigger').options).toEqual(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS)
    expect(param('trigger').visibleWhen).toEqual([{ kind: 'parameter-equals', parameterId: 'crossvault-pattern-change', value: true }])
    expect(param('pattern').options).toHaveLength(8)
    expect(param('pattern-change').metadata?.moodPolicy).toBe('patternChange')
    expect(param('auto-performance').defaultValue).toBe(false)
    expect(manifest.parameters!.filter(p => p.type === 'color' && p.designParentGroup === 'palette')).toHaveLength(6)
  })

  it('has eight distinct bounded mechanism programs, a real drop release and hard motion lock', () => {
    const signatures = CROSSVAULT_PATTERNS.map(({ value }) => JSON.stringify([0, 1, 2, 3, 4, 5, 6, 7].map(i => crossvaultPose(i, { ...input, pattern: value }))))
    expect(new Set(signatures).size).toBe(8)
    for (const { value } of CROSSVAULT_PATTERNS) for (let phase = 0; phase < 20; phase += .5) for (let index = 0; index < 8; index++) {
      const pose = crossvaultPose(index, { ...input, pattern: value, phase, bass: 1, mid: 1, kick: 1, snare: 1, build: 1, drop: 1 })
      for (const key of ['travel', 'elbow', 'jaw', 'light'] as const) { expect(pose[key]).toBeGreaterThanOrEqual(0); expect(pose[key]).toBeLessThanOrEqual(1) }
      expect(Math.abs(pose.rear)).toBeLessThanOrEqual(1)
      const locked = crossvaultPose(index, { ...input, pattern: value, phase, safety: 0, drop: 1 })
      expect(locked.travel).toBe(input.deployment); expect(locked.elbow).toBe(input.articulation); expect(locked.jaw).toBe(input.jaw); expect(locked.rear).toBeCloseTo(input.rear * .45)
    }
    expect(crossvaultPose(0, { ...input, drop: 1 }).travel).toBeGreaterThan(crossvaultPose(0, input).travel)
  })

  it('builds an octagonal PBR tunnel, a faceted core, eight connected struts and a fixed etched dock', () => {
    const root = new THREE.Group(), scene = build(root)
    try {
      scene.apply(read, input); root.updateMatrixWorld(true)
      const plate = root.getObjectByName('crossvault-stationary-etched-plate')!, held = plate.matrixWorld.clone()
      const statics = root.children.filter(c => c.name.startsWith('crossvault-static-')) as THREE.Mesh[]
      expect(statics.map(m => m.name)).toEqual(expect.arrayContaining(['crossvault-static-wall-steel', 'crossvault-static-service-plate', 'crossvault-static-machined-trim', 'crossvault-static-core-hull', 'crossvault-static-blackened-hardware']))
      for (const mesh of statics) {
        const material = mesh.material as THREE.MeshStandardMaterial
        expect(material.isMeshStandardMaterial).toBe(true)
        expect(material.normalMap && material.roughnessMap && material.metalnessMap && material.map).toBeTruthy()
        expect(mesh.geometry.getAttribute('uv')).toBeDefined()
      }
      const stats = scene.inspect()
      expect(stats.struts).toBe(8); expect(stats.gates).toBe(4); expect(stats.fixtures).toBeGreaterThan(500); expect(stats.plates).toBeGreaterThan(30)
      for (let i = 0; i < 8; i++) expect(root.getObjectByName(`crossvault-strut-${i}`)).toBeDefined()
      for (const { value } of CROSSVAULT_PATTERNS) {
        scene.apply(read, { ...input, pattern: value, phase: 8, drop: 1 }); root.updateMatrixWorld(true)
        expect(plate.matrixWorld.equals(held)).toBe(true)
      }
      expect(scene.estimateAdditionalGpuBytes()).toBeGreaterThan(2 * 1024 * 1024)
    } finally { scene.dispose(); scene.dispose() }
  })

  it('lights the whole depth of the tunnel and lets each program and the score steer it', () => {
    const root = new THREE.Group(), scene = build(root)
    try {
      const hexes = root.getObjectByName('crossvault-hex-leds') as THREE.InstancedMesh
      const levels = () => Array.from({ length: hexes.count }, (_, i) => { const c = new THREE.Color(); hexes.getColorAt(i, c); return c.r + c.g + c.b })
      const zoneSum = (v: number[]) => { const z = new Array(6).fill(0); v.forEach((x, i) => { z[Math.min(5, Math.floor(i / (v.length / 6)))] += x }); return z as number[] }
      scene.apply(read, input)
      const idle = levels()
      expect(zoneSum(idle).every(v => v > 0)).toBe(true)
      const seen = new Set<string>()
      for (const { value } of CROSSVAULT_PATTERNS) { scene.apply(read, { ...input, pattern: value, routePhase: .35, phase: 5, kick: 1, build: .7, drop: .6 }); seen.add(levels().map(v => v.toFixed(1)).join()) }
      expect(seen.size).toBeGreaterThanOrEqual(7)
      const farZone = (v: number[]) => zoneSum(v)[5]!
      scene.apply(read, input); const before = farZone(levels())
      scene.apply({ ...read, level: (id: string) => id === 'zone:5' ? 1 : 0 }, input)
      expect(farZone(levels())).toBeGreaterThan(before * 1.3)
      const strutLamp = (root.getObjectByName('crossvault-strut-3') as THREE.Group).children.find(c => (c as THREE.Mesh).material && ((c as THREE.Mesh).material as THREE.Material).name === 'strut-glow-3') as THREE.Mesh
      const glow = () => (strutLamp.material as THREE.MeshBasicMaterial).color.r
      scene.apply(read, input); const quiet = glow()
      scene.apply({ ...read, held: (i: number) => i === 3 ? 1 : 0 }, input)
      expect(glow()).toBeGreaterThan(quiet)
    } finally { scene.dispose() }
  })

  it('fits actual transformed wide/tall/deep multi-mesh fronts, hides the source and preserves materials', () => {
    const root = new THREE.Group(), scene = build(root)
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
        for (const { value } of CROSSVAULT_PATTERNS) scene.apply(read, { ...input, pattern: value, drop: 1, phase: 12 })
        expect(material.color.getHex()).toBe(0xfa2345); expect(material.roughness).toBe(.73)
        expect(source.position.toArray()).toEqual([0, 0, 0]); expect(source.rotation.toArray().slice(0, 3)).toEqual([0, 0, 0])
        scene.detachModel(source); expect(scene.etching.inspect().sourceAttached).toBe(false)
        material.dispose(); geometry.dispose()
      }
    } finally { scene.dispose() }
  })

  it('stands four kinds of lit fixture 6 to 8 inches off the face of every ring', () => {
    const root = new THREE.Group(), scene = build(root)
    try {
      const lamps = ['tube', 'beacon', 'projector', 'blade'].map(kind => root.getObjectByName(`crossvault-ring-lamps-${kind}`) as THREE.InstancedMesh)
      expect(lamps.reduce((sum, mesh) => sum + mesh.count, 0)).toBe(22 * 8 * 2)
      // Everything solid or lit, as points: the merged ring hardware plus every lens instance.
      const points: THREE.Vector3[] = [], matrix = new THREE.Matrix4()
      const collect = (mesh: THREE.Mesh, at?: THREE.Matrix4) => {
        const position = mesh.geometry.getAttribute('position')
        for (let v = 0; v < position.count; v++) { const point = new THREE.Vector3().fromBufferAttribute(position, v); points.push(at ? point.applyMatrix4(at) : point) }
      }
      root.children.filter(c => c.name.startsWith('crossvault-static-')).forEach(c => collect(c as THREE.Mesh))
      for (const mesh of lamps) for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, matrix); collect(mesh, matrix) }
      // The inner face of a ring sits 6.2 - 0.62 m from the axis; measure how far each fitting comes off it.
      const face = 6.2 - 0.62
      for (const ringZ of [12, 9, 6, 3]) for (let k = 0; k < 8; k++) for (const side of [-1, 1]) {
        const c = Math.cos(k * Math.PI / 4), sn = Math.sin(k * Math.PI / 4)
        let reach = 0
        for (const p of points) {
          const radial = p.x * c + p.y * sn, u = p.x * sn - p.y * c
          if (Math.abs(p.z - ringZ) > 0.3 || Math.abs(u - side * 1.25) > 0.45 || radial < face - 0.5 || radial > face) continue
          reach = Math.max(reach, face - radial)
        }
        expect(reach / 0.0254).toBeGreaterThanOrEqual(6)
        expect(reach / 0.0254).toBeLessThanOrEqual(8)
      }
      const brightness = () => { const c = new THREE.Color(); let sum = 0; for (let i = 0; i < lamps[0]!.count; i++) { lamps[0]!.getColorAt(i, c); sum += c.r + c.g + c.b } return sum }
      scene.apply(read, input); const quiet = brightness()
      scene.apply({ ...read, n: (key: string, fallback: number) => key === 'snare' || key === 'kick' ? 1 : fallback }, input)
      expect(brightness()).toBeGreaterThan(quiet)
    } finally { scene.dispose() }
  })

  it('welds the logo to the plate as raised geometry with its back on the surface', () => {
    const root = new THREE.Group(), scene = build(root)
    const material = new THREE.MeshStandardMaterial(), geometry = new THREE.BoxGeometry(4, 4, 2)
    try {
      const source = new THREE.Group(), mesh = new THREE.Mesh(geometry, material)
      mesh.position.set(1, 2, -3); source.add(mesh)
      scene.attachModel(source)
      const logo = root.getObjectByName('crossvault-welded-logo')!
      const plate = root.getObjectByName('crossvault-stationary-etched-plate')!
      for (const [depth, height] of [[0.045, 0.135], [0.09, 0.27], [0, 0]] as const) {
        scene.apply({ ...read, n: (key: string, fallback: number) => key === 'etch-depth' ? depth : fallback }, input)
        root.updateMatrixWorld(true)
        const box = new THREE.Box3().setFromObject(logo)
        expect(box.min.z).toBeCloseTo(plate.position.z, 5)
        expect(box.max.z - plate.position.z).toBeCloseTo(height, 5)
        expect(box.getSize(new THREE.Vector3()).x).toBeCloseTo(2.3, 5)
      }
      expect((logo.children[0]!.children[0] as THREE.Mesh).material).not.toBe(material)
      expect(mesh.material).toBe(material)
      scene.apply({ ...read, on: (key: string) => key !== 'model-visible' }, input)
      expect(logo.visible).toBe(false)
      scene.detachModel(source)
      expect(logo.children).toHaveLength(0)
    } finally { scene.dispose(); material.dispose(); geometry.dispose() }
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
    const performance = new CrossvaultPerformance(() => .5)
    let live = .9
    const authored: Record<string, number> = { 'arm-articulation': .45, 'armor-deployment': .35, 'armor-articulation': .3, 'jaw-opening': .25, 'rear-travel': .35 }
    const parameters = { get: (key: string) => key === 'motion-safety' ? 'lockoff' : key in authored ? live : undefined, getAuthored: (key: string) => authored[key] }
    const frame = { contextGeneration: 1, timestampMs: 0, elapsedTimeSec: 0, deltaTimeSec: 0, audio: null, transport: null, mood: null }
    performance.update({ frame, parameters } as unknown as Cinema2ModuleUpdateContext)
    const held = crossvaultPose(0, performance.inputs)
    live = .1
    performance.update({ frame: { ...frame, timestampMs: 100, elapsedTimeSec: .1, deltaTimeSec: .1 }, parameters } as unknown as Cinema2ModuleUpdateContext)
    const current = crossvaultPose(0, performance.inputs)
    for (const key of ['travel','hinge','elbow','jaw','rear'] as const) expect(current[key]).toBe(held[key])
    expect(performance.phase).toBe(0)
  })
})
