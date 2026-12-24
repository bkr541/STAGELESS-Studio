import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { FIVE_AM_ROOM, FIVE_AM_WINDOW_Y, fiveAmSeeded, type FiveAmVec } from './FiveAmDomain'

/**
 * The unlit look, at the default Room Visibility of 0.1: mostly dark, moonlight from the high side windows, the columns and slab
 * just readable. Every value scales with Room Visibility, so zero is black.
 */
const AMBIENT = 0.12
const SKY = 0.22
const MOON = 1.15
const FILL = 0.18
const PANE = 0.085
const PATCH = 0.045

const TRUSS_Y = 9
const RIDGE_Y = 10.3
const EAVE_Y = 9.5
const RAIL_Y = 4.9

interface Box { readonly at: FiveAmVec; readonly size: FiveAmVec; readonly turn?: Three.Quaternion }

/**
 * The warehouse itself: a steel-framed hall a hundred metres long with a column row and a railed walkway each side of the aisle,
 * roof trusses, a jointed concrete slab, corrugated walls with high windows, and the dim light it has with every element off.
 * Built once from the layout numbers. Columns and the walkway cast one static moonlight shadow.
 */
export class FiveAmHall {
  readonly group: Three.Group
  private readonly T: Cinema2ThreeLibrary['THREE']
  private readonly ambient: Three.AmbientLight
  private readonly sky: Three.HemisphereLight
  private readonly moon: Three.DirectionalLight
  private readonly fill: Three.DirectionalLight
  private readonly paneMaterial: Three.MeshBasicMaterial
  private readonly cityMaterial: Three.MeshBasicMaterial
  private readonly patchMaterial: Three.MeshBasicMaterial
  private readonly geometries = new Set<Three.BufferGeometry>()
  private readonly materials = new Set<Three.Material>()
  private readonly textures = new Set<Three.Texture>()
  private readonly instanced: Three.InstancedMesh[] = []
  private boxCount = 0

  constructor(library: Cinema2ThreeLibrary) {
    const T = this.T = library.THREE
    this.group = new T.Group(); this.group.name = 'five-am-hall'
    const steel: Box[] = [], concrete: Box[] = [], frame: Box[] = []
    this.columns(steel, concrete)
    this.walkway(steel, concrete)
    this.roof(steel, frame)
    this.surfaces()
    const glass = this.windows(frame)
    this.paneMaterial = glass.pane; this.cityMaterial = glass.city; this.patchMaterial = glass.patch
    this.boxes('steel', steel, new T.MeshStandardMaterial({ color: 0x595e62, roughness: 0.5, metalness: 0.35 }), true)
    this.boxes('concrete', concrete, new T.MeshStandardMaterial({ map: this.grain(7), color: 0x9a9c9c, roughness: 0.85, metalness: 0 }), true)
    // Roof steel and window mullions never shade the floor: the moonlight comes in as if through the high windows.
    this.boxes('frame', frame, new T.MeshStandardMaterial({ color: 0x3e4247, roughness: 0.65, metalness: 0.3 }), false)

    this.ambient = new T.AmbientLight(0x9a9ea6, 0)
    this.sky = new T.HemisphereLight(0x8d949f, 0x1a1815, 0)
    this.moon = new T.DirectionalLight(0xbac8de, 0)
    this.moon.position.set(30, 30, 34); this.moon.target.position.set(46, 0, -3)
    this.moon.castShadow = true
    this.moon.shadow.mapSize.set(2048, 2048)
    const view = this.moon.shadow.camera
    view.left = -58; view.right = 58; view.top = 34; view.bottom = -34; view.near = 1; view.far = 110
    this.moon.shadow.bias = -0.0006; this.moon.shadow.normalBias = 0.03
    this.moon.shadow.autoUpdate = false; this.moon.shadow.needsUpdate = true
    this.fill = new T.DirectionalLight(0x6a7078, 0)
    this.fill.position.set(-20, 6, -5); this.fill.target.position.set(30, 1, 0)
    this.group.add(this.ambient, this.sky, this.moon, this.moon.target, this.fill, this.fill.target)
  }

