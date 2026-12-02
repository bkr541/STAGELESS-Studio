import { IonStormClouds } from './IonStormClouds'
import type * as T from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { ION_FIELD_PALETTE, ION_FIELD_UNIT, ionFieldFit } from './IonFieldDomain'
import { ION_ARC_LIFE_SEC, IonArcScheduler, type IonArc } from './IonArcScheduler'
import type { IonFieldPerformance } from './IonFieldPerformance'

/**
 * The ION FIELD scene, drawn by the shared Three bridge: a dark fog with light shafts behind everything, thin electrical filaments
 * travelling around the model, now and then an arc that strikes the model, and the stage lighting that edges its metal.
 *
 * Stage lighting (five off-camera directional lights, driven by the pattern program and the music):
 * - an ice-white key from above and slightly in front, which gives the model its crisp top highlights;
 * - electric-blue rim lights from behind left and right, strong, which edge the metal and sweep with the pattern;
 * - an ice-white back rim that lifts on kicks, and a faint blue underlight.
 * A pre-drop blackout dims everything just before a drop, which then hits at full power with the filaments flaring outward. The same
 * levels drive the light shafts in the fog, so what is lit on the model is what is lit in the air behind it.
 *
 * Filaments and the fog's light are computed on the GPU from a few per-filament random numbers, so animating them costs no CPU. Arcs are a
 * pool of two jagged ribbons rebuilt when one fires (IonArcScheduler decides when, and enforces the flash limits), each with a point light.
 */

export const ION_FIELD_FILAMENTS = { low: 12, medium: 20, high: 32 } as const
const SEGMENTS = 42
const ARC_POINTS = 129
const ARC_SLOTS = 2
const OCTAVES = { low: 3, medium: 4, high: 5 } as const

const FULLSCREEN_VERTEX = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }'
const NOISE = `uniform float uSeed; uniform float uOct;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { if (float(i) >= uOct) break; s += a * vn(p); p = p * 2.03 + vec2(17., 9.); a *= .5; } return s; }`
// Dark smoke lit by the off-camera lights: each is a cone from outside the frame, visible only where the smoke scatters it.
const BACKDROP_FRAGMENT = `${NOISE}
uniform vec3 uBase; uniform vec3 uA; uniform vec3 uB; uniform vec3 uC;
uniform vec3 uTopC; uniform vec3 uUnderC; uniform vec3 uSideLC; uniform vec3 uSideRC; uniform vec3 uRimC; uniform float uTightK;
uniform float uAspect; uniform float uTime; uniform float uSweep;
uniform float uFog; uniform float uBackdrop; uniform float uTop; uniform float uUnder; uniform float uSide; uniform float uRim; uniform float uSpread; uniform float uShock;
varying vec2 vUv;
float shaft(vec2 p, vec2 src, vec2 aim, float tight, float reach){
  vec2 d = p - src; float len = length(d); vec2 n = d / max(len, 1e-3);
  return pow(max(dot(n, normalize(aim - src)), 0.), tight) * exp(-len / reach);
}
void main(){
  vec2 p = (vUv - .5) * vec2(uAspect, 1.);
  float t = uTime, sw = uSweep;
  vec2 q = p * 3.2 + vec2(t * .02, -t * .008);
  float warp = fbm(q * .8 + t * .01);
  float smoke = clamp(fbm(q * 1.7 + warp * 1.6) * 1.25 + fbm(q * 3.4 - t * .015 + 9.) * .25 - .1, 0., 1.);
  smoke=smoothstep(.3,.78,smoke);float scatter = .015 + .35 * smoke;
  float tight = mix(20., 6., uSpread) * uTightK;
  vec2 sTop = vec2(-.5 * uAspect + sin(sw * .45) * .35 * uAspect, 1.3), aTop = vec2(sin(sw * .5) * .25, -.1);
  vec2 sUnder = vec2(.22 * uAspect * sin(sw * .4 + 2.), -1.35), aUnder = vec2(sin(sw * .4 + 1.) * .3, .12);
  vec2 sLeft = vec2(-.62 * uAspect - .4, .15 + sin(sw * .6) * .35), aLeft = vec2(.1, cos(sw * .6) * .2);
  vec2 sRight = vec2(.62 * uAspect + .4, -.1 + sin(sw * .5 + 1.7) * .35), aRight = vec2(-.1, cos(sw * .5 + 1.7) * .2);
  vec3 col = uBase * (1.25 - .55 * length(p));
  col += (uB * .35 + uA * .65) * smoke * uFog * clamp(uBackdrop, 0., 1.5) * .38;
  col += uTopC * shaft(p, sTop, aTop, tight, 1.7) * uTop * scatter;
  col += uUnderC * shaft(p, sUnder, aUnder, tight * .9, 1.5) * uUnder * scatter;
  col += uSideLC * shaft(p, sLeft, aLeft, tight, 1.5) * uSide * scatter;
  col += uSideRC * shaft(p, sRight, aRight, tight, 1.5) * uSide * scatter;
  float r2 = dot(p, p);
  col += uRimC * exp(-r2 * 3.4) * uRim * (.3 + .7 * smoke);
  float ring = exp(-pow((sqrt(r2) - uShock * 2.1) / .1, 2.)) * (1. - uShock) * step(0., uShock);
  col += uC * ring * (.3 + .7 * smoke) * 1.3;
  col += (h(vUv * 1013. + t) - .5) / 255.;
  gl_FragColor = vec4(max(col, 0.), 1.);
}`

