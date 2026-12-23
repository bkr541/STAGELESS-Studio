import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { TF_BEVEL, TF_DEPTH, TF_MAX_LETTERS, TYPEFAULT_VIEWS, typefaultHash, type TypefaultView } from './TypefaultDomain'
import { typefaultLayout, type TypefaultAssembly, type TypefaultLayout, type TypefaultSupport } from './TypefaultLayout'
import type { TypefaultPerformance } from './TypefaultPerformance'

/**
 * TYPEFAULT's world: the extruded letters, the things they rest on, and a basalt fault around them, all physically lit. A letter's face glows
 * as bright as the performance says and throws that light onto the stones. Each camera view turns the stage to face that camera and lays out
 * its own floor, far walls and supports.
 */
const HALF = TF_DEPTH / 2
const DIP_SEC = 0.45
const TILE_W = 5.3, TILE_D = 4.6, TILE_GAP = 0.14
const FAULT_LIGHTS = 3

/** A box with chamfered edges, exactly w x h x d. */
function chamferBox(T: typeof Three, w: number, h: number, d: number, b: number): Three.BufferGeometry {
  const c = Math.min(b, w / 4, h / 4, d / 4)
  const shape = new T.Shape()
  shape.moveTo(-w / 2 + c, -h / 2 + c); shape.lineTo(w / 2 - c, -h / 2 + c); shape.lineTo(w / 2 - c, h / 2 - c); shape.lineTo(-w / 2 + c, h / 2 - c); shape.closePath()
  const geometry = new T.ExtrudeGeometry(shape, { depth: d - 2 * c, bevelEnabled: true, bevelThickness: c, bevelSize: c, bevelSegments: 1, curveSegments: 1, steps: 1 })
  geometry.translate(0, 0, -(d - 2 * c) / 2)
  return geometry
}

/** Tileable grain for the stone's surface relief. */
function grain(side: number): Uint8Array {
  const data = new Uint8Array(side * side * 4)
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    let value = 0
    for (let period = 8, weight = 0.52; period <= 64; period *= 2, weight *= 0.5) {
      const px = x / side * period, py = y / side * period, ix = Math.floor(px), iy = Math.floor(py)
      const fx = (px - ix) ** 2 * (3 - 2 * (px - ix)), fy = (py - iy) ** 2 * (3 - 2 * (py - iy))
      const at = (dx: number, dy: number) => typefaultHash((ix + dx) % period, (iy + dy) % period)
      value += weight * ((at(0, 0) * (1 - fx) + at(1, 0) * fx) * (1 - fy) + (at(0, 1) * (1 - fx) + at(1, 1) * fx) * fy)
    }
    data.fill(Math.round(Math.min(1, value) * 255), (y * side + x) * 4, (y * side + x) * 4 + 4)
  }
  return data
}

interface LetterMesh { mesh: Three.Mesh; assembly: TypefaultAssembly; face: Three.MeshStandardMaterial; side: Three.MeshStandardMaterial }

export class TypefaultScene {
  readonly root: Three.Group
  readonly stage: Three.Group
  readonly environment: Three.Group
  layout: TypefaultLayout | null = null
  private readonly lightRig: Three.Group
  private readonly key: Three.DirectionalLight
  private readonly rim: Three.DirectionalLight
  private readonly fill: Three.HemisphereLight
  private readonly spills: Three.PointLight[]
  private readonly faults: Three.PointLight[]
  private readonly stone: Three.MeshStandardMaterial
  private readonly rock: Three.MeshStandardMaterial
  private readonly quarry: Three.MeshStandardMaterial
  private readonly faultMaterial: Three.MeshStandardMaterial
  private readonly skyMaterial: Three.ShaderMaterial
  private readonly skyGeometry: Three.SphereGeometry
  private readonly texture: Three.DataTexture
  private readonly matrix: Three.Matrix4
  private readonly step: Three.Matrix4
  private readonly stageGeometry: Three.BufferGeometry[] = []
  private readonly worldGeometry: Three.BufferGeometry[] = []
  private readonly glyphGeometry = new Map<string, Three.BufferGeometry>()
  private letters: LetterMesh[] = []
  private tiles: Three.InstancedMesh | null = null
  private view: TypefaultView | null = null
  private builtKey = ''
  private dipFrom = -99
  private disposed = false

