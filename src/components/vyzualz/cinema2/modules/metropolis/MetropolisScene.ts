import type * as Three from 'three'
import antonUrl from '../../../../../../scripts/cinema2-assets/sources/anton/Anton-Regular.ttf?url'
import type { Cinema2ManagedMediaResource } from '../../media/Cinema2MediaSlotRuntime'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { MetroBox, MetroCity, MetroPanel, MetroStrip } from './MetropolisCity'
import { METRO_MAX_TOWERS, METRO_SCREEN_COUNT, type MetroRole } from './MetropolisDomain'
import type { MetropolisPerformance } from './MetropolisPerformance'

/** Emission of the LED strips and screen frames: above 1 so the bloom picks them up. */
const STRIP_EMISSION = 2.7
const FRAME_EMISSION = 3.1
const PANEL_LIGHT = 26
const FONT = 'STAGELESS Metropolis'

const TOWER_UNIFORMS = `
uniform float mtRise[${METRO_MAX_TOWERS}];
`
const CLIP = `
if (vCity.y > vRise) discard;
`
const FACADE = `
uniform float mtTowerLight[${METRO_MAX_TOWERS}];
uniform vec3 mtNeon;
uniform vec3 mtFog;
uniform float mtWindows;
uniform float mtHaze;
uniform float mtGain;
uniform float mtTime;
varying vec3 vCity;
varying vec3 vFace;
varying float vRise;
varying float vShell;
varying float vTower;
varying float vSeed;
float mtHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
/* 1 inside [a, b] of a repeating cell, anti-aliased by the cell's own pixel footprint. */
float mtBand(float f, float a, float b, float w) { return smoothstep(a - w, a + w, f) - smoothstep(b - w, b + w, f); }
`
/* Curtain wall: panel seams, floor slabs, louvres and narrow lit slits, all drawn on the shell so it costs no geometry. */
const FACADE_DETAIL = `
float mtSeam = 0.0, mtSlit = 0.0;
if (vShell > 0.5 && vFace.z < 0.5) {
  vec2 cell = vec2(vFace.x / 0.74, vFace.y / 1.6);
  vec2 id = floor(cell), f = fract(cell), w = max(fwidth(cell), vec2(0.001));
  float seamX = 1.0 - mtBand(f.x, 0.07, 0.93, w.x);
  float seamY = 1.0 - mtBand(fract(cell.y * 0.5), 0.05, 0.95, w.y * 0.5);
  float louvre = mtBand(fract(cell.y * 5.0), 0.55, 0.9, min(w.y * 5.0, 0.4)) * step(mtHash(id.yx + vSeed), 0.3);
  mtSeam = max(seamX, max(seamY, louvre * 0.6));
  float lit = step(0.86 - 0.1 * mtWindows, mtHash(id + vSeed));
  float slit = mtBand(f.x, 0.3, 0.7, w.x) * mtBand(f.y, 0.34, 0.52, w.y) * lit;
  float far = smoothstep(0.35, 0.9, max(w.x, w.y));
  mtSlit = mix(slit, 0.4 * 0.18 * (0.14 + 0.1 * mtWindows), far) * (0.35 + 0.65 * mtHash(id * 1.7 + vSeed));
  mtSeam *= 1.0 - far;
}
diffuseColor.rgb *= 1.0 - 0.75 * mtSeam;
`
/* The city's own neon lights its structure: stronger near the street and on whichever tower the choreography raises. */
const FACADE_EMISSION = `
float mtTower = mtTowerLight[int(vTower + 0.5)];
vec3 mtView = normalize(vViewPosition);
float mtRim = pow(1.0 - abs(dot(normal, mtView)), 3.0);
float mtStreet = exp(-max(vCity.y, 0.0) * 0.11);
float mtStripe = 0.55 + 0.45 * smoothstep(-0.2, 0.9, sin(vFace.y * 0.9 + vSeed * 3.0));
totalEmissiveRadiance += mtNeon * mtGain * (mtSlit * mtWindows * 2.4 + (0.004 + 0.02 * mtStreet) * mtTower * mtStripe + mtRim * 0.07 * mtTower);
/* The construction front: a hot line where the next storey is about to land. */
totalEmissiveRadiance += mtNeon * mtGain * step(vCity.y, vRise) * (exp(-(vRise - vCity.y) * 7.0) * 3.5 + exp(-(vRise - vCity.y) * 0.9) * 0.16);
`
const APPLY_FOG = `
float mtDistance = length(vViewPosition);
float mtFar = 1.0 - exp(-max(mtDistance - 26.0, 0.0) * 0.0095);
outgoingLight = mix(outgoingLight, mtFog, mtFar * (0.55 + 0.4 * mtHaze));
/* Red haze pooling in the streets. */
outgoingLight += mtNeon * mtGain * mtHaze * 0.022 * exp(-max(vCity.y, 0.0) * 0.09) * smoothstep(18.0, 70.0, mtDistance);
#include <opaque_fragment>
`
const VERTEX_HEAD = `
attribute float aTower;
attribute float aShell;
${TOWER_UNIFORMS}
varying vec3 vCity;
varying vec3 vFace;
varying float vRise;
varying float vShell;
varying float vTower;
varying float vSeed;
`
const VERTEX_BODY = `
#include <project_vertex>
vCity = (instanceMatrix * vec4(transformed, 1.0)).xyz;
vec3 mtLocal = transformed * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
vFace = abs(normal.x) > 0.5 ? vec3(mtLocal.z, vCity.y, 0.0) : abs(normal.y) > 0.5 ? vec3(mtLocal.x, mtLocal.z, 1.0) : vec3(mtLocal.x, vCity.y, 0.0);
vShell = aShell;
vTower = aTower;
vSeed = aTower * 7.31 + normal.x * 3.7 + normal.z * 1.9;
vRise = mtRise[int(aTower + 0.5)];
`
const SCREEN_VERT = `
uniform float uBase;
uniform float uHeight;
varying vec2 vUv;
varying float vY;
void main() {
  vUv = uv;
  vY = uBase + (uv.y - 0.5) * uHeight;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`