const FILAMENT_VERTEX = `uniform float uTime; uniform vec3 uCenter; uniform float uUnit; uniform float uSpread; uniform float uWidth; uniform float uJitter;
attribute vec4 aSeed; attribute vec4 aSeed2;
varying float vS; varying float vSide; varying vec4 vSeed;
float boltHash(float x){return fract(sin(x*127.1)*43758.5453);}
float boltNoise(float s,float seed){float i=floor(s);return mix(boltHash(i+seed),boltHash(i+1.+seed),fract(s))-.5;}
vec3 path(float s, vec4 a, vec4 b, float t){
  float angle=a.x*6.283185;vec3 start=vec3(cos(angle)*3.8,(b.y-.5)*5.,sin(angle)*3.8);
  vec3 end=vec3(cos(angle+1.3+a.y)*1.5,(a.w-.5)*2.,sin(angle+1.3+a.y)*1.7);
  float seed=a.x*918.+b.x*47.;float j=boltNoise(s*8.,seed)*.4+boltNoise(s*23.,seed+12.)*.16+boltNoise(s*61.,seed+71.)*.055;
  vec3 p=mix(start,end,s)+vec3(j,boltNoise(s*17.,seed+47.)*.3,j*.7)*sin(s*3.14159);
  if(b.w>.5){float attach=b.w<1.5?.38:.68;vec3 pivot=mix(start,end,attach);vec3 branchEnd=pivot+vec3(cos(angle+b.w)*1.2,(a.z-.5)*2.4,sin(angle+b.w));p=mix(pivot,branchEnd,s)+vec3(j,j*.7,-j)*sin(s*3.14159);}
  return p*uSpread+vec3(0.,sin(t*.06+seed)*.06,0.);
}
void main(){
  float s = position.x, side = position.y;
  vec3 p0 = uCenter + path(s, aSeed, aSeed2, uTime) * uUnit * .5;
  vec3 p1 = uCenter + path(min(1., s + .012), aSeed, aSeed2, uTime) * uUnit * .5;
  vec4 mv = modelViewMatrix * vec4(p0, 1.), mn = modelViewMatrix * vec4(p1, 1.);
  vec2 d = mn.xy / max(-mn.z, .01) - mv.xy / max(-mv.z, .01);
  vec2 dir = length(d) > 1e-7 ? normalize(d) : vec2(1., 0.);
  mv.xy += vec2(-dir.y, dir.x) * side * uWidth * (.3 + .7 * sin(3.14159 * s));
  gl_Position = projectionMatrix * mv;
  vS = s; vSide = side; vSeed = aSeed;
}`
const FILAMENT_FRAGMENT = `uniform vec3 uColA; uniform vec3 uColB; uniform float uTime; uniform float uSpeed; uniform float uLevel; uniform float uBurst; uniform float uPulse;
varying float vS; varying float vSide; varying vec4 vSeed;
void main(){
  float edge = 1. - abs(vSide); edge *= edge;
  float speed = (.16 + vSeed.y * .34) * uSpeed;
  float ph = fract(vS * (1.2 + vSeed.z * 1.8) - uTime * speed + vSeed.w);
  float head = smoothstep(0., .04, ph) * (1. - smoothstep(.04, .5, ph));
  float base = .13 + .08 * sin(uTime * (1. + vSeed.x * 3.) + vSeed.y * 20.);
  float k = (base + head * (1.4 + uBurst * 2.2 + uPulse * .7)) * sin(3.14159 * vS) * edge * uLevel;
  vec3 col = mix(uColA, uColB, clamp(head * .9 + uBurst * .3, 0., 1.)) * k;
  gl_FragColor = vec4(col, 1.);
}`
const ARC_VERTEX = `attribute vec3 aNext; attribute vec2 aInfo; uniform float uWidth;
varying float vT; varying float vSide;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.), mn = modelViewMatrix * vec4(aNext, 1.);
  vec2 d = mn.xy / max(-mn.z, .01) - mv.xy / max(-mv.z, .01);
  vec2 dir = length(d) > 1e-7 ? normalize(d) : vec2(1., 0.);
  mv.xy += vec2(-dir.y, dir.x) * aInfo.y * uWidth * (.45 + .55 * sin(3.14159 * aInfo.x));
  gl_Position = projectionMatrix * mv;
  vT = aInfo.x; vSide = aInfo.y;
}`
const ARC_FRAGMENT = `uniform vec3 uCore; uniform vec3 uEdge; uniform float uAlpha;
varying float vT; varying float vSide;
void main(){
  float e = 1. - abs(vSide), core = e * e * e;
  gl_FragColor = vec4(mix(uEdge, uCore, core) * (.35 + .65 * e) * uAlpha * (2. + core * 12.), 1.);
}`

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const clamp01 = (value: number) => Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0))
const smooth = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t) }

