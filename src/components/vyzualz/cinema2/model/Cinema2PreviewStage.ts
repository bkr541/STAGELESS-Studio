import type * as Three from 'three'
import type { Cinema2RenderQualityLevel } from '../contracts/Cinema2NativePresetManifest'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'
import type { Cinema2PreviewStageLook } from './Cinema2PreviewStageDirector'

type Rgb = readonly [number, number, number]

export interface Cinema2PreviewStageBounds {
  /** Model centre and size in the model root's local space (the rest pose). */
  readonly center: Readonly<{ x: number; y: number; z: number }>
  readonly size: Readonly<{ x: number; y: number; z: number }>
  readonly extent: number
}

export interface Cinema2PreviewStagePalette {
  readonly background: Rgb
  readonly primary: Rgb
  readonly secondary: Rgb
  readonly accent: Rgb
}

const OCTAVES = { low: 3, medium: 4, high: 5 } as const
const FULLSCREEN_VERTEX = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }'
const NOISE = `uniform float uSeed; uniform float uOct;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { if (float(i) >= uOct) break; s += a * vn(p); p = p * 2.03 + vec2(17., 9.); a *= .5; } return s; }`

// Dark smoky environment, lit by off-camera lights. Each light is a cone that starts outside the frame (above, below, left, right)
// and is visible only where the fog scatters it, so the shafts move through the smoke instead of sitting on a flat backdrop.
const BACKDROP_FRAGMENT = `${NOISE}
uniform vec3 uBase; uniform vec3 uA; uniform vec3 uB; uniform vec3 uC;
uniform float uAspect; uniform float uTime; uniform float uSweep;
uniform float uFog; uniform float uBackdrop; uniform float uTop; uniform float uUnder; uniform float uSide; uniform float uRim; uniform float uSpot; uniform float uSpread; uniform float uShock;
varying vec2 vUv;
float shaft(vec2 p, vec2 src, vec2 aim, float tight, float reach){
  vec2 d = p - src; float len = length(d); vec2 n = d / max(len, 1e-3);
  return pow(max(dot(n, normalize(aim - src)), 0.), tight) * exp(-len / reach);
}
void main(){
  vec2 p = (vUv - .5) * vec2(uAspect, 1.);
  float t = uTime, sw = uSweep;
  vec2 q = p * 1.1 + vec2(t * .02, -t * .008);
  float warp = fbm(q * .8 + t * .01);
  float smoke = clamp(fbm(q * 1.7 + warp * 1.6) * 1.25 + fbm(q * 3.4 - t * .015 + 9.) * .25 - .1, 0., 1.);
  float scatter = .08 + 1.1 * smoke;
  float tight = mix(20., 6., uSpread);
  vec2 sTop = vec2(-.5 * uAspect + sin(sw * .45) * .35 * uAspect, 1.3), aTop = vec2(sin(sw * .5) * .25, -.1);
  vec2 sUnder = vec2(.22 * uAspect * sin(sw * .4 + 2.), -1.35), aUnder = vec2(sin(sw * .4 + 1.) * .3, .12);
  vec2 sLeft = vec2(-.62 * uAspect - .4, .15 + sin(sw * .6) * .35), aLeft = vec2(.1, cos(sw * .6) * .2);
  vec2 sRight = vec2(.62 * uAspect + .4, -.1 + sin(sw * .5 + 1.7) * .35), aRight = vec2(-.1, cos(sw * .5 + 1.7) * .2);
  vec3 col = uBase * (1.25 - .55 * length(p));
  col += (uB * .55 + uA * .45) * smoke * uFog * clamp(uBackdrop, 0., 1.5) * .045;
  col += uA * shaft(p, sTop, aTop, tight, 1.7) * uTop * scatter * 1.5;
  col += uB * shaft(p, sUnder, aUnder, tight * .9, 1.5) * uUnder * scatter * 1.2;
  col += uB * shaft(p, sLeft, aLeft, tight, 1.5) * uSide * scatter * 1.4;
  col += mix(uB, uC, .35) * shaft(p, sRight, aRight, tight, 1.5) * uSide * scatter * 1.4;
  float r2 = dot(p, p);
  col += mix(uA, uC, .5) * exp(-r2 * 3.4) * uRim * (.3 + .7 * smoke) * .8;
  col += uA * shaft(p, vec2(0., 1.35), vec2(0., -.2), 30., 2.6) * uSpot * (.4 + .9 * smoke);
  float ring = exp(-pow((sqrt(r2) - uShock * 2.1) / .1, 2.)) * (1. - uShock) * step(0., uShock);
  col += uC * ring * (.3 + .7 * smoke) * 1.3;
  col += (h(vUv * 1013. + t) - .5) / 255.;
  gl_FragColor = vec4(max(col, 0.), 1.);
}`

