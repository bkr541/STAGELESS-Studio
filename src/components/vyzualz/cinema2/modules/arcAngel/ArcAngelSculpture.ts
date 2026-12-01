import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { blendArcAngelPose, clamp01 } from './ArcAngelDomain'
import { blendArcAngelStage } from './ArcAngelPatterns'
import type { ArcAngelPerformance } from './ArcAngelPerformance'

type Arm = { shoulder: Three.Group; elbow: Three.Group; wrist: Three.Group; side: number; rank: number }
type Wing = { joints: Three.Group[]; feathers: Three.InstancedMesh[]; side: number }
const TAU = Math.PI * 2
const FEATHERS = 12

/** Original geometry and parent-relative joints. No downloaded mesh, clip, texture or skeleton. */
export class ArcAngelSculpture {
  readonly root: Three.Group
  readonly wrists: Three.Object3D[] = []
  private readonly geometry = new Set<Three.BufferGeometry>()
  private readonly materials = new Set<Three.Material>()
  private readonly arms: Arm[] = []
  private readonly wings: Wing[] = []
  private readonly legs: { hip: Three.Group; knee: Three.Group; side: number }[] = []
  private readonly halo: Three.Group
  private readonly head: Three.Group
  private readonly torso: Three.Group
  private readonly armor: Three.MeshStandardMaterial
  private readonly frame: Three.MeshStandardMaterial
  private readonly gold: Three.MeshStandardMaterial
  private readonly energy: Three.MeshStandardMaterial
  private readonly secondary: Three.MeshStandardMaterial
  private readonly dummy: Three.Object3D
  private readonly sphere: Three.SphereGeometry
  private readonly cylinder: Three.CylinderGeometry
  private readonly shell: Three.OctahedronGeometry
  private readonly feather: Three.BufferGeometry
  private disposed = false