  private columns(steel: Box[], concrete: Box[]) {
    const { columnX, columnZ } = FIVE_AM_ROOM
    for (const row of [-1, 1]) for (const x of columnX) {
      const z = row * columnZ
      // An I-section: two flanges facing across the hall and the web between them.
      for (const side of [-0.18, 0.18]) steel.push({ at: [x, TRUSS_Y / 2, z + side], size: [0.46, TRUSS_Y, 0.07] })
      steel.push({ at: [x, TRUSS_Y / 2, z], size: [0.08, TRUSS_Y, 0.32] })
      concrete.push({ at: [x, 0.33, z], size: [0.95, 0.66, 0.95] })
      steel.push({ at: [x, 0.7, z], size: [0.66, 0.08, 0.66] })
      // A junction box and its conduit on the aisle face.
      steel.push({ at: [x + 0.16, 1.35, z - row * 0.27], size: [0.22, 0.34, 0.12] })
      steel.push({ at: [x + 0.16, 4.4, z - row * 0.23], size: [0.04, 5.8, 0.04] })
      // The leaning tube's foot rail on the slab.
      steel.push({ at: [x - 0.42, 0.05, z - row * 1.05], size: [0.22, 0.1, 1.5] })
    }
    // Cable trays high on both column rows.
    for (const row of [-1, 1]) steel.push({ at: [46, 6.6, row * (columnZ + 0.34)], size: [100, 0.07, 0.3] })
  }

  private walkway(steel: Box[], concrete: Box[]) {
    const { xMin, xMax, zMax, mezzanineZ, mezzanineY: deck, columnX } = FIVE_AM_ROOM
    const length = xMax - xMin, middle = (xMin + xMax) / 2
    for (const side of [-1, 1]) {
      const edge = side * mezzanineZ
      concrete.push({ at: [middle, deck - 0.13, side * (mezzanineZ + zMax) / 2], size: [length, 0.26, zMax - mezzanineZ] })
      steel.push({ at: [middle, deck - 0.2, edge], size: [length, 0.42, 0.12] })
      for (const x of columnX.flatMap(x => [x - 3.75, x])) {
        for (const dx of [-0.13, 0.13]) steel.push({ at: [x + dx, (deck - 0.3) / 2, edge + side * 0.25], size: [0.1, deck - 0.3, 0.2] })
        concrete.push({ at: [x, 0.19, edge + side * 0.25], size: [0.6, 0.38, 0.55] })
      }
      for (let x = xMin + 0.5; x < xMax; x += 1.25) steel.push({ at: [x, (deck + RAIL_Y) / 2, edge], size: [0.06, RAIL_Y - deck, 0.06] })
      for (const y of [RAIL_Y, (deck + RAIL_Y) / 2]) steel.push({ at: [middle, y, edge], size: [length, 0.06, 0.07] })
    }
  }

  private roof(steel: Box[], frame: Box[]) {
    const { xMin, xMax, zMin, zMax, columnX } = FIVE_AM_ROOM
    const beam = (list: Box[], a: FiveAmVec, b: FiveAmVec, thick: number) => {
      const T = this.T, from = new T.Vector3(...a), to = new T.Vector3(...b), along = to.clone().sub(from)
      const mid = from.add(to).multiplyScalar(0.5)
      list.push({ at: [mid.x, mid.y, mid.z], size: [along.length(), thick, thick], turn: new T.Quaternion().setFromUnitVectors(new T.Vector3(1, 0, 0), along.normalize()) })
    }
    const top = (z: number) => RIDGE_Y - (RIDGE_Y - EAVE_Y) * Math.abs(z) / zMax
    for (const x of columnX.flatMap(x => [x - 3.75, x])) {
      beam(frame, [x, TRUSS_Y, zMin], [x, TRUSS_Y, zMax], 0.18)
      beam(frame, [x, top(zMin), zMin], [x, top(0), 0], 0.13)
      beam(frame, [x, top(0), 0], [x, top(zMax), zMax], 0.13)
      for (let k = 0, z = zMin; z < zMax; z += 2.4, k++) {
        beam(frame, [x, TRUSS_Y, z], [x, top(z), z], 0.07)
        beam(frame, [x, TRUSS_Y, k % 2 ? z : z + 2.4], [x, top(k % 2 ? z + 2.4 : z), k % 2 ? z + 2.4 : z], 0.07)
      }
    }
    for (let z = -9; z <= 9; z += 3) beam(frame, [xMin, top(z) + 0.1, z], [xMax, top(z) + 0.1, z], 0.12)
    // Hanger rods for the two lines of overhead bars.
    for (const x of columnX) for (const z of [-2.2, 2.2]) for (const dx of [-2.7, 2.7]) steel.push({ at: [x + dx, (7.45 + TRUSS_Y + 0.6) / 2, z], size: [0.025, TRUSS_Y + 0.6 - 7.45, 0.025] })
    // The bar housings, so an unlit bar still reads as a fixture.
    for (const x of columnX) for (const z of [-2.2, 2.2]) steel.push({ at: [x, 7.5, z], size: [6.1, 0.09, 0.2] })
  }

