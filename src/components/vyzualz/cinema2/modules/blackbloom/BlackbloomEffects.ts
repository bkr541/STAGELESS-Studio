import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { hollowkingClamp, hollowkingHash } from '../hollowking/HollowkingDomain'
import { hollowkingMerge } from '../hollowking/HollowkingGeometry'
import { BLACKBLOOM_BURSTS, BLACKBLOOM_BURST_SPORES, BLACKBLOOM_HEAD_HEIGHT, blackbloomGroundHeight } from './BlackbloomDomain'
import type { BlackbloomBurst } from './BlackbloomPerformance'

const MOTES = 320
const NOISE = `
  float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
  float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<4;i++){ v+=noise(p)*a; p*=2.03; a*=0.5; } return v; }
`

export interface BlackbloomEffectsFrame {
  time: number
  mist: number
  backlight: number
  motes: number
  bursts: readonly BlackbloomBurst[]
  /** Where a burst starts, in the flower's space. */
  origin(source: number, out: Three.Vector3): Three.Vector3
  fog: Three.Color
  violet: Three.Color
  venom: Three.Color
}

/** What a scene changes about the air: its floor, and whether its particles climb instead of drifting down. */
export interface BlackbloomAirOptions {
  ground(x: number, z: number): number
  readonly rising: boolean
}

/** The air of the clearing: violet dusk, ground haze, backlight shafts, drifting motes and the spore bursts. */
export class BlackbloomEffects {
  readonly root: Three.Group
  private readonly geometries: Three.BufferGeometry[] = []
  private readonly materials: Three.Material[] = []
  private readonly sky: Three.ShaderMaterial
  private readonly mist: Three.ShaderMaterial[] = []
  private readonly shaft: Three.ShaderMaterial
  private readonly mote: Three.ShaderMaterial
  private readonly spore: Three.ShaderMaterial
  private readonly sporePosition: Three.BufferAttribute
  private readonly sporeSize: Three.BufferAttribute
  private readonly origins = new Map<number, Three.Vector3>()

  constructor(private readonly library: Cinema2ThreeLibrary, parent: Three.Object3D, private readonly options: BlackbloomAirOptions = { ground: blackbloomGroundHeight, rising: false }) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'blackbloom-air'
    parent.add(this.root)

