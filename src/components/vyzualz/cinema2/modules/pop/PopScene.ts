import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { bundledGlyphShapes, type BundledGlyphMetric } from '../typography/Cinema2BundledGlyphContours'
import {
  POP_BURST_HALF, POP_LOOKS, popGlyphs, popOutline, popWordAdvance, type PopAccent, type PopFont, type PopLayer, type PopLook, type PopPoint,
} from './PopDomain'
import type { PopPerformance, PopVisibleSticker } from './PopPerformance'

const MAX_BUILT = 18
const MAX_ACCENTS = 14
const WORD_WIDTH = 4.1
const MAX_CAP_HEIGHT = 1.55
const BEVEL = 0.12
const INK = '#17171a'

/** Pushes a counter-clockwise outline outward by `width`, with mitred corners clipped on the sharpest spikes. */
function grow(points: readonly PopPoint[], width: number): PopPoint[] {
  const normal = (a: PopPoint, b: PopPoint): PopPoint => {
    const x = b[1] - a[1], y = a[0] - b[0], length = Math.hypot(x, y) || 1
    return [x / length, y / length]
  }
  return points.map((point, i) => {
    const before = normal(points[(i + points.length - 1) % points.length]!, point)
    const after = normal(point, points[(i + 1) % points.length]!)
    let x = before[0] + after[0], y = before[1] + after[1]
    const scale = 1 / Math.max(0.35, 1 + before[0] * after[0] + before[1] * after[1])
    x *= scale; y *= scale
    const length = Math.hypot(x, y)
    const limit = length > 3 ? 3 / length : 1
    return [point[0] + x * limit * width, point[1] + y * limit * width]
  })
}

const area = (points: readonly PopPoint[]) => points.reduce((sum, p, i) => {
  const q = points[(i + 1) % points.length]!
  return sum + p[0] * q[1] - q[0] * p[1]
}, 0) / 2

/** One burst layer's outline in sticker units, counter-clockwise. */
export function popLayerPoints(layer: PopLayer, burst: number, seed: number): PopPoint[] {
  const turn = layer.turn ?? 0, cos = Math.cos(turn), sin = Math.sin(turn)
  const points = popOutline(layer.shape, layer.points, layer.inner, seed).map(([x, y]): PopPoint => [
    (x * cos - y * sin) * POP_BURST_HALF[0] * layer.size[0] * burst,
    (x * sin + y * cos) * POP_BURST_HALF[1] * layer.size[1] * burst,
  ])
  return area(points) < 0 ? points.reverse() : points
}

export interface PopLetter { character: string; x: number; y: number; rz: number; size: number }

/** Where each letter of a word sits, centred on the sticker. */
export function popLetterLayout(word: string, look: PopLook): PopLetter[] {
  const glyphs = popGlyphs(look.font)
  const tracking = 0.05 + (look.backing?.width ?? 0) * 0.7
  const characters = Array.from(word)
  const total = popWordAdvance(word, look.font) + tracking * Math.max(0, characters.length - 1)
  if (!(total > 0)) return []
  const size = Math.min(MAX_CAP_HEIGHT, WORD_WIDTH / total)
  let cursor = -total / 2
  return characters.map((character, i) => {
    const advance = glyphs[character]!.advance
    const x = (cursor + advance / 2) * size
    cursor += advance + tracking
    const across = characters.length > 1 ? (i / (characters.length - 1)) * 2 - 1 : 0
    const wobble = i % 2 ? 1 : -1
    return {
      character, size, x,
      y: look.arch * (1 - across * across) * 1.7 - look.arch * 0.85 + look.rise * x + wobble * look.jitter * 0.3 * size,
      rz: -across * look.arch * 0.8 + wobble * look.jitter * (0.7 + (i % 3) * 0.25),
    }
  })
}

interface LookMaterials {
  face: Three.MeshBasicMaterial
  side: Three.MeshBasicMaterial
  backing: Three.MeshBasicMaterial | Three.MeshStandardMaterial | null
  layers: Three.MeshBasicMaterial[]
  outlines: (Three.MeshBasicMaterial | null)[]
  accent: Three.MeshBasicMaterial
}

