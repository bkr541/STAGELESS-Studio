import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import {
  BC_BLOCKS, BC_FRAGMENTS, BC_PYLONS, BC_PYLON_TICKS, BC_RAILS, BC_RAIL_DASHES, BC_RAIL_RADII, BC_RAIL_ROLES, BC_RAIL_SPIN, BC_STRIPS, BC_WAVES, BC_WINDOWS,
  BC_WINDOW_CUBES, BC_WINDOW_DASHES, BC_WORLD_CENTRE, BITCRUSH_BLOCKS, BITCRUSH_FRAGMENTS, BITCRUSH_NEUTRALS, BITCRUSH_PYLONS, BITCRUSH_STRIPS, BC_GROUP, bcHash,
} from './BitcrushDomain'
import { BitcrushEnvironment } from './BitcrushEnvironment'
import type { BitcrushPerformance } from './BitcrushPerformance'

const TAU = Math.PI * 2
const wrap = (v: number, m: number) => ((v % m) + m) % m
const tri = (x: number, w: number) => Math.max(0, 1 - Math.abs(x) / w)

/** Floor tile: a dark circuit board with a violet grid and a few traces. Returns the color map and a mask of the lines that light up. */
function floorTexture(library: Cinema2ThreeLibrary) {
  const T = library.THREE, size = 128, cells = 4, cell = size / cells
  const color = new Uint8Array(size * size * 4), mask = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4, lx = x % cell, ly = y % cell
    const grid = lx < 1.5 || ly < 1.5
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell), h = bcHash(cx, cy, 91)
    // A trace runs along one edge of some cells, with a pad at its end.
    const trace = h > 0.55 && ((h > 0.78 ? ly : lx) > cell * 0.35 && (h > 0.78 ? ly : lx) < cell * 0.4 && (h > 0.78 ? lx : ly) > cell * 0.2 && (h > 0.78 ? lx : ly) < cell * 0.8)
    const pad = h > 0.55 && Math.hypot(lx - cell * 0.5, ly - cell * 0.5) < 1.6
    const lit = grid || trace || pad
    const base = 20 + Math.round(h * 8)
    color.set([base, base - 4, base + 12, 255], i)
    mask.set([lit ? 255 : 0, lit ? 255 : 0, lit ? 255 : 0, 255], i)
  }
  const make = (data: Uint8Array, srgb: boolean) => {
    const t = new T.DataTexture(data, size, size, T.RGBAFormat)
    t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8
    t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.needsUpdate = true
    return t
  }
  return { map: make(color, true), mask: make(mask, false), metres: cells * 2 }
}

/**
 * BITCRUSH's world: the block idol, the floor rails, pylons and raster strips, the fragment pool and the pressure windows, inside the arcade
 * city of BitcrushEnvironment. Every moving family
 * is one instanced mesh that only rewrites transforms and colors per frame; the whole scene is a few dozen draw calls and nothing is allocated
 * while playing.
 */