    // The horizon is exactly the fog colour, so ground, trees and sky meet without a seam.
    this.sky = this.shader(new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { uFog: { value: new T.Color() }, uViolet: { value: new T.Color() }, uGlow: { value: 1 }, uTime: { value: 0 } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `uniform vec3 uFog; uniform vec3 uViolet; uniform float uGlow; uniform float uTime; varying vec3 vDir; ${NOISE}
        void main(){
          vec3 d=normalize(vDir);
          float h=clamp(d.y,0.0,1.0);
          vec3 c=mix(uFog, uFog*0.22, smoothstep(0.08,0.75,h));
          float back=max(0.0, dot(d, normalize(vec3(0.05,0.12,-1.0))));
          // Laid out across x, not round the sky: an angle wraps straight behind the subject and leaves a seam there.
          float cloud=0.65+0.7*fbm(vec2(d.x*6.0+uTime*0.008, d.y*9.0));
          c+=uViolet*uGlow*(pow(back,26.0)*1.5 + pow(back,5.0)*0.55)*cloud*smoothstep(0.0,0.09,h);
          gl_FragColor=vec4(c,1.0);
        }`,
    }))
    const dome = new T.SphereGeometry(130, 48, 24); this.geometries.push(dome)
    const sky = new T.Mesh(dome, this.sky); sky.renderOrder = -10; this.root.add(sky)

    const card = new T.PlaneGeometry(1, 1); this.geometries.push(card)
    const layers: readonly [number, number, number, number, number][] = [
      [0, 2.2, -34, 90, 12], [-7, 1.4, -20, 50, 6], [9, 1.2, -13, 38, 5], [-15, 0.8, -3, 20, 3], [15, 0.8, -2, 20, 3], [0, 0.7, -6, 30, 2.8], [-8, 0.35, 7, 13, 1.2], [9, 0.35, 8, 13, 1.2],
    ]
    layers.forEach(([x, y, z, width, height], i) => {
      const material = this.shader(new T.ShaderMaterial({
        transparent: true, depthWrite: false, side: T.DoubleSide, fog: false,
        uniforms: { uColor: { value: new T.Color() }, uTime: { value: 0 }, uAmount: { value: 0.3 }, uSeed: { value: i * 5.7 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: `uniform vec3 uColor; uniform float uTime; uniform float uAmount; uniform float uSeed; varying vec2 vUv; ${NOISE}
          void main(){
            float n=fbm(vec2(vUv.x*5.0+uTime*0.045+uSeed, vUv.y*2.2-uTime*0.02));
            float edge=smoothstep(0.0,0.25,vUv.x)*smoothstep(1.0,0.75,vUv.x)*smoothstep(0.0,0.3,vUv.y)*smoothstep(1.0,0.35,vUv.y);
            gl_FragColor=vec4(uColor, smoothstep(0.34,0.82,n)*edge*uAmount);
          }`,
      }))
      this.mist.push(material)
      const mesh = new T.Mesh(card, material); mesh.position.set(x, y, z); mesh.scale.set(width, height, 1); mesh.renderOrder = 4
      this.root.add(mesh)
    })

    this.shaft = this.shader(new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false,
      uniforms: { uColor: { value: new T.Color() }, uTime: { value: 0 }, uAmount: { value: 0.5 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `uniform vec3 uColor; uniform float uTime; uniform float uAmount; varying vec2 vUv; ${NOISE}
        void main(){
          float across=pow(sin(vUv.x*3.14159),2.0);
          float along=smoothstep(0.0,0.45,vUv.y)*smoothstep(1.0,0.55,vUv.y);
          float dust=0.5+noise(vec2(vUv.x*7.0, vUv.y*2.0-uTime*0.1));
          gl_FragColor=vec4(uColor, across*along*dust*uAmount*0.1);
        }`,
    }))
    const shafts: Three.BufferGeometry[] = []
    ;[[-12, -12, 2, 0.4], [-7, -15, 1.1, 0.28], [6, -14, 1.5, -0.25], [11, -11, 2.2, -0.4]].forEach(([x, z, width, tilt]) => {
      const plane = new T.PlaneGeometry(width!, 28)
      plane.rotateZ(tilt!); plane.translate(x!, 11, z!)
      shafts.push(plane)
    })
    const beams = hollowkingMerge(T, shafts); this.geometries.push(beams)
    const beam = new T.Mesh(beams, this.shaft); beam.renderOrder = 5; this.root.add(beam)

    // Spores are soft glowing seeds; ambient ones drift, burst ones are placed each frame.
    const point = (color: string) => `uniform vec3 uColor; varying float vGlow; void main(){ float d=length(gl_PointCoord-0.5)*2.0; float a=max(0.0,1.0-d); gl_FragColor=vec4(uColor*${color}, a*a*vGlow); }`
    const seeds = new Float32Array(MOTES * 4)
    for (let i = 0; i < MOTES * 4; i++) seeds[i] = hollowkingHash(i, 901)
    const motes = new T.BufferGeometry()
    motes.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(MOTES * 3), 3))
    motes.setAttribute('aSeed', new T.Float32BufferAttribute(seeds, 4))
    this.geometries.push(motes)
    this.mote = this.shader(new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false,
      uniforms: { uColor: { value: new T.Color() }, uAmount: { value: 0.5 }, uTime: { value: 0 } },
      vertexShader: `attribute vec4 aSeed; uniform float uTime; uniform float uAmount; varying float vGlow;
        void main(){
          float life=fract(aSeed.w ${options.rising ? '+' : '-'} uTime*(0.012+aSeed.x*0.02));
          float a=aSeed.y*6.2832, r=2.0+pow(aSeed.z,1.4)*11.0;
          vec3 p=vec3(sin(a)*r, life*(7.0+aSeed.x*6.0), cos(a)*r*0.75+0.8);
          p.x+=sin(uTime*0.6+aSeed.w*40.0)*0.5; p.z+=cos(uTime*0.5+aSeed.z*30.0)*0.5;
          vec4 mv=modelViewMatrix*vec4(p,1.0);
          vGlow=sin(life*3.14159)*(0.5+0.5*sin(uTime*2.6+aSeed.w*90.0))*step(aSeed.x*0.999,uAmount);
          gl_Position=projectionMatrix*mv;
          gl_PointSize=(1.6+aSeed.z*3.0)*24.0/max(1.0,-mv.z)*step(0.001,vGlow);
        }`,
      fragmentShader: point('(1.4+2.0*a)'),
    }))
    const drifting = new T.Points(motes, this.mote); drifting.frustumCulled = false; drifting.renderOrder = 6; this.root.add(drifting)

    const count = BLACKBLOOM_BURSTS * BLACKBLOOM_BURST_SPORES
    const bursts = new T.BufferGeometry()
    this.sporePosition = new T.BufferAttribute(new Float32Array(count * 3), 3)
    this.sporeSize = new T.BufferAttribute(new Float32Array(count), 1)
    bursts.setAttribute('position', this.sporePosition); bursts.setAttribute('aSize', this.sporeSize)
    this.geometries.push(bursts)
    this.spore = this.shader(new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false,
      uniforms: { uColor: { value: new T.Color() } },
      vertexShader: `attribute float aSize; varying float vGlow;
        void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); vGlow=min(1.0,aSize); gl_Position=projectionMatrix*mv; gl_PointSize=aSize*120.0/max(1.0,-mv.z); }`,
      fragmentShader: point('(1.8+3.0*a)'),
    }))
    const thrown = new T.Points(bursts, this.spore); thrown.name = 'blackbloom-spores'; thrown.frustumCulled = false; thrown.renderOrder = 7; this.root.add(thrown)
  }

  /** Custom shaders must encode their output as the built-in materials do, or the sky renders darker than the fog it meets. */
  private shader(material: Three.ShaderMaterial) {
    material.fragmentShader = material.fragmentShader.replace(/\}\s*$/, '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}')
    this.materials.push(material)
    return material
  }

  private throwSpores(frame: BlackbloomEffectsFrame) {
    for (let b = 0; b < BLACKBLOOM_BURSTS; b++) {
      const burst = frame.bursts[b]
      let from: Three.Vector3 | undefined
      if (burst) {
        from = this.origins.get(burst.seed)
        if (!from) {
          from = burst.source < 0 ? new this.library.THREE.Vector3(0, BLACKBLOOM_HEAD_HEIGHT, 0.3) : frame.origin(burst.source, new this.library.THREE.Vector3())
          this.origins.set(burst.seed, from)
          if (this.origins.size > BLACKBLOOM_BURSTS * 3) this.origins.delete(this.origins.keys().next().value!)
        }
      }
      for (let k = 0; k < BLACKBLOOM_BURST_SPORES; k++) {
        const n = b * BLACKBLOOM_BURST_SPORES + k
        const life = burst ? 0.4 + hollowkingHash(k, burst.seed + 911) * 1.2 : 1
        if (!burst || !from || k >= burst.count || burst.age >= life) { this.sporeSize.setX(n, 0); continue }
        const a = hollowkingHash(k, burst.seed + 912) * Math.PI * 2, spread = hollowkingHash(k, burst.seed + 913)
        const speed = (burst.source < 0 ? 4 : 2.2) * (0.35 + hollowkingHash(k, burst.seed + 914)) * (0.6 + burst.strength * 0.4)
        const travel = speed * (1 - Math.exp(-burst.age * 2.6)) / 1.1
        const up = this.options.rising
        const x = from.x + Math.sin(a) * spread * travel * (up ? 0.7 : 1)
        const z = from.z + (up ? Math.cos(a) * spread * travel * 0.55 : (0.35 + (1 - spread)) * travel)
        const y = Math.max(this.options.ground(x, z) + 0.05, from.y + (up ? (0.45 + (1 - spread)) * travel : Math.cos(a) * spread * travel) - (up ? 0.35 : 0.7) * burst.age * burst.age)
        this.sporePosition.setXYZ(n, x, y, z)
        this.sporeSize.setX(n, (0.6 + hollowkingHash(k, burst.seed + 915)) * hollowkingClamp((1 - burst.age / life) * 1.6))
      }
    }
    this.sporePosition.needsUpdate = true; this.sporeSize.needsUpdate = true
  }

  apply(frame: BlackbloomEffectsFrame) {
    const sky = this.sky.uniforms
    ;(sky.uFog!.value as Three.Color).copy(frame.fog)
    ;(sky.uViolet!.value as Three.Color).copy(frame.violet)
    sky.uGlow!.value = frame.backlight
    sky.uTime!.value = frame.time
    for (const material of this.mist) {
      ;(material.uniforms.uColor!.value as Three.Color).copy(frame.violet).multiplyScalar(1.15)
      material.uniforms.uTime!.value = frame.time
      material.uniforms.uAmount!.value = 0.06 + frame.mist * 0.65
    }
    ;(this.shaft.uniforms.uColor!.value as Three.Color).copy(frame.violet).multiplyScalar(2.4)
    this.shaft.uniforms.uTime!.value = frame.time
    this.shaft.uniforms.uAmount!.value = frame.backlight
    ;(this.mote.uniforms.uColor!.value as Three.Color).copy(frame.venom).lerp(frame.violet, 0.2)
    this.mote.uniforms.uTime!.value = frame.time
    this.mote.uniforms.uAmount!.value = frame.motes
    ;(this.spore.uniforms.uColor!.value as Three.Color).copy(frame.venom)
    this.throwSpores(frame)
  }

  dispose() {
    this.origins.clear()
    this.geometries.forEach(g => g.dispose())
    this.materials.forEach(m => m.dispose())
    this.root.removeFromParent()
  }
}
