import type * as T from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { CrossvaultEtching } from './CrossvaultEtching'
import { crossvaultPose, type CrossvaultColor, type CrossvaultInput } from './CrossvaultGeometry'

interface Read {
  n(key: string, fallback: number, min?: number, max?: number): number
  on(key: string): boolean
  color(key: CrossvaultColor): readonly number[]
}
type MaterialRole = 'armor' | 'trim' | 'dark' | 'wall' | 'deck' | 'primary' | 'secondary' | 'service'
type FixtureFamily = 'architecture' | 'arm' | 'armor' | 'jaw' | 'floor' | 'rear' | 'ceiling'
interface Batch { mesh: T.InstancedMesh; used: number }
interface Fixture { mesh: T.InstancedMesh | T.Mesh; index: number; role: 'primary' | 'secondary' | 'service'; family: FixtureFamily; phase: number; bank: number }
interface Arm { group: T.Group; carrier: T.Group; upper: T.Mesh; piston: T.Mesh; rod: T.Mesh; mount: T.Mesh; anchor: T.Vector3; endpoint: T.Vector3; x: number; y: number }

export class CrossvaultScene {
  readonly etching: CrossvaultEtching
  private readonly geometries = new Set<T.BufferGeometry>()
  private readonly materials = new Map<MaterialRole, T.MeshStandardMaterial>()
  private readonly textures: T.Texture[] = []
  private readonly statics = new Map<MaterialRole, Batch>()
  private readonly fixtures: Fixture[] = []
  private readonly arms: Arm[] = []
  private readonly jaws: T.Group[] = []
  private readonly rear: T.Group[] = []
  private readonly lights: { light: T.PointLight; role: 'primary' | 'secondary' | 'service'; family: FixtureFamily }[] = []
  private readonly heroLight: T.PointLight
  private readonly block: T.BufferGeometry
  private readonly cylinder: T.BufferGeometry
  private readonly dummy: T.Object3D
  private readonly direction: T.Vector3
  private readonly midpoint: T.Vector3
  private readonly up: T.Vector3
  private readonly color: T.Color
  private disposed = false

