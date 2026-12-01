import type * as Three from 'three'
import type { Cinema2RenderQualityLevel } from '../contracts/Cinema2NativePresetManifest'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'
import type { Cinema2PreviewStageBounds, Cinema2PreviewStagePalette } from './Cinema2PreviewStage'
import type { Cinema2PreviewStageLook, Cinema2PreviewStagePhase } from './Cinema2PreviewStageDirector'
import type { Cinema2UserModelPreviewKind } from './Cinema2UserModelPreviewPatterns'

type Rgb = readonly [number, number, number]

/**
 * Per-preset elements on the shared preview stage, each supporting its own effect:
 *
 * - 3D Dust: embers that drift down and glow where they land, a vortex funnel through builds, and embers blown outward on the drop.
 * - 3D Holographic: a projector emitter in the floor with its light cone, transmission rings rising through the model, data rain in
 *   front of the LED wall, and a full-height scan on the drop.
 * - 3D Shatter: glints orbiting the model, sparks on kicks and drops, and floor debris that jumps on the drop.
 * - 3D Slices: a laser plane sweeping through the model, light leaking from the cuts as the slices open, stripes on the floor, and
 *   laser fans on the drop.
 *
 * Everything is additive light, animated on the GPU from a few uniforms; the stage's section look decides how much shows.
 */

export interface Cinema2PreviewStageExtrasInput {
  /** The "Preset Elements" control, 0..1. */
  readonly level: number
  readonly kick: number
  readonly high: number
  /** Seconds since the last drop (Infinity when none). */
  readonly dropAge: number
  /** 0..1: how hard a build is pulling (build/predrop). */
  readonly pull: number
  /** How far the representation is open right now (0 = solid model, 1 = fully apart). */
  readonly spread: number
  /** Slice axis of the 3D Slices preset. */
  readonly sliceAxis: 'x' | 'y' | 'z'
  readonly sliceCount: number
}

const COUNTS = {
  dust: { embers: { low: 140, medium: 240, high: 360 }, vortex: { low: 90, medium: 160, high: 240 } },
  hologram: { rain: { low: 50, medium: 90, high: 130 } },
  shatter: { glints: { low: 50, medium: 80, high: 120 }, sparks: { low: 80, medium: 140, high: 200 }, debris: { low: 60, medium: 110, high: 160 } },
  slices: { fan: { low: 10, medium: 16, high: 22 } },
} as const
const MAX_LEAKS = 24
const SPARK_SEC = .9

/** Gain per section: quiet before the drop, the model alone in a breakdown. */
const PHASE_GAIN: Record<Cinema2PreviewStagePhase, number> = { idle: .6, intro: .5, groove: .8, build: .9, predrop: .15, drop: 1.15, breakdown: .3 }

const COMMON = `uniform float uTime; uniform float uScale; uniform float uUnit; uniform float uFloor; uniform float uTop; uniform vec3 uCenter;
attribute vec4 seed; varying float vA; varying float vMix;`
const POINT_END = 'vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = size * projectionMatrix[1][1] * uScale / max(.001, -mv.z);'
const POINT_FRAGMENT = `uniform vec3 uColorA; uniform vec3 uColorB; varying float vA; varying float vMix;
void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = pow(max(0., 1. - r), 2.) * vA; if (a < .002) discard; gl_FragColor = vec4(mix(uColorA, uColorB, vMix) * a, 1.); }`
const LINE_FRAGMENT = `uniform vec3 uColorA; uniform vec3 uColorB; varying float vA; varying float vMix;
void main(){ if (vA < .002) discard; gl_FragColor = vec4(mix(uColorA, uColorB, vMix) * vA, 1.); }`