  private surfaces() {
    const T = this.T, { xMin, xMax, zMin, zMax, ceilingY } = FIVE_AM_ROOM
    const length = xMax - xMin, width = zMax - zMin, middle = (xMin + xMax) / 2
    const floorMap = this.slab(); floorMap.repeat.set(length / 7.5, width / 7.5)
    // A little gloss, so the slab carries the light that falls on it like a sealed warehouse floor.
    this.plane(length, width, new T.MeshStandardMaterial({ map: floorMap, color: 0x8f9498, roughness: 0.36, metalness: 0.12 }), [middle, 0, 0], [-Math.PI / 2, 0, 0], true)
    this.plane(length, 0.12, new T.MeshStandardMaterial({ color: 0x9a7420, roughness: 0.6 }), [middle, 0.006, -3.9], [-Math.PI / 2, 0, 0], true)
    const corrugated = (span: number) => {
      const map = this.ridges(); map.repeat.set(span / 2.4, 1)
      return new T.MeshStandardMaterial({ map, color: 0x5d6165, roughness: 0.7, metalness: 0.25 })
    }
    this.plane(length, ceilingY, corrugated(length), [middle, ceilingY / 2, zMax], [0, Math.PI, 0])
    this.plane(length, ceilingY, corrugated(length), [middle, ceilingY / 2, zMin], [0, 0, 0])
    this.plane(width, ceilingY, corrugated(width), [xMax, ceilingY / 2, 0], [0, -Math.PI / 2, 0])
    this.plane(width, ceilingY, corrugated(width), [xMin, ceilingY / 2, 0], [0, Math.PI / 2, 0])
    this.plane(length, width, new T.MeshStandardMaterial({ color: 0x20252b, roughness: 0.9 }), [middle, ceilingY, 0], [Math.PI / 2, 0, 0])
  }

  /** The dim light from outside: frosted panes high on both walls, a few openings on the far wall, and the patches they throw. */
  private windows(frame: Box[]) {
    const T = this.T, { xMax, zMin, zMax, columnX } = FIVE_AM_ROOM
    const [low, high] = FIVE_AM_WINDOW_Y, middle = (low + high) / 2
    const basic = (options: Three.MeshBasicMaterialParameters) => new T.MeshBasicMaterial({ toneMapped: false, fog: false, ...options })
    const pane = basic({ map: this.grain(3), color: 0x000000 }), city = basic({ map: this.grain(5), color: 0x000000 })
    const patch = basic({ map: this.patchTexture(), color: 0x000000, transparent: true, blending: T.AdditiveBlending, depthWrite: false })
    for (const [z, face] of [[zMax - 0.05, -1], [zMin + 0.05, 1]] as const) {
      for (let k = 0; k < 6; k++) {
        const x = columnX[k * 2]! + 3.75
        this.plane(9, high - low, pane, [x, middle, z], [0, face === -1 ? Math.PI : 0, 0])
        for (let m = 0; m <= 6; m++) frame.push({ at: [x - 4.5 + m * 1.5, middle, z + face * 0.09], size: [0.08, high - low, 0.08] })
        for (const y of [low, middle, high]) frame.push({ at: [x, y, z + face * 0.09], size: [9, 0.08, 0.08] })
      }
    }
    // Moonlight lands on the slab under the right-hand windows and, fainter and further in, on the left.
    for (let k = 0; k < 6; k++) {
      const x = columnX[k * 2]! + 3.75
      this.plane(7, 4.5, patch, [x - 1.5, 0.012, 5.6], [-Math.PI / 2, 0, 0.12])
      this.plane(5, 3.5, patch, [x + 1, 0.012, -5.8], [-Math.PI / 2, 0, -0.1])
    }
    for (const [z, y] of [[-9, 2.6], [-7.2, 2.6], [8.2, 5.4]] as const) this.plane(1.3, 2.2, city, [xMax - 0.05, y, z], [0, -Math.PI / 2, 0])
    return { pane, city, patch }
  }

  private plane(w: number, h: number, material: Three.Material, at: FiveAmVec, turn: FiveAmVec, receives = false) {
    const T = this.T, geometry = new T.PlaneGeometry(w, h)
    this.geometries.add(geometry); this.materials.add(material)
    const mesh = new T.Mesh(geometry, material)
    mesh.position.set(...at); mesh.rotation.set(...turn); mesh.receiveShadow = receives; mesh.frustumCulled = false
    this.group.add(mesh)
    return mesh
  }