  constructor(private readonly lib: Cinema2ThreeLibrary, parent: Three.Object3D) {
    const T = lib.THREE
    this.root = new T.Group(); this.root.name = 'arc-angel-original-automaton'; parent.add(this.root)
    this.dummy = new T.Object3D()
    this.armor = this.mat(new T.MeshStandardMaterial({ color: 0xd8cec0, metalness: .52, roughness: .3 }))
    this.frame = this.mat(new T.MeshStandardMaterial({ color: 0x181b22, metalness: .82, roughness: .35 }))
    this.gold = this.mat(new T.MeshStandardMaterial({ color: 0xc69a58, metalness: .85, roughness: .26 }))
    this.energy = this.mat(new T.MeshStandardMaterial({ color: 0x73401b, emissive: 0xffa442, emissiveIntensity: 1.4, metalness: .4, roughness: .24 }))
    this.secondary = this.mat(new T.MeshStandardMaterial({ color: 0x4c1912, emissive: 0xff401a, emissiveIntensity: .9, metalness: .5, roughness: .28 }))
    this.sphere = this.geo(new T.SphereGeometry(1, 16, 10))
    this.cylinder = this.geo(new T.CylinderGeometry(1, 1, 1, 12))
    this.shell = this.geo(new T.OctahedronGeometry(1, 1))
    this.feather = this.buildFeather()
    this.torso = new T.Group(); this.torso.name = 'sternum-pivot'; this.root.add(this.torso)
    this.add(this.torso, this.shell, this.frame, [0, .05, 0], [.58, 1.65, .35])
    // Floating overlapping rib plates expose a continuous dark articulated spine.
    for (let i = 0; i < 9; i++) {
      const y = 1.3 - i * .29, width = .48 - Math.max(0, i - 2) * .035
      this.add(this.torso, this.sphere, this.gold, [0, y, -.1], [.14, .115, .15])
      for (const side of [-1, 1]) {
        const rib = this.add(this.torso, this.shell, this.armor, [side * width * .48, y, .14], [width, .21, .31])
        rib.rotation.z = side * (.13 + i * .012)
        this.add(this.torso, this.shell, this.gold, [side * width * .88, y - .04, .20], [.05, .14, .13])
      }
    }
    this.add(this.torso, this.shell, this.gold, [0, .81, .37], [.28, .51, .17])
    this.add(this.torso, this.shell, this.energy, [0, .84, .51], [.16, .30, .09])
    this.add(this.torso, this.shell, this.armor, [0, -1.36, 0], [.55, .42, .36])
    this.head = new T.Group(); this.head.name = 'neck-pivot'; this.head.position.y = 1.52; this.torso.add(this.head)
    this.add(this.head, this.cylinder, this.gold, [0, .08, 0], [.13, .3, .13])
    this.add(this.head, this.shell, this.frame, [0, .64, 0], [.39, .61, .34])
    this.add(this.head, this.shell, this.armor, [0, .68, .18], [.34, .55, .25])
    for (const side of [-1, 1]) {
      const cheek = this.add(this.head, this.shell, this.gold, [side * .23, .53, .32], [.055, .31, .09]); cheek.rotation.z = -side * .3
      const eye = this.add(this.head, this.sphere, this.secondary, [side * .145, .75, .388], [.11, .025, .028]); eye.rotation.z = side * .16
      this.add(this.head, this.shell, this.armor, [side * .28, 1.08, -.02], [.09, .43, .16])
    }
    this.add(this.head, this.shell, this.gold, [0, 1.10, .26], [.075, .37, .08])
    // Five pairs of arms are mechanically distinct, with attached elbow, wrist and finger pivots.
    for (const side of [-1, 1]) for (let rank = 0; rank < 5; rank++) {
      const shoulder = new T.Group(); shoulder.name = `shoulder-${side}-${rank}`
      shoulder.position.set(side * (.48 - rank * .025), 1.18 - rank * .43, -.04 - rank * .035); this.torso.add(shoulder)
      shoulder.scale.x = side
      this.add(shoulder, this.sphere, this.gold, [0, 0, 0], [.18, .18, .18])
      this.add(shoulder, this.cylinder, this.frame, [.52, 0, 0], [.10, 1.04, .10]).rotation.z = Math.PI / 2
      this.add(shoulder, this.shell, this.armor, [.48, .025, .025], [.57, .17, .19])
      this.add(shoulder, this.shell, this.gold, [.48, .07, .15], [.37, .035, .045])
      const elbow = new T.Group(); elbow.name = `elbow-${side}-${rank}`; elbow.position.x = 1.04; shoulder.add(elbow)
      this.add(elbow, this.sphere, this.secondary, [0, 0, 0], [.12, .12, .12])
      this.add(elbow, this.cylinder, this.frame, [.43, 0, 0], [.075, .86, .075]).rotation.z = Math.PI / 2
      this.add(elbow, this.shell, this.armor, [.39, .015, 0], [.47, .15, .16])
      const wrist = new T.Group(); wrist.name = `wrist-${side}-${rank}`; wrist.position.x = .87; elbow.add(wrist)
      this.add(wrist, this.sphere, this.energy, [0, 0, 0], [.09, .09, .09])
      this.add(wrist, this.shell, this.gold, [.21, 0, 0], [.26, .13, .15])
      for (let finger = 0; finger < 4; finger++) {
        const digit = this.add(wrist, this.shell, this.armor, [.43, (finger - 1.5) * .075, .02], [.19, .035, .04])
        digit.rotation.z = (finger - 1.5) * .10
      }
      this.arms.push({ shoulder, elbow, wrist, side, rank }); this.wrists.push(wrist)
    }
    for (const side of [-1, 1]) {
      const hip = new T.Group(); hip.name = `hip-${side}`; hip.position.set(side * .26, -1.48, -.04); this.torso.add(hip)
      this.add(hip, this.shell, this.armor, [0, -.43, 0], [.23, .61, .25])
      this.add(hip, this.cylinder, this.gold, [0, -.45, 0], [.085, .9, .085])
      const knee = new T.Group(); knee.position.y = -.96; hip.add(knee)
      this.add(knee, this.sphere, this.secondary, [0, 0, 0], [.14, .14, .14])
      this.add(knee, this.shell, this.armor, [0, -.48, .03], [.17, .62, .18])
      this.add(knee, this.shell, this.gold, [0, -1.05, .17], [.18, .13, .36])
      this.legs.push({ hip, knee, side })
      const wingRoot = new T.Group(); wingRoot.name = `wing-root-${side}`; wingRoot.position.set(side * .50, .98, -.36); wingRoot.scale.x = side; this.torso.add(wingRoot)
      const joints: Three.Group[] = [], feathers: Three.InstancedMesh[] = []
      let parent = wingRoot
      for (let section = 0; section < 3; section++) {
        const joint = new T.Group(); joint.name = `wing-${side}-joint-${section}`
        if (section) joint.position.set(1.48, .12, -.1)
        parent.add(joint); parent = joint; joints.push(joint)
        this.add(joint, this.sphere, this.gold, [0, 0, 0], [.19, .19, .19])
        this.add(joint, this.cylinder, this.frame, [.74, 0, 0], [.12, 1.48, .12]).rotation.z = Math.PI / 2
        this.add(joint, this.shell, this.gold, [.7, .07, .03], [.83, .07, .11])
        const blades = new T.InstancedMesh(this.feather, this.armor, FEATHERS); blades.name = `wing-${side}-feathers-${section}`
        blades.instanceMatrix.setUsage(T.DynamicDrawUsage); blades.frustumCulled = false; joint.add(blades); feathers.push(blades)
      }
      this.wings.push({ joints, feathers, side })
    }
    this.halo = new T.Group(); this.halo.name = 'segmented-crown'; this.halo.position.set(0, 2.08, -.50); this.root.add(this.halo)
    const arc = this.geo(new T.TorusGeometry(1.05, .055, 8, 20, TAU / 12 * .70))
    for (let i = 0; i < 12; i++) {
      const part = new T.Mesh(arc, i % 3 === 0 ? this.secondary : this.gold); part.rotation.z = i * TAU / 12; this.halo.add(part)
      const angle = i * TAU / 12
      const fin = this.add(this.halo, this.shell, this.energy, [Math.cos(angle) * 1.2, Math.sin(angle) * 1.2, 0], [.055, .15, .05]); fin.rotation.z = angle - Math.PI / 2
    }
    this.batchStaticParts()
  }