// Embers fall from above the model, land on the floor and glow out there; a drop blows them outward.
const EMBER_VERTEX = `${COMMON} uniform float uLevel; uniform float uBurst; uniform float uSize;
void main(){
  float cyc = fract(uTime * (.045 + .05 * seed.x) + seed.y);
  float ang = seed.z * 6.2832, rad = uUnit * (.2 + 1.5 * sqrt(seed.w));
  float fall = min(cyc / .8, 1.), landed = step(.8, cyc), glow = 1. - (cyc - .8) / .2;
  vec3 p = vec3(uCenter.x + cos(ang) * rad + sin(uTime * .5 + seed.x * 9.) * uUnit * .06 * (1. - landed), mix(uTop + uUnit * .35, uFloor + uUnit * .006, fall), uCenter.z + sin(ang) * rad * .75);
  p += normalize(vec3(cos(ang), .45, sin(ang))) * uUnit * 1.3 * uBurst * (.4 + seed.x);
  vA = uLevel * mix(.28 + .2 * sin(uTime * 3. + seed.y * 40.), 1.1 * glow, landed) * (1. + uBurst);
  vMix = landed;
  float size = uSize * (1. + .9 * landed + uBurst) * (.6 + .8 * seed.x);
  ${POINT_END}
}`
// A funnel spiralling in toward the model as it rises; it only shows while a build pulls.
const VORTEX_VERTEX = `${COMMON} uniform float uLevel; uniform float uPull; uniform float uSize;
void main(){
  float f = fract(seed.x + uTime * (.12 + .25 * uPull));
  float ang = seed.y * 6.2832 + uTime * (1. + 2.5 * uPull) + f * 7.;
  float rad = uUnit * mix(1.5, .3, f) * (.9 + .2 * seed.z);
  vec3 p = vec3(uCenter.x + cos(ang) * rad, mix(uFloor, uTop + uUnit * .2, f), uCenter.z + sin(ang) * rad);
  vA = uLevel * uPull * sin(3.14159 * f) * (.5 + .5 * seed.w);
  vMix = f;
  float size = uSize * (.7 + .6 * seed.w);
  ${POINT_END}
}`
// Projector cone rising from the floor emitter: brightest at the lens, streaked, fading upward.
const CONE_FRAGMENT = `uniform vec3 uColorA; uniform float uLevel; uniform float uTime; varying vec2 vUv;
void main(){ float up = 1. - vUv.y; float streak = .55 + .45 * sin(vUv.x * 80. + uTime * 1.5); gl_FragColor = vec4(uColorA * pow(1. - up, 1.3) * streak * uLevel * .35, 1.); }`
const EMITTER_FRAGMENT = `uniform vec3 uColorA; uniform vec3 uColorB; uniform float uLevel; uniform float uTime; varying vec2 vUv;
void main(){ float d = length(vUv - .5) * 2.; float core = pow(max(0., 1. - d * 2.2), 2.); float ring = exp(-pow((d - .62 - .04 * sin(uTime * 2.)) / .035, 2.));
  gl_FragColor = vec4((uColorA * core * 1.6 + uColorB * ring) * uLevel * step(d, 1.), 1.); }`
// Data rain: short streaks falling in front of the LED wall, bright at the head.
const RAIN_VERTEX = `${COMMON} attribute float tail; uniform float uLevel; uniform float uWallZ; uniform float uHigh;
void main(){
  float y = fract(seed.y - uTime * (.18 + .3 * seed.z));
  vec3 p = vec3(uCenter.x + (seed.x - .5) * uUnit * 6.4, uFloor + uUnit * (.12 + 1.75 * y) + tail * uUnit * (.08 + .1 * seed.w), uWallZ);
  vA = uLevel * (1. - tail) * smoothstep(0., .1, y) * smoothstep(1., .85, y) * (.5 + .5 * seed.w + uHigh * .6);
  vMix = seed.w;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
}`
// A horizontal disc of light: a soft sheet with a bright rim and fine scan lines (hologram rings, scans and the slice laser plane).
const SHEET_FRAGMENT = `uniform vec3 uColorA; uniform vec3 uColorB; uniform float uLevel; uniform float uLines; varying vec2 vUv;
void main(){ vec2 q = vUv - .5; float d = max(abs(q.x), abs(q.y)) * 2.; float rim = exp(-pow((d - .97) / .03, 2.)); float lines = .6 + .4 * sin(vUv.y * uLines);
  gl_FragColor = vec4((uColorA * (1. - d) * .25 * lines + uColorB * rim) * uLevel * step(d, 1.), 1.); }`
