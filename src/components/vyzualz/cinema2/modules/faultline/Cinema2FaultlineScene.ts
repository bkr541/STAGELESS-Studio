import type * as T from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { Cinema2RenderQualityLevel } from '../../contracts/Cinema2NativePresetManifest'
import { buildFaultlineCells, faultlineSeed, type FaultlineCell } from './Cinema2FaultlineGeometry'
import { FAULTLINE_FLOOR as FLOOR, resolveFaultlineLayout, type FaultlineGlyph, type FaultlineMetric } from './Cinema2FaultlineTypography'
import { applyFaultlineStone, applyFaultlineEnergy, type FaultlineEnergyUniforms } from './Cinema2FaultlineMaterials'
import { Cinema2FaultlinePerformance, faultlinePose, faultlineSpring } from './Cinema2FaultlinePerformance'
interface Piece { mesh: T.Mesh; cell: FaultlineCell; position: number[]; velocity: number[] }
interface Connection { left: Piece; right: Piece; a: readonly [number, number]; b: readonly [number, number] }
interface Letter { root: T.Group; contact: T.Group; glyph: FaultlineGlyph; pieces: Piece[]; energy: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>; connections: Connection[]; wordCenterX: number; wordCenterZ: number }
const PALETTE = { background: [8/255,13/255,21/255], structural: [34/255,38/255,46/255], primary: [109/255,228/255,1], secondary: [67/255,106/255,1], accent: [215/255,244/255,1] } as const
const STRUCTURAL_LINEAR = PALETTE.structural.map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)
export class Cinema2FaultlineScene {
  private readonly structural: T.MeshStandardMaterial
  private readonly energyMaterial: T.MeshBasicMaterial
  private readonly energyUniforms: FaultlineEnergyUniforms
  private readonly floorEnergy: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
  private readonly floorUniforms: FaultlineEnergyUniforms
  private readonly interior: T.MeshStandardMaterial
  private readonly ground: T.MeshStandardMaterial
  private readonly fissure: T.MeshStandardMaterial
  private readonly shadow: T.MeshBasicMaterial
  private readonly dustMaterial: T.MeshBasicMaterial
  private readonly chipMaterial: T.MeshStandardMaterial
  private readonly textRoot: T.Group
  private readonly stage: T.Group
  private readonly slabs: { mesh: T.Mesh; cell: FaultlineCell }[] = []
  private readonly letters: Letter[] = []
  private readonly spill: T.PointLight[] = []
  private readonly chips: T.InstancedMesh
  private readonly dust: T.InstancedMesh
  private readonly dummy: T.Object3D
  private readonly fog: T.FogExp2
  private cache = new Map<string, FaultlineCell[]>()
  private layoutKey = ''
  private pendingKey = ''
  private pendingAt = 0
  private tick = 0
  private disposed = false
  private shadowStrength = .55
  private layout: ReturnType<typeof resolveFaultlineLayout> | null = null
  rebuilds = 0
  replacementCount = 0
  truncated = false
  constructor(private readonly library: Cinema2ThreeLibrary, private readonly root: T.Object3D, rockMaterial: T.MeshStandardMaterial) {
    const { THREE } = library
    this.structural = rockMaterial.clone()
    this.interior = new THREE.MeshStandardMaterial({ metalness: .35, roughness: .34, emissiveIntensity: .5 })
    this.ground = rockMaterial.clone()
    this.fissure = new THREE.MeshStandardMaterial({ metalness: .25, roughness: .45 })
    this.energyMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false })
    this.energyUniforms = { time: { value: 0 }, emission: { value: 1 }, pressure: { value: 0 }, primary: { value: new THREE.Color() }, accent: { value: new THREE.Color() } }
    applyFaultlineEnergy(this.energyMaterial, this.energyUniforms)
    applyFaultlineStone(this.structural, this.energyUniforms); applyFaultlineStone(this.ground, this.energyUniforms)
    this.shadow = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 })
    this.dustMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    this.chipMaterial = new THREE.MeshStandardMaterial({ metalness: .4, roughness: .42 })
    this.textRoot = new THREE.Group(); this.textRoot.name = 'faultline-editable-type'; root.add(this.textRoot)
    this.stage = new THREE.Group(); this.stage.name = 'faultline-slab'; root.add(this.stage)
    const slab: FaultlineMetric = { advance: 12, minX: -6, minY: -4, maxX: 6, maxY: 3, commands: [
      ['m',-5.8,-3.2],['l',-4.5,-4],['l',4.9,-3.7],['l',6,-2.5],['l',5.6,2.5],['l',3.8,3],['l',-5.4,2.8],['z'],
    ] }
    for (const cell of buildFaultlineCells(THREE, slab, 14, .23, 24)) {
      const mesh = new THREE.Mesh(cell.geometry, [this.ground, this.fissure])
      mesh.rotation.x = -Math.PI / 2; mesh.position.set(cell.center[0] * 1.001, FLOOR - .118, -cell.center[1] * 1.001)
      mesh.receiveShadow = true; this.stage.add(mesh); this.slabs.push({ mesh, cell })
    }
    const floorPositions: number[] = [], floorUv: number[] = []
    for (const { cell } of this.slabs) for (const seam of cell.seams) {
      if (cell.order > seam.neighbor) continue
      const dx = seam.b[0] - seam.a[0], dy = seam.b[1] - seam.a[1], length = Math.hypot(dx, dy) || 1
      const nx = -dy / length * .006, ny = dx / length * .006
      for (const [point, sign] of [[seam.a,-1],[seam.a,1],[seam.b,-1],[seam.b,-1],[seam.a,1],[seam.b,1]] as const) {
        floorPositions.push(point[0] + nx * sign, FLOOR + .002, -point[1] - ny * sign)
        floorUv.push(point[0] * .4 + point[1] * .7, sign < 0 ? 0 : 1)
      }
    }
    const floorGeometry = new THREE.BufferGeometry()
    floorGeometry.setAttribute('position', new THREE.Float32BufferAttribute(floorPositions, 3))
    floorGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(floorUv, 2))
    const floorMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false })
    this.floorUniforms = { ...this.energyUniforms, emission: { value: 0 }, primary: { value: new THREE.Color() } }
    applyFaultlineEnergy(floorMaterial, this.floorUniforms)
    this.floorEnergy = new THREE.Mesh(floorGeometry, floorMaterial); this.stage.add(this.floorEnergy)
    for (const sign of [-1, 1]) { const light = new THREE.PointLight(0x6de4ff, 0, 4, 2); light.position.set(sign * 2, FLOOR + .3, .45); root.add(light); this.spill.push(light) }
    this.chips = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(.018, 0), this.chipMaterial, 160)
    this.dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.012, 0), this.dustMaterial, 128)
    for (const pool of [this.chips, this.dust]) { pool.instanceMatrix.setUsage(THREE.DynamicDrawUsage); pool.frustumCulled = false; root.add(pool) }
    this.dummy = new THREE.Object3D(); this.fog = new THREE.FogExp2(0x080d15, 0)
  }
  private color(target: T.Color, key: keyof typeof PALETTE, p: Cinema2FaultlinePerformance) {
    const value = p.value(key), base = PALETTE[key]
    const c = Array.isArray(value) && value.length >= 3 && value.slice(0, 3).every(v => typeof v === 'number' && Number.isFinite(v)) ? value as number[] : base
    target.setRGB(c[0]!, c[1]!, c[2]!, this.library.THREE.SRGBColorSpace)
  }
  apply(p: Cinema2FaultlinePerformance, quality: Cinema2RenderQualityLevel) {
    if (this.disposed) return
    const { THREE } = this.library
    const count = Math.min(Math.round(p.n('fragmentCount', 14, 3, 14)), quality === 'low' ? 6 : quality === 'medium' ? 10 : 14)
    const settings = { text: String(p.value('text') ?? 'FAULTLINE'), font: p.value('font') === 'stageless' ? 'stageless' as const : 'anton' as const,
      tracking: p.n('tracking', .02, -.15, .5), spacing: p.n('wordSpacing', .84, .55, 1.2), size: p.n('glyphScale', .85, .35, 1.5), layout: p.value('layout') }
    const depth = .08 + p.n('extrusionDepth', .34) * .65
    const key = JSON.stringify([settings, count, depth])
    this.tick += p.dt
    if (key !== this.layoutKey) {
      if (key !== this.pendingKey) { this.pendingKey = key; this.pendingAt = this.tick }
      if (!this.layout || this.tick - this.pendingAt >= .09 || !p.moving) this.rebuild(settings, key, count, depth)
    }
    const master = p.n('masterIntensity', .75), emission = p.n('emission', .58), contrast = p.n('interiorContrast', .65)
    this.color(this.structural.color, 'structural', p)
    // Preserve the imported material at the authored Structural default; palette edits tint it.
    this.structural.color.r /= STRUCTURAL_LINEAR[0]!; this.structural.color.g /= STRUCTURAL_LINEAR[1]!; this.structural.color.b /= STRUCTURAL_LINEAR[2]!
    this.structural.color.multiplyScalar(.2 + master * .8)
    this.structural.emissiveIntensity = emission * master * 1.25
    this.ground.color.copy(this.structural.color).multiplyScalar(.3)
    this.ground.emissiveIntensity = emission * master * .055
    this.color(this.interior.color, 'accent', p); this.interior.color.multiplyScalar(.12 + contrast * .55)
    this.color(this.interior.emissive, 'primary', p); this.interior.emissiveIntensity = emission * master * (3.8 + p.pressure * 2.4 + p.high * .6)
    this.energyUniforms.time.value = p.energyTime
    this.energyUniforms.emission.value = emission * master
    this.energyUniforms.pressure.value = p.pressure
    this.floorUniforms.emission.value = emission * master * (.04 + p.n('shockwave', .32) * p.drop * .15)
    this.color(this.floorUniforms.primary.value, 'secondary', p)
    this.floorEnergy.visible = emission > 0 && master > 0
    this.color(this.energyUniforms.primary.value, 'primary', p); this.color(this.energyUniforms.accent.value, 'accent', p)
    this.interior.roughness = .65 - contrast * .4
    this.color(this.fissure.color, 'secondary', p); this.color(this.fissure.emissive, 'secondary', p)
    this.fissure.emissiveIntensity = master * emission * (.2 + p.drop * .8)
    this.color(this.chipMaterial.color, 'accent', p); this.color(this.chipMaterial.emissive, 'primary', p); this.chipMaterial.emissiveIntensity = emission * master * .35
    this.color(this.dustMaterial.color, 'accent', p)
    this.color(this.fog.color, 'background', p); this.fog.density = p.n('atmosphere', .1) * .055
    for (const light of this.spill) { this.color(light.color, 'primary', p); light.intensity = p.n('lightSpill', .3) * emission * master * (2 + p.pressure * 5) }
    this.shadowStrength = p.n('shadow', .55)
    this.shadow.opacity = this.shadowStrength * .23
    const spread = p.n('fractureSpread', .52), rotation = p.n('fragmentRotation', .36), seam = p.n('seamWidth', .1) * .08
    const motion = p.n('motion', .75) * p.safety
    const direction = (p.n('faultDirection', .5) - .5) * Math.PI
    const dc = Math.cos(direction), ds = Math.sin(direction)
    const orbitPhase = (p.phase - .18) * .25
    for (const letter of this.letters) {
      const g = letter.glyph
      let x = g.x, z = g.z, yaw = g.yaw
      if (this.layout?.mode === 'orbit') {
        const centerX = letter.wordCenterX, centerZ = letter.wordCenterZ
        x = centerX * Math.cos(orbitPhase) + centerZ * Math.sin(orbitPhase) + (g.x - centerX) * Math.cos(orbitPhase) + (g.z - centerZ) * Math.sin(orbitPhase)
        z = -centerX * Math.sin(orbitPhase) + centerZ * Math.cos(orbitPhase) - (g.x - centerX) * Math.sin(orbitPhase) + (g.z - centerZ) * Math.cos(orbitPhase)
        yaw += orbitPhase
      }
      letter.root.position.set(x, g.y, z); letter.root.rotation.y = yaw; letter.root.scale.setScalar(g.scale)
      letter.root.visible = this.layout?.mode !== 'sequential' || g.word === Math.floor(p.beat / 4) % Math.max(1, this.layout.words.length)
      letter.contact.visible = letter.root.visible
      letter.contact.position.set(x + .04, FLOOR + .004, z - .12); letter.contact.rotation.set(-Math.PI / 2, 0, -yaw)
      letter.contact.scale.set(g.scale, g.scale * .19, .001)
      for (const [pieceIndex, piece] of letter.pieces.entries()) {
        const { cell } = piece
        const height = g.metric.maxY - g.metric.minY
        let tx = 0, ty = 0, tz = 0, rz = 0
        const localY = cell.center[1] / Math.max(.01, height)
        for (let i = 0; i < 10; i++) {
          if (p.weights[i]! < .0001) continue
          const v = faultlinePose(i, i === 9 ? p.beat / 4 : p.phase, g.x * dc + g.y * ds, localY, cell.normal[0], cell.normal[1], cell.order, count)
          const w = p.weights[i]!
          tx += v[0] * w; ty += v[1] * w; tz += v[2] * w; rz += v[3] * w
        }
        const gain = spread * 1.8 * height * p.safety * (.18 + p.pressure * 1.15)
        const impulse = p.pressure * motion * height * (.08 + p.drop * .2)
        const target = [(tx * dc - ty * ds) * gain + cell.normal[0] * (seam + impulse),
          (tx * ds + ty * dc) * gain + cell.normal[1] * (seam + impulse), tz * gain + p.mid * .025 * motion, (rz * (.25 + p.pressure) + p.snare * Math.sign(localY) * .13) * rotation * p.safety]
        for (let a = 0; a < 4; a++) {
          if (p.resetFrame || !p.moving) { if (!p.paused) { piece.position[a] = target[a]!; piece.velocity[a] = 0 } }
          else { const spring = faultlineSpring(piece.position[a]!, piece.velocity[a]!, target[a]!, 4 + p.n('reconstructionRate', .58) * 18, p.dt); piece.position[a] = spring[0]; piece.velocity[a] = spring[1] }
        }
        const b = cell.geometry.boundingBox!, angle = piece.position[3]!
        const minRotatedY = Math.min(b.min.x * Math.sin(angle), b.max.x * Math.sin(angle)) + Math.min(b.min.y * Math.cos(angle), b.max.y * Math.cos(angle))
        const minLocal = (FLOOR + .025 - g.y) / g.scale - minRotatedY
        piece.mesh.position.set(cell.center[0] + piece.position[0]!, Math.max(minLocal, cell.center[1] + piece.position[1]!), piece.position[2]!)
        piece.mesh.rotation.z = angle
        const projected = letter.contact.children[pieceIndex]!
        projected.position.copy(piece.mesh.position); projected.rotation.z = angle
      }
      letter.energy.visible = emission > 0 && master > 0
      this.updateConnections(letter, depth)
    }
    const shock = p.n('shockwave', .32) * p.drop * motion
    for (const { mesh, cell } of this.slabs) {
      mesh.position.y = FLOOR - .118 + Math.sin(p.phase * 14 - cell.center[0] * dc - cell.center[1] * ds) * shock * .027
    }
    this.updatePool(this.chips, Math.floor(p.n('debris', .2) * (quality === 'low' ? 28 : 160)), p, false)
    this.updatePool(this.dust, Math.floor(p.n('dust', .18) * (quality === 'low' ? 16 : 128)), p, true)
    this.dustMaterial.opacity = p.n('dust', .18) * master * Math.min(.3, p.high * .25 + p.drop * .3 + .04)
  }
  private connectionVertex(positions: T.BufferAttribute, index: number, piece: Piece, point: readonly [number, number], depth: number) {
    const x = point[0] - piece.cell.center[0], y = point[1] - piece.cell.center[1], a = piece.mesh.rotation.z
    positions.setXYZ(index, piece.mesh.position.x + x * Math.cos(a) - y * Math.sin(a), piece.mesh.position.y + x * Math.sin(a) + y * Math.cos(a), piece.mesh.position.z + depth / 2 - .002)
  }
  private updateConnections(letter: Letter, depth: number) {
    const positions = letter.energy.geometry.getAttribute('position') as T.BufferAttribute
    let index = 0
    for (const seam of letter.connections) {
      this.connectionVertex(positions, index++, seam.left, seam.a, depth)
      this.connectionVertex(positions, index++, seam.right, seam.a, depth)
      this.connectionVertex(positions, index++, seam.left, seam.b, depth)
      this.connectionVertex(positions, index++, seam.left, seam.b, depth)
      this.connectionVertex(positions, index++, seam.right, seam.a, depth)
      this.connectionVertex(positions, index++, seam.right, seam.b, depth)
    }
    positions.needsUpdate = true
  }
  prepare(scene: T.Scene) {
    scene.fog = this.fog.density > 0 ? this.fog : null
    scene.traverse(object => {
      const light = object as T.SpotLight
      if (light.isSpotLight && light.shadow) {
        if (this.shadowStrength === 0) light.castShadow = false
        light.shadow.intensity = this.shadowStrength
      }
    })
  }
  private updatePool(pool: T.InstancedMesh, count: number, p: Cinema2FaultlinePerformance, dust: boolean) {
    if (!this.letters.length || (!p.moving && !p.paused)) count = 0
    pool.count = count
    for (let i = 0; i < count; i++) {
      const letter = this.letters[i % this.letters.length]!, piece = letter.pieces[i % letter.pieces.length]!
      const phase = (p.phase * (dust ? 1.2 : 2) + faultlineSeed(i)) % 1
      this.dummy.position.set(letter.root.position.x + piece.mesh.position.x * letter.glyph.scale + (faultlineSeed(i + 9) - .5) * phase * .3,
        Math.max(FLOOR + .02, letter.glyph.y + piece.mesh.position.y * letter.glyph.scale + phase * (dust ? .32 : .14) - phase * phase * (dust ? 0 : .4)),
        letter.root.position.z + piece.mesh.position.z * letter.glyph.scale + .08)
      this.dummy.rotation.set(i, i * .7 + p.phase, i * 1.2)
      this.dummy.scale.setScalar(letter.root.visible ? (1 - phase) * (dust ? 1.5 : 1) * p.n('masterIntensity', .75) : 0)
      this.dummy.updateMatrix(); pool.setMatrixAt(i, this.dummy.matrix)
    }
    pool.instanceMatrix.needsUpdate = true
  }
  private rebuild(settings: Parameters<typeof resolveFaultlineLayout>[0], key: string, count: number, depth: number) {
    const { THREE } = this.library, layout = resolveFaultlineLayout(settings), cache = new Map<string, FaultlineCell[]>(), next: Letter[] = []
    try {
      for (const g of layout.glyphs) {
        let cells = cache.get(g.key)
        if (!cells) { cells = buildFaultlineCells(THREE, g.metric, count, depth, g.character.codePointAt(0)!); cache.set(g.key, cells) }
        const root = new THREE.Group(), contact = new THREE.Group()
        const pieces = cells.map(cell => {
          const mesh = new THREE.Mesh(cell.geometry, [this.structural, this.interior]); mesh.castShadow = true; root.add(mesh)
          const projected = new THREE.Mesh(cell.geometry, this.shadow); projected.position.set(cell.center[0], cell.center[1], 0); contact.add(projected)
          return { mesh, cell, position: [0, 0, 0, 0], velocity: [0, 0, 0, 0] }
        })
        const byOrder = new Map(pieces.map(piece => [piece.cell.order, piece]))
        const connections: Connection[] = []
        for (const piece of pieces) for (const seam of piece.cell.seams) {
          const right = byOrder.get(seam.neighbor)
          if (right && piece.cell.order < right.cell.order) connections.push({ left: piece, right, a: seam.a, b: seam.b })
        }
        const energyGeometry = new THREE.BufferGeometry(), uv: number[] = []
        energyGeometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(connections.length * 18), 3))
        ;(energyGeometry.getAttribute('position') as T.BufferAttribute).setUsage(THREE.DynamicDrawUsage)
        for (const seam of connections) {
          const ua = seam.a[0] * 1.7 + seam.a[1] * 2.6, ub = seam.b[0] * 1.7 + seam.b[1] * 2.6
          uv.push(ua,0,ua,1,ub,0,ub,0,ua,1,ub,1)
        }
        energyGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
        const energy = new THREE.Mesh(energyGeometry, this.energyMaterial); energy.frustumCulled = false; root.add(energy)
        const word = layout.glyphs.filter(other => other.word === g.word)
        const wordCenterX = (Math.min(...word.map(a => a.x)) + Math.max(...word.map(a => a.x))) / 2
        const wordCenterZ = (Math.min(...word.map(a => a.z)) + Math.max(...word.map(a => a.z))) / 2
        if (pieces.length) next.push({ root, contact, pieces, glyph: g, energy, connections, wordCenterX, wordCenterZ })
        else energyGeometry.dispose()
      }
    } catch (e) { for (const cells of cache.values()) for (const c of cells) c.geometry.dispose(); throw e }
    for (const letter of this.letters) { this.textRoot.remove(letter.root); this.stage.remove(letter.contact); letter.energy.geometry.dispose() }
    for (const cells of this.cache.values()) for (const c of cells) c.geometry.dispose()
    this.cache = cache; this.letters.splice(0, this.letters.length, ...next)
    for (const letter of next) { this.textRoot.add(letter.root); this.stage.add(letter.contact) }
    this.layout = layout; this.layoutKey = key; this.rebuilds++; this.replacementCount = layout.replacementCount; this.truncated = layout.truncated
  }
  estimateGpuBytes() { let bytes = 0; for (const cells of this.cache.values()) for (const cell of cells) for (const a of Object.values(cell.geometry.attributes)) bytes += a.array.byteLength; return bytes }
  inspect() { return { glyphCount: this.letters.length, fragmentCount: this.letters.reduce((n, l) => n + l.pieces.length, 0), rebuilds: this.rebuilds, replacementCount: this.replacementCount, truncated: this.truncated } }
  dispose() {
    if (this.disposed) return
    this.disposed = true
    for (const cells of this.cache.values()) for (const c of cells) c.geometry.dispose()
    for (const slab of this.slabs) slab.cell.geometry.dispose()
    this.floorEnergy.geometry.dispose(); this.floorEnergy.material.dispose()
    for (const pool of [this.chips, this.dust]) { pool.geometry.dispose(); pool.dispose(); this.root.remove(pool) }
    for (const light of this.spill) this.root.remove(light)
    for (const m of [this.structural, this.interior, this.ground, this.fissure, this.shadow, this.dustMaterial, this.chipMaterial, this.energyMaterial]) m.dispose()
    for (const letter of this.letters) letter.energy.geometry.dispose()
    this.root.remove(this.textRoot, this.stage); this.cache.clear(); this.letters.length = 0
  }
}