const SCREEN_FRAG = `
uniform sampler2D uMap;
uniform float uText, uLevel, uRise, uTint, uGlitch, uTime, uAspect, uMapAspect, uPower, uHeight;
uniform vec3 uColor;
varying vec2 vUv;
varying float vY;
float mtHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  if (vY > uRise) discard;
  vec2 uv = vUv;
  float row = floor(uv.y * 26.0);
  uv.x += uGlitch * 0.09 * (mtHash(vec2(row, floor(uTime * 18.0))) - 0.5) * step(0.55, mtHash(vec2(row * 1.7, floor(uTime * 9.0))));
  float lines = uv.y * uHeight * 7.0;
  float scan = mix(0.82 + 0.18 * sin(lines * 6.2831), 0.92, smoothstep(0.2, 0.55, fwidth(lines)));
  vec3 color;
  if (uText > 0.5) {
    float mask = texture2D(uMap, vec2(uv.x, 1.0 - uv.y)).r;
    color = uColor * mask * 1.55 * uLevel + uColor * 0.006;
  } else {
    vec2 scale = uMapAspect > uAspect ? vec2(uAspect / uMapAspect, 1.0) : vec2(1.0, uMapAspect / uAspect);
    vec2 at = (uv - 0.5) * scale + 0.5;
    vec4 texel = texture2D(uMap, vec2(at.x, 1.0 - at.y));
    vec3 lin = pow(texel.rgb, vec3(2.2)) * texel.a;
    float l = dot(lin, vec3(0.2126, 0.7152, 0.0722));
    vec3 graded = uColor * smoothstep(0.004, 0.42, l) * 1.05 + mix(uColor, vec3(1.0), 0.6) * pow(l, 1.7) * 0.7;
    color = mix(lin, graded, uTint) * scan * uLevel * 1.2;
    /* A lit backing, so a dark picture still reads as a screen. */
    color += uColor * (pow(1.0 - uv.y, 2.0) * 0.12 + 0.035 * (1.0 - length(uv - vec2(0.5, 0.6)))) * uLevel;
  }
  gl_FragColor = vec4(color * uPower, 1.0);
}
`

