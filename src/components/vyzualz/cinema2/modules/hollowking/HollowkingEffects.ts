import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { HOLLOWKING_BURSTS, HOLLOWKING_BURST_SECONDS, hollowkingClamp, hollowkingGroundHeight, hollowkingHash } from './HollowkingDomain'
import { hollowkingMerge } from './HollowkingGeometry'
import type { HollowkingImpact } from './HollowkingPerformance'

const EMBERS = 420
const PIECES = 46
const NOISE = `
  float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
  float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<4;i++){ v+=noise(p)*a; p*=2.03; a*=0.5; } return v; }
`

export interface HollowkingEffectsFrame {
  time: number
  mist: number
  moonGlow: number
  shafts: number
  embers: number
  emberRise: number
  impacts: readonly HollowkingImpact[]
  debris: number
  moon: Three.Color
  ember: Three.Color
  forest: Three.Color
  fog: Three.Color
}

/** The air of the clearing: night sky, ground mist, moonlight shafts, embers and what an impact throws up. */
export class HollowkingEffects {
  readonly root: Three.Group
  private readonly geometries: Three.BufferGeometry[] = []
  private readonly materials: Three.Material[] = []
  private readonly sky: Three.ShaderMaterial
  private readonly mist: Three.ShaderMaterial[] = []
  private readonly shaft: Three.ShaderMaterial
  private readonly ember: Three.ShaderMaterial
  private readonly dust: Three.ShaderMaterial[] = []
  private readonly rings: Three.Mesh[] = []
  private readonly pieces: Three.InstancedMesh
  private readonly matrix: Three.Matrix4
  private readonly q: Three.Quaternion
  private readonly euler: Three.Euler
  private readonly position: Three.Vector3
  private readonly scale: Three.Vector3

  constructor(private readonly library: Cinema2ThreeLibrary, parent: Three.Object3D, bark: Three.MeshStandardMaterial) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'hollowking-air'
    parent.add(this.root)
    this.matrix = new T.Matrix4(); this.q = new T.Quaternion(); this.euler = new T.Euler(); this.position = new T.Vector3(); this.scale = new T.Vector3()