interface Built {
  group: Three.Group
  look: number
  layers: Three.Group[]
  shadow: Three.Group
  letters: { holder: Three.Group; shadow: Three.Group; home: PopLetter }[]
  accents: Three.Mesh[]
  used: number
}

const BACKDROP_MODE = { plain: 0, halftone: 1, rays: 2, grid: 3 } as const

const BACKDROP_VERTEX = `
varying vec2 vPoint;
void main() {
  float aspect = projectionMatrix[1][1] / max(projectionMatrix[0][0], 0.0001);
  vPoint = position.xy * vec2(aspect, 1.0);
  gl_Position = vec4(position.xy, 0.999, 1.0);
}`

const BACKDROP_FRAGMENT = `
uniform vec3 uColor;
uniform vec3 uPatternColor;
uniform int uMode;
uniform float uSpin;
uniform float uPulse;
varying vec2 vPoint;
void main() {
  float radius = length(vPoint);
  float mark = 0.0;
  if (uMode == 1) {
    vec2 cell = mat2(0.7071, -0.7071, 0.7071, 0.7071) * vPoint * 15.0;
    float size = smoothstep(0.35, 1.9, radius) * 0.62 * (1.0 + uPulse * 0.3);
    mark = 1.0 - smoothstep(size - 0.08, size + 0.08, length(fract(cell) - 0.5));
  } else if (uMode == 2) {
    float turn = atan(vPoint.y, vPoint.x) / 6.28318530718 * 16.0 + uSpin;
    mark = smoothstep(0.47, 0.53, abs(fract(turn) - 0.5) * 2.0) * smoothstep(0.1, 0.7, radius);
  } else if (uMode == 3) {
    vec2 line = abs(fract(vPoint * 5.0 + vec2(0.0, uSpin)) - 0.5);
    mark = smoothstep(0.45, 0.5, max(line.x, line.y)) * (0.5 + uPulse);
  }
  vec3 color = mix(uColor, uPatternColor, clamp(mark, 0.0, 1.0));
  color *= 1.0 - 0.6 * smoothstep(0.55, 2.1, radius);
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`

/**
 * The comic page: a flat backdrop filling the frame and up to six stickers, each a stack of burst slabs, a word of extruded letters with
 * their drop shadow, and flying accents. Geometry is cached per glyph and per look; materials are shared per look and recoloured each frame.
 */
export class PopScene {
  readonly root: Three.Group
  private readonly page: Three.Group
  private readonly geometries = new Map<string, Three.BufferGeometry>()
  private readonly materials = new Set<Three.Material>()
  private readonly looks = new Map<number, LookMaterials>()
  private readonly built = new Map<string, Built>()
  private readonly backdrop: Three.ShaderMaterial
  private readonly shadowInk: Three.MeshBasicMaterial
  private readonly color: Three.Color
  private readonly target: Three.Color
  private readonly patternTarget: Three.Color
  private frame = 0
  private lastTime: number | null = null
  private disposed = false