type Canvas2D = CanvasRenderingContext2D

/** The type's face, loaded once however often the scene is opened. Resolves even if it cannot load: the fallback face then draws. */
let font: Promise<void> | null = null
const loadFont = () => font ??= typeof document !== 'undefined' && 'fonts' in document && typeof FontFace === 'function'
  ? new FontFace(FONT, `url(${antonUrl})`).load().then(loaded => { document.fonts.add(loaded) }, () => {})
  : Promise.resolve()

/**
 * Everything METROPOLIS puts in the shared Three scene: the city's structure and LED strips (instanced boxes), the four media screens,
 * the three signs and their spill lights. The whole city turns about its centre for the orbit. Nothing is allocated per frame.
 */
export class MetropolisScene {
  private readonly T: Cinema2ThreeLibrary['THREE']
  private readonly group: Three.Group
  private readonly structure: Three.InstancedMesh
  private readonly strips: Three.InstancedMesh
  private readonly panels: { spec: MetroPanel; mesh: Three.Mesh; material: Three.ShaderMaterial; art: Three.Texture; placeholder: Three.CanvasTexture; light: Three.PointLight; media: Readonly<Cinema2ManagedMediaResource> | null; poweredAt: number | null; text: string; aspect: number }[] = []
  private readonly geometries = new Set<Three.BufferGeometry>()
  private readonly materials = new Set<Three.Material>()
  private readonly textures = new Set<Three.Texture>()
  private readonly uniforms
  private readonly neon: Three.Color
  private readonly type: Three.Color
  private fontReady = false
  private fontVersion = 0
  private drawnVersion = -1
  private disposed = false

  constructor(library: Cinema2ThreeLibrary, private readonly root: Three.Object3D, private readonly city: MetroCity) {
    const T = this.T = library.THREE
    this.neon = new T.Color(); this.type = new T.Color()
    this.group = new T.Group(); this.group.name = 'metropolis-city'
    this.uniforms = {
      mtRise: { value: new Float32Array(METRO_MAX_TOWERS).fill(999) },
      mtTowerLight: { value: new Float32Array(METRO_MAX_TOWERS) },
      mtNeon: { value: new T.Color() }, mtFog: { value: new T.Color() },
      mtWindows: { value: 0.5 }, mtHaze: { value: 0.5 }, mtGain: { value: 1 }, mtTime: { value: 0 },
    }

    this.structure = this.instances(city.boxes, this.structureMaterial())
    this.structure.name = 'metropolis-structure'
    this.strips = this.instances(city.strips, this.stripMaterial())
    this.strips.name = 'metropolis-strips'
    const black = new T.Color(0, 0, 0)
    for (let i = 0; i < city.strips.length; i++) this.strips.setColorAt(i, black)
    this.group.add(this.structure, this.strips)

    for (const spec of city.panels) this.panels.push(this.panel(spec))

    // Just enough cool fill to separate silhouettes from the sky; the neon does the rest.
    const sky = new T.HemisphereLight(0x24304e, 0x1a0604, 0.55)
    const key = new T.DirectionalLight(0x8fa3d6, 0.28); key.position.set(-30, 50, 40)
    this.group.add(sky, key)
    root.add(this.group)

    void loadFont().then(() => { if (!this.disposed) { this.fontReady = true; this.fontVersion++ } })
  }

  private instances(parts: readonly (MetroBox | MetroStrip)[], material: Three.Material) {
    const T = this.T
    const geometry = new T.BoxGeometry(1, 1, 1); this.geometries.add(geometry)
    const tower = new Float32Array(parts.length), shell = new Float32Array(parts.length)
    const mesh = new T.InstancedMesh(geometry, material, parts.length)
    const matrix = new T.Matrix4(), turn = new T.Quaternion(), up = new T.Vector3(0, 1, 0), position = new T.Vector3(), size = new T.Vector3()
    parts.forEach((part, i) => {
      turn.setFromAxisAngle(up, part.yaw)
      mesh.setMatrixAt(i, matrix.compose(position.set(...part.centre), turn, size.set(...part.size)))
      tower[i] = part.tower; shell[i] = 'shell' in part && part.shell ? 1 : 0
    })
    geometry.setAttribute('aTower', new T.InstancedBufferAttribute(tower, 1))
    geometry.setAttribute('aShell', new T.InstancedBufferAttribute(shell, 1))
    mesh.frustumCulled = false
    return mesh
  }