  private geo<G extends Three.BufferGeometry>(g: G): G { this.geometry.add(g); return g }
  private mat<M extends Three.Material>(m: M): M { this.materials.add(m); return m }
  private add(parent: Three.Object3D, geometry: Three.BufferGeometry, material: Three.Material, position: [number, number, number], scale: [number, number, number]) {
    const mesh = new this.lib.THREE.Mesh(geometry, material); mesh.position.fromArray(position); mesh.scale.fromArray(scale); parent.add(mesh); return mesh
  }
  /** Batch fixed plates sharing a pivot; animated joints retain their own hierarchy. */
  private batchStaticParts() {
    const groups: Three.Object3D[] = []
    this.root.traverse(object => { if (object instanceof this.lib.THREE.Group) groups.push(object) })
    for (const group of groups) {
      const batches = new Map<string, Three.Mesh[]>()
      for (const object of group.children) {
        const mesh = object as Three.Mesh
        if (!mesh.isMesh || (mesh as Three.InstancedMesh).isInstancedMesh || Array.isArray(mesh.material)) continue
        const key = `${mesh.geometry.uuid}:${mesh.material.uuid}`
        const batch = batches.get(key) ?? []; batch.push(mesh); batches.set(key, batch)
      }
      for (const meshes of batches.values()) {
        if (meshes.length < 2) continue
        const first = meshes[0]!, batch = new this.lib.THREE.InstancedMesh(first.geometry, first.material, meshes.length)
        batch.name = 'original-armor-plates'
        meshes.forEach((mesh, index) => { mesh.updateMatrix(); batch.setMatrixAt(index, mesh.matrix); mesh.removeFromParent() })
        batch.instanceMatrix.needsUpdate = true; group.add(batch)
      }
    }
  }