    this.sky = this.encoded(new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { uHorizon: { value: new T.Color() }, uMoon: { value: new T.Color() }, uGlow: { value: 1 }, uTime: { value: 0 } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `uniform vec3 uHorizon; uniform vec3 uMoon; uniform float uGlow; uniform float uTime; varying vec3 vDir; ${NOISE}
        void main(){
          vec3 d=normalize(vDir);
          float h=clamp(d.y,0.0,1.0);
          vec3 c=mix(uHorizon, uHorizon*0.32, pow(h,0.7));
          float moon=max(0.0, dot(d, normalize(vec3(0.07,0.17,-1.0))));
          c+=uMoon*uGlow*(pow(moon,1400.0)*1.6 + pow(moon,60.0)*0.16 + pow(moon,9.0)*0.06);
          // The far wall of the wood: two ranks of crowns and boles against the haze.
          float a=atan(d.x,d.z);
          for(int i=0;i<2;i++){
            float k=float(i);
            float ridge=0.07+k*0.07+fbm(vec2(a*(9.0-k*3.0)+k*7.0, 2.0))*0.17;
            float bole=smoothstep(0.62,0.7,noise(vec2(a*(55.0-k*20.0)+k*31.0, d.y*2.0)));
            float mask=max(1.0-smoothstep(ridge-0.03,ridge+0.02,d.y+fbm(d.xy*40.0+k)*0.05), bole*(1.0-smoothstep(ridge+0.05,ridge+0.3,d.y)));
            c=mix(c, uHorizon*(0.42-k*0.16), mask*(0.55+k*0.2)*smoothstep(0.0,0.07,d.y));
          }
          gl_FragColor=vec4(c,1.0);
        }`,
    }))
    const dome = new T.SphereGeometry(110, 48, 24); this.geometries.push(dome)
    const sky = new T.Mesh(dome, this.sky); sky.renderOrder = -10; this.root.add(sky)

    const card = new T.PlaneGeometry(1, 1); this.geometries.push(card)
    const layers: readonly [number, number, number, number, number][] = [
      [0, 1.4, -30, 80, 9], [-6, 1.0, -18, 46, 5], [8, 0.9, -12, 34, 4], [-13, 0.7, -3, 18, 2.6], [13, 0.7, -2, 18, 2.6], [0, 0.55, -5, 28, 2.4], [-7, 0.35, 7, 13, 1.3], [8, 0.35, 9, 13, 1.3],
    ]
    layers.forEach(([x, y, z, width, height], i) => {
      const material = this.encoded(new T.ShaderMaterial({
        transparent: true, depthWrite: false, side: T.DoubleSide, fog: false,
        uniforms: { uColor: { value: new T.Color() }, uTime: { value: 0 }, uAmount: { value: 0.3 }, uSeed: { value: i * 7.3 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: `uniform vec3 uColor; uniform float uTime; uniform float uAmount; uniform float uSeed; varying vec2 vUv; ${NOISE}
          void main(){
            float n=fbm(vec2(vUv.x*5.0+uTime*0.05+uSeed, vUv.y*2.2-uTime*0.02));
            float edge=smoothstep(0.0,0.25,vUv.x)*smoothstep(1.0,0.75,vUv.x)*smoothstep(0.0,0.3,vUv.y)*smoothstep(1.0,0.35,vUv.y);
            gl_FragColor=vec4(uColor, smoothstep(0.32,0.8,n)*edge*uAmount);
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
          float along=smoothstep(0.0,0.45,vUv.y)*smoothstep(1.0,0.6,vUv.y);
          float dust=0.55+0.9*noise(vec2(vUv.x*7.0, vUv.y*2.0-uTime*0.12));
          gl_FragColor=vec4(uColor, across*along*dust*uAmount*0.17);
        }`,
    }))
    const shafts: Three.BufferGeometry[] = []
    ;[[-13, -10, 1.8, 0.42], [-8, -13, 1.1, 0.3], [-3, -11, 0.7, 0.2], [5, -12, 1.3, -0.24], [10, -9, 2, -0.38], [15, -14, 1.4, -0.46]].forEach(([x, z, width, tilt]) => {
      const plane = new T.PlaneGeometry(width!, 26)
      plane.rotateZ(tilt!); plane.translate(x!, 10.5, z!)
      shafts.push(plane)
    })
    const beams = hollowkingMerge(T, shafts); this.geometries.push(beams)
    const beam = new T.Mesh(beams, this.shaft); beam.renderOrder = 5; this.root.add(beam)

    const seeds = new Float32Array(EMBERS * 4)
    for (let i = 0; i < EMBERS * 4; i++) seeds[i] = hollowkingHash(i, 401)
    const embers = new T.BufferGeometry()
    embers.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(EMBERS * 3), 3))
    embers.setAttribute('aSeed', new T.Float32BufferAttribute(seeds, 4))
    this.geometries.push(embers)
    this.ember = this.shader(new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false,
      uniforms: { uColor: { value: new T.Color() }, uRise: { value: 0 }, uAmount: { value: 0.5 }, uTime: { value: 0 } },
      vertexShader: `attribute vec4 aSeed; uniform float uRise; uniform float uTime; uniform float uAmount; varying float vGlow;
        void main(){
          float life=fract(aSeed.w + uRise*(0.04+aSeed.x*0.07));
          float a=aSeed.y*6.2832, r=1.4+pow(aSeed.z,1.6)*9.0;
          vec3 p=vec3(sin(a)*r, life*(5.0+aSeed.x*7.0), cos(a)*r*0.8+0.8);
          p.x+=sin(uTime*0.9+aSeed.w*40.0)*0.35; p.z+=cos(uTime*0.7+aSeed.z*30.0)*0.35;
          vec4 mv=modelViewMatrix*vec4(p,1.0);
          vGlow=sin(life*3.14159)*(0.55+0.45*sin(uTime*7.0+aSeed.w*90.0))*step(aSeed.x*0.999,uAmount);
          gl_Position=projectionMatrix*mv;
          gl_PointSize=(2.0+aSeed.z*3.5)*22.0/max(1.0,-mv.z)*step(0.001,vGlow);
        }`,
      fragmentShader: 'uniform vec3 uColor; varying float vGlow; void main(){ float d=length(gl_PointCoord-0.5)*2.0; float a=max(0.0,1.0-d); gl_FragColor=vec4(uColor*(1.6+2.4*a), a*a*vGlow); }',
    }))
    const motes = new T.Points(embers, this.ember); motes.frustumCulled = false; motes.renderOrder = 6; this.root.add(motes)

    // Splinters of bark and clods thrown by a strike, from one fixed pool.
    const sliver = new T.ConeGeometry(0.09, 0.42, 4); this.geometries.push(sliver)
    sliver.setAttribute('color', new T.Float32BufferAttribute(new Array(sliver.getAttribute('position').count * 3).fill(1), 3))
    this.pieces = new T.InstancedMesh(sliver, bark, HOLLOWKING_BURSTS * PIECES)
    this.pieces.castShadow = true; this.pieces.frustumCulled = false
    this.root.add(this.pieces)

    const ring = new T.RingGeometry(0.55, 1, 56, 3); ring.rotateX(-Math.PI / 2); this.geometries.push(ring)
    for (let i = 0; i < HOLLOWKING_BURSTS; i++) {
      const material = this.shader(new T.ShaderMaterial({
        transparent: true, depthWrite: false, side: T.DoubleSide, fog: false,
        uniforms: { uColor: { value: new T.Color() }, uAlpha: { value: 0 }, uSeed: { value: i * 3.1 } },
        vertexShader: 'varying vec3 vPos; void main(){ vPos=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: `uniform vec3 uColor; uniform float uAlpha; uniform float uSeed; varying vec3 vPos; ${NOISE}
          void main(){
            float r=length(vPos.xz);
            float band=smoothstep(0.55,0.85,r)*smoothstep(1.0,0.86,r);
            gl_FragColor=vec4(uColor, band*smoothstep(0.25,0.75,fbm(vPos.xz*5.0+uSeed))*uAlpha);
          }`,
      }))
      this.dust.push(material)
      const mesh = new T.Mesh(ring, material); mesh.visible = false; mesh.renderOrder = 3
      this.rings.push(mesh); this.root.add(mesh)
    }
    this.throwPieces([], 0)
  }

  private shader<M extends Three.Material>(material: M): M { this.materials.push(material); return material }

  /** Sky and mist must encode their output as the built-in materials do, or they render darker than the fog they meet. */
  private encoded(material: Three.ShaderMaterial) {
    material.fragmentShader = material.fragmentShader.replace(/\}\s*$/, '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}')
    return this.shader(material)
  }

  private throwPieces(impacts: readonly HollowkingImpact[], amount: number) {
    for (let b = 0; b < HOLLOWKING_BURSTS; b++) {
      const hit = impacts[b]
      for (let i = 0; i < PIECES; i++) {
        const n = b * PIECES + i, live = !!hit && hit.age < HOLLOWKING_BURST_SECONDS && i < PIECES * hollowkingClamp(amount * hit.strength * 1.2)
        if (!live) { this.scale.setScalar(0); this.matrix.compose(this.position.set(0, -5, 0), this.q.identity(), this.scale); this.pieces.setMatrixAt(n, this.matrix); continue }
        const a = hollowkingHash(n, 411) * Math.PI * 2, speed = (1 + hollowkingHash(n, 412) * 4.5) * (0.5 + hit.strength * 0.5), up = 2 + hollowkingHash(n, 413) * 6 * hit.strength
        const t = hit.age, x = hit.x + Math.sin(a) * speed * t, z = hit.z + Math.cos(a) * speed * t
        const y = Math.max(hollowkingGroundHeight(x, z) + 0.05, hollowkingGroundHeight(hit.x, hit.z) + up * t - 7 * t * t)
        this.euler.set(t * (3 + hollowkingHash(n, 414) * 9), a, t * (2 + hollowkingHash(n, 415) * 7))
        this.scale.setScalar((0.35 + hollowkingHash(n, 416) * 1.2) * (1 - hollowkingClamp((t - 1.1) / 0.5)))
        this.matrix.compose(this.position.set(x, y, z), this.q.setFromEuler(this.euler), this.scale)
        this.pieces.setMatrixAt(n, this.matrix)
      }
    }
    this.pieces.instanceMatrix.needsUpdate = true
  }

  apply(frame: HollowkingEffectsFrame) {
    const sky = this.sky.uniforms
    ;(sky.uHorizon!.value as Three.Color).copy(frame.fog)
    ;(sky.uMoon!.value as Three.Color).copy(frame.moon)
    sky.uGlow!.value = frame.moonGlow
    for (const material of this.mist) {
      ;(material.uniforms.uColor!.value as Three.Color).copy(frame.fog).multiplyScalar(1.6)
      material.uniforms.uTime!.value = frame.time
      material.uniforms.uAmount!.value = 0.08 + frame.mist * 0.75
    }
    ;(this.shaft.uniforms.uColor!.value as Three.Color).copy(frame.moon)
    this.shaft.uniforms.uTime!.value = frame.time
    this.shaft.uniforms.uAmount!.value = frame.shafts
    ;(this.ember.uniforms.uColor!.value as Three.Color).copy(frame.ember)
    this.ember.uniforms.uTime!.value = frame.time
    this.ember.uniforms.uRise!.value = frame.emberRise
    this.ember.uniforms.uAmount!.value = frame.embers
    this.throwPieces(frame.impacts, frame.debris)
    this.rings.forEach((ring, i) => {
      const hit = frame.impacts[i]
      ring.visible = !!hit && hit.age < 1
      if (!hit || !ring.visible) return
      ring.position.set(hit.x, hollowkingGroundHeight(hit.x, hit.z) + 0.12, hit.z)
      ring.scale.setScalar(0.6 + hit.age * (4.5 + hit.strength * 4))
      ;(this.dust[i]!.uniforms.uColor!.value as Three.Color).copy(frame.ember).lerp(frame.moon, 0.7).multiplyScalar(0.55)
      this.dust[i]!.uniforms.uAlpha!.value = (1 - hit.age) ** 2 * hit.strength * 0.8 * hollowkingClamp(frame.debris * 1.4)
    })
  }

  dispose() {
    this.pieces.dispose()
    this.geometries.forEach(g => g.dispose())
    this.materials.forEach(m => m.dispose())
    this.root.removeFromParent()
  }
}