export class BitcrushScene {
  readonly root: Three.Group
  private readonly materials = new Set<Three.Material>()
  private readonly geometries = new Set<Three.BufferGeometry>()
  private readonly textures: Three.Texture[] = []
  private readonly instanced: Three.InstancedMesh[] = []
  private readonly environment: BitcrushEnvironment
  private readonly lit: Three.InstancedMesh
  private readonly emissive: Three.InstancedMesh
  private readonly ticks: Three.InstancedMesh
  private readonly fragments: Three.InstancedMesh
  private readonly rails: Three.InstancedMesh
  private readonly pylons: Three.InstancedMesh
  private readonly pylonTicks: Three.InstancedMesh
  private readonly strips: Three.InstancedMesh
  private readonly windowDashes: Three.InstancedMesh
  private readonly windowCubes: Three.InstancedMesh
  private readonly floor: Three.MeshStandardMaterial
  private readonly dome: Three.MeshBasicMaterial
  private readonly fog: Three.FogExp2
  private fogScene: Three.Scene | null = null
  private previousFog: Three.Scene['fog'] = null
  private readonly fills: { light: Three.Light; base: number }[] = []
  private readonly fill: Three.DirectionalLight
  private readonly rim: Three.DirectionalLight
  private readonly hemisphere: Three.HemisphereLight
  private readonly coreLight: Three.PointLight
  private readonly eyeLight: Three.PointLight
  private readonly floorLight: Three.PointLight
  private readonly tickBlocks: number[] = []
  private readonly tickLocal: Three.Matrix4[] = []
  private readonly matrix: Three.Matrix4
  private readonly zero: Three.Matrix4
  private readonly local: Three.Matrix4
  private readonly quat: Three.Quaternion
  private readonly euler: Three.Euler
  private readonly scale: Three.Vector3
  private readonly position: Three.Vector3
  private readonly yAxis: Three.Vector3
  private readonly color: Three.Color
  private readonly shellC: Three.Color
  private readonly deepC: Three.Color
  private readonly socketC: Three.Color
  private readonly teethC: Three.Color
  private readonly eyeC: Three.Color
  private readonly corrC: Three.Color
  private readonly signalC: Three.Color
  private readonly coreC: Three.Color
  private readonly bgC: Three.Color
  private readonly lineC: Three.Color
  private readonly white: Three.Color
  private railFirst: number[] = []
  private disposed = false
  private fragmentLimit = BC_FRAGMENTS

  constructor(private readonly library: Cinema2ThreeLibrary, parent: Three.Object3D) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'bitcrush-world'; parent.add(this.root)
    this.matrix = new T.Matrix4(); this.zero = new T.Matrix4().makeScale(0, 0, 0); this.local = new T.Matrix4()
    this.quat = new T.Quaternion(); this.euler = new T.Euler(); this.scale = new T.Vector3(); this.position = new T.Vector3(); this.yAxis = new T.Vector3(0, 1, 0)
    this.color = new T.Color(); this.white = new T.Color(1, 1, 1)
    this.shellC = new T.Color(); this.deepC = new T.Color(); this.socketC = new T.Color(); this.teethC = new T.Color(); this.eyeC = new T.Color()
    this.corrC = new T.Color(); this.signalC = new T.Color(); this.coreC = new T.Color(); this.bgC = new T.Color(); this.lineC = new T.Color()
    this.fog = new T.FogExp2(0x09051e, 0.01)