  /** Beveled diamond cross-sections taper into a pointed feather; authored in code, not traced. */
  private buildFeather() {
    const positions: number[] = [], indices: number[] = [], sections = 12
    for (let i = 0; i <= sections; i++) {
      const t = i / sections, width = .015 + Math.pow(Math.sin(t * Math.PI), .65) * (1 - t * .65), ridge = .18 * Math.sin(t * Math.PI)
      for (const [x, z] of [[-width, 0], [0, ridge], [width, 0], [0, -.045]]) positions.push(x, -t, z + t * t * .18)
      if (i < sections) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4; indices.push(a, a + 4, b, b, a + 4, b + 4) }
    }
    const geometry = this.geo(new this.lib.THREE.BufferGeometry()); geometry.setAttribute('position', new this.lib.THREE.Float32BufferAttribute(positions, 3)); geometry.setIndex(indices); geometry.computeVertexNormals(); return geometry
  }

  apply(p: ArcAngelPerformance, quality: string, gain: number) {
    const n = (key: string, fallback: number) => p.n(key, fallback), a = (key: string) => p.response[key] ?? 0
    const pose = blendArcAngelPose(p.weights, p.phase), cue = blendArcAngelStage(p.weights, p.phase)
    const movement = p.safety * n('movement', .95), articulation = movement * n('articulation', .9) * n('animation-blend', .95)
    const secondary = n('secondary-motion', .65), phase = p.phase, bass = (a('bass') + a('sub')) * .5, build = a('build'), drop = a('drop'), vocal = a('vocal')
    const restraint = 1 - .35 * vocal
    this.root.visible = p.on('model-visible'); this.root.scale.setScalar(p.n('model-scale', 1, .65, 1.12))
    this.root.position.y = movement * n('levitation', .65) * (pose.lift + .13 * bass + .07 * Math.sin(phase * .3))
    this.torso.rotation.set(articulation * (.05 * Math.sin(phase * .25) - .08 * bass), articulation * .10 * Math.sin(phase * .17), articulation * .045 * Math.sin(phase * .22))
    this.head.rotation.set(articulation * (.08 * build - .08 * a('kick')), articulation * .22 * Math.sin(phase * .27), articulation * .06 * Math.sin(phase * .19))
    for (const arm of this.arms) {
      const local = blendArcAngelStage(p.weights, phase, arm.rank * 2 + (arm.side > 0 ? 0 : 1)), pair = (arm.rank - 2) / 2
      const spread = n('arm-spread', .75), wave = Math.sin(phase * .62 - arm.rank * .72 + arm.side * .5)
      // Each pose has a readable fan at rest; every offset is measured from it rather than accumulated.
      arm.shoulder.rotation.set(articulation * (.10 * wave + .16 * local.fragment), articulation * (.18 * Math.sin(phase * .31 + arm.rank) + .26 * build - .26 * drop), pair * .47 + articulation * restraint * spread * ((local.gesture - .5) * .72 + .18 * wave + .28 * drop - .20 * build))
      arm.elbow.rotation.set(articulation * secondary * .12 * wave, -.18 + articulation * (.24 * a('kick') + .12 * a('snare') * arm.side), .12 + articulation * restraint * (.42 * local.gesture + .32 * build - .30 * drop + .18 * a('snare') * arm.side))
      arm.wrist.rotation.set(articulation * (.20 * a('snare') + secondary * .15 * Math.sin(phase * .9 - arm.rank)), articulation * (.25 * local.conduit + .16 * a('mid')), articulation * (.22 * wave + .20 * a('kick')))
    }
    const wingMove = articulation * n('wing-motion', .85) * restraint, spread = n('wing-spread', .82)
    const featherCount = quality === 'low' ? 8 : quality === 'medium' ? 10 : FEATHERS
    for (const wing of this.wings) for (let section = 0; section < 3; section++) {
      const local = blendArcAngelStage(p.weights, phase, section * 3 + (wing.side > 0 ? 0 : 6))
      const joint = wing.joints[section]!
      joint.rotation.set(wingMove * (.10 * Math.sin(phase * .6 - section * .7) + .10 * a('snare') * wing.side), (1 - spread) * .68 + wingMove * (.30 * build - .28 * drop + .11 * bass + .13 * Math.sin(phase * .28 - section * .5)), (section === 0 ? .46 : -.13) + (1 - spread) * .28 + wingMove * ((local.gesture - .5) * .35 + .12 * bass + .25 * drop - .20 * build))
      const blades = wing.feathers[section]!; blades.count = featherCount
      for (let i = 0; i < featherCount; i++) {
        const t = i / (featherCount - 1), flutter = wingMove * secondary * (.10 * Math.sin(phase * .8 - t * 3 - section) + .12 * a('high') * Math.sin(t * Math.PI) + .08 * a('snare'))
        this.dummy.position.set(t * 1.48, -.03, .04 + (i % 2) * .025)
        this.dummy.rotation.set(flutter, wingMove * .09 * Math.sin(phase * .5 + i), .26 + t * .44 + flutter)
        this.dummy.scale.set(.19 - section * .02, (1.4 + .50 * t - section * .15) * (.86 + spread * .14), .65)
        this.dummy.updateMatrix(); blades.setMatrixAt(i, this.dummy.matrix)
      }
      blades.instanceMatrix.needsUpdate = true
    }
    for (const leg of this.legs) { leg.hip.rotation.set(articulation * (.09 * Math.sin(phase * .24 + leg.side) + .08 * build), 0, leg.side * (.09 + articulation * .07 * cue.fragment)); leg.knee.rotation.x = .08 + articulation * (.12 * Math.sin(phase * .24 + leg.side) + .12 * bass) }
    this.halo.scale.setScalar(p.n('halo-scale', 1, .6, 1.4)); this.halo.rotation.set(.08 * movement * Math.sin(phase * .12), .12 * movement * Math.sin(phase * .16), movement * n('halo-rotation', .35) * Math.sin(phase * .12))
    const tint = (material: Three.MeshStandardMaterial, key: Parameters<ArcAngelPerformance['color']>[0], emission = false) => { const c = p.color(key); (emission ? material.emissive : material.color).setRGB(c[0]!, c[1]!, c[2]!, this.lib.THREE.SRGBColorSpace) }
    tint(this.armor, 'body'); tint(this.frame, 'structural'); tint(this.gold, 'accent'); tint(this.energy, 'primary', true); tint(this.secondary, 'secondary', true)
    const hit = clamp01(a('kick') * .4 + a('snare') * .3 + drop * .7) * n('flash-accents', .45)
    this.energy.emissiveIntensity = gain * (.7 + .9 * cue.conduit + .7 * build + 2 * hit); this.secondary.emissiveIntensity = gain * (.5 + .5 * bass + 1.4 * hit)
  }

  inspect() { return { provenance: 'original-procedural', armRigs: this.arms.length, wingRigs: this.wings.length, wingJoints: this.wings.reduce((n, w) => n + w.joints.length, 0), featherCount: this.wings.reduce((n, w) => n + w.feathers.reduce((sum, f) => sum + f.count, 0), 0), clipGroups: 0 } }
  dispose() { if (this.disposed) return; this.disposed = true; this.root.traverse(o => { if ((o as Three.InstancedMesh).isInstancedMesh) (o as Three.InstancedMesh).dispose() }); for (const g of this.geometry) g.dispose(); for (const m of this.materials) m.dispose(); this.root.removeFromParent() }
}