interface Hero { root: T.Object3D; matrix: T.Matrix4; center: T.Vector3; size: T.Vector3 }

/** The five stage lights: where each comes from, how strong it is at full, and which palette colour it takes. */
const LIGHTS = {
  top: { direction: [.2, 1, .5], gain: 2.1, role: 'secondary' },
  under: { direction: [-.15, -1, .45], gain: .8, role: 'primary' },
  left: { direction: [-1, .2, -.4], gain: 3.4, role: 'primary' },
  right: { direction: [1, .1, -.4], gain: 3.4, role: 'primary' },
  rim: { direction: [0, .25, -1], gain: 2.6, role: 'secondary' },
} as const
type LightName = keyof typeof LIGHTS
export interface IonFieldLevels { top: number; under: number; left: number; right: number; rim: number; fog: number; backdrop: number; blackout: number; activity: number; level: number }

export class IonFieldScene {
  private readonly clouds: IonStormClouds
  private readonly THREE: Cinema2ThreeLibrary['THREE']
  private readonly group: T.Group
  private readonly backdrop: T.Mesh
  private readonly backdropMaterial: T.ShaderMaterial
  private readonly filaments: T.Mesh
  private readonly filamentGeometry: T.BufferGeometry
  private readonly filamentMaterial: T.ShaderMaterial
  private readonly arcGeometries: T.BufferGeometry[] = []
  private readonly arcMaterials: T.ShaderMaterial[] = []
  private readonly arcMeshes: T.Mesh[] = []
  private readonly arcLights: T.PointLight[] = []
  private readonly lights = {} as Record<LightName, T.DirectionalLight>
  private readonly shaftColors: Record<'top' | 'under' | 'left' | 'right' | 'rim', T.Color>
  private readonly ambient: T.AmbientLight
  private readonly scheduler = new IonArcScheduler()
  private readonly slotArc: number[] = Array(ARC_SLOTS).fill(0)
  private readonly slotTarget: [number, number, number][] = Array.from({ length: ARC_SLOTS }, () => [0, 0, 0])
  private readonly scratchA: T.Color
  private readonly scratchB: T.Color
  private hero: Hero | null = null
  private lastPerfTime = 0
  private clock = 0
  private sweep = 0
  private dropAge = Infinity
  private previousDrop = 0
  private visibleFilaments = 0
  private heroScale = 1
  private heroExtent: [number, number, number] = [1, 1, 1]
  private levels: IonFieldLevels = { top: 0, under: 0, left: 0, right: 0, rim: 0, fog: 0, backdrop: 0, blackout: 0, activity: 0, level: 0 }
  private disposed = false

