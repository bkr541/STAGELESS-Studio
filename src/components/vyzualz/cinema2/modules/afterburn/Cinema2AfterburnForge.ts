import type * as T from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { Cinema2RenderQualityLevel } from '../../contracts/Cinema2NativePresetManifest'
import { Cinema2AfterburnPerformance, clamp01 } from './Cinema2AfterburnPerformance'
import { AFTERBURN_FLOOR_Y as FLOOR } from './Cinema2AfterburnTypography'
import { createAfterburnLava, type AfterburnLavaUniforms } from './Cinema2AfterburnLava'

/** A spatial sample of the existing blended thermal field, never a second heat integrator. */
export function sampleAfterburnApparatus(p: Cinema2AfterburnPerformance, x: number, y: number) {
  const phase = p.phase, cycle = (phase * (.35 + p.n('conductivity', .5) * 1.2)) % 1
  const width = .07 + p.n('hotZoneWidth', .42) * .32
  const front = (position: number, target: number) => Math.exp(-Math.pow((position - target) / width, 2))
  const heat = p.stored, pulse = .5 + .5 * Math.sin(phase * Math.PI * 2)
  const lanes = [
    .28 + (1 - smooth(.12 + cycle * .72, .42 + cycle * .55, y)) * (.38 + heat * .5),
    .08 + (front(x, cycle * .5) + front(x, 1 - cycle * .5)) * (.35 + heat * .4),
    .07 + front(x, cycle) * (.55 + heat * .25),
    .025 + front(x, (phase * .27) % 1) * Math.pow(1 - cycle, 3) * .65,
    .58 + heat * .35,
    .03 + (1 - cycle) * (.16 + heat * .35) * (1 - y * .6),
    .04 + (.5 + .5 * Math.sin(phase * Math.PI * 2 + x * Math.PI)) * .55,
    .05 + front(y, 1 - cycle) * .55 + (1 - y) * .22,
    .08 + pulse * (.25 + heat * .35),
    .018 + (1 - y) * (.05 + heat * .1),
  ]
  return clamp01(lanes.reduce((sum, value, i) => sum + value * p.weights[i]!, 0) + p.kick * (1 - y) * .15 + p.snare * front(x, cycle) * .1 + p.drop * .22)
}
function smooth(a: number, b: number, x: number) { const t = clamp01((x - a) / Math.max(.001, b - a)); return t * t * (3 - 2 * t) }
interface ThermalSurface { material: T.MeshStandardMaterial; temperatures: { value: T.Vector3 }; rank: number; floor: boolean }