  constructor(private readonly library: Cinema2ThreeLibrary, parent: Three.Object3D) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'pop-world'; parent.add(this.root)
    this.page = new T.Group(); this.page.name = 'pop-page'; this.root.add(this.page)
    this.color = new T.Color(); this.target = new T.Color(); this.patternTarget = new T.Color()
    this.backdrop = new T.ShaderMaterial({
      vertexShader: BACKDROP_VERTEX, fragmentShader: BACKDROP_FRAGMENT, depthTest: false, depthWrite: false,
      uniforms: { uColor: { value: new T.Color() }, uPatternColor: { value: new T.Color() }, uMode: { value: 0 }, uSpin: { value: 0 }, uPulse: { value: 0 } },
    })
    this.materials.add(this.backdrop)
    const quad = new T.PlaneGeometry(2, 2); this.geometries.set('backdrop', quad)
    const sheet = new T.Mesh(quad, this.backdrop); sheet.name = 'pop-backdrop'; sheet.renderOrder = -100; sheet.frustumCulled = false
    this.root.add(sheet)
    // Overlapping letter shadows must not darken each other, hence the strict depth test.
    this.shadowInk = new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthFunc: T.LessDepth })
    this.materials.add(this.shadowInk)
    // Only the glossy outlines are lit; everything else is flat ink.
    const key = new T.DirectionalLight(0xffffff, 3.2); key.position.set(-4, 6, 9)
    const rim = new T.DirectionalLight(0xbfd4ff, 2); rim.position.set(7, -3, 5)
    this.root.add(key, rim)
  }

  get ready() { return !this.disposed }
  get stickerCount() { return this.page.children.filter(child => child.visible).length }
  get backdropColor() { return this.backdrop.uniforms.uColor!.value as Three.Color }

  private geometry(key: string, make: () => Three.BufferGeometry) {
    let geometry = this.geometries.get(key)
    if (!geometry) { geometry = make(); this.geometries.set(key, geometry) }
    return geometry
  }

  /** Gives each wall its own flat shade, so extruded sides read as sides without any light. Front faces keep the true ink. */
  private shade(geometry: Three.BufferGeometry) {
    const T = this.library.THREE
    geometry.computeVertexNormals()
    const normal = geometry.getAttribute('normal'), colors = new Float32Array(normal.count * 3)
    for (let i = 0; i < normal.count; i++) {
      const light = normal.getZ(i) > 0.9 ? 1 : Math.max(0.45, Math.min(1, 0.72 + 0.3 * normal.getY(i) - 0.18 * normal.getX(i)))
      colors.fill(light, i * 3, i * 3 + 3)
    }
    geometry.setAttribute('color', new T.BufferAttribute(colors, 3))
    return geometry
  }

  private glyph(font: PopFont, character: string, kind: 'flat' | 'walls' | 'backing', slant: number, backing: number) {
    const T = this.library.THREE
    return this.geometry(`glyph:${font}:${character}:${kind}:${slant}:${kind === 'backing' ? backing : 0}`, () => {
      const glyph = popGlyphs(font)[character]!
      const metric: BundledGlyphMetric = { ...glyph, minX: 0, minY: 0, maxX: glyph.advance, maxY: 1 }
      const shapes = bundledGlyphShapes(T, metric)
      const geometry = kind === 'flat'
        ? new T.ShapeGeometry(shapes, 4)
        : new T.ExtrudeGeometry(shapes, {
          depth: 1, curveSegments: 4, bevelEnabled: true, bevelThickness: BEVEL,
          bevelSize: kind === 'backing' ? backing : 0.008, bevelSegments: kind === 'backing' ? 3 : 1,
        })
      if (slant) geometry.applyMatrix4(new T.Matrix4().set(1, slant, 0, -slant * 0.5, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1))
      return kind === 'walls' ? this.shade(geometry) : geometry
    })
  }

  private slab(key: string, points: readonly PopPoint[], ring = 0) {
    const T = this.library.THREE
    return this.geometry(key, () => {
      const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
      if (ring) shape.holes.push(new T.Path(points.map(([x, y]) => new T.Vector2(x * (1 - ring), y * (1 - ring)))))
      return this.shade(new T.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false, curveSegments: 1 }))
    })
  }

  private accentGeometry(kind: PopAccent) {
    const T = this.library.THREE
    return this.geometry(`accent:${kind}`, () => {
      if (kind === 'chunk') return this.shade(new T.DodecahedronGeometry(0.75, 0))
      if (kind === 'puff') return this.shade(new T.IcosahedronGeometry(0.8, 1))
      if (kind === 'star') {
        // Ten flat facets rising to a centre point, lit on alternate sides like a folded-paper star.
        const rim = Array.from({ length: 10 }, (_, i) => {
          const angle = Math.PI / 2 + i * Math.PI / 5, radius = i % 2 ? 0.44 : 1
          return [Math.cos(angle) * radius, Math.sin(angle) * radius] as const
        })
        const position: number[] = [], colors: number[] = []
        rim.forEach((a, i) => {
          const b = rim[(i + 1) % 10]!
          position.push(0, 0, 0.3, a[0], a[1], 0, b[0], b[1], 0)
          const light = i % 2 ? 0.78 : 1
          for (let k = 0; k < 3; k++) colors.push(light, light, light)
        })
        const star = new T.BufferGeometry()
        star.setAttribute('position', new T.Float32BufferAttribute(position, 3))
        star.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
        star.computeVertexNormals()
        return star
      }
      let points: PopPoint[]
      if (kind === 'heart') points = popOutline('heart', 56, 1, 1)
      else if (kind === 'bolt') points = popOutline('bolt', 7, 1, 1)
      else points = Array.from({ length: 24 }, (_, i) => {
        const t = i / 24 * Math.PI * 2
        return [Math.sin(t) * Math.sin(t / 2) * 0.75, Math.cos(t)] as PopPoint
      })
      if (area(points) < 0) points.reverse()
      return this.slab(`accent-shape:${kind}`, points).clone().scale(1, 1, 2.5)
    })
  }

  private materialsFor(index: number): LookMaterials {
    let made = this.looks.get(index)
    if (made) return made
    const T = this.library.THREE, look = POP_LOOKS[index]!
    const keep = <M extends Three.Material>(material: M) => { this.materials.add(material); return material }
    const flat = (walls = false, side: Three.Side = T.FrontSide) => keep(new T.MeshBasicMaterial({ vertexColors: walls, side }))
    made = {
      face: flat(), side: flat(true),
      backing: !look.backing ? null : look.backing.gloss
        ? keep(new T.MeshStandardMaterial({ metalness: 0.45, roughness: 0.24 }))
        : flat(),
      layers: look.layers.map(() => flat(true)),
      outlines: look.layers.map(layer => layer.outline ? flat() : null),
      accent: flat(true, T.DoubleSide),
    }
    this.looks.set(index, made)
    return made
  }

  private build(word: string, index: number): Built {
    const T = this.library.THREE, look = POP_LOOKS[index]!, materials = this.materialsFor(index)
    const group = new T.Group(); group.name = 'pop-sticker'
    const layers = look.layers.map((layer, i) => {
      const holder = new T.Group(); holder.name = 'pop-layer'
      const points = popLayerPoints(layer, look.burst, index * 7 + i + 1)
      const key = `layer:${index}:${i}`
      holder.add(new T.Mesh(this.slab(key, points, layer.ring), materials.layers[i]!))
      if (layer.outline) {
        const border = new T.Mesh(this.slab(`${key}:outline`, grow(points, layer.outline)), materials.outlines[i]!)
        border.position.z = -0.03
        holder.add(border)
      }
      holder.userData.home = layer.offset ?? [0, 0]
      group.add(holder)
      return holder
    })
    const shadow = new T.Group(); shadow.name = 'pop-shadow'; group.add(shadow)
    const letters = popLetterLayout(word, look).map(home => {
      const holder = new T.Group(); holder.name = `letter ${home.character}`
      const advance = popGlyphs(look.font)[home.character]!.advance
      const add = (mesh: Three.Mesh, z: number, depth: number, into: Three.Group) => {
        mesh.position.set(-advance / 2, -0.5, z); mesh.scale.z = depth; into.add(mesh)
      }
      const front = (1 + BEVEL) * look.depth
      if (look.backing) {
        add(new T.Mesh(this.glyph(look.font, home.character, 'backing', look.slant, look.backing.width), materials.backing!), BEVEL * look.depth, look.depth, holder)
        add(new T.Mesh(this.glyph(look.font, home.character, 'flat', look.slant, 0), materials.face), front + BEVEL * look.depth + 0.004, 1, holder)
      } else {
        add(new T.Mesh(this.glyph(look.font, home.character, 'walls', look.slant, 0), [materials.face, materials.side]), BEVEL * look.depth, look.depth, holder)
      }
      const cast = new T.Group()
      add(new T.Mesh(this.glyph(look.font, home.character, 'flat', look.slant, 0), this.shadowInk), 0, 1, cast)
      holder.scale.setScalar(home.size); cast.scale.set(home.size, home.size, 1)
      group.add(holder); shadow.add(cast)
      return { holder, shadow: cast, home }
    })
    const accents = look.accent.kind === 'none' ? [] : Array.from({ length: MAX_ACCENTS }, () => {
      const mesh = new T.Mesh(this.accentGeometry(look.accent.kind), materials.accent); mesh.name = 'pop-accent'; group.add(mesh)
      return mesh
    })
    return { group, look: index, layers, shadow, letters, accents, used: 0 }
  }

  private sticker(text: string, look: number, taken: Set<string>) {
    let key = `${look}|${text}`
    while (taken.has(key)) key += '+'
    taken.add(key)
    let built = this.built.get(key)
    if (!built) { built = this.build(text, look); this.built.set(key, built); this.page.add(built.group) }
    built.used = this.frame
    return built
  }

  private paint(look: PopPerformance, index: number, gain: number) {
    const style = POP_LOOKS[index]!, materials = this.materialsFor(index), T = this.library.THREE
    const set = (color: Three.Color, hex: string, user: keyof PopPerformance['palette'], glow = 1) => {
      if (look.usePalette) {
        const c = look.palette[user]
        color.setRGB(c[0], c[1], c[2], T.SRGBColorSpace)
      } else color.set(hex)
      color.multiplyScalar(gain * glow)
    }
    set(materials.face.color, style.face, 'letter', style.glow)
    set(materials.side.color, style.side, 'outline')
    if (materials.backing) set(materials.backing.color, style.backing!.color, 'outline')
    style.layers.forEach((layer, i) => {
      // In My Palette the frontmost layer of a burst is its core; the rest share the burst colour.
      set(materials.layers[i]!.color, layer.color, i === style.layers.length - 1 && style.layers.length > 1 ? 'core' : 'burst', layer.glow)
      const outline = materials.outlines[i]
      if (outline) set(outline.color, layer.outlineColor ?? INK, 'outline')
    })
    set(materials.accent.color, style.accent.color, 'core', 1 + look.signals.kick * 0.5)
  }

  private place(built: Built, state: PopVisibleSticker, look: PopPerformance, quality: string) {
    const style = POP_LOOKS[built.look]!, signals = look.signals, engage = look.engage
    const scale = state.scale * look.wordSize * (1 + (signals.kick * 0.08 * (0.4 + state.emphasis) + state.level * 0.12) * engage)
    built.group.visible = scale > 0.02
    built.group.position.set(state.x, state.y, state.z)
    built.group.rotation.set(state.rx, state.ry, state.rz + style.tilt)
    built.group.scale.setScalar(Math.max(0.001, scale))

    const spread = 0.45 + look.layerSpread * 1.7 + look.explode * 2.4 + signals.build * 0.8 + look.layerBoost
    const breathe = 1 + (signals.bass * 0.07 + look.layerBoost * 0.08) * engage
    let frontZ = -0.3
    built.layers.forEach((holder, i) => {
      const home = holder.userData.home as readonly [number, number]
      const z = -(0.2 + (built.layers.length - 1 - i) * 0.2) * spread
      holder.position.set(home[0] * look.burstSize, home[1] * look.burstSize, z)
      // Neighbouring layers rock against each other; faster with energy.
      holder.rotation.z = Math.sin(look.spin * Math.PI * 2 + i * 1.9) * (0.05 + look.burstSpin * 0.13) * (i % 2 ? -1 : 1)
      const size = look.burstSize * (1 + (breathe - 1) * (i + 1) / built.layers.length + look.explode * 0.1 * (built.layers.length - i))
      holder.scale.set(size, size, 1)
      frontZ = z
    })
    built.shadow.position.set(-0.1, -0.11, frontZ + 0.106)

    built.letters.forEach(({ holder, shadow, home }, i) => {
      const hop = (signals.snare * (i % 2 ? 1 : 0.5) * 0.2 + Math.max(0, Math.sin((look.beat - i * 0.2) * Math.PI * 2)) * (0.04 + signals.vocal * 0.14))
        * look.letterBounce * engage
      const burstOut = look.explode * 0.35
      const x = home.x * (1 + burstOut * 0.25), y = home.y + hop
      const rz = home.rz + (i % 2 ? 1 : -1) * (signals.snare * 0.1 * look.letterBounce + burstOut * 0.35) * engage
      holder.position.set(x, y, burstOut * (1 + (i % 3)) * 0.5)
      holder.rotation.z = rz
      shadow.position.set(x, y, 0); shadow.rotation.z = rz
    })

    const wanted = Math.round(style.accent.count * look.accentAmount * 1.4 * (quality === 'low' ? 0.5 : 1))
    const reach = 1 + (signals.energy * 0.14 + look.accentBoost * 0.14) * engage + look.explode * 0.9
    built.accents.forEach((mesh, i) => {
      mesh.visible = i < wanted
      if (!mesh.visible) return
      const angle = i / wanted * Math.PI * 2 + built.look * 0.7 + Math.sin(look.spin * 3 + i) * 0.1
      const twinkle = 1 + (i % 2 ? signals.high : signals.kick) * 0.4 * engage + look.accentBoost * 0.3
      mesh.position.set(
        Math.cos(angle) * POP_BURST_HALF[0] * 1.3 * reach * look.burstSize,
        Math.sin(angle) * POP_BURST_HALF[1] * 1.32 * reach * look.burstSize,
        0.45 + (i % 3) * 0.4 + look.explode * (i % 4),
      )
      mesh.rotation.set(Math.sin(look.time * 0.8 + i) * 0.35, Math.cos(look.time * 0.6 + i) * 0.35, Math.sin(look.time * (0.4 + (i % 3) * 0.2) + i) * 0.5 + look.spin * 2)
      mesh.scale.setScalar((0.2 + (i % 3) * 0.055) * twinkle)
    })
  }

  apply(look: PopPerformance, quality: string) {
    if (this.disposed) return
    const T = this.library.THREE
    this.frame++
    // Master Intensity: the authored colours at the default, dimming below it and glowing a little above.
    const gain = look.intensity <= 0.75 ? 0.04 + 0.96 * look.intensity / 0.75 : 1 + (look.intensity - 0.75) * 0.9
    const taken = new Set<string>(), painted = new Set<number>()
    for (const state of look.stickers) {
      const built = this.sticker(state.text, state.look, taken)
      if (!painted.has(state.look)) { painted.add(state.look); this.paint(look, state.look, gain) }
      this.place(built, state, look, quality)
    }
    for (const [key, built] of this.built) if (built.used !== this.frame) built.group.visible = false
    if (this.built.size > MAX_BUILT) {
      const stale = [...this.built].filter(([, built]) => built.used !== this.frame).sort((a, b) => a[1].used - b[1].used)
      for (const [key, built] of stale.slice(0, this.built.size - MAX_BUILT)) { this.page.remove(built.group); this.built.delete(key) }
    }

    // The page takes the colour of the word being said.
    const lead = look.stickers.find(sticker => sticker.emphasis > 0) ?? look.stickers[0]
    const style = POP_LOOKS[lead?.look ?? 0]!
    if (look.usePalette) {
      const c = look.palette.bg
      this.target.setRGB(c[0], c[1], c[2], T.SRGBColorSpace)
      this.patternTarget.copy(this.target).lerp(this.color.setRGB(1, 1, 1), 0.1)
    } else {
      this.target.set(style.background)
      this.patternTarget.set(style.backdropColor)
    }
    this.target.multiplyScalar(gain); this.patternTarget.multiplyScalar(gain)
    const uniforms = this.backdrop.uniforms
    const step = this.lastTime === null ? 1 : 1 - Math.exp(-Math.max(0, look.time - this.lastTime) * 18)
    this.lastTime = look.time
    this.backdropColor.lerp(this.target, step)
    ;(uniforms.uPatternColor!.value as Three.Color).lerp(this.patternTarget, step)
    uniforms.uMode!.value = BACKDROP_MODE[style.backdrop]
    uniforms.uSpin!.value = look.spin * 1.6
    uniforms.uPulse!.value = look.signals.kick * look.engage

    // A build winds the page up with a small shake.
    const shake = look.signals.build * look.engage * 0.07
    this.page.position.set(Math.sin(look.time * 47) * shake, Math.cos(look.time * 39) * shake, 0)
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.built.clear()
    this.geometries.forEach(geometry => geometry.dispose()); this.geometries.clear()
    this.materials.forEach(material => material.dispose()); this.materials.clear()
    this.looks.clear()
    this.root.removeFromParent()
  }
}
