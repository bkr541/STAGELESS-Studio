import type * as T from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { Cinema2RenderQualityLevel } from '../../contracts/Cinema2NativePresetManifest'
import { buildFaultlineCells, faultlineSeed, type FaultlineCell } from './Cinema2FaultlineGeometry'
import { FAULTLINE_FLOOR as FLOOR, resolveFaultlineLayout, type FaultlineGlyph } from './Cinema2FaultlineTypography'
import { Cinema2FaultlineEnvironment } from './Cinema2FaultlineEnvironment'
import { faultlineTravelEnvelope } from './Cinema2FaultlineTypography'
import { applyFaultlineStone, applyFaultlineEnergy, type FaultlineEnergyUniforms } from './Cinema2FaultlineMaterials'
import { Cinema2FaultlinePerformance, faultlinePose, faultlineSpring } from './Cinema2FaultlinePerformance'
interface Piece { mesh: T.Mesh; cell: FaultlineCell; position: number[]; velocity: number[] }
interface Connection { left: Piece; right: Piece; a: readonly [number, number]; b: readonly [number, number] }
interface Letter { root: T.Group; contact: T.Group; glyph: FaultlineGlyph; pieces: Piece[]; energy: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>; connections: Connection[]; wordCenterX: number; wordCenterZ: number }
const PALETTE = { background: [8/255,13/255,21/255], structural: [34/255,38/255,46/255], primary: [109/255,228/255,1], secondary: [67/255,106/255,1], accent: [215/255,244/255,1] } as const
export class Cinema2FaultlineScene {
  private readonly structural: T.MeshStandardMaterial
  private readonly energyMaterial: T.MeshBasicMaterial
  private readonly energyUniforms: FaultlineEnergyUniforms
  private readonly environment: Cinema2FaultlineEnvironment
  private readonly interior: T.MeshStandardMaterial
  private readonly shadow: T.MeshBasicMaterial
  private readonly dustMaterial: T.MeshBasicMaterial
  private readonly chipMaterial: T.MeshStandardMaterial
  private readonly textRoot: T.Group
  private readonly stage: T.Group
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
  private shadowStrength = .68
  private layout: ReturnType<typeof resolveFaultlineLayout> | null = null
  rebuilds = 0
  replacementCount = 0
  truncated = false
  constructor(private readonly library: Cinema2ThreeLibrary, private readonly root: T.Object3D, surface?: T.MeshStandardMaterial) {
    const { THREE } = library
    this.structural = new THREE.MeshStandardMaterial({ metalness: .24, roughness: .74 })
    this.interior = new THREE.MeshStandardMaterial({ metalness: .16, roughness: .84, emissiveIntensity: 0 })
    this.energyMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false })
    this.energyUniforms = { time: { value: 0 }, emission: { value: 1 }, pressure: { value: 0 }, primary: { value: new THREE.Color() }, accent: { value: new THREE.Color() } }
    applyFaultlineEnergy(this.energyMaterial, this.energyUniforms)
    applyFaultlineStone(this.structural, true); applyFaultlineStone(this.interior, true)
    this.shadow = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 })
    this.dustMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    this.chipMaterial = new THREE.MeshStandardMaterial({ metalness: .15, roughness: .82 })
    this.textRoot = new THREE.Group(); this.textRoot.name = 'faultline-editable-type'; root.add(this.textRoot)
    this.stage = new THREE.Group(); this.stage.name = 'faultline-stage'; root.add(this.stage)
    this.environment = new Cinema2FaultlineEnvironment(library, this.stage, this.energyUniforms, surface)
    this.environment.maskContact(this.shadow)
    for (const sign of [-1, 1]) { const light = new THREE.PointLight(0x6de4ff, 0, 4, 2); light.position.set(sign * 1.65, FLOOR + 1.15, -.8); root.add(light); this.spill.push(light) }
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
    const count = Math.min(Math.round(p.n('fragmentCount', 7, 3, 14)), quality === 'low' ? 6 : quality === 'medium' ? 10 : 14)
    const settings = { text: String(p.value('text') ?? 'FAULTLINE'), font: p.value('font') === 'stageless' ? 'stageless' as const : 'anton' as const,
      tracking: p.n('tracking', .025, -.15, .5), spacing: p.n('wordSpacing', .84, .55, 1.2), size: p.n('glyphScale', 1.15, .35, 1.5), layout: p.value('layout') }
    const depth = .08 + p.n('extrusionDepth', .65) * .65
    const key = JSON.stringify([settings, count, depth])
    this.tick += p.dt
    if (key !== this.layoutKey) {
      if (key !== this.pendingKey) { this.pendingKey = key; this.pendingAt = this.tick }
      if (!this.layout || this.tick - this.pendingAt >= .09 || !p.moving) this.rebuild(settings, key, count, depth)
    }
    const master = p.n('masterIntensity', .75), emission = p.n('emission', .38), contrast = p.n('interiorContrast', .75)
    this.color(this.structural.color, 'structural', p)
    // Lift the retained Structural palette into readable graphite albedo without
    // adding emission. Palette edits keep their original IDs and tint authority.
    this.structural.color.multiplyScalar(2.8 * (.2 + master * .8))
    this.structural.emissiveIntensity = 0
    this.interior.color.copy(this.structural.color).multiplyScalar(.5 - contrast * .28)
    this.interior.emissiveIntensity = 0
    this.energyUniforms.time.value = p.energyTime
    this.energyUniforms.emission.value = emission * master
    this.energyUniforms.pressure.value = p.pressure
    this.color(this.energyUniforms.primary.value, 'primary', p); this.color(this.energyUniforms.accent.value, 'accent', p)
    this.environment.apply(p, this.structural.color)
    this.color(this.chipMaterial.color, 'accent', p); this.color(this.chipMaterial.emissive, 'primary', p); this.chipMaterial.emissiveIntensity = emission * master * .025
    this.color(this.dustMaterial.color, 'accent', p)
    this.color(this.fog.color, 'background', p); this.fog.density = p.n('atmosphere', .24) * .035
    for (const light of this.spill) { this.color(light.color, 'primary', p); light.intensity = p.n('lightSpill', .42) * emission * master * (2.4 + p.pressure * 5) }
    this.shadowStrength = p.n('shadow', .68)
    this.shadow.opacity = this.shadowStrength * .34
    const spread = p.n('fractureSpread', .60), rotation = p.n('fragmentRotation', .22), seam = p.n('seamWidth', .04) * .08
    const motion = p.n('motion', .75) * p.safety
    const direction = (p.n('faultDirection', .5) - .5) * Math.PI
    const dc = Math.cos(direction), ds = Math.sin(direction)
    const envelope = faultlineTravelEnvelope(this.layout!, spread, rotation)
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
      const ground=this.environment.supportHeight(x,z,(g.metric.maxX-g.metric.minX)*g.scale,depth*g.scale,yaw)
      const groundOffset=ground-FLOOR
      letter.root.position.set(x, g.y+groundOffset, z); letter.root.rotation.y = yaw; letter.root.scale.setScalar(g.scale)
      letter.root.visible = this.layout?.mode !== 'sequential' || g.word === Math.floor(p.beat / 4) % Math.max(1, this.layout.words.length)
      letter.contact.visible = letter.root.visible
      letter.contact.position.set(x + .04, ground + .002, z - .12); letter.contact.rotation.set(-Math.PI / 2, 0, -yaw)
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
        const gain = spread * 1.8 * height * p.safety * (.035 + p.pressure * 1.25)
        const impulse = p.pressure * motion * height * (.08 + p.drop * .2)
        const target = [(tx * dc - ty * ds) * gain + cell.normal[0] * (seam + impulse),
          (tx * ds + ty * dc) * gain + cell.normal[1] * (seam + impulse), tz * gain + p.mid * .025 * motion, (rz * (.25 + p.pressure) + p.snare * Math.sign(localY) * .13) * rotation * p.safety]
        // This same world-space envelope is supplied to the shared camera fit.
        for (let a = 0; a < 3; a++) target[a] = Math.max(-envelope[a]! / g.scale, Math.min(envelope[a]! / g.scale, target[a]!))
        for (let a = 0; a < 4; a++) {
          if (p.resetFrame || !p.moving) { if (!p.paused) { piece.position[a] = target[a]!; piece.velocity[a] = 0 } }
          else { const spring = faultlineSpring(piece.position[a]!, piece.velocity[a]!, target[a]!, 4 + p.n('reconstructionRate', .48) * 18, p.dt); piece.position[a] = spring[0]; piece.velocity[a] = spring[1] }
        }
        const b = cell.geometry.boundingBox!, angle = piece.position[3]!
        const minRotatedY = Math.min(b.min.x * Math.sin(angle), b.max.x * Math.sin(angle)) + Math.min(b.min.y * Math.cos(angle), b.max.y * Math.cos(angle))
        const minLocal = (ground + .003 - letter.root.position.y) / g.scale - minRotatedY
        piece.mesh.position.set(cell.center[0] + piece.position[0]!, Math.max(minLocal, cell.center[1] + piece.position[1]!), piece.position[2]!)
        piece.mesh.rotation.z = angle
        const projected = letter.contact.children[pieceIndex]!
        projected.position.copy(piece.mesh.position); projected.rotation.z = angle
      }
      letter.energy.visible = emission > 0 && master > 0
      this.updateConnections(letter, depth)
    }
    this.updatePool(this.chips, Math.floor(p.n('debris', .15) * (quality === 'low' ? 28 : 160)), p, false)
    this.updatePool(this.dust, Math.floor(p.n('dust', .20) * (quality === 'low' ? 16 : 128)), p, true)
    this.dustMaterial.opacity = p.n('dust', .20) * master * Math.min(.3, p.high * .25 + p.drop * .3 + .04)
  }
  private seamPoint(piece: Piece, point: readonly [number, number], depth: number) {
    const x = point[0] - piece.cell.center[0], y = point[1] - piece.cell.center[1], a = piece.mesh.rotation.z
    return [piece.mesh.position.x + x * Math.cos(a) - y * Math.sin(a), piece.mesh.position.y + x * Math.sin(a) + y * Math.cos(a), piece.mesh.position.z + depth / 2 - .002]
  }
  private updateConnections(letter: Letter, depth: number) {
    const positions = letter.energy.geometry.getAttribute('position') as T.BufferAttribute
    let index = 0
    for (const seam of letter.connections) {
      const la=this.seamPoint(seam.left,seam.a,depth),ra=this.seamPoint(seam.right,seam.a,depth)
      const lb=this.seamPoint(seam.left,seam.b,depth),rb=this.seamPoint(seam.right,seam.b,depth)
      const gap=Math.max(Math.hypot(...la.map((v,i)=>v-ra[i]!)),Math.hypot(...lb.map((v,i)=>v-rb[i]!)))
      // Each exposed boundary owns its narrow recessed strip. It follows the
      // physical edge even at large separation; no polygon spans the open gap.
      const width=Math.min(gap*.48,.0045/letter.glyph.scale)
      for(const [a,b] of [[la,lb],[ra,rb]]){
        const dx=b![0]!-a![0]!,dy=b![1]!-a![1]!,length=Math.hypot(dx,dy)||1
        for(const [p,sign] of [[a!,-1],[b!,-1],[a!,1],[a!,1],[b!,-1],[b!,1]] as const) positions.setXYZ(index++,p[0]!-dy/length*width*sign,p[1]!+dx/length*width*sign,p[2]!)
      }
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
      if(i%3===0){const origin=this.environment.debrisOrigin(i);if(origin)this.dummy.position.set(origin[0]+(faultlineSeed(i+9)-.5)*phase*.12,origin[1]+phase*(dust?.23:.1)-phase*phase*(dust?0:.3),origin[2])}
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
        energyGeometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(connections.length * 36), 3))
        ;(energyGeometry.getAttribute('position') as T.BufferAttribute).setUsage(THREE.DynamicDrawUsage)
        for (const seam of connections) {
          const ua = seam.a[0] * 1.7 + seam.a[1] * 2.6, ub = seam.b[0] * 1.7 + seam.b[1] * 2.6
          for(let edge=0;edge<2;edge++)uv.push(ua,0,ub,0,ua,1,ua,1,ub,0,ub,1)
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
    this.environment.fit(layout, depth)
    this.layout = layout; this.layoutKey = key; this.rebuilds++; this.replacementCount = layout.replacementCount; this.truncated = layout.truncated
  }
  estimateGpuBytes() {
    let bytes = this.environment.estimateGpuBytes()
    const geometries = new Set<T.BufferGeometry>([this.chips.geometry,this.dust.geometry,...this.letters.map(l=>l.energy.geometry)])
    for (const cells of this.cache.values()) for (const cell of cells) geometries.add(cell.geometry)
    for (const geometry of geometries) { for (const a of Object.values(geometry.attributes)) bytes += a.array.byteLength; bytes += geometry.index?.array.byteLength ?? 0 }
    return bytes + this.chips.instanceMatrix.array.byteLength + this.dust.instanceMatrix.array.byteLength
  }
  inspect() { return { materialMode: 'procedural-graphite', ...this.environment.inspect(), glyphCount: this.letters.length, fragmentCount: this.letters.reduce((n, l) => n + l.pieces.length, 0), rebuilds: this.rebuilds, replacementCount: this.replacementCount, truncated: this.truncated } }
  dispose() {
    if (this.disposed) return
    this.disposed = true
    for (const cells of this.cache.values()) for (const c of cells) c.geometry.dispose()
    this.environment.dispose()
    for (const pool of [this.chips, this.dust]) { pool.geometry.dispose(); pool.dispose(); this.root.remove(pool) }
    for (const light of this.spill) this.root.remove(light)
    for (const m of [this.structural, this.interior, this.shadow, this.dustMaterial, this.chipMaterial, this.energyMaterial]) m.dispose()
    for (const letter of this.letters) letter.energy.geometry.dispose()
    this.root.remove(this.textRoot, this.stage); this.cache.clear(); this.letters.length = 0
  }
}