  constructor(private readonly library: Cinema2ThreeLibrary, private readonly root: T.Object3D) {
    const THREE = this.THREE = library.THREE
    this.group = new THREE.Group(); this.group.name = 'IonField'; root.add(this.group)
    this.clouds = new IonStormClouds(library, this.group)
    this.scratchA = new THREE.Color(); this.scratchB = new THREE.Color()
    this.shaftColors = { top: new THREE.Color(), under: new THREE.Color(), left: new THREE.Color(), right: new THREE.Color(), rim: new THREE.Color() }
    const unit = ION_FIELD_UNIT

    // Fog and light shafts, drawn first behind everything.
    const base = { uSeed: { value: 3.7 }, uOct: { value: OCTAVES.high }, uAspect: { value: 16 / 9 }, uTime: { value: 0 } }
    this.backdropMaterial = new THREE.ShaderMaterial({ vertexShader: FULLSCREEN_VERTEX, fragmentShader: BACKDROP_FRAGMENT, depthTest: false, depthWrite: false,
      uniforms: { ...base, uBase: { value: new THREE.Color() }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uC: { value: new THREE.Color() },
        uTopC: { value: this.shaftColors.top }, uUnderC: { value: this.shaftColors.under }, uSideLC: { value: this.shaftColors.left }, uSideRC: { value: this.shaftColors.right }, uRimC: { value: this.shaftColors.rim }, uTightK: { value: 1.3 },
        uSweep: { value: 0 }, uFog: { value: 0 }, uBackdrop: { value: 0 }, uTop: { value: 0 }, uUnder: { value: 0 }, uSide: { value: 0 }, uRim: { value: 0 }, uSpread: { value: 0 }, uShock: { value: -1 } } })
    this.backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.backdropMaterial)
    this.backdrop.frustumCulled = false; this.backdrop.renderOrder = -1000; this.backdrop.name = 'IonFieldFog'
    this.group.add(this.backdrop)