// Floor stripes under the sliced model: soft parallel bands fading out from the centre.
const STRIPES_FRAGMENT = `uniform vec3 uColorB; uniform float uLevel; uniform float uLines; varying vec2 vUv;
void main(){ float d = length(vUv - .5) * 2.; float band = pow(.5 + .5 * sin(vUv.y * uLines), 8.); gl_FragColor = vec4(uColorB * band * pow(max(0., 1. - d), 1.5) * uLevel * .6, 1.); }`
const RING_FRAGMENT = `uniform vec3 uColorA; uniform float uLevel; varying vec2 vUv;
void main(){ float d = length(vUv - .5) * 2.; float ring = exp(-pow((d - .94) / .04, 2.)) + .08 * step(d, 1.) * d; gl_FragColor = vec4(uColorA * ring * uLevel, 1.); }`
// Glints: points orbiting the model that catch the light in short, sharp flashes.
const GLINT_VERTEX = `${COMMON} uniform float uLevel; uniform float uSize; uniform float uSpin;
void main(){
  float ang = seed.x * 6.2832 + uSpin * (.4 + .6 * seed.y), rad = uUnit * (.65 + .8 * seed.z);
  vec3 p = vec3(uCenter.x + cos(ang) * rad, mix(uFloor + uUnit * .15, uTop + uUnit * .2, seed.w), uCenter.z + sin(ang) * rad);
  float flash = pow(max(0., sin(uTime * (1.2 + 2. * seed.y) + seed.z * 50.)), 28.);
  vA = uLevel * (.12 + 1.6 * flash); vMix = flash;
  float size = uSize * (.6 + 1.2 * flash);
  ${POINT_END}
}`
// Sparks thrown from the fracture zone on a kick or a drop, falling under gravity to the floor.
const SPARK_VERTEX = `${COMMON} uniform float uAge; uniform float uPower; uniform float uSize;
void main(){
  float a = uAge * (.75 + .5 * seed.w); float life = 1. - a / ${SPARK_SEC.toFixed(2)};
  vec3 dir = normalize(vec3(seed.x - .5, seed.y * .8 + .1, seed.z - .5) + 1e-4);
  vec3 p = uCenter + dir * uUnit * .4 + dir * uUnit * (1.2 + 2.2 * seed.w) * uPower * a - vec3(0., uUnit * 2.2 * a * a, 0.);
  p.y = max(p.y, uFloor + uUnit * .006);
  vA = life > 0. ? uPower * life * life * 1.6 : 0.; vMix = seed.w;
  float size = uSize * (.5 + .8 * seed.w);
  ${POINT_END}
}`
// Debris lying on the floor around the model; it jumps when the drop shockwave passes under it.
const DEBRIS_VERTEX = `${COMMON} uniform float uLevel; uniform float uDropAge; uniform float uSize;
void main(){
  float ang = seed.x * 6.2832, rad = uUnit * (.6 + 1.5 * seed.y);
  float hit = uDropAge - rad / (uUnit * 4.) ;
  float jump = hit > 0. && hit < .55 ? sin(3.14159 * hit / .55) : 0.;
  vec3 p = vec3(uCenter.x + cos(ang) * rad, uFloor + uUnit * (.006 + .3 * (.4 + seed.z) * jump), uCenter.z + sin(ang) * rad * .8);
  vA = uLevel * (.22 + .9 * jump) * (.5 + .5 * seed.w); vMix = jump;
  float size = uSize * (.5 + .7 * seed.w);
  ${POINT_END}
}`
// Laser fan from behind the model: lines radiating up and out, sweeping.
const FAN_VERTEX = `${COMMON} attribute float tail; uniform float uLevel; uniform float uSweep;
void main(){
  float ang = (seed.x - .5) * 2.4 + sin(uSweep + seed.x * 3.) * .25;
  vec3 dir = vec3(sin(ang), cos(ang) * .8, .25);
  vec3 p = vec3(uCenter.x, uFloor + uUnit * .1, uCenter.z - uUnit * 1.1) + dir * tail * uUnit * 6.;
  vA = uLevel * (1. - tail * .85); vMix = seed.x;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
}`
const ADDITIVE_VERTEX = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }'