  constructor(private readonly library: Cinema2ThreeLibrary, parent: Three.Object3D) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'typefault'; parent.add(this.root)
    this.matrix = new T.Matrix4(); this.step = new T.Matrix4()
    this.environment = new T.Group(); this.environment.name = 'typefault-environment'
    this.stage = new T.Group(); this.stage.name = 'typefault-stage'
    this.lightRig = new T.Group()
    this.root.add(this.environment, this.stage, this.lightRig)

    this.texture = new T.DataTexture(grain(256), 256, 256, T.RGBAFormat)
    this.texture.wrapS = this.texture.wrapT = T.RepeatWrapping; this.texture.repeat.set(0.35, 0.35)
    this.texture.magFilter = T.LinearFilter; this.texture.minFilter = T.LinearMipmapLinearFilter; this.texture.generateMipmaps = true; this.texture.needsUpdate = true
    // Honed, not polished: matte enough that the letters stay the brightest thing in the frame.
    const stone = (roughness: number) => new T.MeshStandardMaterial({ metalness: 0.05, roughness, bumpMap: this.texture, bumpScale: 1.3 })
    this.stone = stone(0.74); this.rock = stone(0.82)
    this.quarry = stone(0.9)
    this.faultMaterial = new T.MeshStandardMaterial({ color: 0x140a04, roughness: 0.4 })