  private structureMaterial() {
    const material = new this.T.MeshStandardMaterial({ color: 0x12141b, metalness: 0.55, roughness: 0.4 })
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this.uniforms)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${VERTEX_HEAD}`)
        .replace('#include <project_vertex>', VERTEX_BODY)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${FACADE}`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${CLIP}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n${FACADE_DETAIL}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${FACADE_EMISSION}`)
        .replace('#include <opaque_fragment>', APPLY_FOG)
    }
    material.customProgramCacheKey = () => 'metropolis-structure'
    this.materials.add(material)
    return material
  }

  private stripMaterial() {
    const material = new this.T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false })
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this.uniforms)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${VERTEX_HEAD}`)
        .replace('#include <project_vertex>', VERTEX_BODY)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vCity;\nvarying float vRise;')
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${CLIP}`)
    }
    material.customProgramCacheKey = () => 'metropolis-strips'
    this.materials.add(material)
    return material
  }

  private canvasTexture(width: number, height: number) {
    const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height
    const texture = new this.T.CanvasTexture(canvas)
    texture.flipY = false; texture.anisotropy = 8
    this.textures.add(texture)
    return texture
  }

  /** The built-in picture of an empty screen: a sound-wave emblem, graded by the same shader as the user's media. */
  private drawEmblem(context: Canvas2D, width: number, height: number, variant: number) {
    const gradient = context.createLinearGradient(0, 0, 0, height)
    gradient.addColorStop(0, '#05060a'); gradient.addColorStop(0.55, '#4a4a4a'); gradient.addColorStop(1, '#08080a')
    context.fillStyle = gradient; context.fillRect(0, 0, width, height)
    const cx = width / 2, cy = height * 0.44, r = Math.min(width, height) * 0.3
    context.strokeStyle = '#d8d8d8'
    for (let ring = 0; ring < 4; ring++) {
      context.lineWidth = ring === 0 ? r * 0.09 : r * 0.022
      context.beginPath(); context.arc(cx, cy, r * (1 + ring * 0.24), Math.PI * (0.15 * ring + variant * 0.5), Math.PI * (1.6 + 0.15 * ring + variant * 0.5)); context.stroke()
    }
    context.fillStyle = '#ffffff'
    const bars = 23, step = width * 0.8 / bars
    for (let i = 0; i < bars; i++) {
      const wave = Math.abs(Math.sin(i * 0.9 + variant * 2.1) * Math.cos(i * 0.37 + variant)), tall = height * (0.02 + 0.2 * wave * (1 - Math.abs(i / (bars - 1) - 0.5)))
      context.fillRect(width * 0.1 + i * step, cy - tall / 2, step * 0.5, tall)
    }
    context.fillStyle = '#8a8a8a'
    for (let i = 0; i < 9; i++) context.fillRect(width * 0.1, height * 0.8 + i * height * 0.018, width * (0.2 + 0.55 * Math.abs(Math.sin(i * 2.3 + variant))), height * 0.005)
  }

  /** Condensed italic type filling the sign; vertical signs read from the street upward. */
  private drawSign(context: Canvas2D, width: number, height: number, text: string, vertical: boolean) {
    context.setTransform(1, 0, 0, 1, 0, 0)
    context.fillStyle = '#000'; context.fillRect(0, 0, width, height)
    context.save()
    context.translate(width / 2, height / 2)
    if (vertical) context.rotate(-Math.PI / 2)
    const long = vertical ? height : width, tall = vertical ? width : height
    let size = tall * 0.9
    const family = `"${FONT}", "Anton", "Arial Narrow", Impact, sans-serif`
    context.font = `${size}px ${family}`
    const slant = 0.17, room = long * 0.95 - tall * slant
    const measured = context.measureText(text).width
    // Short words widen a little and long ones condense; very long ones also shrink.
    let stretch = Math.min(1.3, room / Math.max(1, measured))
    if (stretch < 0.55) { size *= stretch / 0.55; stretch = 0.55; context.font = `${size}px ${family}` }
    context.transform(stretch, 0, -slant, 1, 0, 0)
    context.textAlign = 'center'; context.textBaseline = 'middle'
    context.fillStyle = '#fff'
    context.fillText(text, 0, size * 0.04)
    context.restore()
  }

  private panel(spec: MetroPanel) {
    const T = this.T, aspect = spec.width / spec.height
    const side = 1024, placeholder = this.canvasTexture(Math.round(aspect >= 1 ? side : side * aspect), Math.round(aspect >= 1 ? side / aspect : side))
    if (spec.kind === 'media') {
      const canvas = placeholder.image as HTMLCanvasElement
      this.drawEmblem(canvas.getContext('2d')!, canvas.width, canvas.height, spec.index)
      placeholder.needsUpdate = true
    }
    // Stands in for the engine's media texture: Three is pointed at it just before the draw.
    const art = new T.Texture(); this.textures.add(art)
    const material = new T.ShaderMaterial({
      vertexShader: SCREEN_VERT, fragmentShader: SCREEN_FRAG,
      uniforms: {
        uMap: { value: placeholder }, uText: { value: spec.kind === 'text' ? 1 : 0 }, uLevel: { value: 0.85 }, uRise: { value: 999 }, uTint: { value: 0.6 },
        uGlitch: { value: 0 }, uTime: { value: 0 }, uAspect: { value: aspect }, uMapAspect: { value: aspect }, uPower: { value: 1 },
        uBase: { value: spec.centre[1] }, uHeight: { value: spec.height }, uColor: { value: new T.Color() },
      },
    })
    this.materials.add(material)
    const geometry = new T.PlaneGeometry(spec.width, spec.height); this.geometries.add(geometry)
    const mesh = new T.Mesh(geometry, material)
    mesh.name = `metropolis-panel-${spec.index}`
    mesh.position.set(...spec.centre); mesh.rotation.y = spec.yaw
    const light = new T.PointLight(0xffffff, 0, 34, 1.4)
    light.position.set(spec.centre[0] + Math.sin(spec.yaw) * 2.4, spec.centre[1], spec.centre[2] + Math.cos(spec.yaw) * 2.4)
    this.group.add(mesh, light)
    const entry = { spec, mesh, material, art, placeholder, light, media: null as Readonly<Cinema2ManagedMediaResource> | null, poweredAt: null as number | null, text: '', aspect }
    mesh.onBeforeRender = renderer => {
      const properties = (renderer as Three.WebGLRenderer).properties.get(art) as { __webglTexture?: WebGLTexture; __version?: number }
      if (entry.media) { properties.__webglTexture = entry.media.texture; properties.__version = art.version }
      else { delete properties.__webglTexture; delete properties.__version }
    }
    return entry
  }

  get ready() { return !this.disposed && this.fontReady }

  triangles() { return (this.city.boxes.length + this.city.strips.length) * 12 + this.panels.length * 2 }

  private role(perf: MetropolisPerformance, role: MetroRole, out: Three.Color) {
    const value = perf.colors[role]
    return out.setRGB(value[0], value[1], value[2], this.T.SRGBColorSpace)
  }

  /** `media[i]` is what screen i shows, or null for the built-in emblem. */
  apply(perf: MetropolisPerformance, media: readonly (Readonly<Cinema2ManagedMediaResource> | null)[], elapsed: number) {
    if (this.disposed) return
    const field = perf.field, master = perf.intensity / 0.85
    const neon = this.role(perf, 'neon', this.neon), type = this.role(perf, 'type', this.type)
    this.group.rotation.y = perf.orbit

    const u = this.uniforms
    u.mtRise.value.set(perf.rise.subarray(0, Math.min(perf.rise.length, METRO_MAX_TOWERS)))
    for (let i = 0; i < field.tower.length && i < METRO_MAX_TOWERS; i++) u.mtTowerLight.value[i] = field.tower[i]!
    u.mtNeon.value.copy(neon)
    const sky = perf.palette.background
    // A shade lighter than the sky, so the far city reads as silhouettes against it.
    u.mtFog.value.setRGB(sky[0], sky[1], sky[2], this.T.SRGBColorSpace).lerp(neon, 0.008 + 0.022 * perf.haze)
    u.mtWindows.value = field.windows * perf.windows
    u.mtHaze.value = perf.haze
    u.mtGain.value = master
    u.mtTime.value = elapsed

    const colors = this.strips.instanceColor!.array as Float32Array
    const strip = STRIP_EMISSION * perf.leds * master, frame = FRAME_EMISSION * perf.leds * master, hot = Math.max(neon.r, neon.g, neon.b)
    for (let i = 0; i < this.city.strips.length; i++) {
      // Squared, so the head of a travelling packet stands out from its tail; the very brightest runs toward white-hot.
      const level = field.strip[i]!, value = level * level * (this.city.strips[i]!.kind === 'frame' ? frame : strip)
      const over = Math.max(0, level - 0.75) * 0.5 * hot
      colors[i * 3] = neon.r * value + over; colors[i * 3 + 1] = neon.g * value + over * 0.55; colors[i * 3 + 2] = neon.b * value + over * 0.3
    }
    this.strips.instanceColor!.needsUpdate = true

    const redraw = this.drawnVersion !== this.fontVersion
    for (const panel of this.panels) {
      const { spec, material } = panel, v = material.uniforms
      const rise = perf.rise[spec.tower]!
      // While building, a screen idles low as the storeys pass it and flickers on for a beat once it is whole. The age is in beats,
      // and a city that is not building is never flickering: nothing can be left dim by a clock that has stopped.
      const top = spec.centre[1] + spec.height / 2, whole = rise >= top, building = perf.stage === 'building'
      if (!whole) panel.poweredAt = null
      else if (panel.poweredAt === null) panel.poweredAt = perf.beat
      const since = panel.poweredAt === null ? 0 : perf.beat - panel.poweredAt
      const power = !whole ? 0.3 : building && since >= 0 && since < 1 ? (Math.sin(since * 29) + Math.sin(since * 11) > 0 ? 1 : 0.35) : 1
      v.uRise!.value = rise
      v.uPower!.value = power
      v.uTime!.value = elapsed
      v.uGlitch!.value = perf.glitch
      v.uTint!.value = perf.mediaTint
      const level = field.panel[spec.index]! * master * (spec.kind === 'media' ? perf.screens : 1)
      v.uLevel!.value = level
      ;(v.uColor!.value as Three.Color).copy(spec.kind === 'text' ? type : neon)
      if (spec.kind === 'text') {
        const text = perf.signs[spec.index - METRO_SCREEN_COUNT]!
        if (redraw || text !== panel.text) {
          panel.text = text
          const canvas = panel.placeholder.image as HTMLCanvasElement
          this.drawSign(canvas.getContext('2d')!, canvas.width, canvas.height, text, spec.vertical)
          panel.placeholder.needsUpdate = true
        }
      } else {
        const feed = media[spec.index]
        panel.media = feed && feed.width > 0 && feed.height > 0 ? feed : null
        v.uMap!.value = panel.media ? panel.art : panel.placeholder
        v.uMapAspect!.value = panel.media ? panel.media.width / panel.media.height : panel.aspect
      }
      panel.light.color.copy(spec.kind === 'text' ? type : neon)
      panel.light.intensity = whole ? PANEL_LIGHT * level * power : 0
    }
    this.drawnVersion = this.fontVersion
  }

  dispose() {
    this.disposed = true
    this.root.remove(this.group)
    // Never let Three delete an engine-owned texture.
    for (const panel of this.panels) panel.media = null
    for (const geometry of this.geometries) geometry.dispose()
    for (const material of this.materials) material.dispose()
    for (const texture of this.textures) texture.dispose()
    this.structure.dispose(); this.strips.dispose()
  }
}