    // Filaments: FILAMENTS.high ribbons of SEGMENTS segments. `position` carries (s along the ribbon, side, 0); the path is the shader's.
    const count = ION_FIELD_FILAMENTS.high, vertices = (SEGMENTS + 1) * 2
    const position = new Float32Array(count * vertices * 3), seed = new Float32Array(count * vertices * 4), seed2 = new Float32Array(count * vertices * 4)
    const index = new Uint32Array(count * SEGMENTS * 6), random = mulberry32(20261202)
    let trunkA=[0,0,0,0],trunkB=[0,0,0,0]
    for (let f = 0; f < count; f++) {
      if(f%3===0){trunkA=[random(),random(),random(),random()];trunkB=[random(),random(),random(),0]}
      const a=trunkA,b=[...trunkB];b[3]=f%3
      for (let i = 0; i <= SEGMENTS; i++) for (let side = 0; side < 2; side++) {
        const v = f * vertices + i * 2 + side
        position.set([i / SEGMENTS, side ? 1 : -1, 0], v * 3); seed.set(a, v * 4); seed2.set(b, v * 4)
      }
      for (let i = 0; i < SEGMENTS; i++) { const at = f * vertices + i * 2; index.set([at, at + 1, at + 2, at + 1, at + 3, at + 2], (f * SEGMENTS + i) * 6) }
    }
    this.filamentGeometry = new THREE.BufferGeometry()
    this.filamentGeometry.setAttribute('position', new THREE.BufferAttribute(position, 3))
    this.filamentGeometry.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4))
    this.filamentGeometry.setAttribute('aSeed2', new THREE.BufferAttribute(seed2, 4))
    this.filamentGeometry.setIndex(new THREE.BufferAttribute(index, 1))
    this.filamentMaterial = new THREE.ShaderMaterial({ vertexShader: FILAMENT_VERTEX, fragmentShader: FILAMENT_FRAGMENT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uUnit: { value: unit }, uSpread: { value: 1 }, uWidth: { value: unit * .012 }, uJitter: { value: 1 },
        uColA: { value: new THREE.Color() }, uColB: { value: new THREE.Color() }, uSpeed: { value: 1 }, uLevel: { value: 0 }, uBurst: { value: 0 }, uPulse: { value: 0 } } })
    this.filaments = new THREE.Mesh(this.filamentGeometry, this.filamentMaterial)
    this.filaments.frustumCulled = false; this.filaments.renderOrder = 5; this.filaments.name = 'IonFilaments'
    this.group.add(this.filaments)

    // Arcs: a pool of jagged ribbons, rebuilt when one fires, each with a point light on the model while it lasts.
    for (let slot = 0; slot < ARC_SLOTS; slot++) {
      const geometry = new THREE.BufferGeometry(), points = ARC_POINTS * 2
      geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(points * 3), 3))
      geometry.setAttribute('aNext', new THREE.BufferAttribute(new Float32Array(points * 3), 3))
      const info = new Float32Array(points * 2), arcIndex = new Uint16Array((ARC_POINTS - 1) * 6)
      for (let i = 0; i < ARC_POINTS; i++) { const t=i<65?i/64:((i-65)%16)/15, width=i<65?1:.4; info.set([t,-width],i*4);info.set([t,width],i*4+2) }
      let edge=0;for (let i = 0; i < ARC_POINTS - 1; i++) { if(i===64||i===80||i===96||i===112)continue;arcIndex.set([i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2],edge++*6) }
      geometry.setDrawRange(0,edge*6)
      geometry.setAttribute('aInfo', new THREE.BufferAttribute(info, 2)); geometry.setIndex(new THREE.BufferAttribute(arcIndex, 1))
      const material = new THREE.ShaderMaterial({ vertexShader: ARC_VERTEX, fragmentShader: ARC_FRAGMENT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        uniforms: { uWidth: { value: unit * .02 }, uCore: { value: new THREE.Color() }, uEdge: { value: new THREE.Color() }, uAlpha: { value: 0 } } })
      const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 6; mesh.name = `IonArc${slot}`
      const light = new THREE.PointLight(0xffffff, 0, unit * 2.2, 2); light.name = `IonArcLight${slot}`; light.visible = false
      this.arcGeometries.push(geometry); this.arcMaterials.push(material); this.arcMeshes.push(mesh); this.arcLights.push(light); this.group.add(mesh, light)
    }

    // Stage lighting.
    this.ambient = new THREE.AmbientLight(0xffffff, 0); this.ambient.name = 'IonFieldAmbient'; this.group.add(this.ambient)
    for (const name of Object.keys(LIGHTS) as LightName[]) {
      const light = new THREE.DirectionalLight(0xffffff, 0), [x, y, z] = LIGHTS[name].direction
      light.name = `IonFieldLight:${name}`; light.position.set(x * 10, y * 10, z * 10); this.group.add(light); this.lights[name] = light
    }
  }

  /** The imported (or shipped) model: measured once and posed by apply(). */
  attachModel(root: T.Object3D): void {
    const THREE = this.THREE
    root.updateWorldMatrix(true, true)
    const bounds = new THREE.Box3().setFromObject(root)
    if (bounds.isEmpty()) { this.hero = null; return }
    const matrix = root.matrix.clone(); root.matrixAutoUpdate = false
    this.clouds.attach(root)
    this.hero = { root, matrix, center: bounds.getCenter(new THREE.Vector3()), size: bounds.getSize(new THREE.Vector3()) }
  }
  detachModel(root: T.Object3D): void { if (this.hero?.root === root) {this.clouds.detach();this.hero = null} }

  /** A jagged bolt from outside the field to a point on the model's face, by midpoint displacement; also where its light sits. */
  private buildArc(slot: number, arc: IonArc): void {
    const random = mulberry32(arc.seed), unit = ION_FIELD_UNIT, [hx, hy, hz] = this.heroExtent
    const reach = unit * .5 * (1.7 + random() * .7)
    const start: [number, number, number] = [arc.direction[0] * reach, arc.direction[1] * reach, arc.direction[2] * reach]
    const end: [number, number, number] = [(random() * 2 - 1) * hx * .4, (random() * 2 - 1) * hy * .4, hz * .5 + unit * .04]
    if(this.hero){
      this.hero.root.updateWorldMatrix(true,true)
      const origin=this.group.localToWorld(new this.THREE.Vector3(...start)),center=this.group.localToWorld(new this.THREE.Vector3())
      const ray=new this.THREE.Raycaster(origin,center.sub(origin).normalize()),hit=ray.intersectObject(this.hero.root,true)[0]
      if(hit){const point=this.group.worldToLocal(hit.point.clone());end[0]=point.x;end[1]=point.y;end[2]=point.z}
    }
    this.slotTarget[slot] = end
    let points: [number, number, number][] = [start, end], amplitude = Math.hypot(end[0] - start[0], end[1] - start[1], end[2] - start[2]) * .2
    for (let level = 0; level < 6; level++) {
      const next: [number, number, number][] = [points[0]!]
      for (let i = 0; i < points.length - 1; i++) {
        const a = points[i]!, b = points[i + 1]!
        next.push([(a[0] + b[0]) / 2 + (random() - .5) * 2 * amplitude, (a[1] + b[1]) / 2 + (random() - .5) * 2 * amplitude, (a[2] + b[2]) / 2 + (random() - .5) * amplitude], b)
      }
      points = next; amplitude *= .55
    }
    for(let branch=0;branch<4;branch++){
      const origin=points[10+Math.floor(random()*42)]!,length=unit*(.25+random()*.6),angle=random()*Math.PI*2
      for(let j=0;j<16;j++){const u=j/15,noise=(random()-.5)*unit*.08*Math.sin(u*Math.PI);points.push([origin[0]+Math.cos(angle)*length*u+noise,origin[1]+Math.sin(angle)*length*u+noise,origin[2]+(random()-.5)*length*u*.5])}
    }
    const geometry = this.arcGeometries[slot]!, position = geometry.getAttribute('position') as T.BufferAttribute, nextAttribute = geometry.getAttribute('aNext') as T.BufferAttribute
    for (let i = 0; i < ARC_POINTS; i++) {
      const p = points[i]!, q = points[Math.min(ARC_POINTS - 1, i + 1)]!, before = points[Math.max(0, i - 1)]!
      const n = i === ARC_POINTS - 1 ? [p[0] + (p[0] - before[0]), p[1] + (p[1] - before[1]), p[2] + (p[2] - before[2])] : q
      for (let side = 0; side < 2; side++) { position.setXYZ(i * 2 + side, p[0], p[1], p[2]); nextAttribute.setXYZ(i * 2 + side, n[0]!, n[1]!, n[2]!) }
    }
    position.needsUpdate = true; nextAttribute.needsUpdate = true
  }

  private set(target: T.Color, rgb: readonly number[]) { return target.setRGB(rgb[0]!, rgb[1]!, rgb[2]!, this.THREE.SRGBColorSpace) }

  apply(p: IonFieldPerformance, quality: string, camera?: Readonly<{position:readonly [number,number,number]}>): void {
    if (this.disposed) return
    const q = quality === 'low' || quality === 'medium' ? quality : 'high'
    const program = p.program, r = p.response, motion = p.motion, safety = p.safety
    const dt = Math.max(0, Math.min(.25, p.time - this.lastPerfTime)); this.lastPerfTime = p.time
    const energy = r.energy ?? 0, kick = r.kick ?? 0, drop = r.drop ?? 0, build = r.build ?? 0, bass = r.bass ?? 0, high = r.high ?? 0
    const intensity = p.n('intensity', .75), music = p.musicActive

    // Musical state. Activity is how busy the music is; the blackout is the dip just before a drop; the drop is a decaying flare.
    const activity = clamp01(.25 + .55 * energy + .35 * build + .4 * drop)
    const blackout = smooth(.55, .72, build) * (1 - drop)
    const level = intensity * (.55 + .9 * activity) * (1 - .92 * blackout)
    if (drop > .5 && this.previousDrop <= .5) this.dropAge = 0; else this.dropAge += dt
    this.previousDrop = drop
    this.clock += dt * p.n('filament-speed', 1, 0, 2) * program.speed * (.7 + .6 * activity) * safety
    this.sweep += dt * (.35 + .5 * program.sweep) * safety

    // Stage lighting levels.
    const rimBase = p.n('rim-light', .8) * program.rim
    const swing = program.sweep * .5 * Math.sin(this.sweep * 2.1)
    const left = clamp01(rimBase * (.45 + .3 * high + .4 * kick + .5 * drop) * (1 + swing)) * (1 - .9 * blackout)
    const right = clamp01(rimBase * (.45 + .3 * high + .4 * kick + .5 * drop) * (1 - swing)) * (1 - .9 * blackout)
    const top = clamp01(p.n('key-light', .7) * program.key * (.55 + .3 * energy + .5 * drop)) * (1 - .93 * blackout)
    const under = clamp01(p.n('under-light', .4) * program.under * (.5 + .4 * bass + .4 * kick)) * (1 - .95 * blackout)
    const rim = clamp01(rimBase * (.4 + .9 * kick + .6 * drop)) * (1 - .95 * blackout)
    const fog = p.n('fog', .5) * program.fog
    const backdrop = intensity * (.45 + .5 * activity) * (1 - .9 * blackout) + .25 * drop
    this.levels = { top, under, left, right, rim, fog, backdrop, blackout, activity, level }

    // The model: fitted to its share of the frame, with a slow bounded sway.
    const hero = this.hero
    if (hero) {
      const fit = ionFieldFit(hero.size) * p.n('model-scale', 1, .5, 1.2), rad = Math.PI / 180
      const sway = p.n('hero-motion', .35) * safety, yaw = p.n('model-yaw', 0, -180, 180) * rad + Math.sin(p.phase * Math.PI / 8) * 9 * rad * sway
      const bob = Math.sin(p.phase * Math.PI / 4) * .04 * sway * (1 + .6 * bass)
      this.heroScale = fit; this.heroExtent = [hero.size.x * fit, hero.size.y * fit, hero.size.z * fit]
      const THREE = this.THREE
      const transform = new THREE.Matrix4().compose(new THREE.Vector3(0, bob, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(fit, fit, fit))
        .multiply(new THREE.Matrix4().makeTranslation(-hero.center.x, -hero.center.y, -hero.center.z)).multiply(hero.matrix)
      hero.root.matrix.copy(transform); hero.root.matrixWorldNeedsUpdate = true
    }

    this.clouds.update(this.clock,fog,quality,camera)

    // Fog and shafts.
    const stageUniforms = this.backdropMaterial.uniforms as Record<string, { value: any }>
    const primary = p.color('primary'), secondary = p.color('secondary'), accent = p.color('accent')
    this.set(this.clouds.uniforms.ionTint.value,primary).multiplyScalar(intensity*.6)
    this.set(stageUniforms.uBase!.value, p.color('background')); this.set(stageUniforms.uA!.value, primary); this.set(stageUniforms.uB!.value, secondary); this.set(stageUniforms.uC!.value, accent)
    const shaft = (target: T.Color, a: readonly number[], b: readonly number[] | null, mix: number, gain: number) => {
      this.set(this.scratchA, a); if (b) { this.set(this.scratchB, b); this.scratchA.lerp(this.scratchB, mix) }; target.copy(this.scratchA).multiplyScalar(gain * .6)
    }
    shaft(this.shaftColors.top, secondary, null, 0, 1.5); shaft(this.shaftColors.under, primary, null, 0, .9); shaft(this.shaftColors.left, primary, null, 0, 1.7)
    shaft(this.shaftColors.right, primary, secondary, .3, 1.7); shaft(this.shaftColors.rim, secondary, primary, .4, 1)
    stageUniforms.uOct!.value = OCTAVES[q]; stageUniforms.uTime!.value = this.clock; stageUniforms.uSweep!.value = this.sweep
    stageUniforms.uFog!.value = fog; stageUniforms.uBackdrop!.value = backdrop; stageUniforms.uTop!.value = top; stageUniforms.uUnder!.value = under
    stageUniforms.uSide!.value = (left + right) / 2; stageUniforms.uRim!.value = rim; stageUniforms.uSpread!.value = clamp01(.2 + .5 * drop + .3 * build)
    stageUniforms.uShock!.value = this.dropAge < 1.3 ? this.dropAge / 1.3 : -1
    const lightLevels: Record<LightName, number> = { top, under, left, right, rim }
    for (const name of Object.keys(LIGHTS) as LightName[]) {
      const light = this.lights[name], spec = LIGHTS[name]
      this.set(light.color, spec.role === 'primary' ? primary : secondary)
      light.intensity = spec.gain * lightLevels[name] * .65; light.visible = light.intensity > .002
    }
    this.ambient.intensity = .012 * intensity; this.set(this.ambient.color, primary)

    // Filaments.
    const burst = music ? Math.exp(-Math.min(this.dropAge, 8) / .7) * (motion === 'reduced' ? .5 : 1) : 0
    const converge = clamp01(build * .8 + program.converge)
    const u = this.filamentMaterial.uniforms as Record<string, { value: any }>
    this.set(u.uColA!.value, primary); this.set(u.uColB!.value, secondary)
    u.uTime!.value = this.clock; u.uSpeed!.value = p.n('filament-speed', 1, 0, 2); u.uLevel!.value = level; u.uBurst!.value = burst
    u.uSpread!.value = Math.max(.35, program.spread * (1 - .42 * converge) + .55 * burst); u.uJitter!.value = motion === 'reduced' ? .4 : motion === 'lockoff' ? 0 : 1
    u.uPulse!.value = kick * clamp01(p.n('reactivity', .75)); u.uWidth!.value = ION_FIELD_UNIT * .005 * (q === 'low' ? 1.3 : 1)
    this.visibleFilaments = Math.max(1, Math.round(ION_FIELD_FILAMENTS[q] * clamp01(p.n('filament-density', .6, .1, 1) * program.density)))
    this.filamentGeometry.setDrawRange(0, this.visibleFilaments * SEGMENTS * 6)
    this.filaments.visible = level > .004

    // Arcs.
    const arcRate = level > .004 ? clamp01(p.n('arc-rate', .5) * program.arcs) : 0
    const arcs = this.scheduler.update({ dt, activity, kick, dropAge: this.dropAge, pull: build, rate: arcRate, motion, music })
    for (const arc of arcs) {
      if (this.slotArc.includes(arc.id)) continue
      const free = this.slotArc.findIndex(id => !arcs.some(a => a.id === id))
      if (free < 0 || (q === 'low' && free > 0)) continue
      this.slotArc[free] = arc.id; this.buildArc(free, arc)
    }
    const arcPower = p.n('arc-intensity', 1, 0, 1.5)
    for (let slot = 0; slot < ARC_SLOTS; slot++) {
      const arc = arcs.find(a => a.id === this.slotArc[slot]), mesh = this.arcMeshes[slot]!, light = this.arcLights[slot]!, material = this.arcMaterials[slot]!
      if (!arc) { mesh.visible = false; light.visible = false; light.intensity = 0; this.clouds.flash(slot,[0,0,0],0); continue }
      const age = this.scheduler.age(arc)
      // A jagged flicker under full motion; a smooth fade under Reduced Motion.
      const flicker = motion === 'reduced' ? Math.exp(-age / (arc.life * .6)) : Math.exp(-age / (ION_ARC_LIFE_SEC * .45)) * (.7 + .3 * Math.abs(Math.sin(age * 140 + arc.seed)))
      const alpha = arc.power * flicker * arcPower * Math.min(1, level * 1.5)
      const m = material.uniforms as Record<string, { value: any }>
      this.set(m.uCore!.value, secondary); this.set(m.uEdge!.value, primary); m.uAlpha!.value = alpha; m.uWidth!.value = ION_FIELD_UNIT * .009
      mesh.visible = alpha > .004
      const target = this.slotTarget[slot]!
      light.position.set(target[0], target[1], target[2] + ION_FIELD_UNIT * .35); this.set(light.color, accent)
      this.clouds.flash(slot,target,alpha*2.5)
      light.intensity = 14 * alpha; light.visible = alpha > .004
    }
  }

  estimateGpuBytes(): number {
    const filament = this.filamentGeometry.getAttribute('position').count * (3 + 4 + 4) * 4 + (this.filamentGeometry.index?.count ?? 0) * 4
    return filament + ARC_SLOTS * ARC_POINTS * 2 * (3 + 3 + 2) * 4 + 4 * 6 * 4
  }

  inspect() {
    const s = this.scheduler.inspect()
    return { stormClouds:true,cloudShadowing:'world-density-transmittance',lightningBranches:4, filaments: this.visibleFilaments, arcsActive: s.active, arcsFiredLastSecond: s.firedLastSecond, heroFit: this.heroScale, heroAttached: this.hero !== null, levels: { ...this.levels }, clock: this.clock }
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.clouds.dispose()
    this.group.removeFromParent()
    this.backdrop.geometry.dispose(); this.backdropMaterial.dispose()
    this.filamentGeometry.dispose(); this.filamentMaterial.dispose()
    for (const geometry of this.arcGeometries) geometry.dispose()
    for (const material of this.arcMaterials) material.dispose()
    for (const light of this.arcLights) light.dispose()
    for (const name of Object.keys(this.lights) as LightName[]) this.lights[name].dispose()
    if (this.hero) { this.hero.root.matrix.copy(this.hero.matrix); this.hero.root.matrixAutoUpdate = true; this.hero = null }
  }
}

export { ION_FIELD_PALETTE }