// Thin drifting fog drawn in front of the model, thicker toward the frame edges so the logo itself stays crisp.
const VEIL_FRAGMENT = `${NOISE}
uniform vec3 uA; uniform vec3 uB; uniform float uAspect; uniform float uTime; uniform float uLevel;
varying vec2 vUv;
void main(){
  vec2 p = (vUv - .5) * vec2(uAspect, 1.);
  float t = uTime;
  vec2 q = p * .9 + vec2(-t * .03, t * .012);
  float s = fbm(q * 1.4 + fbm(q * .7 + t * .02) * 1.8);
  float wisp = smoothstep(.4, .9, s);
  float edge = smoothstep(.1, .95, length(p * vec2(.8, 1.1)));
  gl_FragColor = vec4(mix(uA, uB, vUv.y) * wisp * (.2 + .8 * edge) * uLevel * .2, 1.);
}`

/**
 * The shared environment of the four Cinema 2.0 model previews: a dark, smoky atmosphere lit by off-camera lights above, below
 * and to either side, plus a glow behind the logo. There is no floor, wall or props; the model hangs in the fog.
 *
 * Cinema2PreviewStageDirector decides how much of each light is on (it reads the track's sections). Its look fields drive:
 * `wall` + `wallFlare` the overhead light, `pool` x `reflection` the underlight, `beams` the two side lights (with `beamSpread` and
 * `beamSweep` fanning and moving them), `halo` the glow and rim light behind the logo, `spot` the breakdown spotlight from above,
 * `shockwave` the pressure wave through the fog on a drop, `haze` the fog and `backdrop` the ambient fog tint. Every light is
 * both visible in the fog (a shader cone) and a real light that falls on the model.
 */
export class Cinema2PreviewStage {
  readonly group: Three.Group
  private readonly T: Cinema2ThreeLibrary['THREE']
  private readonly geometry: Three.PlaneGeometry
  private readonly backdrop: Three.Mesh
  private readonly veil: Three.Mesh
  private readonly backdropMaterial: Three.ShaderMaterial
  private readonly veilMaterial: Three.ShaderMaterial
  private readonly lights: { top: Three.DirectionalLight; under: Three.DirectionalLight; left: Three.DirectionalLight; right: Three.DirectionalLight; rim: Three.DirectionalLight }
  private readonly target: Three.Object3D
  private readonly color: Three.Color
  private disposed = false
  private time = 0
  private aspect = 16 / 9

  constructor(library: Cinema2ThreeLibrary, parent: Three.Object3D, bounds: Readonly<Cinema2PreviewStageBounds>) {
    const T = this.T = library.THREE
    const { center: c } = bounds
    this.color = new T.Color()
    this.group = new T.Group(); this.group.name = 'ModelPreviewStage'; parent.add(this.group)
    this.geometry = new T.PlaneGeometry(2, 2)

    const base = { uSeed: { value: 3.7 }, uOct: { value: OCTAVES.high }, uAspect: { value: this.aspect }, uTime: { value: 0 } }
    this.backdropMaterial = new T.ShaderMaterial({
      vertexShader: FULLSCREEN_VERTEX, fragmentShader: BACKDROP_FRAGMENT, depthTest: false, depthWrite: false,
      uniforms: {
        ...base, uBase: { value: new T.Color() }, uA: { value: new T.Color() }, uB: { value: new T.Color() }, uC: { value: new T.Color() }, uSweep: { value: 0 },
        uFog: { value: 0 }, uBackdrop: { value: 0 }, uTop: { value: 0 }, uUnder: { value: 0 }, uSide: { value: 0 }, uRim: { value: 0 }, uSpot: { value: 0 }, uSpread: { value: 0 }, uShock: { value: -1 },
      },
    })
    this.backdrop = new T.Mesh(this.geometry, this.backdropMaterial)
    this.backdrop.frustumCulled = false; this.backdrop.renderOrder = -1000; this.backdrop.name = 'StageBackdrop'
    this.group.add(this.backdrop)

    this.veilMaterial = new T.ShaderMaterial({
      vertexShader: FULLSCREEN_VERTEX, fragmentShader: VEIL_FRAGMENT, transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { ...base, uSeed: { value: 11.3 }, uA: { value: new T.Color() }, uB: { value: new T.Color() }, uLevel: { value: 0 } },
    })
    this.veil = new T.Mesh(this.geometry, this.veilMaterial)
    this.veil.frustumCulled = false; this.veil.renderOrder = 1000; this.veil.name = 'StageFogVeil'
    this.group.add(this.veil)

    // Real lights from outside the frame: they put the highlights on the model that the fog cones suggest around it.
    this.target = new T.Object3D(); this.target.position.set(c.x, c.y, c.z); this.group.add(this.target)
    const light = (name: string, x: number, y: number, z: number) => {
      const l = new T.DirectionalLight(0xffffff, 0); l.name = name; l.position.set(c.x + x * 10, c.y + y * 10, c.z + z * 10); l.target = this.target
      this.group.add(l); return l
    }
    this.lights = {
      top: light('StageTopLight', .35, 1, .55), under: light('StageUnderLight', -.2, -1, .5),
      left: light('StageLeftLight', -1, .25, .1), right: light('StageRightLight', 1, 0, .1), rim: light('StageRimLight', 0, .3, -1),
    }
  }

