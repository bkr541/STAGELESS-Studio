/** The wall: one instanced, deeply extruded block per glyph (or per model outline), and the user model standing in relief as the hero. */
import type * as T from 'three'
import { bundledGlyphMetric, bundledGlyphShapes, type BundledFont } from '../typography/Cinema2BundledGlyphContours'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { typepopBlock, typepopDrive, type TypepopBlock } from './TypepopChoreography'
import { clamp01 } from './TypepopDomain'
import { TYPEPOP_OUTSET, typepopModelLayout, typepopTextLayout, type TypepopCell, type TypepopGlyph, type TypepopLayout } from './TypepopLayout'
import { createTypepopMaterial, createTypepopUniforms } from './TypepopMaterial'
import type { TypepopPerformance } from './TypepopPerformance'
import { typepopSilhouette, type TypepopOutline, type TypepopSilhouette } from './TypepopSilhouette'

/** Block length in local units, long enough that its back is never seen. */
const DEPTH = 6
const BEVEL = .03, TRIM = .009
const RELIEF_DEPTH = .45
const SQUARE: TypepopSilhouette = { aspect: 1, outlines: [{ outer: [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]], holes: [] }] }

interface Block { cell: TypepopCell; mesh: T.InstancedMesh; index: number; push: number; swell: number; face: number; edge: number; side: number; hot: number }

export class TypepopScene {
  private readonly uniforms
  private readonly material: T.ShaderMaterial
  private readonly reliefMaterial: T.ShaderMaterial
  private readonly wall: T.Group
  private readonly relief: T.Group
  private readonly dummy: T.Object3D
  private readonly geometries = new Map<string, T.BufferGeometry>()
  private meshes: T.InstancedMesh[] = []
  private blocks: Block[] = []
  private layout: TypepopLayout = { cells: [], scale: 1, letters: 0 }
  private layoutKey = ''
  private source: T.Object3D | null = null
  private sourceVersion = 0
  private silhouette: TypepopSilhouette | null = null
  private surface = ''
  private settings = ''
  private motion = Number.NaN
  private popDepth = Number.NaN
  private readonly out: TypepopBlock = { push: 0, face: 0, edge: 0, side: 0, hot: 0, swell: 1 }
  private disposed = false
  private rebuilds = 0

  constructor(private readonly library: Cinema2ThreeLibrary, private readonly root: T.Object3D) {
    const { THREE } = library
    this.uniforms = createTypepopUniforms(THREE)
    this.material = createTypepopMaterial(THREE, this.uniforms)
    this.reliefMaterial = createTypepopMaterial(THREE, this.uniforms, true)
    this.wall = new THREE.Group(); this.wall.name = 'typepop-wall'; root.add(this.wall)
    this.relief = new THREE.Group(); this.relief.name = 'typepop-model-relief'; this.relief.visible = false; root.add(this.relief)
    this.dummy = new THREE.Object3D()
  }

  /** The bridge's copy of the user's model. It is never drawn itself; the scene draws its relief and outline. */
  attachModel(model: T.Object3D) {
    this.source = model; this.sourceVersion++; this.silhouette = null; this.surface = ''
    model.visible = false
  }

  detachModel(model: T.Object3D) {
    if (model !== this.source) return
    this.source = null; this.sourceVersion++; this.silhouette = null; this.relief.clear(); this.surface = ''
  }