/** Static, instanced chamber; only temperatures and louver matrices change during playback. */
export class Cinema2AfterburnForge {
  readonly root: T.Group
  readonly steel: T.MeshStandardMaterial
  readonly recess: T.MeshStandardMaterial
  private readonly lava: ReturnType<typeof createAfterburnLava>
  private readonly lavaUniforms: AfterburnLavaUniforms
  private readonly trim: T.MeshStandardMaterial
  private readonly box: T.BoxGeometry
  private readonly tiers = new Map<Cinema2RenderQualityLevel, { core: T.CylinderGeometry; cap: T.CylinderGeometry; ring: T.TorusGeometry; helix: T.TubeGeometry }>()
  private readonly tierMeshes: { mesh: T.Mesh; kind: 'core' | 'cap' | 'ring' | 'helix' }[] = []
  private readonly thermal: ThermalSurface[] = []
  private readonly shutters: T.InstancedMesh
  private readonly instances: T.InstancedMesh[] = []
  private readonly dummy: T.Object3D
  private readonly energy: { value: number }
  private readonly primary: { value: T.Color }
  private readonly secondary: { value: T.Color }
  private readonly accent: { value: T.Color }
  private disposed = false
  constructor(private readonly library: Cinema2ThreeLibrary, lavaModel: T.Object3D) {
    const { THREE } = library
    this.root = new THREE.Group(); this.root.name = 'afterburn-induction-forge'
    this.box = new THREE.BoxGeometry(1, 1, 1)
    this.steel = new THREE.MeshStandardMaterial({ metalness: .74, roughness: .59 })
    this.recess = new THREE.MeshStandardMaterial({ metalness: .7, roughness: .66 })
    this.trim = new THREE.MeshStandardMaterial({ metalness: .82, roughness: .5 })
    this.dummy = new THREE.Object3D()
    this.energy = { value: 0 }; this.primary = { value: new THREE.Color() }; this.secondary = { value: new THREE.Color() }; this.accent = { value: new THREE.Color() }
    const buckets = new Map<T.MeshStandardMaterial, number[][]>()
    const block = (m: T.MeshStandardMaterial, x: number, y: number, z: number, w: number, h: number, d: number) => {
      const bucket = buckets.get(m) ?? []; bucket.push([x, y, z, w, h, d]); buckets.set(m, bucket)
    }
    // Nine recessed wall modules extend above the hero frame. Raised rails hold the conduits.
    block(this.recess, 0, FLOOR + 2.9, -3.83, 12, 5.8, .22)
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * .93
      block(this.steel, x, FLOOR + 2.75, -3.57, .85, 5.5, .23)
      block(this.trim, x - .40, FLOOR + 2.75, -3.39, .045, 5.5, .10)
      block(this.recess, x + .16, FLOOR + 3.02, -3.43, .065, 4.7, .02)
      const thermal = this.surface(i / 8, false, false)
      this.mesh(this.box, thermal, [x + .16, FLOOR + 3.02, -3.409], [.018, 4.65, .018])
      block(this.recess, x, FLOOR + .50, -3.32, .72, 1.0, .29)
      block(this.trim, x, FLOOR + 1.01, -3.18, .74, .045, .08)
      this.mesh(this.box, thermal, [x, FLOOR + .65, -3.15], [.43, .48, .025])
    }
    this.lavaUniforms = { temperatures: { value: new THREE.Vector3() }, energy: this.energy, phase: { value: 0 }, primary: this.primary, secondary: this.secondary, accent: this.accent }
    this.lava = createAfterburnLava(library, lavaModel, this.lavaUniforms, this.steel); this.root.add(this.lava.root)
    const foundation = this.surface(.5, true, false)
    block(this.recess, 0, FLOOR + .025, .40, 8.6, .07, .12)
    this.mesh(this.box, foundation, [0, FLOOR + .064, .40], [8.45, .014, .025])
    for (const quality of ['high', 'medium', 'low'] as const) {
      const radial = quality === 'high' ? 40 : quality === 'medium' ? 32 : 24
      class Helix extends THREE.Curve<T.Vector3> {
        constructor() { super() }
        getPoint(t: number, target = new THREE.Vector3()) { const angle = Math.PI * .15 + t * Math.PI * 10; return target.set(.73 * Math.cos(angle), -1.20 + t * 2.4, .73 * Math.sin(angle)) }
      }
      this.tiers.set(quality, {
        core: new THREE.CylinderGeometry(.59, .59, 3.0, radial, 1),
        cap: new THREE.CylinderGeometry(.78, .78, .27, radial, 1),
        ring: new THREE.TorusGeometry(.603, .025, 4, radial),
        helix: new THREE.TubeGeometry(new Helix(), quality === 'high' ? 160 : quality === 'medium' ? 128 : 96, .047, quality === 'high' ? 8 : 6, false),
      })
    }
    for (const [i, sign] of [-1, 1].entries()) {
      const x = sign * 4.66, y = FLOOR + 1.75, z = -1.75
      block(this.recess, x, y, z - .55, 1.6, 4.1, .25)
      const core = this.tierMesh('core', this.steel); core.position.set(x, y, z)
      for (const dy of [-1.61, 1.61]) { const cap = this.tierMesh('cap', this.trim); cap.position.set(x, y + dy, z) }
      for (const dy of [-1.05, -.35, .35, 1.05]) { const ring = this.tierMesh('ring', this.trim); ring.rotation.x = Math.PI / 2; ring.position.set(x, y + dy, z) }
      const coil = this.tierMesh('helix', this.surface(i, false, true)); coil.position.set(x, y, z)
    }
    for (const [material, transforms] of buckets) {
      const mesh = new THREE.InstancedMesh(this.box, material, transforms.length)
      transforms.forEach(([x, y, z, w, h, d], i) => { this.dummy.position.set(x!, y!, z!); this.dummy.scale.set(w!, h!, d!); this.dummy.rotation.set(0, 0, 0); this.dummy.updateMatrix(); mesh.setMatrixAt(i, this.dummy.matrix) })
      mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere(); this.root.add(mesh); this.instances.push(mesh)
    }
    this.shutters = new THREE.InstancedMesh(this.box, this.steel, 9); this.shutters.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.shutters.frustumCulled = false; this.root.add(this.shutters); this.instances.push(this.shutters)
  }
  private mesh(geometry: T.BufferGeometry, material: T.Material, position: number[], scale: number[]) {
    const mesh = new this.library.THREE.Mesh(geometry, material); mesh.position.fromArray(position); mesh.scale.fromArray(scale); this.root.add(mesh); return mesh
  }
  private tierMesh(kind: 'core' | 'cap' | 'ring' | 'helix', material: T.Material) {
    const mesh = this.mesh(this.tiers.get('high')![kind], material, [0, 0, 0], [1, 1, 1]); this.tierMeshes.push({ mesh, kind }); return mesh
  }
  private surface(rank: number, floor: boolean, copper: boolean) {
    const { THREE } = this.library, temperatures = { value: new THREE.Vector3() }
    const material = new THREE.MeshStandardMaterial({ metalness: copper ? .9 : .72, roughness: copper ? .4 : .5 })
    const energy = this.energy, primary = this.primary, secondary = this.secondary, accent = this.accent
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, { afTemperatures: temperatures, afEnergy: energy, afPrimary: primary, afSecondary: secondary, afAccent: accent })
      shader.vertexShader = 'varying float vAfHeight;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvAfHeight = ${copper ? '(position.y + 1.2) / 2.4' : floor ? 'position.x + .5' : 'position.y + .5'};`)
      shader.fragmentShader = 'varying float vAfHeight; uniform vec3 afTemperatures, afPrimary, afSecondary, afAccent; uniform float afEnergy;\n' + shader.fragmentShader
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float h = clamp(vAfHeight, 0., 1.);
        float temperature = h < .5 ? mix(afTemperatures.x, afTemperatures.y, h * 2.) : mix(afTemperatures.y, afTemperatures.z, h * 2. - 1.);
        vec3 thermal = mix(afSecondary, afPrimary, smoothstep(.12, .62, temperature));
        thermal = ${floor ? 'mix(afSecondary, afPrimary, .65)' : 'mix(thermal, afAccent, smoothstep(.75, 1., temperature) * .45)'};
        totalEmissiveRadiance += thermal * temperature * afEnergy * ${copper ? '1.2' : floor ? '2.8' : '3.0'};
      `)
    }
    material.customProgramCacheKey = () => `afterburn-apparatus-v2-${copper}-${floor}`
    this.thermal.push({ material, temperatures, rank, floor }); return material
  }
  apply(p: Cinema2AfterburnPerformance, quality: Cinema2RenderQualityLevel, structural: T.Color, primary: T.Color, secondary: T.Color, accent: T.Color) {
    this.steel.color.copy(structural).multiplyScalar(.58); this.recess.color.copy(structural).multiplyScalar(.30)
    this.trim.color.copy(structural).multiplyScalar(1.1)
    // Warm basalt, only lightly tinted by the structural colour.
    this.lava.crust.color.copy(structural).lerp(secondary, .18).multiplyScalar(.55)
    this.energy.value = p.n('emission', .72) * p.n('masterIntensity', .75)
    this.primary.value.copy(primary); this.secondary.value.copy(secondary); this.accent.value.copy(accent)
    for (const surface of this.thermal) {
      const { rank, temperatures, material, floor } = surface
      const copper = material.metalness > .8
      material.color.copy(copper ? primary : structural).lerp(copper ? secondary : structural, copper ? .22 : 0).multiplyScalar(copper ? .30 : .2)
      const floorBias = floor ? .18 + p.weights[7]! * .35 : 0
      temperatures.value.set(
        clamp01(sampleAfterburnApparatus(p, floor ? 0 : rank, 0) + floorBias),
        clamp01(sampleAfterburnApparatus(p, floor ? .5 : rank, floor ? 0 : .5) + floorBias),
        clamp01(sampleAfterburnApparatus(p, floor ? 1 : rank, floor ? 0 : 1) + floorBias),
      )
    }
    // The floor's heat runs across its width.
    const floorHeat = .18 + p.weights[7]! * .35
    this.lavaUniforms.temperatures.value.set(
      clamp01(sampleAfterburnApparatus(p, 0, 0) + floorHeat), clamp01(sampleAfterburnApparatus(p, .5, 0) + floorHeat), clamp01(sampleAfterburnApparatus(p, 1, 0) + floorHeat))
    this.lavaUniforms.phase.value = p.phase
    for (let i = 0; i < 9; i++) {
      const heat = sampleAfterburnApparatus(p, i / 8, 0)
      const aperture = p.n('ventAperture', .48) * (.25 + heat * .75)
      this.dummy.position.set((i - 4) * .93, FLOOR + .65, -3.08); this.dummy.scale.set(.56, .55, .07); this.dummy.rotation.set(-aperture * 1.18, 0, 0); this.dummy.updateMatrix(); this.shutters.setMatrixAt(i, this.dummy.matrix)
    }
    this.shutters.instanceMatrix.needsUpdate = true
    for (const { mesh, kind } of this.tierMeshes) mesh.geometry = this.tiers.get(quality)![kind]
  }
  geometries() { return new Set<T.BufferGeometry>([this.box, ...Array.from(this.tiers.values()).flatMap(tier => Object.values(tier))]) }
  /** The lava slab's geometry is the asset cache's: measured with the scene, never disposed here. */
  lavaGeometries() { return this.lava.geometries }
  /** The bridge already measures attached geometry; add only cache geometry absent from its tree and instance buffers. */
  additionalGpuBytes() {
    const attached = new Set<T.BufferGeometry>([this.box, ...this.tierMeshes.map(({ mesh }) => mesh.geometry)])
    let bytes = this.instances.reduce((sum, mesh) => sum + mesh.instanceMatrix.array.byteLength, 0)
    for (const g of this.geometries()) if (!attached.has(g)) bytes += geometryBytes(g)
    return bytes
  }
  inspect() { return { lavaMeshes: this.lava.geometries.size, wallPanels: 9, inductionAssemblies: 2, coilTurns: 5, foundationChannels: 1 } }
  dispose() {
    if (this.disposed) return; this.disposed = true
    for (const g of this.geometries()) g.dispose()
    for (const m of [this.steel, this.recess, this.trim, ...this.lava.materials, ...this.thermal.map(s => s.material)]) m.dispose()
    for (const mesh of this.instances) mesh.dispose()
    this.root.removeFromParent(); this.root.clear()
  }
}
export function geometryBytes(g: T.BufferGeometry) { return Object.values(g.attributes).reduce((sum, a) => sum + a.array.byteLength, g.index?.array.byteLength ?? 0) }