    this.skyGeometry = new T.SphereGeometry(150, 24, 14)
    this.skyMaterial = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, toneMapped: false, uniforms: { uColor: { value: new T.Vector3() } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 v = viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = projectionMatrix * v; gl_Position.z = gl_Position.w * 0.99999; }',
      fragmentShader: 'uniform vec3 uColor; varying vec3 vDir; void main(){ float up = smoothstep(-0.1, 0.5, normalize(vDir).y); gl_FragColor = vec4(uColor * (1.15 - 0.55 * up), 1.0); }',
    })
    const sky = new T.Mesh(this.skyGeometry, this.skyMaterial); sky.name = 'sky'; sky.frustumCulled = false; sky.renderOrder = -1; this.root.add(sky)

    this.fill = new T.HemisphereLight(0x9db4d8, 0x0a0806, 0.3)
    this.key = new T.DirectionalLight(0xffffff, 1.6)
    this.key.position.set(-14, 24, 15); this.key.castShadow = true
    this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.bias = -0.0006; this.key.shadow.normalBias = 0.03
    Object.assign(this.key.shadow.camera, { left: -26, right: 26, top: 22, bottom: -18, near: 4, far: 70 })
    this.rim = new T.DirectionalLight(0xffffff, 1.3); this.rim.position.set(14, 12, -20)
    this.lightRig.add(this.fill, this.key, this.key.target, this.rim, this.rim.target)
    // A fixed pool of lights, so changing the word never recompiles a shader.
    this.spills = Array.from({ length: TF_MAX_LETTERS }, () => { const light = new T.PointLight(0xffffff, 0, 13, 2); this.stage.add(light); return light })
    this.faults = Array.from({ length: FAULT_LIGHTS }, (_, i) => { const light = new T.PointLight(0xffac5c, 0, 16, 2); light.position.set((i - 1) * 9, 0.7, i % 2 ? -1 : 2.5); this.lightRig.add(light); return light })
  }

  get ready() { return !this.disposed }
  get currentView() { return this.view }

  apply(look: TypefaultPerformance, view: TypefaultView, timeSec = 0) {
    if (this.disposed) return
    const viewChanged = view !== this.view
    const key = JSON.stringify([view, look.text, look.lean])
    if (viewChanged) {
      if (this.view !== null) this.dipFrom = timeSec
      this.view = view
      this.buildEnvironment(view)
    }
    if (key !== this.builtKey) { this.builtKey = key; this.buildStage(view, look.text, look.lean) }
    // A change of view is a dip to black and back: letters are never seen sliding between stagings.
    const dip = timeSec < this.dipFrom ? 1 : Math.min(1, (timeSec - this.dipFrom) / DIP_SEC)
    const layout = this.layout!
    const azimuth = TYPEFAULT_VIEWS[view].azimuth * Math.PI / 180
    this.stage.rotation.y = azimuth; this.lightRig.rotation.y = azimuth
    this.stage.scale.setScalar(layout.scale * look.letterSize)

    const palette = look.palette
    const paint = (color: Three.Color, value: readonly number[]) => color.setRGB(value[0]!, value[1]!, value[2]!, this.library.THREE.SRGBColorSpace)
    this.skyMaterial.uniforms.uColor!.value.set(palette.background[0], palette.background[1], palette.background[2])
    paint(this.stone.color, palette.basalt); paint(this.rock.color, palette.support); paint(this.quarry.color, palette.basalt); this.quarry.color.multiplyScalar(0.45)
    paint(this.key.color, palette.key); paint(this.rim.color, palette.rim)
    this.key.intensity = 0.95 * dip; this.rim.intensity = 0.8 * dip; this.fill.intensity = 0.14 * dip
    paint(this.faultMaterial.emissive, palette.fault)
    this.faultMaterial.emissiveIntensity = 2.1 * look.faultLevel * dip
    for (const light of this.faults) { paint(light.color, palette.fault); light.intensity = 22 * look.faultLevel * dip }

    const glow = look.illumination * (0.35 + 0.65 * look.intensity) * dip
    this.letters.forEach((letter, i) => {
      const level = look.level[i]!
      paint(letter.face.color, palette.face); paint(letter.face.emissive, palette.light)
      paint(letter.side.color, i % 2 ? palette.bronze : palette.steel); paint(letter.side.emissive, palette.light)
      letter.face.emissiveIntensity = 2.6 * level * glow
      letter.side.emissiveIntensity = 0.035 * level * glow
      this.pose(letter, look.knock[i]!, look.hop[i]!)
      const light = this.spills[i]!
      paint(light.color, palette.light)
      light.intensity = 12 * level * glow * look.spill
    })
    for (let i = this.letters.length; i < TF_MAX_LETTERS; i++) this.spills[i]!.intensity = 0
  }

  /** Places a letter at rest, rocked away from its support by a knock and lifted by a hop. Both only ever open a gap, never close one. */
  private pose(letter: LetterMesh, knock: number, hop: number) {
    const a = letter.assembly
    const pitch = a.pitch > 0 ? a.pitch - knock * Math.min(0.13, Math.max(0, a.pitch - 0.2)) : 0
    const roll = a.lean === 'wall' ? a.roll * (1 - 0.1 * knock) : a.roll
    let shift = a.shiftY
    if (roll !== a.roll) {
      const c = Math.cos(roll), s = Math.sin(roll)
      let low = Infinity
      for (const ring of a.glyph.rings) for (const [x, y] of ring) low = Math.min(low, x * s + y * c)
      shift = -low
    }
    const lift = hop + (a.lean === 'step' ? 0.35 * knock : 0)
    const m = this.matrix.makeTranslation(a.x, 0, a.z)
    m.multiply(this.step.makeRotationY(a.yaw))
    m.multiply(this.step.makeTranslation(0, a.base + lift, -HALF))
    m.multiply(this.step.makeRotationX(-pitch))
    m.multiply(this.step.makeTranslation(0, shift, HALF))
    m.multiply(this.step.makeRotationZ(roll))
    letter.mesh.matrix.copy(m)
    letter.mesh.matrixWorldNeedsUpdate = true
  }

  private geometryFor(assembly: TypefaultAssembly): Three.BufferGeometry {
    const T = this.library.THREE, glyph = assembly.glyph
    let geometry = this.glyphGeometry.get(glyph.ch)
    if (!geometry) {
      const shapes = glyph.shapes.map(part => {
        const shape = new T.Shape(part.outline.map(([x, y]) => new T.Vector2(x, y)))
        shape.holes = part.holes.map(hole => new T.Path(hole.map(([x, y]) => new T.Vector2(x, y))))
        return shape
      })
      const depth = TF_DEPTH - 2 * TF_BEVEL
      geometry = new T.ExtrudeGeometry(shapes, { depth, bevelEnabled: true, bevelThickness: TF_BEVEL, bevelSize: TF_BEVEL, bevelOffset: -TF_BEVEL, bevelSegments: 2, curveSegments: 1, steps: 1 })
      geometry.translate(0, 0, -depth / 2)
      this.glyphGeometry.set(glyph.ch, geometry)
    }
    return geometry
  }

  private supportMesh(support: TypefaultSupport): Three.Mesh {
    const T = this.library.THREE
    const geometry = support.kind === 'box' ? chamferBox(T, support.w, support.h, support.d, 0.09)
      : support.kind === 'column' ? new T.CylinderGeometry(support.r, support.r, support.h, 36)
        : support.kind === 'drum' ? new T.CylinderGeometry(support.r, support.r, support.w, 36).rotateZ(Math.PI / 2)
          : new T.SphereGeometry(support.r, 40, 28)
    this.stageGeometry.push(geometry)
    const mesh = new T.Mesh(geometry, this.rock)
    mesh.position.set(support.x, support.y, support.z)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.name = `support-${support.role}-${support.kind}`
    return mesh
  }

  private buildStage(view: TypefaultView, text: string, lean: number) {
    const T = this.library.THREE
    this.clearStage()
    this.layout = typefaultLayout(view, text, lean)
    this.layout.letters.forEach((assembly, i) => {
      const face = new T.MeshStandardMaterial({ metalness: 0.5, roughness: 0.34 })
      const side = new T.MeshStandardMaterial({ metalness: 0.86, roughness: 0.3 })
      const mesh = new T.Mesh(this.geometryFor(assembly), [face, side])
      mesh.name = `letter-${i}-${assembly.glyph.ch}`; mesh.matrixAutoUpdate = false
      mesh.castShadow = true; mesh.receiveShadow = true
      this.stage.add(mesh)

      const holder = new T.Group()
      holder.name = `supports-${i}`
      holder.position.set(assembly.x, 0, assembly.z); holder.rotation.y = assembly.yaw
      for (const support of assembly.supports) holder.add(this.supportMesh(support))
      this.stage.add(holder)

      // The letter's own light sits just in front of its face and follows its lean.
      const c = Math.cos(assembly.yaw), s = Math.sin(assembly.yaw), reach = HALF + 1.6
      this.spills[i]!.position.set(assembly.x + s * reach, assembly.base + assembly.com[1] * Math.cos(assembly.pitch) * 0.7, assembly.z + c * reach - Math.sin(assembly.pitch))
      this.letters.push({ mesh, assembly, face, side })
    })
  }

  private buildEnvironment(view: TypefaultView) {
    const T = this.library.THREE
    this.clearEnvironment()
    const seed = Object.keys(TYPEFAULT_VIEWS).indexOf(view) * 17 + 5
    const azimuth = TYPEFAULT_VIEWS[view].azimuth * Math.PI / 180
    const rand = (i: number, salt: number) => typefaultHash(i + seed * 13, salt)
    // The floor is cut on a slant that differs per view; inside the stage every stone top is exactly y = 0.
    const twist = (rand(1, 2) - 0.5) * 0.9
    const floor = new T.Group(); floor.rotation.y = azimuth + twist
    const tileGeometry = chamferBox(T, 1, 1, 1, 0.025)
    this.worldGeometry.push(tileGeometry)
    const spots: { x: number; z: number; top: number; shade: number }[] = []
    for (let row = -9; row <= 9; row++) for (let col = -8; col <= 8; col++) {
      const x = col * TILE_W + (row % 2) * TILE_W * 0.3, z = row * TILE_D
      const cx = x * Math.cos(twist) + z * Math.sin(twist), cz = -x * Math.sin(twist) + z * Math.cos(twist)
      const outside = cz < -11 || Math.abs(cx) > 23
      const top = outside ? rand(row * 31 + col, 3) * 1.6 : 0
      spots.push({ x, z, top, shade: Math.max(0.25, 1 - Math.hypot(cx, cz) / 62) * (0.82 + 0.36 * rand(row * 29 + col, 4)) })
    }
    const tiles = new T.InstancedMesh(tileGeometry, this.stone, spots.length)
    const color = new T.Color()
    spots.forEach((spot, i) => {
      const h = 1.2 + spot.top
      tiles.setMatrixAt(i, this.matrix.makeScale(TILE_W - TILE_GAP, h, TILE_D - TILE_GAP).setPosition(spot.x, spot.top - h / 2, spot.z))
      tiles.setColorAt(i, color.setScalar(spot.shade))
    })
    tiles.receiveShadow = true; tiles.name = 'floor'
    this.tiles = tiles
    floor.add(tiles)

    const far = new T.Group(); far.rotation.y = azimuth
    const slab = (w: number, h: number, d: number, x: number, y: number, z: number, turn: number, material: Three.Material) => {
      const geometry = chamferBox(T, w, h, d, Math.min(0.2, w / 6))
      this.worldGeometry.push(geometry)
      const mesh = new T.Mesh(geometry, material)
      mesh.position.set(x, y, z); mesh.rotation.y = turn; far.add(mesh)
      return mesh
    }
    // The amber fault: broken light seams running across the floor, their line set by the view.
    const slope = (rand(2, 6) - 0.5) * 0.5, offset = 1 + rand(3, 7) * 3
    for (let i = -5; i <= 5; i++) {
      const x = i * 4.4 + rand(i + 9, 8)
      slab(3.3, 0.07, 0.16, x, 0.035, offset + x * slope + (rand(i + 9, 9) - 0.5) * 0.9, -Math.atan(slope), this.faultMaterial).name = 'fault'
    }
    // Quarried walls behind and to the sides, some carrying a light slit.
    for (let i = 0; i < 26; i++) {
      const side = i >= 18
      const w = 3 + rand(i, 11) * 3.6, h = 2.5 + rand(i, 12) * (side ? 5 : 9), d = 3 + rand(i, 13) * 4
      const x = side ? (i % 2 ? 1 : -1) * (24 + rand(i, 14) * 8) : -34 + (i % 18) * 4 + (rand(i, 15) - 0.5) * 2
      const z = side ? -16 + rand(i, 16) * 18 : -17 - rand(i, 17) * 16
      const turn = (rand(i, 18) - 0.5) * 0.5
      slab(w, h, d, x, h / 2 - 0.3, z, turn, this.quarry).receiveShadow = true
      if (rand(i, 19) > 0.55) slab(w * 0.72, 0.09, 0.1, x + Math.sin(turn) * (d / 2 + 0.03), h - 0.75, z + Math.cos(turn) * (d / 2 + 0.03), turn, this.faultMaterial).name = 'fault'
    }
    this.environment.add(floor, far)
  }

  private clearStage() {
    for (const { face, side } of this.letters) { face.dispose(); side.dispose() }
    this.letters = []
    for (const child of [...this.stage.children]) if (!(child as Three.PointLight).isPointLight) this.stage.remove(child)
    for (const geometry of this.stageGeometry) geometry.dispose()
    this.stageGeometry.length = 0
  }

  private clearEnvironment() {
    this.tiles?.dispose(); this.tiles = null
    this.environment.clear()
    for (const geometry of this.worldGeometry) geometry.dispose()
    this.worldGeometry.length = 0
  }

  triangles() {
    let total = 0
    this.root.traverse(object => {
      const mesh = object as Three.Mesh & { count?: number }
      if (!mesh.isMesh) return
      const count = mesh.geometry.index?.count ?? mesh.geometry.getAttribute('position').count
      total += count / 3 * (mesh.count ?? 1)
    })
    return Math.round(total)
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.clearStage(); this.clearEnvironment()
    for (const geometry of this.glyphGeometry.values()) geometry.dispose()
    this.glyphGeometry.clear()
    this.key.shadow.dispose()
    for (const item of [this.stone, this.rock, this.quarry, this.faultMaterial, this.skyMaterial, this.skyGeometry, this.texture]) item.dispose()
    this.root.removeFromParent()
  }
}