const clamp01 = (value: number) => Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0))

export class Cinema2PreviewStageExtras {
  readonly group: Three.Group
  private readonly T: Cinema2ThreeLibrary['THREE']
  private readonly geometries: Three.BufferGeometry[] = []
  private readonly materials: Three.ShaderMaterial[] = []
  private readonly common: Record<string, { value: unknown }>
  private readonly unit: number
  private readonly floorY: number
  private readonly top: number
  private readonly radius: number
  private readonly parts = new Map<string, { object: Three.Object3D; material: Three.ShaderMaterial; quality?: Readonly<Record<Cinema2RenderQualityLevel, number>>; perItem?: number }>()
  private readonly rings: { mesh: Three.Mesh; material: Three.ShaderMaterial }[] = []
  private readonly leaks: { mesh: Three.Mesh; material: Three.ShaderMaterial }[] = []
  private slicePivot: Three.Group | null = null
  private time = 0
  private spin = 0
  private sparkAge = 99
  private sparkPower = 0
  private lastKick = 0
  private disposed = false

  constructor(library: Cinema2ThreeLibrary, parent: Three.Object3D, readonly kind: Cinema2UserModelPreviewKind, bounds: Readonly<Cinema2PreviewStageBounds>) {
    const T = this.T = library.THREE
    const { center: c, size, extent } = bounds
    const unit = this.unit = Math.max(extent, 1e-3)
    this.floorY = c.y - size.y / 2 - unit * .02
    this.top = c.y + size.y / 2
    this.radius = Math.max(size.x, size.z, unit * .2) / 2
    this.group = new T.Group(); this.group.name = `ModelPreviewStageExtras:${kind}`; parent.add(this.group)
    const viewport = new T.Vector2()
    this.common = {
      uTime: { value: 0 }, uScale: { value: 400 }, uUnit: { value: unit }, uFloor: { value: this.floorY }, uTop: { value: this.top },
      uCenter: { value: new T.Vector3(c.x, c.y, c.z) },
    }
    const material = (vertexShader: string, fragmentShader: string, uniforms: Record<string, { value: unknown }> = {}) => {
      const m = new T.ShaderMaterial({
        vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
        uniforms: { ...this.common, uColorA: { value: new T.Color() }, uColorB: { value: new T.Color() }, uLevel: { value: 0 }, ...uniforms },
      })
      this.materials.push(m); return m
    }
    const seeded = (count: number, segments = 1) => {
      const geometry = new T.BufferGeometry(), seeds = new Float32Array(count * segments * 4), tails = new Float32Array(count * segments)
      for (let i = 0; i < count; i++) {
        const s = [hash(i * 4 + 1), hash(i * 4 + 2), hash(i * 4 + 3), hash(i * 4 + 4)]
        for (let k = 0; k < segments; k++) { seeds.set(s, (i * segments + k) * 4); tails[i * segments + k] = segments > 1 ? k / (segments - 1) : 0 }
      }
      geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(count * segments * 3), 3))
      geometry.setAttribute('seed', new T.BufferAttribute(seeds, 4))
      geometry.setAttribute('tail', new T.BufferAttribute(tails, 1))
      this.geometries.push(geometry); return geometry
    }
    const points = (name: string, counts: Readonly<Record<Cinema2RenderQualityLevel, number>>, vertexShader: string, uniforms: Record<string, { value: unknown }>) => {
      const m = material(vertexShader, POINT_FRAGMENT, { uSize: { value: unit * .018 }, ...uniforms })
      const object = new T.Points(seeded(counts.high), m)
      // Point sizes are in world units: the shader scales them by the camera's focal length and half the drawing buffer height.
      object.onBeforeRender = renderer => { this.common.uScale!.value = renderer.getDrawingBufferSize(viewport).y * .5 }
      this.add(name, object, m, counts, 1)
    }
    const lines = (name: string, counts: Readonly<Record<Cinema2RenderQualityLevel, number>>, vertexShader: string, uniforms: Record<string, { value: unknown }>) => {
      const m = material(vertexShader, LINE_FRAGMENT, uniforms)
      this.add(name, new T.LineSegments(seeded(counts.high, 2), m), m, counts, 2)
    }
    const mesh = (name: string, geometry: Three.BufferGeometry, fragmentShader: string, uniforms: Record<string, { value: unknown }> = {}) => {
      this.geometries.push(geometry)
      const m = material(ADDITIVE_VERTEX, fragmentShader, uniforms)
      const object = new T.Mesh(geometry, m); this.add(name, object, m); return { mesh: object, material: m }
    }
    const flatAt = (object: Three.Object3D, y: number) => { object.rotation.x = -Math.PI / 2; object.position.set(c.x, y, c.z) }

    switch (kind) {
      case 'dust':
        points('Embers', COUNTS.dust.embers, EMBER_VERTEX, { uBurst: { value: 0 } })
        points('Vortex', COUNTS.dust.vortex, VORTEX_VERTEX, { uPull: { value: 0 } })
        break
      case 'hologram': {
        const height = Math.max(unit * .2, this.top - this.floorY)
        const cone = new T.ConeGeometry(this.radius * 1.15, height, 48, 1, true); cone.rotateX(Math.PI); cone.translate(0, height / 2, 0)
        mesh('ProjectorCone', cone, CONE_FRAGMENT).mesh.position.set(c.x, this.floorY, c.z)
        flatAt(mesh('Emitter', new T.PlaneGeometry(this.radius * 1.1, this.radius * 1.1), EMITTER_FRAGMENT).mesh, this.floorY + unit * .006)
        for (let i = 0; i < 3; i++) {
          const ring = mesh(`Ring${i}`, new T.PlaneGeometry(this.radius * 2.5, this.radius * 2.5), RING_FRAGMENT); flatAt(ring.mesh, this.floorY)
          this.rings.push(ring)
        }
        flatAt(mesh('Scan', new T.PlaneGeometry(this.radius * 3, this.radius * 3), SHEET_FRAGMENT, { uLines: { value: 120 } }).mesh, this.floorY)
        lines('DataRain', COUNTS.hologram.rain, RAIN_VERTEX, { uWallZ: { value: c.z - unit * 3.05 }, uHigh: { value: 0 } })
        break
      }
      case 'shatter':
        points('Glints', COUNTS.shatter.glints, GLINT_VERTEX, { uSpin: { value: 0 } })
        points('Sparks', COUNTS.shatter.sparks, SPARK_VERTEX, { uAge: { value: 99 }, uPower: { value: 0 } })
        points('Debris', COUNTS.shatter.debris, DEBRIS_VERTEX, { uDropAge: { value: 99 } })
        break
      case 'slices': {
        // The slice elements sit in a pivot at the model centre that turns with the slice axis (y: horizontal cuts).
        const pivot = new T.Group(); pivot.position.set(c.x, c.y, c.z); this.group.add(pivot); this.slicePivot = pivot
        const span = Math.max(size.x, size.y, size.z) * 1.25
        const laser = mesh('LaserPlane', new T.PlaneGeometry(span, span), SHEET_FRAGMENT, { uLines: { value: 90 } })
        laser.mesh.rotation.x = -Math.PI / 2; pivot.add(laser.mesh)
        for (let i = 0; i < MAX_LEAKS; i++) {
          const leak = mesh(`Leak${i}`, new T.PlaneGeometry(span * .9, span * .9), SHEET_FRAGMENT, { uLines: { value: 0 } })
          leak.mesh.rotation.x = -Math.PI / 2; pivot.add(leak.mesh); this.leaks.push(leak)
        }
        flatAt(mesh('FloorStripes', new T.PlaneGeometry(unit * 3, unit * 3), STRIPES_FRAGMENT, { uLines: { value: 60 } }).mesh, this.floorY + unit * .007)
        lines('LaserFan', COUNTS.slices.fan, FAN_VERTEX, { uSweep: { value: 0 } })
        break
      }
      default:
        break
    }
  }

  private add(name: string, object: Three.Object3D, material: Three.ShaderMaterial, quality?: Readonly<Record<Cinema2RenderQualityLevel, number>>, perItem?: number): void {
    object.name = `StageExtra${name}`; object.frustumCulled = false; object.renderOrder = 5
    if (!object.parent) this.group.add(object)
    this.parts.set(name, { object, material, quality, perItem })
  }

  update(look: Readonly<Cinema2PreviewStageLook>, palette: Readonly<Cinema2PreviewStagePalette>, quality: Cinema2RenderQualityLevel, deltaSec: number, input: Readonly<Cinema2PreviewStageExtrasInput>): void {
    if (this.disposed) return
    const dt = Math.max(0, Math.min(.25, Number.isFinite(deltaSec) ? deltaSec : 0))
    this.time += dt
    this.common.uTime!.value = this.time
    const level = clamp01(input.level) * PHASE_GAIN[look.phase] * Math.min(1.5, Math.max(0, look.backdrop + .35))
    const burst = Number.isFinite(input.dropAge) ? Math.exp(-input.dropAge / .7) : 0
    const T = this.T
    const color = (target: unknown, rgb: Rgb, scale = 1) => (target as Three.Color).setRGB(rgb[0] * scale, rgb[1] * scale, rgb[2] * scale, T.SRGBColorSpace)
    for (const part of this.parts.values()) {
      if (part.quality && part.perItem) (part.object as Three.Points).geometry.setDrawRange(0, part.quality[quality] * part.perItem)
      color(part.material.uniforms.uColorA!.value, palette.primary); color(part.material.uniforms.uColorB!.value, palette.accent)
      part.material.uniforms.uLevel!.value = level
    }
    const show = (name: string, value: number, visibleAbove = .002) => {
      const part = this.parts.get(name); if (!part) return
      part.material.uniforms.uLevel!.value = value; part.object.visible = value > visibleAbove
    }
    const uniform = (name: string, key: string, value: unknown) => { const u = this.parts.get(name)?.material.uniforms[key]; if (u) u.value = value }

    switch (this.kind) {
      case 'dust':
        uniform('Embers', 'uBurst', burst)
        show('Embers', level * .9)
        uniform('Vortex', 'uPull', clamp01(input.pull))
        // The pull is the build's moment, so the vortex stays lit through the pre-drop blackout.
        show('Vortex', clamp01(input.level) * clamp01(input.pull) * 1.1)
        break
      case 'hologram': {
        const flash = 1 + 1.5 * burst
        show('ProjectorCone', level * .7 * flash)
        show('Emitter', level * (.8 + .4 * clamp01(input.kick)) * flash)
        const height = this.top - this.floorY
        this.rings.forEach(({ mesh, material }, i) => {
          const f = (this.time * .22 + i / 3) % 1
          mesh.position.y = this.floorY + f * height * 1.05
          mesh.scale.setScalar(1 - .25 * f)
          material.uniforms.uLevel!.value = level * Math.sin(Math.PI * f) * .9
          mesh.visible = level > .002
        })
        const scan = Number.isFinite(input.dropAge) ? input.dropAge / .9 : 2, scanPart = this.parts.get('Scan')
        if (scanPart) {
          scanPart.object.position.y = this.floorY + Math.min(1, scan) * height * 1.08
          scanPart.material.uniforms.uLevel!.value = scan < 1 ? clamp01(input.level) * 1.6 * Math.sin(Math.PI * scan) : 0
          scanPart.object.visible = scan < 1 && input.level > 0
        }
        uniform('DataRain', 'uHigh', clamp01(input.high))
        show('DataRain', level * (.35 + .65 * Math.min(1, look.wall + look.wallFlare)))
        break
      }
      case 'shatter': {
        this.spin += dt * (.25 + .9 * burst + .4 * clamp01(input.pull))
        uniform('Glints', 'uSpin', this.spin)
        show('Glints', level)
        // Kicks throw a few sparks; a drop throws them all, hard.
        const kick = clamp01(input.kick)
        if (input.dropAge <= 1e-6) { this.sparkAge = 0; this.sparkPower = 1 }
        else if (kick > .6 && kick - this.lastKick > .3 && this.sparkAge > .25) { this.sparkAge = 0; this.sparkPower = .35 + .25 * kick }
        this.lastKick = kick
        this.sparkAge += dt
        uniform('Sparks', 'uAge', this.sparkAge); uniform('Sparks', 'uPower', this.sparkPower * Math.min(1.2, level * 1.4))
        const sparks = this.parts.get('Sparks'); if (sparks) sparks.object.visible = this.sparkAge < SPARK_SEC * 1.4 && level > .002
        uniform('Debris', 'uDropAge', Number.isFinite(input.dropAge) ? input.dropAge : 99)
        show('Debris', level)
        break
      }
      case 'slices': {
        const pivot = this.slicePivot
        if (pivot) pivot.rotation.set(input.sliceAxis === 'z' ? Math.PI / 2 : 0, 0, input.sliceAxis === 'x' ? Math.PI / 2 : 0)
        const span = input.sliceAxis === 'y' ? this.top - this.floorY : this.radius * 2
        const laser = this.parts.get('LaserPlane')
        if (laser) {
          // The laser crosses the model once per two seconds, faster through a build.
          this.spin += dt * (1.6 + 2.5 * clamp01(input.pull) + 3 * burst)
          laser.object.position.y = Math.sin(this.spin) * span * .55
          laser.material.uniforms.uLevel!.value = level * .7; laser.object.visible = level > .002
        }
        const cuts = Math.max(1, Math.min(MAX_LEAKS, Math.round(input.sliceCount) - 1)), open = clamp01(input.spread)
        this.leaks.forEach(({ mesh, material }, i) => {
          const on = i < cuts
          mesh.visible = on && open > .01 && level > .002
          if (!on) return
          mesh.position.y = ((i + 1) / (cuts + 1) - .5) * span * (1 + .35 * open)
          material.uniforms.uLevel!.value = level * open * .55 * (.75 + .25 * Math.sin(this.time * 3 + i))
        })
        show('FloorStripes', level * (.25 + .35 * open + .3 * clamp01(input.high)))
        uniform('LaserFan', 'uSweep', this.time * 1.4)
        show('LaserFan', clamp01(input.level) * Math.max(burst * 1.4, look.phase === 'drop' ? .45 : 0))
        break
      }
      default:
        break
    }
  }

  estimateGpuBytes(): number { return this.geometries.reduce((sum, g) => sum + Object.values(g.attributes).reduce((s, a) => s + (a as Three.BufferAttribute).array.byteLength, 0), 0) }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.group.removeFromParent()
    for (const geometry of this.geometries) geometry.dispose()
    for (const material of this.materials) material.dispose()
  }
}

function hash(n: number): number { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