  /** Copies the model's meshes into front view: centred, one unit tall, depth pressed to a shallow relief. */
  private readModel(original: boolean) {
    const { THREE } = this.library
    this.relief.clear()
    if (!this.source) { this.silhouette = null; return }
    const holder = new THREE.Group(), clone = this.source.clone(true)
    clone.visible = true; holder.add(clone); holder.updateMatrixWorld(true)
    const meshes: T.Mesh[] = []
    clone.traverse(node => { const mesh = node as T.Mesh; if (mesh.isMesh && mesh.geometry.getAttribute('position')) meshes.push(mesh) })
    const triangles: number[] = [], vertex = new THREE.Vector3()
    for (const mesh of meshes) {
      const position = mesh.geometry.getAttribute('position'), index = mesh.geometry.getIndex()
      const count = index ? index.count : position.count
      for (let i = 0; i + 2 < count; i += 3) for (let k = 0; k < 3; k++) {
        vertex.fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld)
        triangles.push(vertex.x, vertex.y)
      }
    }
    this.silhouette = typepopSilhouette(triangles) ?? SQUARE
    const box = new THREE.Box3()
    for (const mesh of meshes) box.expandByObject(mesh)
    const size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3())
    if (!(size.y > 1e-6)) return
    const fit = 1 / size.y, press = size.z > 1e-6 ? Math.min(fit, RELIEF_DEPTH / size.z) : fit
    const stand = new THREE.Group()
    stand.scale.set(fit, fit, press)
    // Back of the model sits on the face of the outline block.
    stand.position.set(-centre.x * fit, -centre.y * fit, -box.min.z * press + .02)
    for (const mesh of meshes) {
      const part = new THREE.Mesh(mesh.geometry, original ? mesh.material : this.reliefMaterial)
      part.matrixAutoUpdate = false; part.matrix.copy(mesh.matrixWorld); part.matrixWorldNeedsUpdate = true; part.frustumCulled = false
      stand.add(part)
    }
    this.relief.add(stand)
  }

  /** `unit` scales the outline to local units; `outset` thickens it, in local units. */
  private geometry(key: string, outlines: () => T.Shape[], unit: number, outset: number) {
    let geometry = this.geometries.get(key)
    if (!geometry) {
      geometry = new this.library.THREE.ExtrudeGeometry(outlines(), { depth: DEPTH, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: TRIM / unit, bevelOffset: outset / unit, bevelSegments: 1, curveSegments: 6 })
      geometry.translate(0, 0, -DEPTH - BEVEL)
      geometry.scale(unit, unit, 1)
      this.geometries.set(key, geometry)
    }
    return geometry
  }

  private glyph(character: string, font: BundledFont): TypepopGlyph & { geometry(): T.BufferGeometry } {
    const cap = bundledGlyphMetric('H', font).metric.maxY || .72, metric = bundledGlyphMetric(character, font).metric
    const outset = font === 'stageless' ? TYPEPOP_OUTSET : 0
    return {
      offset: outset - metric.minX / cap, width: (metric.maxX - metric.minX) / cap + outset * 2,
      geometry: () => this.geometry(`${font}:${character}`, () => bundledGlyphShapes(this.library.THREE, metric), 1 / cap, outset),
    }
  }

  private modelShapes(outlines: readonly TypepopOutline[]) {
    const { THREE } = this.library
    return outlines.map(outline => {
      const shape = new THREE.Shape(outline.outer.map(([x, y]) => new THREE.Vector2(x, y)))
      shape.holes = outline.holes.map(hole => new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))))
      return shape
    })
  }

  private clearWall(dropShapes: boolean) {
    for (const mesh of this.meshes) { mesh.geometry.dispose(); mesh.dispose() }
    this.meshes = []; this.blocks = []; this.wall.clear()
    if (dropShapes) { for (const geometry of this.geometries.values()) geometry.dispose(); this.geometries.clear() }
  }

  private rebuild(p: TypepopPerformance, letterSize: number) {
    const content = p.content
    this.rebuilds++
    this.clearWall(true)
    let shapeFor: (shape: string) => T.BufferGeometry
    if (content.kind === 'text') {
      const font = content.font as BundledFont
      this.layout = typepopTextLayout(content.lines, character => this.glyph(character, font), letterSize)
      shapeFor = shape => this.glyph(shape, font).geometry()
    } else {
      if (!this.silhouette) { this.layout = { cells: [], scale: 1, letters: 0 }; return }
      this.layout = typepopModelLayout(this.silhouette.aspect, letterSize)
      shapeFor = () => this.geometry('model', () => this.modelShapes(this.silhouette!.outlines), 1, 0)
    }
    const byShape = new Map<string, TypepopCell[]>()
    for (const cell of this.layout.cells) { const list = byShape.get(cell.shape); if (list) list.push(cell); else byShape.set(cell.shape, [cell]) }
    const { THREE } = this.library
    for (const [shape, cells] of byShape) {
      // Each mesh owns a copy of the shape so its per-block attributes can be released with it.
      const geometry = shapeFor(shape).clone()
      const light = new THREE.InstancedBufferAttribute(new Float32Array(cells.length * 4), 4)
      light.setUsage(THREE.DynamicDrawUsage)
      geometry.setAttribute('aLight', light)
      geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(Float32Array.from(cells.flatMap(cell => [cell.seed, cell.hero ? 1 : 0])), 2))
      const mesh = new THREE.InstancedMesh(geometry, this.material, cells.length)
      mesh.name = `typepop-blocks-${shape}`; mesh.frustumCulled = false
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      this.wall.add(mesh); this.meshes.push(mesh)
      // New content rises out of the wall; while frozen it simply appears.
      cells.forEach((cell, index) => this.blocks.push({ cell, mesh, index, push: p.delta > 0 ? cell.rest - 1.4 - Math.hypot(cell.u, cell.v) : Number.NaN, swell: 1, face: 0, edge: 0, side: 0, hot: 0 }))
    }
  }

  apply(p: TypepopPerformance, camera?: Readonly<{ position: readonly [number, number, number]; target?: readonly [number, number, number] }>) {
    if (this.disposed) return
    const content = p.content, letterSize = p.n('letter-size', 1, .7, 1.3)
    if (content.kind === 'model') {
      const surface = `${this.sourceVersion}:${p.text('model-surface', 'finish')}`
      if (surface !== this.surface) { this.surface = surface; this.readModel(p.text('model-surface', 'finish') === 'original') }
    }
    const key = `${content.kind === 'text' ? content.key : `model:${this.sourceVersion}`}:${letterSize}`
    if (key !== this.layoutKey) { this.layoutKey = key; this.rebuild(p, letterSize) }
    this.light(p)
    const { scale, letters } = this.layout, dt = p.delta
    // Mood drives move these two with the passage; ease them so the wall's travel never steps. Zero and a frozen wall apply at once.
    // On a zero-length frame a small drift is held, so a stalled or paused frame never jerks the wall; a real edit still shows.
    const ease = (current: number, target: number) => Number.isNaN(current) || target === 0 ? target : dt > 0 ? current + (target - current) * (1 - Math.exp(-dt * .8)) : Math.abs(target - current) < .15 ? current : target
    const motion = this.motion = ease(this.motion, p.safety * p.n('motion', .7)), popDepth = this.popDepth = ease(this.popDepth, p.n('pop-depth', 1, 0, 1.5))
    const drive = typepopDrive(p.response, p.weights, p.phase, letters, p.listening)
    // While frozen the blocks stay where they are, unless the user changes what decides where they stand.
    const settings = `${p.pattern}:${motion}:${popDepth}`, moved = settings !== this.settings
    this.settings = settings
    const score = p.musical?.targetLevels
    const rise = 1 - Math.exp(-dt * (p.automatic ? 10 : 20)), fall = 1 - Math.exp(-dt * (p.automatic ? 5.5 : 7)), flash = 1 - Math.exp(-dt * 30), fade = 1 - Math.exp(-dt * 9)
    const follow = (current: number, target: number, up: number, down: number) => dt > 0 ? current + (target - current) * (target > current ? up : down) : target
    this.relief.visible = content.kind === 'model' && this.blocks.length > 0
    for (const block of this.blocks) {
      const cell = block.cell, out = typepopBlock(cell, drive, this.out)
      if (score) {
        const level = Math.max(score[`letter:${cell.letter % 12}`] ?? 0, cell.hero ? score.hero ?? 0 : 0) * (cell.guard ? .4 : 1), wall = score.wall ?? 0
        out.face = clamp01(out.face + level * .35); out.edge = clamp01(out.edge + level * .4 + wall * .3); out.side = clamp01(out.side + wall * .5)
      }
      // Pop Depth sizes the wall's relief and travel; the hero keeps its place. Zero motion (or lock-off) holds the resting wall.
      const rest = cell.hero ? cell.rest : cell.rest * Math.min(1.2, popDepth)
      const target = rest + (out.push - cell.rest) * popDepth * Math.min(1, motion / .7)
      block.push = Number.isNaN(block.push) || motion === 0 || (dt === 0 && moved) ? target : dt > 0 ? follow(block.push, target, rise, fall) : block.push
      block.face = follow(block.face, out.face, flash, fade); block.edge = follow(block.edge, out.edge, flash, fade)
      block.side = follow(block.side, out.side, flash, fade); block.hot = follow(block.hot, out.hot, flash, fade)
      block.swell = follow(block.swell, motion > 0 ? 1 + (out.swell - 1) * Math.min(1, motion / .7) : 1, rise, fall)
      const size = scale * cell.size * block.swell
      // The pulse grows the hero about the centre of the wall, so its letters spread together instead of into each other.
      this.dummy.position.set(cell.x * scale * block.swell, cell.y * scale * block.swell, block.push * scale + cell.lift)
      this.dummy.scale.set(size, size, scale)
      this.dummy.updateMatrix()
      block.mesh.setMatrixAt(block.index, this.dummy.matrix)
      ;(block.mesh.geometry.getAttribute('aLight') as T.InstancedBufferAttribute).setXYZW(block.index, block.face, block.edge, block.side, block.hot)
      if (cell.hero && content.kind === 'model') {
        this.relief.position.copy(this.dummy.position); this.relief.scale.copy(this.dummy.scale)
        ;(this.reliefMaterial.uniforms.uLight!.value as T.Vector4).set(block.face, block.edge, block.side, block.hot)
      }
    }
    this.levelHero(camera)
    for (const mesh of this.meshes) { mesh.instanceMatrix.needsUpdate = true; (mesh.geometry.getAttribute('aLight') as T.InstancedBufferAttribute).needsUpdate = true }
  }

  /**
   * Seen from an angle, a hero letter standing further out than its neighbour hides it. So the further the lens is off centre, the closer the
   * hero letters keep to their shared depth: the word still travels in and out, and stays readable. Head on, each letter keeps its own depth.
   */
  private levelHero(camera?: Readonly<{ position: readonly [number, number, number]; target?: readonly [number, number, number] }>) {
    if (!camera) return
    const [x, y, z] = camera.position.map((value, axis) => value - (camera.target?.[axis] ?? 0)) as [number, number, number]
    const off = clamp01((Math.atan2(Math.hypot(x, y), z) * 180 / Math.PI - 8) / 20), level = .85 * off * off * (3 - 2 * off)
    const hero = this.blocks.filter(block => block.cell.hero)
    if (!level || hero.length < 2) return
    const shared = hero.reduce((sum, block) => sum + block.push, 0) / hero.length
    for (const block of hero) {
      block.mesh.getMatrixAt(block.index, this.dummy.matrix)
      this.dummy.matrix.elements[14] = (block.push + (shared - block.push) * level) * this.layout.scale
      block.mesh.setMatrixAt(block.index, this.dummy.matrix)
    }
  }

  private light(p: TypepopPerformance) {
    const u = this.uniforms, set = (name: string, rgb: readonly number[]) => (u[name]!.value as T.Color).setRGB(rgb[0]!, rgb[1]!, rgb[2]!, this.library.THREE.SRGBColorSpace)
    set('uBackground', p.color('background')); set('uBody', p.color('body')); set('uPrimary', p.color('primary'))
    set('uSecondary', p.color('secondary')); set('uAccent', p.color('accent')); set('uPool', p.color('pool'))
    const energy = p.response.energy ?? 0, phrase = Math.max(p.response.phrase ?? 0, p.response.section ?? 0)
    u.uIntensity!.value = .25 + p.n('intensity', .85)
    u.uIllumination!.value = p.n('illumination', 1, 0, 2); u.uEdge!.value = p.n('edge-light', 1, 0, 2); u.uCircuit!.value = p.n('circuit', 1, 0, 2)
    u.uPoolStrength!.value = p.n('pools', .5) * (.75 + .4 * energy + .4 * phrase)
    u.uBeat!.value = p.phase
    ;(u.uPoolPosition!.value as T.Vector3[]).forEach((position, i) => {
      const angle = p.phase * .14 * (i % 2 ? -1 : 1) + i * 1.7
      position.set(Math.cos(angle) * (4.5 + i * 1.6), Math.sin(angle * 1.3) * (3 + i * .7), 3)
    })
  }

  inspect() {
    let triangles = 0
    for (const mesh of this.meshes) triangles += (mesh.geometry.getAttribute('position').count / 3) * mesh.count
    return {
      rebuilds: this.rebuilds,
      blockCount: this.blocks.length, heroCount: this.blocks.filter(block => block.cell.hero).length, shapeCount: this.meshes.length,
      wallScale: this.layout.scale, triangles, outlines: this.silhouette?.outlines.length ?? 0, reliefVisible: this.relief.visible,
    }
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.clearWall(true); this.relief.clear(); this.material.dispose(); this.reliefMaterial.dispose(); this.root.clear(); this.source = null
  }
}
