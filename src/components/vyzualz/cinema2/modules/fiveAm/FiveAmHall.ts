import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { FIVE_AM_ELEMENTS, FIVE_AM_GATE, FIVE_AM_ROOM, FIVE_AM_WINDOW_Y, fiveAmSeeded, type FiveAmVec } from './FiveAmDomain'
import { createFiveAmFinish, createFiveAmReflections, mergeFiveAmMembers, type FiveAmBox, type FiveAmFinish, type FiveAmSurface } from './FiveAmSteel'

/**
 * The unlit look, at the default Room Visibility of 0.1: mostly dark, moonlight from the high side windows, the columns and slab
 * just readable. Every value scales with Room Visibility, so zero is black.
 */
const AMBIENT = 0.065
const SKY = 0.12
const MOON = 0.72
const FILL = 0.1
const PANE = 0.085
const PATCH = 0.045

const TRUSS_Y = 9
const RIDGE_Y = 10.3
const EAVE_Y = 9.5
const RAIL_Y = 4.9

type Box = FiveAmBox

/** How strongly the reflections show in the unlit hall, and how much the lit rig adds. */
const REFLECT_UNLIT = 0.3
const REFLECT_LIT = 2.2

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
  private triangleCount = 0
  private readonly finishes: Readonly<Record<FiveAmSurface, FiveAmFinish>>
  /** Surfaces with their authored colour: they pick up the reflections and take on the colour of the lit air. */
  private readonly metals: { material: Three.MeshStandardMaterial; color: Three.Color; share: number }[] = []
  private reflections: Three.WebGLRenderTarget | null = null
  private reflectionRenderer: Three.WebGLRenderer | null = null
  private readonly tint: Three.Color
  private readonly airTint: Three.Color

  constructor(library: Cinema2ThreeLibrary) {
    const T = this.T = library.THREE
    this.group = new T.Group(); this.group.name = 'five-am-hall'
    this.tint = new T.Color(); this.airTint = new T.Color()
    const finish = (surface: FiveAmSurface) => {
      const made = createFiveAmFinish(T, surface)
      for (const texture of [made.map, made.roughnessMap, made.normalMap]) this.textures.add(texture)
      return made
    }
    this.finishes = { steel: finish('steel'), galvanized: finish('galvanized'), concrete: finish('concrete') }
    const steel: Box[] = [], concrete: Box[] = [], frame: Box[] = [], fittings: Box[] = []
    this.columns(steel, concrete, fittings)
    this.walkway(steel, concrete, fittings)
    this.roof(steel, frame)
    this.hardware(steel, frame)
    this.surfaces()
    const glass = this.windows(frame)
    this.paneMaterial = glass.pane; this.cityMaterial = glass.city; this.patchMaterial = glass.patch
    // Polished dark steel for the structure, brighter galvanized steel for rails and fittings, pitted concrete.
    this.members('steel', steel, 'steel', this.surfaced('steel', 0xc2cad8, 1, 0.9, 1), true)
    this.members('fittings', fittings, 'galvanized', this.surfaced('galvanized', 0xd4dce6, 0.9, 0.9, 1), true)
    this.members('concrete', concrete, 'concrete', this.surfaced('concrete', 0xb4b4b2, 1, 0, 0.2), true)
    // Roof steel and window mullions never shade the floor: the moonlight comes in as if through the high windows.
    this.members('frame', frame, 'steel', this.surfaced('steel', 0x9aa0a9, 1.2, 0.85, 0.7), false)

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

  private columns(steel: Box[], concrete: Box[], fittings: Box[]) {
    const { columnX, columnZ } = FIVE_AM_ROOM
    for (const row of [-1, 1]) for (const x of columnX) {
      const z = row * columnZ
      // A rolled I-section, its flanges facing across the hall, so the web shows down the length of it.
      steel.push({ at: [x, TRUSS_Y / 2, z], size: [0.5, TRUSS_Y, 0.46], turn: this.quarter() })
      this.splices(fittings, x, z)
      concrete.push({ at: [x, 0.33, z], size: [0.95, 0.66, 0.95] })
      fittings.push({ at: [x, 0.7, z], size: [0.66, 0.08, 0.66] })
      for (const dx of [-0.24, 0.24]) for (const dz of [-0.26, 0.26]) fittings.push({ at: [x + dx, 0.77, z + dz], size: [0.06, 0.07, 0.06] })
      // A junction box and its conduit on the aisle face.
      steel.push({ at: [x + 0.16, 1.35, z - row * 0.27], size: [0.22, 0.34, 0.12] })
      steel.push({ at: [x + 0.16, 4.4, z - row * 0.23], size: [0.04, 5.8, 0.04] })
    }
    // Cable trays high on both column rows.
    for (const row of [-1, 1]) steel.push({ at: [46, 6.6, row * (columnZ + 0.34)], size: [100, 0.07, 0.3] })
  }

  private quarter() { return new this.T.Quaternion().setFromAxisAngle(new this.T.Vector3(0, 1, 0), Math.PI / 2) }

  /** Bolted splice plates where the lengths of a column meet: on both faces of the web and both flanges. */
  private splices(fittings: Box[], x: number, z: number) {
    for (const y of [3.1, 6.2]) {
      for (const face of [-1, 1]) {
        fittings.push({ at: [x + face * 0.042, y, z], size: [0.018, 0.62, 0.3] })
        for (const dy of [-0.22, -0.08, 0.08, 0.22]) for (const dz of [-0.09, 0.09]) fittings.push({ at: [x + face * 0.062, y + dy, z + dz], size: [0.028, 0.045, 0.045] })
        fittings.push({ at: [x, y, z + face * 0.262], size: [0.34, 0.62, 0.018] })
        for (const dy of [-0.22, -0.08, 0.08, 0.22]) for (const dx of [-0.11, 0.11]) fittings.push({ at: [x + dx, y + dy, z + face * 0.283], size: [0.045, 0.045, 0.028] })
      }
    }
  }

  private walkway(steel: Box[], concrete: Box[], fittings: Box[]) {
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
      for (let x = xMin + 0.5; x < xMax; x += 1.25) fittings.push({ at: [x, (deck + RAIL_Y) / 2, edge], size: [0.06, RAIL_Y - deck, 0.06] })
      for (const y of [RAIL_Y, (deck + RAIL_Y) / 2]) fittings.push({ at: [middle, y, edge], size: [length, 0.06, 0.07] })
    }
  }

  private roof(steel: Box[], frame: Box[]) {
    const { xMin, xMax, zMin, zMax, columnX } = FIVE_AM_ROOM
    const beam = this.beam.bind(this)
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

  private beam(list: Box[], a: FiveAmVec, b: FiveAmVec, thick: number) {
    const T = this.T, from = new T.Vector3(...a), to = new T.Vector3(...b), along = to.clone().sub(from)
    const mid = from.add(to).multiplyScalar(0.5)
    list.push({ at: [mid.x, mid.y, mid.z], size: [along.length(), thick, thick], turn: new T.Quaternion().setFromUnitVectors(new T.Vector3(1, 0, 0), along.normalize()) })
  }

  /** What holds the installations up, so each still reads as a structure with its tubes off. */
  private hardware(steel: Box[], frame: Box[]) {
    const { columnZ } = FIVE_AM_ROOM
    for (const e of FIVE_AM_ELEMENTS) {
      const [x, y, z] = e.center, row = Math.sign(z) || 1
      if (e.type === 'leaner') {
        this.beam(steel, [x + 0.09, 0.14, row * (columnZ - 2)], [x + 0.09, 3.2, row * (columnZ - 0.34)], 0.11)
        steel.push({ at: [x, 0.06, row * (columnZ - 1.45)], size: [0.26, 0.12, 1.4] })
        steel.push({ at: [x + 0.28, 0.2, row * (columnZ - 1.1)], size: [0.26, 0.28, 0.34] })
      } else if (e.type === 'aframe') {
        const front = e.cells[0]!.position[0]
        for (const foot of [-1.5, 1.5]) {
          this.beam(steel, [front + 0.1, 0.16, row * columnZ + foot], [front + 0.1, 3.7, row * columnZ], 0.13)
          steel.push({ at: [front, 0.05, row * columnZ + foot], size: [0.5, 0.1, 0.42] })
        }
        steel.push({ at: [front + 0.14, 0.1, row * columnZ], size: [0.16, 0.12, 3.2] })
        steel.push({ at: [front + 0.3, 0.3, row * columnZ + 1.75], size: [0.3, 0.5, 0.34] })
      } else if (e.type === 'portal') {
        // A shallower frame than the squares are deep, so they stand proud of it front and back and it shows between them.
        const { halfSpan, headY, width } = FIVE_AM_GATE, frame = width + 0.1, under = headY - frame / 2
        for (const side of [-halfSpan, halfSpan]) {
          steel.push({ at: [x, under / 2, side], size: [0.18, under, frame] })
          steel.push({ at: [x, 0.05, side], size: [0.7, 0.1, frame + 0.2] })
        }
        steel.push({ at: [x, headY, 0], size: [0.18, frame, halfSpan * 2 + frame] })
      } else if (e.type === 'bundle') {
        for (const end of [-3.14, 0, 3.14]) frame.push({ at: [x + end, y, z], size: [0.07, 0.8, 0.8] })
        for (const end of [-3.14, 3.14]) frame.push({ at: [x + end, (y + 0.4 + TRUSS_Y + 0.8) / 2, z], size: [0.03, TRUSS_Y + 0.4 - y, 0.03] })
      } else if (e.type === 'pendant') {
        for (const cell of [e.cells[0]!, e.cells[8]!, e.cells[16]!]) frame.push({ at: [cell.position[0], (y + TRUSS_Y) / 2, cell.position[2]], size: [0.022, TRUSS_Y - y, 0.022] })
      }
    }
  }

  private surfaces() {
    const T = this.T, { xMin, xMax, zMin, zMax, ceilingY } = FIVE_AM_ROOM
    const length = xMax - xMin, width = zMax - zMin, middle = (xMin + xMax) / 2
    const floorMap = this.slab(); floorMap.repeat.set(length / 7.5, width / 7.5)
    // A sealed, polished slab: the pitting of the concrete breaks up the reflections, and darker patches shine more than pale ones.
    const relief = this.repeated(this.finishes.concrete.normalMap, length / 2.4, width / 2.4)
    const slab = new T.MeshStandardMaterial({ map: floorMap, roughnessMap: floorMap, normalMap: relief, color: 0x8f9498, roughness: 1, metalness: 0.2 })
    slab.normalScale.set(0.4, 0.4)
    this.plane(length, width, this.polished(slab, 0.8), [middle, 0, 0], [-Math.PI / 2, 0, 0], true)
    this.plane(length, 0.12, new T.MeshStandardMaterial({ color: 0x9a7420, roughness: 0.6 }), [middle, 0.006, -3.9], [-Math.PI / 2, 0, 0], true)
    const corrugated = (span: number) => {
      const map = this.ridges(); map.repeat.set(span / 2.4, 1)
      // The same ridges stand out as relief; the zinc spangle gives the sheets their uneven shine.
      const roughnessMap = this.repeated(this.finishes.galvanized.roughnessMap, span / 3, ceilingY / 3)
      return this.polished(new T.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 2.5, roughnessMap, color: 0x5d6165, roughness: 1.5, metalness: 0.55 }), 0.55)
    }
    this.plane(length, ceilingY, corrugated(length), [middle, ceilingY / 2, zMax], [0, Math.PI, 0])
    this.plane(length, ceilingY, corrugated(length), [middle, ceilingY / 2, zMin], [0, 0, 0])
    this.plane(width, ceilingY, corrugated(width), [xMax, ceilingY / 2, 0], [0, -Math.PI / 2, 0])
    this.plane(width, ceilingY, corrugated(width), [xMin, ceilingY / 2, 0], [0, Math.PI / 2, 0])
    this.plane(length, width, new T.MeshStandardMaterial({ color: 0x20252b, roughness: 0.9 }), [middle, ceilingY, 0], [Math.PI / 2, 0, 0])
  }

  /** A surface with its own repeat, for a plane whose coordinates run 0 to 1. */
  private repeated(source: Three.Texture, x: number, y: number) {
    const texture = source.clone(); texture.repeat.set(x, y); texture.needsUpdate = true
    this.textures.add(texture)
    return texture
  }

  private polished(material: Three.MeshStandardMaterial, share: number) {
    this.metals.push({ material, color: material.color.clone(), share })
    return material
  }

  /** A member material in one of the generated finishes: `gloss` scales the roughness map. */
  private surfaced(surface: FiveAmSurface, color: number, gloss: number, metalness: number, share: number) {
    const finish = this.finishes[surface]
    return this.polished(new this.T.MeshStandardMaterial({ ...finish, color, roughness: gloss, metalness }), share)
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

  private members(name: string, list: readonly Box[], surface: FiveAmSurface, material: Three.Material, casts: boolean) {
    const geometry = mergeFiveAmMembers(this.T, list, surface)
    this.geometries.add(geometry); this.materials.add(material)
    const mesh = new this.T.Mesh(geometry, material)
    mesh.name = `five-am-${name}`; mesh.frustumCulled = false; mesh.castShadow = casts; mesh.receiveShadow = casts
    this.group.add(mesh); this.triangleCount += geometry.attributes.position!.count / 3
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

  /** Builds the reflections the first time the renderer is seen. */
  prepare(renderer: Three.WebGLRenderer) {
    if (this.reflectionRenderer === renderer) return
    this.reflections?.dispose()
    this.reflectionRenderer = renderer
    this.reflections = createFiveAmReflections(this.T, renderer)
    for (const { material } of this.metals) { material.envMap = this.reflections.texture; material.needsUpdate = true }
  }

  /**
   * Room Visibility, 0 to 0.35: everything seen with the elements off. `lit` is how much of the rig is on (0 to 1) and `air`
   * the average colour of it, which the metal picks up.
   */
  setVisibility(visibility: number, lit = 0, air?: Three.Color) {
    const shine = REFLECT_UNLIT * Math.max(0, visibility) / 0.1 + REFLECT_LIT * lit
    this.tint.setRGB(1, 1, 1)
    const peak = air ? Math.max(air.r, air.g, air.b) : 0
    if (air && peak > 0) this.tint.lerp(this.airTint.copy(air).multiplyScalar(1 / peak), Math.min(0.75, lit * 1.5))
    for (const { material, color, share } of this.metals) { material.envMapIntensity = shine * share; material.color.copy(color).multiply(this.tint) }
    const k = Math.max(0, visibility) / 0.1
    this.ambient.intensity = AMBIENT * k; this.sky.intensity = SKY * k; this.moon.intensity = MOON * k; this.fill.intensity = FILL * k
    const paint = (material: Three.MeshBasicMaterial, r: number, g: number, b: number, gain: number) => material.color.setRGB(r, g, b, this.T.SRGBColorSpace).multiplyScalar(gain * k)
    paint(this.paneMaterial, 0.62, 0.74, 0.92, PANE)
    paint(this.cityMaterial, 0.86, 0.55, 0.46, PANE * 1.4)
    paint(this.patchMaterial, 0.6, 0.72, 0.95, PATCH)
  }

  /** The shadow map is drawn once; ask for it again when the renderer's scene is new. */
  refreshShadow() { this.moon.shadow.needsUpdate = true }

  triangles() { return this.triangleCount }

  dispose() {
    this.reflections?.dispose()
    for (const geometry of this.geometries) geometry.dispose()
    for (const material of this.materials) material.dispose()
    for (const texture of this.textures) texture.dispose()
    this.moon.shadow.map?.dispose()
  }
}
