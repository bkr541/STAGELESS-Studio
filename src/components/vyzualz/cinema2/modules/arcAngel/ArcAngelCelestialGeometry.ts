import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { ArcAngelPerformance } from './ArcAngelPerformance'
import { clamp01 } from './ArcAngelDomain'
import { blendArcAngelStage } from './ArcAngelPatterns'
import { ArcAngelCelestialField } from './ArcAngelCelestialField'
import { arcAngelCrystalRim } from './ArcAngelCrystal'
import { ArcAngelChiOrbs, ArcAngelTimeOrbs } from './ArcAngelOrbs'
import { arcAngelFlight, arcAngelSpin } from './ArcAngelFlight'

type ColoredInstances = { mesh: Three.InstancedMesh; blends: number[] }
type Satellite = { root: Three.Group; base: Three.Vector3; size: number; frame?: Three.MeshStandardMaterial; core?: Three.MeshBasicMaterial; colors?: ColoredInstances[]; orb?: Three.MeshStandardMaterial }
const TAU = Math.PI * 2

/** The owner-supplied orb models: Orb of Chi rides inside the artifacts, Time Orb flies on its own. */
export type ArcAngelOrbModels = { chi?: Three.Object3D; time?: Three.Object3D }

/** Reference-built solid geometry. All motion follows the existing performance clock and permissions. */
export class ArcAngelCelestialGeometry {
  readonly root: Three.Group
  private readonly diagram: Three.Group
  private readonly geometry = new Set<Three.BufferGeometry>()
  private readonly materials = new Set<Three.Material>()
  private readonly satellites: Satellite[] = []
  private readonly field: ArcAngelCelestialField
  private readonly orbs: ArcAngelChiOrbs | null
  private readonly timeOrbs: ArcAngelTimeOrbs | null
  private readonly axis: Three.Vector3
  private readonly wires: Three.MeshBasicMaterial[] = []
  private readonly arcs: { root: Three.Mesh; material: Three.MeshBasicMaterial; cool: boolean; angle: number }[] = []
  private readonly diagramLines: ColoredInstances
  private readonly nodes: ColoredInstances
  private readonly lineMaterial: Three.MeshBasicMaterial
  private readonly nodeMaterial: Three.MeshBasicMaterial
  private readonly warm: Three.Color
  private readonly cool: Three.Color
  private readonly color: Three.Color
  private disposed = false