    const box = new T.BoxGeometry(1, 1, 1); this.geometries.add(box)
    const standard = (name: string, roughness: number, metalness: number, extra: Three.MeshStandardMaterialParameters = {}) => {
      const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness, metalness, ...extra }); m.name = name; this.materials.add(m); return m
    }
    const basic = (name: string, extra: Three.MeshBasicMaterialParameters = {}) => { const m = new T.MeshBasicMaterial({ color: 0xffffff, ...extra }); m.name = name; this.materials.add(m); return m }
    const instances = (material: Three.Material, count: number, colored = true, geometry: Three.BufferGeometry = box) => {
      const mesh = new T.InstancedMesh(geometry, material, count)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.frustumCulled = false
      for (let i = 0; i < count; i++) { mesh.setMatrixAt(i, this.zero); if (colored) mesh.setColorAt(i, this.white) }
      this.instanced.push(mesh); this.root.add(mesh)
      return mesh
    }

    const B = BITCRUSH_BLOCKS
    this.lit = instances(standard('idol blocks', 0.58, 0.06), B.stdCount); this.lit.name = 'idol-lit'
    this.emissive = instances(basic('idol light'), BC_BLOCKS - B.stdCount); this.emissive.name = 'idol-emissive'
    for (let b = 0; b < B.stdCount; b++) if (B.tick[b]) {
      this.tickBlocks.push(b)
      this.tickLocal.push(new T.Matrix4().compose(new T.Vector3((bcHash(b, 4) - 0.5) * 0.3, (bcHash(b, 5) - 0.5) * 0.5, 0.53), new T.Quaternion(), new T.Vector3(0.7, 0.13, 0.04)))
    }
    this.ticks = instances(basic('raster ticks'), this.tickBlocks.length); this.ticks.name = 'idol-ticks'
    this.fragments = instances(basic('fragments'), BC_FRAGMENTS); this.fragments.name = 'fragments'

    // ── Floor, sky ───────────────────────────────────────────────────────────
    const tile = floorTexture(library); this.textures.push(tile.map, tile.mask)
    this.floor = standard('circuit floor', 0.92, 0,  { map: tile.map, emissiveMap: tile.mask, emissive: new T.Color(0xffffff) })
    for (const t of [tile.map, tile.mask]) t.repeat.set(360 / tile.metres, 360 / tile.metres)
    const floorGeometry = new T.PlaneGeometry(360, 360).rotateX(-Math.PI / 2); this.geometries.add(floorGeometry)
    const ground = new T.Mesh(floorGeometry, this.floor); ground.name = 'floor'; this.root.add(ground)
    // Inside the camera's far plane from anywhere on an orbit, so the sky is really drawn.
    const radius = 205, domeGeometry = new T.SphereGeometry(radius, 36, 20), domePosition = domeGeometry.getAttribute('position')
    const shades = new Float32Array(domePosition.count * 3)
    for (let i = 0; i < domePosition.count; i++) {
      const t = Math.max(0, Math.min(1, domePosition.getY(i) / (radius * 0.55))), shade = 1.45 - 0.75 * t
      shades.set([shade, shade, shade], i * 3)
    }
    domeGeometry.setAttribute('color', new T.BufferAttribute(shades, 3))
    this.dome = new T.MeshBasicMaterial({ side: T.BackSide, vertexColors: true, fog: false, depthWrite: false })
    this.materials.add(this.dome); this.geometries.add(domeGeometry)
    this.root.add(new T.Mesh(domeGeometry, this.dome))

    // ── Rails: dashed rings on the floor ───────────────────────────────────
    let dashes = 0
    for (let k = 0; k < BC_RAILS; k++) { this.railFirst.push(dashes); dashes += BC_RAIL_DASHES[k]! }
    this.rails = instances(basic('floor rails'), dashes); this.rails.name = 'rails'

    // ── Pylons and raster strips ──────────────────────────────────────────
    this.pylons = instances(standard('data pylons', 0.5, 0.2), BC_PYLONS, true); this.pylons.name = 'pylons'
    this.pylonTicks = instances(basic('pylon ticks'), BC_PYLONS * BC_PYLON_TICKS); this.pylonTicks.name = 'pylon-ticks'
    this.strips = instances(basic('raster strips'), BC_STRIPS); this.strips.name = 'strips'
    BITCRUSH_PYLONS.forEach((p, k) => {
      this.matrix.compose(this.position.set(p.x, p.height / 2, p.z), this.quat.identity(), this.scale.set(p.width, p.height, p.depth))
      this.pylons.setMatrixAt(k, this.matrix)
    })

    // ── Pressure windows ────────────────────────────────────────────────────
    this.windowDashes = instances(basic('pressure window frame'), BC_WINDOWS * BC_WINDOW_DASHES); this.windowDashes.name = 'window-frames'
    this.windowCubes = instances(basic('pressure window cubes'), BC_WINDOWS * BC_WINDOW_CUBES); this.windowCubes.name = 'window-cubes'

    this.environment = new BitcrushEnvironment(library, {
      instances: (name, material, count, geometry) => { const mesh = instances(material, count, true, geometry); mesh.name = name; return mesh },
      material: (material, name) => { material.name = name; this.materials.add(material); return material },
      geometry: geometry => { this.geometries.add(geometry); return geometry },
    })

    // ── Lighting: a modest, fixed rig ──────────────────────────────────────
    const add = (light: Three.Light) => { this.root.add(light); this.fills.push({ light, base: light.intensity }) }
    this.hemisphere = new T.HemisphereLight(0x7a56c8, 0x120a28, 0.62); add(this.hemisphere)
    const key = new T.DirectionalLight(0xd9c4ff, 1.5); key.position.set(-8, 24, 30); key.target.position.set(0, 7, 0); this.root.add(key.target); add(key)
    this.fill = new T.DirectionalLight(0xf337a8, 0.85); this.fill.position.set(14, 9, 20); this.fill.target.position.set(0, 6, 0); this.root.add(this.fill.target); add(this.fill)
    this.rim = new T.DirectionalLight(0x34d9f5, 0.28); this.rim.position.set(-12, 10, -14); this.rim.target.position.set(0, 7, 0); this.root.add(this.rim.target); add(this.rim)
    // Lights the idol's back for the far side of an orbit; it cannot reach the faces seen from the front.
    const back = new T.DirectionalLight(0x9a6cff, 1.6); back.position.set(9, 16, -28); back.target.position.set(0, 7, 0); this.root.add(back.target); add(back)
    const lantern = (range: number) => { const light = new T.PointLight(0xffffff, 0, range, 2); this.root.add(light); return light }
    this.coreLight = lantern(11); this.coreLight.position.set(0, 4.3, 3.4)
    this.eyeLight = lantern(9); this.eyeLight.position.set(0, 8.6, 4.8)
    this.floorLight = lantern(26); this.floorLight.position.set(0, 1.3, 7.5)
  }

  get ready() { return !this.disposed }

  prepareRender(_renderer: Three.WebGLRenderer, scene: Three.Scene) {
    if (this.fogScene !== scene) { this.fogScene = scene; this.previousFog = scene.fog }
    scene.fog = this.fog
  }

  apply(look: BitcrushPerformance, quality: string) {
    if (this.disposed) return
    const T = this.library.THREE, palette = look.palette, f = look.field, B = BITCRUSH_BLOCKS, F = BITCRUSH_FRAGMENTS
    const tint = (color: Three.Color, c: readonly number[], scale = 1) => color.setRGB(c[0]!, c[1]!, c[2]!, T.SRGBColorSpace).multiplyScalar(scale)
    tint(this.shellC, palette.shell); tint(this.deepC, palette.shell, 0.72); tint(this.socketC, BITCRUSH_NEUTRALS.socket); tint(this.teethC, palette.teeth)
    tint(this.eyeC, palette.eye); tint(this.corrC, palette.corruption); tint(this.signalC, palette.signal); tint(this.coreC, palette.core)
    tint(this.bgC, palette.background); tint(this.lineC, BITCRUSH_NEUTRALS.gridLine)
    // Unchanged from the default upward; below it Master Intensity fades every emitter toward its unlit color.
    const dimmer = Math.min(1, look.intensity / 0.6), gain = 0.25 + look.intensity
    const role = (index: number) => index === 0 ? this.signalC : index === 1 ? this.corrC : this.eyeC
    const beat = look.beat, speed = look.rasterSpeed

    // ── Idol ──────────────────────────────────────────────────────────────
    for (let b = 0; b < BC_BLOCKS; b++) {
      const i3 = b * 3, g = B.group[b]!, lit = b < B.stdCount, index = lit ? b : b - B.stdCount
      const rot = this.euler.set(f.rot[i3]!, f.rot[i3 + 1]!, f.rot[i3 + 2]!)
      const size = B.size[b]! * f.scale[b]!
      this.matrix.compose(this.position.set(B.rest[i3]! + f.off[i3]!, B.rest[i3 + 1]! + f.off[i3 + 1]!, B.rest[i3 + 2]! + f.off[i3 + 2]!), this.quat.setFromEuler(rot), this.scale.set(size, size, size * f.elong[b]!))
      const c = this.color
      if (lit) {
        this.lit.setMatrixAt(index, this.matrix)
        if (g === BC_GROUP.shell) { c.copy(this.shellC).multiplyScalar(0.72 + 0.7 * B.tone[b]!); if (B.tone[b]! > 0.62) c.lerp(this.corrC, 0.1 + 0.3 * (B.tone[b]! - 0.62) / 0.38) }
        else if (g === BC_GROUP.back) c.copy(this.shellC).multiplyScalar(0.46 + 0.22 * B.tone[b]!)
        else if (g === BC_GROUP.socket) c.copy(this.socketC)
        else c.copy(this.teethC)
        const glow = f.glow[b]!, mix = f.tint[b]!
        if (glow > 0.002 || mix > 0.002) c.lerp(this.corrC, Math.min(1, mix * 0.32 + glow * 0.08)).multiplyScalar(1 + glow * 0.9 * dimmer)
        this.lit.setColorAt(index, c)
      } else {
        this.emissive.setMatrixAt(index, this.matrix)
        if (g === BC_GROUP.eye) c.copy(this.eyeC).multiplyScalar((0.55 + f.eyes * 1.5) * dimmer * gain)
        else if (g === BC_GROUP.core) c.copy(this.corrC).lerp(this.coreC, Math.min(1, f.mouthHot + 0.25)).multiplyScalar((0.25 + f.core * 4.2) * dimmer * gain * 0.8)
        else c.copy(B.seed[b]! > 0.5 ? this.signalC : this.eyeC).multiplyScalar((0.15 + f.lattice * 3) * dimmer * gain * 0.9)
        this.emissive.setColorAt(index, c)
      }
    }
    // Raster ticks ride on their block's face.
    for (let t = 0; t < this.tickBlocks.length; t++) {
      const b = this.tickBlocks[t]!
      this.lit.getMatrixAt(b, this.matrix); this.matrix.multiply(this.tickLocal[t]!)
      this.ticks.setMatrixAt(t, this.matrix)
      this.ticks.setColorAt(t, this.color.copy(this.corrC).multiplyScalar((0.45 + f.glow[b]! * 2.4 + 0.5 * f.stripGain) * dimmer * gain))
    }

    // ── Floor rails ───────────────────────────────────────────────────────
    const cx = BC_WORLD_CENTRE[0], cy = BC_WORLD_CENTRE[1], cz = BC_WORLD_CENTRE[2]
    for (let k = 0; k < BC_RAILS; k++) {
      const radius = BC_RAIL_RADII[k]!, count = BC_RAIL_DASHES[k]!, length = TAU * radius / count * 0.56
      const spin = beat * BC_RAIL_SPIN[k]! * speed * TAU, base = f.railLevel[k]!
      const colorRole = BC_RAIL_ROLES[k] === 'eye' ? this.eyeC : BC_RAIL_ROLES[k] === 'signal' ? this.signalC : this.corrC
      for (let d = 0; d < count; d++) {
        const angle = d / count * TAU + spin
        this.matrix.compose(this.position.set(cx + Math.cos(angle) * radius, cy, cz + Math.sin(angle) * radius), this.quat.setFromAxisAngle(this.yAxis, -angle - Math.PI / 2), this.scale.set(length, 0.07, 0.17))
        this.rails.setMatrixAt(this.railFirst[k]! + d, this.matrix)
        let level = base
        for (let w = 0; w < BC_WAVES; w++) level += f.waveLevel[w]! * 2.4 * tri(radius - f.waveRadius[w]!, 1.8)
        this.rails.setColorAt(this.railFirst[k]! + d, this.color.copy(colorRole).multiplyScalar(level * (0.7 + 0.3 * bcHash(d, k, 2)) * dimmer * gain * 2.1))
      }
    }

    // ── Pylons and strips ───────────────────────────────────────────────────
    for (let k = 0; k < BC_PYLONS; k++) {
      const p = BITCRUSH_PYLONS[k]!, level = f.pylon[k]!, sweep = wrap(beat * 0.25 * speed + k * 0.13, 1)
      this.pylons.setColorAt(k, tint(this.color, BITCRUSH_NEUTRALS.monolith).lerp(this.deepC, 0.12 * level))
      for (let t = 0; t < BC_PYLON_TICKS; t++) {
        const at = (t + 0.7) / (BC_PYLON_TICKS + 0.4)
        this.matrix.compose(this.position.set(p.x, p.height * (0.14 + at * 0.8), p.z + p.depth / 2 + 0.02), this.quat.identity(), this.scale.set(p.width * 0.62, 0.06, 0.03))
        this.pylonTicks.setMatrixAt(k * BC_PYLON_TICKS + t, this.matrix)
        this.pylonTicks.setColorAt(k * BC_PYLON_TICKS + t, this.color.copy(this.corrC).multiplyScalar((0.18 + level * (0.4 + 1.4 * tri(at - sweep, 0.3))) * dimmer * gain))
      }
    }
    for (let s = 0; s < BC_STRIPS; s++) {
      const strip = BITCRUSH_STRIPS[s]!, x = wrap(strip.x + beat * 0.35 * strip.speed * strip.dir * speed + 40, 80) - 40
      this.matrix.compose(this.position.set(x, strip.y, strip.z), this.quat.identity(), this.scale.set(strip.length, 0.05, 0.05))
      this.strips.setMatrixAt(s, this.matrix)
      const hot = strip.hot > 0.78
      this.strips.setColorAt(s, this.color.copy(hot ? this.corrC : this.shellC).multiplyScalar((hot ? 0.55 : 0.4) * (0.4 + 0.9 * f.stripGain) * dimmer * gain))
    }

    // ── Fragments ─────────────────────────────────────────────────────────
    this.fragmentLimit = quality === 'low' ? Math.ceil(BC_FRAGMENTS * 0.6) : BC_FRAGMENTS
    for (let n = 0; n < BC_FRAGMENTS; n++) {
      const i3 = n * 3, size = f.fragScale[n]!
      if (size < 0.01 || n >= this.fragmentLimit) { this.fragments.setMatrixAt(n, this.zero); continue }
      this.matrix.compose(this.position.set(f.fragPos[i3]!, f.fragPos[i3 + 1]!, f.fragPos[i3 + 2]!), this.quat.setFromEuler(this.euler.set(f.fragRot[i3]!, f.fragRot[i3 + 1]!, f.fragRot[i3 + 2]!)), this.scale.setScalar(size))
      this.fragments.setMatrixAt(n, this.matrix)
      const r = F.role[n]!
      if (r === 3) this.color.copy(this.shellC).multiplyScalar(0.32 + 0.2 * F.seed[n]!)
      else this.color.copy(role(r)).multiplyScalar(f.fragGlow[n]! * (0.9 + 0.8 * look.signals.high) * dimmer * gain * 0.9)
      this.fragments.setColorAt(n, this.color)
    }

    // ── Pressure windows: a dashed frame and glowing cubes that fly forward ─────────────────
    for (let w = 0; w < BC_WINDOWS; w++) {
      const age = look.winAge[w]!, life = look.winLife[w]!
      const dashBase = w * BC_WINDOW_DASHES, cubeBase = w * BC_WINDOW_CUBES
      if (age >= life) {
        for (let d = 0; d < BC_WINDOW_DASHES; d++) this.windowDashes.setMatrixAt(dashBase + d, this.zero)
        for (let c = 0; c < BC_WINDOW_CUBES; c++) this.windowCubes.setMatrixAt(cubeBase + c, this.zero)
        continue
      }
      const p = age / life, env = Math.sin(Math.PI * p) ** 0.7 * look.winStrength[w]!
      const width = look.winW[w]! * (0.85 + 0.3 * p), height = look.winH[w]!, x0 = look.winX[w]!, y0 = look.winY[w]!, z0 = 3.9 + p * 2.6
      const colorRole = role(look.winRole[w]!)
      const perEdge = BC_WINDOW_DASHES / 4
      for (let d = 0; d < BC_WINDOW_DASHES; d++) {
        const edge = Math.floor(d / perEdge), u = ((d % perEdge) + 0.5) / perEdge - 0.5, horizontal = edge < 2
        const length = (horizontal ? width : height) / perEdge * 0.62
        const ex = horizontal ? u * width : (edge === 2 ? -1 : 1) * width / 2, ey = horizontal ? (edge === 0 ? 1 : -1) * height / 2 : u * height
        this.matrix.compose(this.position.set(x0 + ex, y0 + ey, z0), this.quat.identity(), horizontal ? this.scale.set(length, 0.07, 0.07) : this.scale.set(0.07, length, 0.07))
        this.windowDashes.setMatrixAt(dashBase + d, this.matrix)
        this.windowDashes.setColorAt(dashBase + d, this.color.copy(colorRole).multiplyScalar(env * 1.8 * dimmer * gain))
      }
      for (let c = 0; c < BC_WINDOW_CUBES; c++) {
        const s1 = bcHash(w * 31 + c, 81), s2 = bcHash(w * 31 + c, 82), s3 = bcHash(w * 31 + c, 83)
        const length = 0.35 + 0.9 * s3, travel = (p * 2.6 + s1 * 1.2) * (0.5 + s3)
        this.matrix.compose(this.position.set(x0 + (s1 - 0.5) * width * 0.8, y0 + (s2 - 0.5) * height * 0.8, z0 - 0.6 + travel), this.quat.identity(), this.scale.set(0.3 + 0.2 * s2, 0.3 + 0.2 * s1, length))
        this.windowCubes.setMatrixAt(cubeBase + c, this.matrix)
        this.windowCubes.setColorAt(cubeBase + c, this.color.copy(c % 3 === 0 ? this.coreC : colorRole).multiplyScalar(env * 2.1 * dimmer * gain))
      }
    }

    // ── Floor, sky and fog ────────────────────────────────────────────────
    const floorLevel = Math.min(1.8, 0.22 + f.floor * 1.1 + (f.waveLevel[0]! + f.waveLevel[1]! + f.waveLevel[2]!) * 0.5 + f.flash * 0.4) * dimmer
    this.floor.color.copy(tint(this.color, BITCRUSH_NEUTRALS.ground))
    this.floor.emissive.copy(this.lineC).lerp(this.corrC, Math.min(1, f.floor * 0.25)).multiplyScalar(floorLevel * (0.4 + 0.35 * gain))
    this.dome.color.copy(this.bgC).multiplyScalar(1 + f.flash * 0.5)
    this.fog.color.copy(this.bgC).multiplyScalar(1.1)
    this.fog.density = 0.002 + look.haze * 0.02

    // ── Lights ────────────────────────────────────────────────────────────
    this.coreLight.color.copy(this.corrC).lerp(this.coreC, f.mouthHot); this.coreLight.intensity = (f.core * 22 + f.mouthHot * 18) * dimmer * gain
    this.eyeLight.color.copy(this.eyeC); this.eyeLight.intensity = f.eyes * 6.5 * dimmer * gain
    this.floorLight.color.copy(this.corrC).lerp(this.signalC, 0.35)
    this.floorLight.intensity = (f.floor * 9 + (f.waveLevel[0]! + f.waveLevel[1]! + f.waveLevel[2]!) * 24 + f.flash * 16) * dimmer * gain
    this.fill.color.copy(this.corrC); this.rim.color.copy(this.signalC); this.hemisphere.color.copy(this.shellC).lerp(this.white, 0.15)
    for (const { light, base } of this.fills) light.intensity = base * (0.55 + 0.45 * look.engage) * (0.7 + 0.4 * look.intensity)

    this.environment.apply(look, quality, dimmer, gain)

    for (const mesh of this.instanced) { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true }
  }

  /** Triangles in every instance of every family plus the floor and sky. */
  triangles() {
    const per = (geometry: Three.BufferGeometry) => (geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3
    let count = 0
    this.geometries.forEach(geometry => { if (!this.instanced.some(mesh => mesh.geometry === geometry)) count += per(geometry) })
    for (const mesh of this.instanced) count += per(mesh.geometry) * mesh.count
    return Math.round(count)
  }

  /** Visible draw calls, for the budget test. */
  get drawCalls() { return this.instanced.length + 2 }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    if (this.fogScene?.fog === this.fog) this.fogScene.fog = this.previousFog
    this.fogScene = null
    this.instanced.forEach(mesh => mesh.dispose())
    this.geometries.forEach(geometry => geometry.dispose())
    this.materials.forEach(material => material.dispose())
    this.textures.forEach(texture => texture.dispose())
    this.root.removeFromParent()
  }
}