  constructor(private readonly library: Cinema2ThreeLibrary, readonly root: T.Object3D) {
    const { THREE } = library
    root.name = 'crossvault-procedural-chamber'
    this.dummy = new THREE.Object3D(); this.direction = new THREE.Vector3(); this.midpoint = new THREE.Vector3()
    this.up = new THREE.Vector3(0, 1, 0); this.color = new THREE.Color()
    const shape = new THREE.Shape(), c = .12
    shape.moveTo(-.5 + c, -.5); shape.lineTo(.5 - c, -.5); shape.lineTo(.5, -.5 + c)
    shape.lineTo(.5, .5 - c); shape.lineTo(.5 - c, .5); shape.lineTo(-.5 + c, .5)
    shape.lineTo(-.5, .5 - c); shape.lineTo(-.5, -.5 + c); shape.closePath()
    this.block = this.geometry(new THREE.ExtrudeGeometry(shape, { depth: .84, bevelEnabled: true, bevelSize: .025, bevelThickness: .08, bevelSegments: 2, steps: 1, curveSegments: 1 }))
    this.block.center(); this.block.computeBoundingBox()
    const size = this.block.boundingBox!.getSize(new THREE.Vector3())
    this.block.scale(1 / size.x, 1 / size.y, 1 / size.z)
    this.cylinder = this.geometry(new THREE.CylinderGeometry(1, 1, 1, 24))
    const brush = new Uint8Array(64 * 64 * 4)
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      const i = (y * 64 + x) * 4, v = 155 + ((y * 53 + x * 7 + (x * y) % 13) % 28)
      brush[i] = brush[i + 1] = brush[i + 2] = v; brush[i + 3] = 255
    }
    const texture = new THREE.DataTexture(brush, 64, 64)
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(4, 12); texture.needsUpdate = true
    this.textures.push(texture)
    const specs: [MaterialRole, number, number, number][] = [
      ['armor', 0x354257, .55, .48], ['trim', 0x758799, .88, .29], ['dark', 0x0b121e, .45, .54],
      ['wall', 0x1b2739, .35, .6], ['deck', 0x263448, .72, .4],
      ['primary', 0x45dbff, .15, .35], ['secondary', 0xff3876, .15, .35], ['service', 0xbedaff, .05, .4],
    ]
    for (const [role, color, metalness, roughness] of specs) {
      const material = new THREE.MeshStandardMaterial({ color, metalness, roughness,
        ...(['armor', 'deck'].includes(role) ? { roughnessMap: texture, bumpMap: texture, bumpScale: .002 } : {}) })
      if (['primary', 'secondary', 'service'].includes(role)) { material.color.set(0x05070a); material.emissive.set(0xffffff) }
      this.materials.set(role, material)
      const mesh = new THREE.InstancedMesh(this.block, material, 1400)
      mesh.name = `crossvault-static-${role}`; mesh.count = 0; mesh.frustumCulled = false
      mesh.castShadow = !['primary', 'secondary', 'service', 'wall'].includes(role); mesh.receiveShadow = true
      mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage)
      root.add(mesh); this.statics.set(role, { mesh, used: 0 })
    }
    this.buildChamber()
    this.etching = new CrossvaultEtching(library)
    this.buildPlate()
    for (let i = 0; i < 4; i++) this.buildArm(i)
    this.buildJaws(); this.buildRear()
    for (const b of this.statics.values()) { b.mesh.count = b.used; b.mesh.instanceMatrix.needsUpdate = true }
    for (const [x, y, z, role, family] of [
      [-5.3, .4, 2, 'primary', 'architecture'], [5.3, .4, -3, 'primary', 'architecture'],
      [-2.8, -2.5, 2.4, 'secondary', 'arm'], [2.8, 2.5, 2.4, 'secondary', 'arm'],
      [0, 4.15, -.5, 'service', 'ceiling'],
    ] as const) {
      const light = new THREE.PointLight(0xffffff, 1, 13, 2); light.position.set(x, y, z); root.add(light)
      this.lights.push({ light, role, family })
    }
    this.heroLight = new THREE.PointLight(0xe9f1ff, 8, 10, 2); this.heroLight.position.set(-.8, 1.8, 4.7); root.add(this.heroLight)
  }

  private geometry<G extends T.BufferGeometry>(g: G): G { this.geometries.add(g); return g }
  private v(x: number, y: number, z: number) { return new this.library.THREE.Vector3(x, y, z) }
  private staticBox(role: MaterialRole, x: number, y: number, z: number, w: number, h: number, d: number, roll = 0, yaw = 0) {
    const batch = this.statics.get(role)!
    if (batch.used >= batch.mesh.instanceMatrix.count) throw new Error(`CROSSVAULT ${role} capacity exceeded`)
    this.dummy.position.set(x, y, z); this.dummy.rotation.set(0, yaw, roll); this.dummy.scale.set(w, h, d); this.dummy.updateMatrix()
    const index = batch.used++; batch.mesh.setMatrixAt(index, this.dummy.matrix); return index
  }
  private staticFixture(role: 'primary' | 'secondary' | 'service', family: FixtureFamily, bank: number, phase: number, x: number, y: number, z: number, w: number, h: number, d: number, roll = 0, yaw = 0) {
    this.staticBox('dark', x, y + (family === 'floor' ? -.06 : family === 'ceiling' ? .06 : 0), z - (family === 'floor' || family === 'ceiling' ? 0 : .05), w * 1.8, h * 1.1, d * 1.8, roll, yaw)
    const index = this.staticBox(role, x, y, z, w, h, d, roll, yaw)
    this.fixtures.push({ mesh: this.statics.get(role)!.mesh, index, role, family, phase, bank })
  }
  private mesh(parent: T.Object3D, role: MaterialRole, x: number, y: number, z: number, w: number, h: number, d: number, roll = 0, cylinder = false) {
    const mesh = new this.library.THREE.Mesh(cylinder ? this.cylinder : this.block, this.materials.get(role)!)
    mesh.position.set(x, y, z); mesh.scale.set(w, h, d); mesh.rotation.z = roll
    mesh.castShadow = !['primary', 'secondary', 'service'].includes(role); mesh.receiveShadow = true
    parent.add(mesh); return mesh
  }
  private fixture(parent: T.Object3D, role: 'primary' | 'secondary' | 'service', family: FixtureFamily, bank: number, phase: number, x: number, y: number, z: number, w: number, h: number, d = .045, roll = 0) {
    this.mesh(parent, 'dark', x, y, z - .045, w * 1.6, h * 1.07, .1, roll)
    // A per-fixture instance color allows independent choreography with shared emissive materials.
    const mesh = new this.library.THREE.InstancedMesh(this.block, this.materials.get(role)!, 1)
    this.dummy.position.set(x, y, z); this.dummy.rotation.set(0, 0, roll); this.dummy.scale.set(w, h, d); this.dummy.updateMatrix()
    mesh.setMatrixAt(0, this.dummy.matrix); mesh.setColorAt(0, this.color.setRGB(1, 1, 1)); mesh.frustumCulled = false
    mesh.name = `crossvault-${family}-fixture-${bank}`; parent.add(mesh)
    this.fixtures.push({ mesh, index: 0, role, family, phase, bank }); return mesh
  }
  private buildChamber() {
    // Closed world, including returns above/below the camera's narrow-aspect view.
    this.staticBox('dark', 0, 0, -15.5, 14, 10, .65)
    for (const x of [-6.8, 6.8]) this.staticBox('wall', x, .3, 1, .4, 9.5, 34)
    this.staticBox('wall', 0, -4.45, 1, 14, .5, 34)
    this.staticBox('dark', 0, 5.1, 1, 14, .5, 34)
    for (let bay = 0; bay < 8; bay++) {
      const z = 12 - bay * 3.8
      for (const side of [-1, 1]) {
        const x = side * 6.1
        this.staticBox('dark', x + side * .2, .15, z, .9, 8.7, .75)
        this.staticBox('armor', x, .1, z + .45, .8, 8.1, .48)
        this.staticBox('trim', x - side * .43, .05, z + .53, .12, 7.5, .15)
        this.staticBox('armor', x - side * .25, -.15, z + .85, 1, 4.8, .35)
        for (let slit = 0; slit < 4; slit++) {
          this.staticFixture('service', 'architecture', side < 0 ? 0 : 1, bay / 8 + slit / 40, x - side * (.49 + slit * .105), .1, z + 1.06, .055, 2.55, .075)
        }
        for (const y of [-2.7, 2.85]) {
          this.staticBox('dark', x - side * .18, y, z + .85, .88, .72, .25)
          for (let j = 0; j < 5; j++) this.staticBox('trim', x - side * (.52 - j * .14), y, z + 1.03, .05, .5, .09)
        }
        for (const y of [-3.8, 3.9]) this.staticBox('trim', x - side * .30, y, z + .8, .22, .22, .2)
        // Angled wall feet/shoulders reinforce the structural silhouette.
        this.staticBox('armor', side * 5.6, -3.2, z + .35, .5, 1.9, .6, -side * .3)
        this.staticBox('armor', side * 5.6, 3.7, z + .35, .5, 1.8, .6, side * .4)
        this.staticFixture('primary', 'architecture', side < 0 ? 0 : 1, bay / 8, side * 5.45, .1, z + .8, .065, 3.25, .07)
      }
      this.staticBox('armor', 0, 4.65, z, 11.5, .45, .65)
      this.staticBox('trim', 0, 4.33, z + .18, 4.1, .15, 2.6)
      this.staticFixture('service', 'ceiling', bay % 2, bay / 8, 0, 4.22, z + .18, 3.5, .045, 1.95)
      for (const x of [-2.02, 2.02]) this.staticFixture('primary', 'ceiling', bay % 2, bay / 8, x, 4.19, z + .18, .045, .06, 2.4)
      for (let column = -2; column <= 2; column++) this.staticBox('deck', column * 2.42, -4.12, z, 2.37, .18, 3.72)
      for (const x of [-2.8, 2.8]) this.staticFixture('primary', 'floor', x < 0 ? 0 : 1, bay / 8, x, -3.99, z, .06, .045, 3.25)
      for (const x of [-5, 5]) this.staticBox('trim', x, -4.02, z, .08, .08, 3.5)
    }
  }
  private buildPlate() {
    this.staticBox('dark', 0, 0, .2, 4.9, 3.55, .9)
    this.staticBox('trim', 0, 0, .66, 4.62, 3.25, .36)
    this.staticBox('armor', 0, 0, .89, 4.4, 3.04, .28)
    const face = new this.library.THREE.Mesh(this.geometry(new this.library.THREE.PlaneGeometry(4, 2.65)), this.etching.material)
    face.name = 'crossvault-stationary-etched-plate'; face.position.z = 1.05; face.receiveShadow = true; this.root.add(face)
    for (const x of [-2.24, 2.24]) {
      this.staticBox('trim', x, 0, 1.08, .12, 2.9, .15)
      for (const y of [-1.25, -.62, .62, 1.25]) this.staticBox('dark', x, y, 1.18, .12, .12, .08)
    }
    for (const y of [-1.55, 1.55]) {
      this.staticBox('dark', 0, y, .85, 4.1, .18, .35)
      this.staticFixture('service', 'armor', 0, y > 0 ? 0 : .5, 0, y, 1.08, 3.75, .045, .055)
    }
  }
  private buildArm(index: number) {
    const { THREE } = this.library, x = index === 0 || index === 3 ? -1 : 1, y = index < 2 ? 1 : -1
    const group = new THREE.Group(), carrier = new THREE.Group(); group.name = `crossvault-arm-${index}`; carrier.name = `crossvault-armor-${index}`
    this.root.add(group); this.root.add(carrier)
    const anchor = this.v(x * 5.25, y * 3.5, -.15), endpoint = this.v(x * 2.85, y * 2.05, .8)
    this.mesh(this.root, 'dark', anchor.x, anchor.y, -.5, 1.3, 1.3, 1.1, .15 * x * y)
    const bearing = this.mesh(this.root, 'trim', anchor.x, anchor.y, .25, .45, .22, .45, 0, true); bearing.rotation.x = Math.PI / 2
    const upper = this.mesh(group, 'armor', 0, 0, 0, .7, 1, .65)
    // All hardware is local to the telescoping beam; it remains connected at every pose.
    for (const side of [-1, 1]) {
      this.mesh(upper, 'trim', side * .43, 0, .24, .09, .99, .20)
      this.fixture(upper, 'secondary', 'arm', index, side > 0 ? 0 : .5, side * .45, 0, .57, .055, .94)
    }
    for (let j = 0; j < 9; j++) {
      this.mesh(upper, 'dark', 0, -.44 + j * .11, .42, .69, .025, .12)
      this.mesh(upper, 'trim', 0, -.44 + j * .11, .49, .58, .012, .045)
    }
    const piston = this.mesh(group, 'dark', 0, 0, 0, .24, 1, .24, 0, true)
    const rod = this.mesh(group, 'trim', 0, 0, 0, .12, 1, .12, 0, true)
    const mount = this.mesh(group, 'trim', 0, 0, 0, .24, 1, .28)
    this.mesh(carrier, 'dark', 0, 0, 0, 1.65, 1.72, .55, x * y * .24)
    this.mesh(carrier, 'trim', 0, 0, .29, 1.5, 1.57, .16, x * y * .24)
    this.mesh(carrier, 'armor', 0, 0, .41, 1.36, 1.43, .18, x * y * .24)
    for (const side of [-1, 1]) this.fixture(carrier, 'secondary', 'armor', index, side > 0 ? .2 : .7, 0, side * .76, .48, 1.08, .045, .05, x * y * .24)
    const hub = this.mesh(carrier, 'dark', 0, 0, .59, .3, .16, .3, 0, true); hub.rotation.x = Math.PI / 2
    const ring = this.mesh(carrier, 'trim', 0, 0, .70, .24, .12, .24, 0, true); ring.rotation.x = Math.PI / 2
    const pin = this.mesh(carrier, 'armor', 0, 0, .8, .15, .06, .15, 0, true); pin.rotation.x = Math.PI / 2
    this.mesh(carrier, 'dark', 0, -.4, .56, .06, .38, .065)
    this.arms.push({ group, carrier, upper, piston, rod, mount, anchor, endpoint, x, y })
  }
  private buildJaws() {
    for (const side of [-1, 1]) {
      const group = new this.library.THREE.Group(); group.name = `crossvault-jaw-${side}`
      this.root.add(group); this.jaws.push(group)
      this.mesh(group, 'dark', side * .15, 0, .3, 1.35, .52, .5)
      this.mesh(group, 'trim', 0, 0, .59, 1.1, .42, .2)
      this.mesh(group, 'armor', 0, 0, .72, .85, .3, .15)
      this.fixture(group, 'secondary', 'jaw', side < 0 ? 0 : 1, 0, 0, -.23, .79, .95, .04)
      const pin = this.mesh(group, 'trim', side * .22, 0, .85, .14, .08, .14, 0, true); pin.rotation.x = Math.PI / 2
      this.staticBox('dark', side * 3.55, 0, -.35, .5, 1.3, 1)
    }
  }
  private buildRear() {
    for (let i = 0; i < 5; i++) {
      const group = new this.library.THREE.Group(); group.name = `crossvault-rear-diamond-${i}`
      group.position.z = -3 - i * 2.25; this.root.add(group); this.rear.push(group)
      const radius = 3.6 - i * .34, length = radius * Math.SQRT2
      for (let edge = 0; edge < 4; edge++) {
        const a = Math.PI / 4 + edge * Math.PI / 2, x = Math.cos(a) * radius / Math.SQRT2, y = Math.sin(a) * radius / Math.SQRT2
        this.mesh(group, 'armor', x, y, 0, .32, length, .42, a)
        this.mesh(group, 'trim', x, y, .24, .12, length * .97, .10, a)
        this.fixture(group, i % 2 ? 'secondary' : 'primary', 'rear', i % 4, i / 5, x, y, .32, .055, length * .9, .05, a)
      }
    }
  }
  private connect(mesh: T.Mesh, a: T.Vector3, b: T.Vector3, width: number, depth: number) {
    this.direction.subVectors(b, a); const length = this.direction.length()
    mesh.position.copy(a).addScaledVector(this.direction, .5); mesh.quaternion.setFromUnitVectors(this.up, this.direction.normalize())
    mesh.scale.set(width, length, depth)
  }
  attachModel(root: T.Object3D) { this.etching.attach(root) }
  detachModel(root: T.Object3D) { this.etching.detach(root) }
  prepare(renderer: T.WebGLRenderer) { this.etching.prepare(renderer) }

  apply(p: Read, input: CrossvaultInput) {
    if (this.disposed) return
    const { THREE } = this.library
    for (const [role, material] of this.materials) {
      const c = p.color(role === 'dark' || role === 'wall' ? 'background' : role === 'deck' ? 'armor' : role)
      material.envMapIntensity = p.n('reflection', .5) * .9
      if (role === 'primary' || role === 'secondary' || role === 'service') {
        // instanceColor multiplies diffuse, not emissive: drive the emissive through a shader hook below.
        material.emissive.setRGB(c[0]!, c[1]!, c[2]!, THREE.SRGBColorSpace)
        material.emissiveIntensity = 1
      } else {
        material.color.setRGB(c[0]!, c[1]!, c[2]!, THREE.SRGBColorSpace)
        if (role === 'dark') material.color.multiplyScalar(.35)
        if (role === 'wall') material.color.multiplyScalar(1.2)
        if (role === 'deck') material.color.multiplyScalar(.38)
        if (role === 'armor') material.color.multiplyScalar(.64)
      }
    }
    this.etching.material.envMapIntensity = p.n('reflection', .5) * 1.6
    const trim = p.color('trim'); this.etching.material.color.setRGB(trim[0]!, trim[1]!, trim[2]!, THREE.SRGBColorSpace)
    this.etching.apply(p.n('model-scale', 1, .5, 1), p.n('model-x', 0, -.12, .12), p.n('model-y', 0, -.12, .12), p.n('etch-depth', .045, 0, .09), p.on('model-visible'))
    const clearance = p.n('shell-clearance', .25, .12, .5)
    this.arms.forEach((arm, i) => {
      const pose = crossvaultPose(i, input), outward = 1.7 * (pose.travel - .35)
      // The inward stop protects the full etching window, independent of the source proportions.
      arm.endpoint.set(arm.x * Math.max(3.12 + clearance * .3, 3.1 + outward), arm.y * Math.max(2.12, 2.3 + outward * .6), .36 + .5 * pose.elbow)
      arm.carrier.position.copy(arm.endpoint); arm.carrier.rotation.set(arm.y * pose.hinge * .35, -arm.x * pose.hinge, 0)
      this.connect(arm.upper, arm.anchor, arm.endpoint, .72, .62)
      this.midpoint.copy(arm.anchor).lerp(arm.endpoint, .52); this.midpoint.z -= .52 + .25 * pose.elbow
      this.connect(arm.piston, arm.anchor, this.midpoint, .17, .17)
      this.connect(arm.rod, this.midpoint, arm.endpoint, .10, .10)
      this.midpoint.set(arm.x * 2.22, arm.y * 1.4, .1)
      this.connect(arm.mount, this.midpoint, arm.endpoint, .24, .28)
    })
    this.jaws.forEach((jaw, i) => { const side = i ? 1 : -1, pose = crossvaultPose(i, input); jaw.position.set(side * (2.9 + pose.jaw), 0, 0) })
    this.rear.forEach((group, i) => { group.position.z = -3 - i * 2.25 + crossvaultPose(i % 4, input).rear * 1.5 })
    const intensity = p.n('intensity', .75), coverage = p.n('coverage', .8), high = p.n('high', 0), air = p.n('air', 0)
    for (const f of this.fixtures) {
      const travel = .5 + .5 * Math.cos(2 * Math.PI * (input.routePhase - f.phase - f.bank * .17))
      const pose = crossvaultPose(f.bank % 4, input), occupied = (f.phase * .7 + f.bank * .13) % 1 < coverage
      const mechanical = f.family === 'arm' || f.family === 'armor' || f.family === 'jaw'
      let local = mechanical ? pose.light : f.family === 'rear' ? .3 * p.n('phrase', 0) + .55 * travel : f.family === 'ceiling' ? .20 * air + .35 * travel : .2 * high + .3 * travel + .35 * p.n('downbeat', 0)
      if (input.pattern === 'throat' && f.family === 'rear') local += .8 * travel
      if (input.pattern === 'service' && !mechanical) local = travel ** 4
      if (input.pattern === 'compression' && mechanical) local += .5 * input.build
      const gain = intensity * (occupied ? (mechanical ? .45 + local * 4 : 1.0 + local * 2) : .08)
      if ((f.mesh as T.InstancedMesh).isInstancedMesh) {
        const mesh = f.mesh as T.InstancedMesh; mesh.setColorAt(f.index, this.color.setRGB(gain, gain, gain)); mesh.instanceColor!.needsUpdate = true
      }
    }
    this.lights.forEach(({ light, role, family }, i) => {
      const c = p.color(role); light.color.setRGB(c[0]!, c[1]!, c[2]!, THREE.SRGBColorSpace)
      const modulation = family === 'arm' ? crossvaultPose(i % 4, input).light : .3 * high + .25 * Math.sin(input.routePhase * Math.PI * 2 + i)
      light.intensity = p.n('spill', .65) * intensity * (role === 'primary' ? 65 + 20 * modulation : role === 'secondary' ? 46 + 15 * modulation : 24 + 10 * modulation)
    })
    this.heroLight.intensity = p.n('hero-emission', .65) * 16
  }
  /** Emissive fixtures use instanced brightness while retaining native PBR diffuse shading. */
  enableFixtureColor() {
    for (const role of ['primary', 'secondary', 'service'] as const) {
      const material = this.materials.get(role)!
      material.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          #if defined(USE_COLOR) || defined(USE_INSTANCING_COLOR)
            totalEmissiveRadiance *= vColor.rgb;
          #endif`)
      }
      material.customProgramCacheKey = () => 'crossvault-fixture-color-v1'
    }
  }
  estimateAdditionalGpuBytes() {
    let bytes = this.etching.estimateGpuBytes()
    for (const g of this.geometries) { for (const a of Object.values(g.attributes)) bytes += a.array.byteLength; bytes += g.index?.array.byteLength ?? 0 }
    this.root.traverse(o => { const m = o as T.InstancedMesh; if (m.isInstancedMesh) bytes += m.instanceMatrix.array.byteLength + (m.instanceColor?.array.byteLength ?? 0) })
    return bytes + 64 * 64 * 4
  }
  dispose() {
    if (this.disposed) return
    this.disposed = true; this.etching.dispose()
    this.root.traverse(o => { if ((o as T.InstancedMesh).isInstancedMesh) (o as T.InstancedMesh).dispose() })
    this.geometries.forEach(g => g.dispose()); this.materials.forEach(m => m.dispose()); this.textures.forEach(t => t.dispose())
    this.fixtures.length = 0
  }
}