  constructor(private readonly lib: Cinema2ThreeLibrary, parent: Three.Object3D, models: ArcAngelOrbModels = {}) {
    const T = lib.THREE
    this.warm = new T.Color(); this.cool = new T.Color(); this.color = new T.Color(); this.axis = new T.Vector3()
    this.root = new T.Group(); this.root.name = 'arc-angel-celestial-geometry'; parent.add(this.root)
    this.diagram = new T.Group(); this.diagram.name = 'arc-angel-celestial-diagram'; this.diagram.position.set(0, .55, -2.4); this.root.add(this.diagram)
    for (const [index, radius] of [4.6, 5.15, 5.55].entries()) {
      const ring = new T.Group(); ring.name = `arc-angel-celestial-circle-${index}`; ring.position.z = -index * .12; this.diagram.add(ring)
      for (let side = 0; side < 2; side++) {
        const material = this.mat(new T.MeshBasicMaterial({ transparent: true, opacity: .7 }))
        const half = new T.Mesh(this.geo(new T.TorusGeometry(radius, .009, 5, 144, Math.PI)), material)
        half.rotation.z = side ? -Math.PI / 2 : Math.PI / 2; ring.add(half); this.wires.push(material)
      }
    }
    for (const [angle, cool] of [[.72, true], [2.05, false], [3.94, false], [5.2, true]] as const) {
      const material = this.mat(new T.MeshBasicMaterial())
      const arc = new T.Mesh(this.geo(new T.TorusGeometry(5.15, .028, 8, 40, .46)), material)
      arc.name = 'arc-angel-celestial-luminous-arc'; arc.rotation.z = angle; arc.position.z = .035; this.diagram.add(arc)
      this.arcs.push({ root: arc, material, cool, angle })
    }
    const vertices: Three.Vector3[] = [], segments: [Three.Vector3, Three.Vector3][] = []
    const polygon = (count: number, radius: number, offset: number) => {
      const points = Array.from({ length: count }, (_, i) => new T.Vector3(Math.cos(offset + i * TAU / count) * radius, Math.sin(offset + i * TAU / count) * radius, .06))
      points.forEach((point, i) => { vertices.push(point); segments.push([point, points[(i + 1) % count]!]) })
    }
    polygon(3, 5.35, Math.PI / 2); polygon(3, 5.35, -Math.PI / 2)
    polygon(6, 2.05, Math.PI / 2); polygon(6, 2.85, Math.PI / 2)
    segments.push([new T.Vector3(0, -5.55, 0), new T.Vector3(0, 5.55, 0)], [new T.Vector3(-5.55, 0, 0), new T.Vector3(5.55, 0, 0)])
    vertices.push(...[[-5.55, 0], [5.55, 0], [0, 5.55], [0, -5.55]].map(([x, y]) => new T.Vector3(x, y, .06)))
    this.lineMaterial = this.mat(new T.MeshBasicMaterial())
    this.diagramLines = this.bars(segments, this.geo(new T.CylinderGeometry(.009, .009, 1, 5)), this.lineMaterial, this.diagram)
    this.diagramLines.mesh.name = 'arc-angel-celestial-triangles-and-hexagons'
    this.nodeMaterial = this.mat(new T.MeshBasicMaterial())
    const nodes = new T.InstancedMesh(this.geo(new T.SphereGeometry(.052, 10, 8)), this.nodeMaterial, vertices.length)
    nodes.name = 'arc-angel-celestial-intersection-nodes'
    const dummy = new T.Object3D()
    vertices.forEach((point, i) => { dummy.position.copy(point); dummy.updateMatrix(); nodes.setMatrixAt(i, dummy.matrix) })
    this.diagram.add(nodes); this.nodes = { mesh: nodes, blends: vertices.map(p => clamp01(.5 + p.x / 5)) }

    const beam = this.geo(new T.CylinderGeometry(.038, .038, 1, 8))
    const tetra = this.geo(new T.BufferGeometry().setFromPoints([new T.Vector3(0, 1, .35), new T.Vector3(-.866, -.5, .35), new T.Vector3(.866, -.5, .35), new T.Vector3(0, 0, -.95)]))
    tetra.setIndex([0, 1, 2, 0, 3, 1, 0, 2, 3, 1, 3, 2]); tetra.computeVertexNormals()
    const diamond = this.geo(new T.OctahedronGeometry(1, 0))
    const orbGeometry = this.geo(new T.IcosahedronGeometry(1, 0))
    // Nonindexed triangular faces preserve the crisp mineral-like faceting in the supplied studies.
    const positions = orbGeometry.getAttribute('position'), colors = new Float32Array(positions.count * 3)
    for (let i = 0; i < positions.count; i++) { const tone = .62 + .38 * ((Math.floor(i / 3) * 7 % 19) / 18); colors.set([tone, tone, tone], i * 3) }
    orbGeometry.setAttribute('color', new T.BufferAttribute(colors, 3))
    const specs = [
      { shape: 'tetrahedron', x: -6.6, y: -2.6, z: -.6, size: .95 },
      { shape: 'tetrahedron', x: 7.2, y: -3.2, z: -.8, size: 1.05 },
      { shape: 'diamond', x: -4.8, y: -4.2, z: -.2, size: .62 },
      { shape: 'diamond', x: 10.4, y: 1.6, z: -4, size: .77 },
      { shape: 'orb', x: -10.6, y: 2.4, z: -4, size: .42 },
      { shape: 'orb', x: 5.2, y: -2.4, z: .2, size: .36 },
      { shape: 'orb', x: 4.2, y: -4.6, z: -.4, size: .48 },
    ]
    for (const [index, spec] of specs.entries()) {
      const root = new T.Group(); root.name = `arc-angel-celestial-${spec.shape}-${index}`; root.position.set(spec.x, spec.y, spec.z); root.scale.setScalar(spec.size); this.root.add(root)
      const satellite: Satellite = { root, base: root.position.clone(), size: spec.size }
      if (spec.shape === 'orb') {
        satellite.orb = arcAngelCrystalRim(this.mat(new T.MeshStandardMaterial({ flatShading: true, vertexColors: true, metalness: .25, roughness: .46, transparent: true, opacity: .42, depthWrite: false })))
        const mesh = new T.Mesh(orbGeometry, satellite.orb); mesh.receiveShadow = true; mesh.renderOrder = 3; root.add(mesh)
      } else {
        satellite.frame = this.mat(new T.MeshStandardMaterial({ metalness: .45, roughness: .3 }))
        satellite.core = this.mat(new T.MeshBasicMaterial())
        const edges = this.geo(new T.EdgesGeometry(spec.shape === 'diamond' ? diamond : tetra)), positions = edges.getAttribute('position')
        const segments: [Three.Vector3, Three.Vector3][] = []
        for (let i = 0; i < positions.count; i += 2) segments.push([new T.Vector3().fromBufferAttribute(positions, i), new T.Vector3().fromBufferAttribute(positions, i + 1)])
        const frame = this.bars(segments, beam, satellite.frame, root)
        const core = this.bars(segments, beam, satellite.core, root, .3)
        frame.mesh.name = 'arc-angel-open-cage-bars'; core.mesh.name = 'arc-angel-open-cage-light'
        satellite.colors = [frame, core]
      }
      this.satellites.push(satellite)
    }
    const edgePairs = (solid: Three.BufferGeometry) => {
      const edges = new T.EdgesGeometry(solid), points = edges.getAttribute('position')
      const pairs = Array.from({ length: points.count / 2 }, (_, i) => [new T.Vector3().fromBufferAttribute(points, i * 2), new T.Vector3().fromBufferAttribute(points, i * 2 + 1)] as const)
      edges.dispose(); return pairs
    }
    this.field = new ArcAngelCelestialField(lib, this.root, {
      beam: this.geo(new T.CylinderGeometry(.038, .038, 1, 5)), orb: orbGeometry, edges: { tetrahedron: edgePairs(tetra), diamond: edgePairs(diamond) },
    }, material => this.mat(material))
    const geometry = <G extends Three.BufferGeometry>(g: G) => this.geo(g), material = <M extends Three.Material>(m: M) => this.mat(m)
    this.orbs = models.chi ? new ArcAngelChiOrbs(lib, this.root, specs.length + this.field.count, models.chi, geometry, material) : null
    this.timeOrbs = models.time ? new ArcAngelTimeOrbs(lib, this.root, models.time, geometry, material) : null
  }
  private geo<G extends Three.BufferGeometry>(g: G): G { this.geometry.add(g); return g }
  private mat<M extends Three.Material>(m: M): M { this.materials.add(m); return m }
  private bars(segments: [Three.Vector3, Three.Vector3][], geometry: Three.BufferGeometry, material: Three.Material, parent: Three.Group, width = 1): ColoredInstances {
    const T = this.lib.THREE, mesh = new T.InstancedMesh(geometry, material, segments.length), dummy = new T.Object3D(), direction = new T.Vector3(), up = new T.Vector3(0, 1, 0)
    const blends: number[] = []
    segments.forEach(([start, end], i) => {
      direction.subVectors(end, start); const length = direction.length()
      dummy.position.addVectors(start, end).multiplyScalar(.5)
      // The narrow luminous inlay sits on the frame's front surface, outside its opaque metal.
      if (width < 1) dummy.position.z += .038
      dummy.quaternion.setFromUnitVectors(up, direction.normalize()); dummy.scale.set(width, length, width); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix)
      blends.push(clamp01(.5 + dummy.position.x / (parent === this.diagram ? 5 : 1.4)))
    })
    parent.add(mesh); return { mesh, blends }
  }
  private palette(instances: ColoredInstances) {
    instances.blends.forEach((blend, i) => instances.mesh.setColorAt(i, this.color.copy(this.warm).lerp(this.cool, blend)))
    if (instances.mesh.instanceColor) instances.mesh.instanceColor.needsUpdate = true
  }
  /** Mean brightness of the diagram's left and right intersection nodes, for the lights that spill from them onto the figure. */
  readonly glow = { left: 0, right: 0 }
  apply(p: ArcAngelPerformance, gain: number, quality = 'high') {
    if (this.disposed) return
    const n = (key: string, fallback: number) => p.n(key, fallback), phase = p.phase, time = p.ambient ?? phase
    const response = (key: string) => p.response[key] ?? 0
    const cue = blendArcAngelStage(p.weights, phase)
    const motion = p.safety * n('movement', .95), density = n('environment-density', .55)
    const hit = clamp01(response('kick') * .4 + response('snare') * .28 + response('drop') * .7) * n('flash-accents', .45)
    // Each family of diagram elements follows its own part of the music: the outer figures the low end, the inner ones the mids and highs.
    const band = { bass: clamp01((response('sub') + response('bass')) * .5), mid: clamp01(response('mid')), high: clamp01((response('high') + response('air')) * .5), energy: clamp01(response('energy')) }
    const warm = p.color('primary'), cool = p.color('secondary')
    this.warm.setRGB(warm[0]!, warm[1]!, warm[2]!, this.lib.THREE.SRGBColorSpace); this.cool.setRGB(cool[0]!, cool[1]!, cool[2]!, this.lib.THREE.SRGBColorSpace)
    const ringGain = n('ring-intensity', .8) * gain
    this.diagram.visible = density > 0 && ringGain > 0
    this.diagram.scale.z = p.n('spatial-depth', 1, .6, 1.5)
    // A steady turn and a slow sway from the free-running clock; the music adds accumulated travel on top, never a jump in angle.
    const turn = motion * n('ring-rotation', .65), spin = p.spin ?? 0
    this.diagram.rotation.set(motion * .035 * Math.sin(time * .23), motion * .055 * Math.sin(time * .17 + 1), turn * (time * .06 + spin * .04))
    const ringBands = [band.high, band.mid, band.bass]
    this.wires.forEach((material, i) => {
      const ring = i >> 1, local = blendArcAngelStage(p.weights, phase, ring * 4 + (i & 1) * 2, ring)
      material.color.copy(i % 2 ? this.cool : this.warm).multiplyScalar((.65 + ringGain) * (.7 + .6 * local.floor + ringBands[ring]! + .6 * hit)); material.opacity = .32 + density * .5
    })
    const arcLevel = .75 + .8 * band.high + .5 * band.energy
    this.arcs.forEach(arc => { arc.root.rotation.z = arc.angle + turn * (time * .14 + spin * .09); arc.material.color.copy(arc.cool ? this.cool : this.warm).multiplyScalar(ringGain * n('fixture-lighting', .8) * (5 + cue.floor + hit * 1.5) * arcLevel) })
    this.lineMaterial.color.setScalar(ringGain * (.9 + density * .65 + hit * .8))
    this.nodeMaterial.color.setScalar(ringGain * n('crown-reactor', .8) * (8 + cue.crown + hit * 2))
    this.nodes.mesh.visible = n('crown-reactor', .8) > 0
    // Orbit Markers controls the intersection lights as well as the fine diagram structure.
    this.nodeMaterial.color.multiplyScalar(n('pillar-lighting', .85))
    // Per-element light: every bar and node is lit on its own by its pattern cue and band, so the pattern visibly travels across the diagram.
    const lineBands = [band.mid, band.high, band.bass, band.energy], nodeBands = [band.bass, band.high, band.mid, band.energy]
    this.diagramLines.blends.forEach((blend, i) => {
      const group = i < 6 ? 0 : i < 12 ? 1 : i < 18 ? 2 : 3, local = blendArcAngelStage(p.weights, phase, i % 12, group)
      this.diagramLines.mesh.setColorAt(i, this.color.copy(this.warm).lerp(this.cool, blend).multiplyScalar(.55 + .55 * local.conduit + lineBands[group]! + .9 * hit))
    })
    if (this.diagramLines.mesh.instanceColor) this.diagramLines.mesh.instanceColor.needsUpdate = true
    let left = 0, right = 0, leftCount = 0, rightCount = 0
    this.nodes.blends.forEach((blend, i) => {
      const group = i < 6 ? 0 : i < 12 ? 1 : i < 18 ? 2 : 3, local = blendArcAngelStage(p.weights, phase, i % 12, group)
      const level = .5 + .7 * local.fixture + 1.2 * nodeBands[group]! + 1.1 * hit
      this.nodes.mesh.setColorAt(i, this.color.copy(this.warm).lerp(this.cool, blend).multiplyScalar(level))
      if (blend < .45) { left += level; leftCount++ } else if (blend > .55) { right += level; rightCount++ }
    })
    if (this.nodes.mesh.instanceColor) this.nodes.mesh.instanceColor.needsUpdate = true
    this.glow.left = leftCount ? left / leftCount : 0; this.glow.right = rightCount ? right / rightCount : 0
    // The satellites carry their own motion: each floats on an orbit of its own and tumbles on all three axes at its own rate.
    const float = motion * n('platform-movement', .6), turning = motion * n('fixture-movement', .7)
    this.orbs?.begin()
    this.field.apply(p, gain, quality, this.warm, this.cool, this.orbs)
    for (const [index, satellite] of this.satellites.entries()) {
      const seed = index * 1.713
      satellite.root.visible = n('fragment-formation', .7) > 0
      satellite.root.scale.setScalar(satellite.size * (.65 + .5 * n('fragment-formation', .7)))
      arcAngelFlight(satellite.root.position, satellite.base, seed, index, time, float)
      arcAngelSpin(satellite.root, this.axis, seed, index, time, turning)
      const level = .75 + .6 * blendArcAngelStage(p.weights, phase, index * 2, index % 4).fragment + (index % 2 ? band.high : band.bass) + hit
      if (satellite.frame && satellite.core && satellite.colors) {
        satellite.colors.forEach(instances => this.palette(instances))
        const structural = p.color('structural')
        satellite.frame.color.setRGB(structural[0]!, structural[1]!, structural[2]!, this.lib.THREE.SRGBColorSpace).lerp(this.color.setScalar(.65), .5)
        satellite.core.color.setScalar(gain * n('platform-lighting', .8) * (5 + cue.fragment * .6 + hit) * level)
        satellite.colors[1]!.mesh.visible = n('platform-lighting', .8) > 0
      }
      this.orbs?.add(satellite.root.position, satellite.root.scale.x * (satellite.orb ? .6 : .46), seed)
      if (satellite.orb) {
        const body = p.color('body'); satellite.orb.color.setRGB(body[0]!, body[1]!, body[2]!, this.lib.THREE.SRGBColorSpace)
        // The faceted orbs glow from within in step with the diagram instead of staying dull grey.
        satellite.orb.emissive.copy(index % 2 ? this.cool : this.warm).multiplyScalar(gain * n('platform-lighting', .8) * (level - .6) * .22)
      }
    }
    const formation = n('fragment-formation', .7), brightness = gain / .75 * (.4 + .75 * n('platform-lighting', .8)) * (1 + .6 * hit + .25 * band.high)
    this.orbs?.end(formation > 0 && n('platform-lighting', .8) > 0, time, brightness)
    this.timeOrbs?.apply({ time, travel: float, spin: turning, visible: formation > 0, size: .65 + .5 * formation, brightness, quality })
  }
  inspect() { return { ringCount: 3, celestialSatellites: 7, celestialTetrahedra: 2, celestialDiamondCages: 2, celestialOrbs: 3, celestialFieldObjects: this.field.count, celestialTimeOrbs: this.timeOrbs?.count ?? 0, celestialDiagramNodes: this.nodes.mesh.count, celestialDiagramSegments: this.diagramLines.mesh.count } }
  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.root.traverse(object => { if ((object as Three.InstancedMesh).isInstancedMesh) (object as Three.InstancedMesh).dispose() })
    this.geometry.forEach(geometry => geometry.dispose()); this.materials.forEach(material => material.dispose())
    this.root.removeFromParent(); this.root.clear()
  }
}