  /** The Stage's aspect (width / height), so the cones keep their angles on any window shape. */
  setAspect(aspect: number): void { if (Number.isFinite(aspect) && aspect > 0) this.aspect = aspect }

  update(look: Readonly<Cinema2PreviewStageLook>, palette: Readonly<Cinema2PreviewStagePalette>, quality: Cinema2RenderQualityLevel, deltaSec: number, _highBand: number): void {
    if (this.disposed) return
    const T = this.T, tmp = this.color
    this.time += Math.max(0, Math.min(.25, deltaSec))
    const set = (target: Three.Color, rgb: Rgb) => target.setRGB(rgb[0], rgb[1], rgb[2], T.SRGBColorSpace)
    const octaves = OCTAVES[quality] ?? OCTAVES.high
    const top = Math.min(1.6, look.wall + look.wallFlare), under = Math.min(1.6, look.pool * look.reflection * 1.6), side = look.beams, rim = look.halo * look.haloScale

    const u = this.backdropMaterial.uniforms as Record<string, { value: any }>
    set(u.uBase!.value, palette.background); set(u.uA!.value, palette.primary); set(u.uB!.value, palette.secondary); set(u.uC!.value, palette.accent)
    u.uAspect!.value = this.aspect; u.uTime!.value = this.time; u.uOct!.value = octaves; u.uSweep!.value = look.beamSweep
    u.uFog!.value = look.haze; u.uBackdrop!.value = look.backdrop; u.uTop!.value = top; u.uUnder!.value = under; u.uSide!.value = side
    u.uRim!.value = rim; u.uSpot!.value = look.spot; u.uSpread!.value = look.beamSpread; u.uShock!.value = look.shockwave

    const v = this.veilMaterial.uniforms as Record<string, { value: any }>
    set(v.uA!.value, palette.secondary); set(v.uB!.value, palette.primary)
    v.uAspect!.value = this.aspect; v.uTime!.value = this.time; v.uOct!.value = Math.max(2, octaves - 1)
    v.uLevel!.value = look.haze
    this.veil.visible = quality !== 'low' && look.haze > .002

    const apply = (light: Three.DirectionalLight, rgb: Rgb, intensity: number) => { set(tmp, rgb); light.color.copy(tmp); light.intensity = intensity; light.visible = intensity > .002 }
    apply(this.lights.top, palette.primary, 2.4 * (top + look.spot * .6))
    apply(this.lights.under, palette.secondary, 1.6 * under)
    apply(this.lights.left, palette.secondary, 2.6 * side)
    apply(this.lights.right, palette.accent, 2.6 * side)
    apply(this.lights.rim, palette.primary, 2.2 * rim)
  }

  estimateGpuBytes(): number { return 0 }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.group.removeFromParent()
    this.geometry.dispose(); this.backdropMaterial.dispose(); this.veilMaterial.dispose()
    for (const light of Object.values(this.lights)) light.dispose()
  }
}