  private boxes(name: string, list: readonly Box[], material: Three.Material, casts: boolean) {
    const T = this.T, geometry = new T.BoxGeometry(1, 1, 1)
    this.geometries.add(geometry); this.materials.add(material)
    const mesh = new T.InstancedMesh(geometry, material, list.length)
    mesh.name = `five-am-${name}`; mesh.frustumCulled = false; mesh.castShadow = casts; mesh.receiveShadow = casts
    const matrix = new T.Matrix4(), position = new T.Vector3(), scale = new T.Vector3(), level = new T.Quaternion()
    list.forEach((box, i) => mesh.setMatrixAt(i, matrix.compose(position.set(...box.at), box.turn ?? level, scale.set(...box.size))))
    this.group.add(mesh); this.instanced.push(mesh); this.boxCount += list.length
  }

  private texture(width: number, height: number, draw: (g: CanvasRenderingContext2D, random: () => number) => void, seed: number) {
    const T = this.T, canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height
    draw(canvas.getContext('2d')!, fiveAmSeeded(seed))
    const texture = new T.CanvasTexture(canvas)
    texture.colorSpace = T.SRGBColorSpace; texture.wrapS = texture.wrapT = T.RepeatWrapping; texture.anisotropy = 8
    this.textures.add(texture)
    return texture
  }

  private blotches(g: CanvasRenderingContext2D, random: () => number, size: number, count: number) {
    for (let i = 0; i < count; i++) {
      const shade = random() < 0.5 ? 0 : 255, radius = 2 + random() ** 3 * size * 0.14
      g.fillStyle = `rgba(${shade},${shade},${shade},${0.015 + random() * 0.04})`
      g.beginPath(); g.arc(random() * size, random() * size, radius, 0, Math.PI * 2); g.fill()
    }
  }

  private grain(seed: number) {
    return this.texture(256, 256, (g, random) => { g.fillStyle = '#b4b6b8'; g.fillRect(0, 0, 256, 256); this.blotches(g, random, 256, 700) }, seed)
  }

  /** Four poured slabs, 3.75 m a side, with their saw-cut joints. */
  private slab() {
    return this.texture(512, 512, (g, random) => {
      g.fillStyle = '#8b8f92'; g.fillRect(0, 0, 512, 512); this.blotches(g, random, 512, 2600)
      g.fillStyle = 'rgba(0,0,0,0.6)'
      for (const at of [0, 256]) { g.fillRect(at, 0, 3, 512); g.fillRect(0, at, 512, 3) }
    }, 11)
  }

  private ridges() {
    return this.texture(128, 128, (g, random) => {
      for (let x = 0; x < 128; x++) { const v = Math.round(120 + 70 * Math.sin(x / 128 * Math.PI * 16)); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, 128) }
      this.blotches(g, random, 128, 160)
    }, 13)
  }

  /** A soft window-shaped patch of light: six panes with the shadow of the frame between them. */
  private patchTexture() {
    return this.texture(256, 256, g => {
      g.filter = 'blur(9px)'
      g.fillStyle = 'rgb(255,255,255)'
      for (let col = 0; col < 3; col++) for (let row = 0; row < 2; row++) g.fillRect(32 + col * 66, 56 + row * 76, 56, 64)
    }, 17)
  }

  /** Room Visibility, 0 to 0.35: everything seen with the elements off. */
  setVisibility(visibility: number) {
    const k = Math.max(0, visibility) / 0.1
    this.ambient.intensity = AMBIENT * k; this.sky.intensity = SKY * k; this.moon.intensity = MOON * k; this.fill.intensity = FILL * k
    const paint = (material: Three.MeshBasicMaterial, r: number, g: number, b: number, gain: number) => material.color.setRGB(r, g, b, this.T.SRGBColorSpace).multiplyScalar(gain * k)
    paint(this.paneMaterial, 0.62, 0.74, 0.92, PANE)
    paint(this.cityMaterial, 0.86, 0.55, 0.46, PANE * 1.4)
    paint(this.patchMaterial, 0.6, 0.72, 0.95, PATCH)
  }

  /** The shadow map is drawn once; ask for it again when the renderer's scene is new. */
  refreshShadow() { this.moon.shadow.needsUpdate = true }

  triangles() { return this.boxCount * 12 }

  dispose() {
    for (const mesh of this.instanced) mesh.dispose()
    for (const geometry of this.geometries) geometry.dispose()
    for (const material of this.materials) material.dispose()
    for (const texture of this.textures) texture.dispose()
    this.moon.shadow.map?.dispose()
  }
}
