/**
 * The logo's dissolve-to-hologram transition: a wavy dissolve front with a hot edge, a glowing grid wireframe where the surface has gone,
 * and sparks along the boundary. Original STAGELESS shaders; no third-party asset or code.
 */
import type * as T from 'three'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'

export const CINEMA2_HOLOGRAM_TRANSITIONS = [{ value: 'off', label: 'Off' }, { value: '8', label: 'Every 2 Bars' }, { value: '16', label: 'Every 4 Bars' }, { value: '32', label: 'Every 8 Bars' }, { value: 'drop', label: 'Drops Only' }] as const

/** Beats to dissolve, to hold as a hologram and to re-form. */
const OUT = 3, HOLD = 2, BACK = 3
/** Start offset: the hologram peaks while the default four-bar turn faces the viewer. */
const START_BEAT = 12
const smooth = (v: number) => { const t = Math.max(0, Math.min(1, v)); return t * t * (3 - 2 * t) }

/** How much of the logo is dissolved at a beat position, and which way the front travels. */
export function cinema2HologramTransition(beat: number, mode: string, build: number, drop: number, depth: number, safety: number) {
  if (mode === 'off' || safety === 0) return { cover: 0, sweep: 0 }
  const every = Number(mode) || 0
  let cover = 0, cycle = 0
  if (every > 0) {
    const at = beat - START_BEAT, u = ((at % every) + every) % every
    cycle = Math.floor(at / every)
    cover = u < OUT ? smooth(u / OUT) : u < OUT + HOLD ? 1 : 1 - smooth((u - OUT - HOLD) / BACK)
  }
  const hit = smooth(drop)
  cover = Math.max(cover, hit, smooth(build) * .3)
  return { cover: cover * Math.max(0, Math.min(1, depth)) * (safety < 1 ? .5 : 1), sweep: hit > .05 ? 3 : ((cycle % 4) + 4) % 4 }
}

/** Shared by every layer so the surface, outline, wireframe and sparks agree on where the front is. */
export const CINEMA2_HOLOGRAM_FRONT_GLSL = /* glsl */ `
uniform float uCdCover,uCdSweep;
uniform vec3 uCdHalf,uCdRight,uCdCenter;
float cdHash(vec3 p){p=fract(p*.3183099+.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float cdNoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);
 return mix(mix(mix(cdHash(i),cdHash(i+vec3(1,0,0)),f.x),mix(cdHash(i+vec3(0,1,0)),cdHash(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(cdHash(i+vec3(0,0,1)),cdHash(i+vec3(1,0,1)),f.x),mix(cdHash(i+vec3(0,1,1)),cdHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
// Distance from the front: negative where the surface has dissolved.
float cdFront(vec3 w){
 w-=uCdCenter;
 float x=dot(w,uCdRight)/max(uCdHalf.x,.001),y=w.y/max(uCdHalf.y,.001),s;
 if(uCdSweep<.5)s=y*.5+.5;else if(uCdSweep<1.5)s=x*.5+.5;else if(uCdSweep<2.5)s=.5-y*.5;else s=length(vec2(x,y))*.72;
 s=clamp(s,0.0,1.0)*.74+cdNoise(w*3.4)*.19+cdNoise(w*11.0)*.07;
 return s-(uCdCover*1.08-.04);
}
`

const WIRE_VERTEX = /* glsl */ `
uniform float uCdYaw;
uniform vec3 uCdCenter;
varying vec3 vWorld,vHero;
void main(){
 vWorld=(modelMatrix*vec4(position,1.0)).xyz;
 float c=cos(uCdYaw),s=sin(uCdYaw);
 vec3 local=vWorld-uCdCenter;
 vHero=vec3(c*local.x-s*local.z,local.y,s*local.x+c*local.z);
 gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.0);
}`

const WIRE_FRAGMENT = /* glsl */ `
${CINEMA2_HOLOGRAM_FRONT_GLSL}
uniform vec3 uCdColor;
uniform float uCdWire;
varying vec3 vWorld,vHero;
void main(){
 float d=cdFront(vWorld);
 if(d>0.0)discard;
 vec3 face=abs(normalize(cross(dFdx(vHero),dFdy(vHero))));
 vec3 grid=vHero*13.0;
 vec3 line=(1.0-smoothstep(vec3(0.0),fwidth(grid)*1.3,abs(fract(grid-.5)-.5)))*step(face,vec3(.86));
 float lines=max(line.x,max(line.y,line.z));
 float near=exp(d*7.0);
 float alpha=clamp((lines*(.8+.2*near)+.04+near*near*.12)*uCdWire,0.0,1.0);
 gl_FragColor=vec4(uCdColor*(1.8+1.8*near),alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`

const SPARK_VERTEX = /* glsl */ `
${CINEMA2_HOLOGRAM_FRONT_GLSL}
attribute float aSeed;
uniform float uCdTime,uCdDrift,uCdViewport;
varying float vAlpha;
void main(){
 vec3 world=(modelMatrix*vec4(position,1.0)).xyz;
 float d=cdFront(world),gone=max(0.0,-d);
 // Sparks sit on the boundary and drift off the dissolved side.
 vec3 away=vec3(sin(aSeed*91.0),cos(aSeed*47.0)+.7,sin(aSeed*23.0));
 world+=away*gone*uCdDrift;
 vAlpha=(d>0.0?1.0-smoothstep(0.0,.035,d):1.0-smoothstep(0.0,.26,gone))*step(.001,uCdCover);
 vAlpha*=.55+.45*sin(uCdTime*6.28318*(1.0+floor(aSeed*3.0))+aSeed*40.0);
 vec4 mv=viewMatrix*vec4(world,1.0);
 gl_PointSize=vAlpha>0.0?(4.0+14.0*aSeed*aSeed)*uCdViewport/1080.0:0.0;
 gl_Position=projectionMatrix*mv;
}`

const SPARK_FRAGMENT = /* glsl */ `
uniform vec3 uCdColor;
uniform float uCdSparks;
varying float vAlpha;
void main(){
 float r=length(gl_PointCoord*2.0-1.0);
 float alpha=(exp(-r*r*7.0)+.25*exp(-r*r*2.0))*vAlpha*uCdSparks;
 if(r>1.0||alpha<.004)discard;
 gl_FragColor=vec4(mix(uCdColor,vec3(1.0),.55)*3.2,clamp(alpha,0.0,1.0));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`

const SPARKS = { low: 900, medium: 1800, high: 3000 } as const
const random = (i: number) => { let n = Math.imul(i + 7919, 374761393); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296 }
interface Patch { material: T.Material; compile: T.Material['onBeforeCompile'] | null; key: T.Material['customProgramCacheKey'] | null }

export interface Cinema2HologramTransitionFrame {
  readonly cover: number; readonly sweep: number; readonly wire: number; readonly sparks: number; readonly glow: number
  readonly time: number; readonly yaw: number; readonly facing: number; readonly drift: number
}

export class Cinema2HologramTransitionLayer {
  readonly uniforms: Record<string, T.IUniform>
  private readonly wire: T.ShaderMaterial
  private readonly spark: T.ShaderMaterial
  private readonly objects: T.Object3D[] = []
  private readonly sparkClouds: T.Points<T.BufferGeometry>[] = []
  private readonly geometries: T.BufferGeometry[] = []
  private readonly patches: Patch[] = []

  constructor(private readonly lib: Cinema2ThreeLibrary) {
    const THREE = lib.THREE
    this.uniforms = { uCdCenter: { value: new THREE.Vector3() }, uCdHalf: { value: new THREE.Vector3(1, 1, 1) }, uCdRight: { value: new THREE.Vector3(1, 0, 0) }, uCdColor: { value: new THREE.Color() }, uCdViewport: { value: 1080 } }
    for (const key of ['Cover', 'Sweep', 'Wire', 'Sparks', 'Glow', 'Time', 'Yaw', 'Drift']) this.uniforms[`uCd${key}`] = { value: 0 }
    const shared = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.uniforms }
    this.wire = new THREE.ShaderMaterial({ ...shared, side: THREE.DoubleSide, vertexShader: WIRE_VERTEX, fragmentShader: WIRE_FRAGMENT })
    this.spark = new THREE.ShaderMaterial({ ...shared, vertexShader: SPARK_VERTEX, fragmentShader: SPARK_FRAGMENT })
  }

  /** The model's materials are this scene's private clones; the shader hook added here is removed again on detach. */
  attach(model: T.Object3D, sourceMeshes?: readonly T.Mesh[]): void {
    const meshes: (T.Mesh & { isSkinnedMesh?: boolean; isInstancedMesh?: boolean })[] = []
    model.updateWorldMatrix(true, true)
    if (sourceMeshes) meshes.push(...sourceMeshes)
    else model.traverse(object => { const mesh = object as T.Mesh; if (mesh.isMesh && !mesh.userData.cinema2HologramFx) meshes.push(mesh) })
    const seen = new Set<T.Material>()
    for (const mesh of meshes) for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) if (!seen.has(material)) { seen.add(material); this.patch(material) }
    const solid = meshes.filter(mesh => !mesh.isSkinnedMesh && !mesh.isInstancedMesh && mesh.geometry.getAttribute('position'))
    for (const mesh of solid) {
      const hull = new this.lib.THREE.Mesh(mesh.geometry, this.wire)
      this.add(mesh, hull, 'HologramGrid')
    }
    this.addSparks(solid)
  }

  private patch(material: T.Material): void {
    const own = (key: string) => Object.prototype.hasOwnProperty.call(material, key)
    const previous = material.onBeforeCompile, previousKey = material.customProgramCacheKey
    this.patches.push({ material, compile: own('onBeforeCompile') ? previous : null, key: own('customProgramCacheKey') ? previousKey : null })
    material.onBeforeCompile = (shader, renderer) => {
      previous.call(material, shader, renderer)
      Object.assign(shader.uniforms, this.uniforms)
      shader.vertexShader = `varying vec3 vCdWorld;\n${shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvCdWorld=(modelMatrix*vec4(transformed,1.0)).xyz;')}`
      shader.fragmentShader = `varying vec3 vCdWorld;\nuniform vec3 uCdColor;\nuniform float uCdGlow;\n${CINEMA2_HOLOGRAM_FRONT_GLSL}\n${shader.fragmentShader
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat cdDistance=cdFront(vCdWorld);if(cdDistance<0.0)discard;')
        .replace('#include <opaque_fragment>', 'outgoingLight+=uCdColor*(1.0-smoothstep(0.0,.05,cdDistance))*step(.001,uCdCover)*3.2*uCdGlow;\n#include <opaque_fragment>')}`
    }
    material.customProgramCacheKey = () => `${previousKey.call(material)}|hologram-grid-transition`
    material.needsUpdate = true
  }

  /** Area-weighted points over the surface, so sparks cover flat faces that have few vertices. */
  private addSparks(meshes: readonly T.Mesh[]): void {
    const THREE = this.lib.THREE, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), scale = new THREE.Vector3()
    const measured = meshes.map(mesh => {
      const position = mesh.geometry.getAttribute('position'), index = mesh.geometry.getIndex(), count = Math.floor((index ? index.count : position.count) / 3)
      const corner = (target: T.Vector3, i: number) => target.fromBufferAttribute(position, index ? index.getX(i) : i)
      const cumulative = new Float64Array(count)
      let total = 0
      for (let t = 0; t < count; t++) { corner(a, t * 3); corner(b, t * 3 + 1).sub(a); corner(c, t * 3 + 2).sub(a); total += b.cross(c).length() * .5; cumulative[t] = total }
      mesh.getWorldScale(scale)
      return { mesh, corner, cumulative, total, area: total * Math.max(Math.abs(scale.x), Math.abs(scale.y), Math.abs(scale.z)) ** 2 }
    })
    const all = measured.reduce((sum, m) => sum + m.area, 0)
    if (!(all > 0)) return
    let seed = 0
    for (const { mesh, corner, cumulative, total, area } of measured) {
      const count = Math.floor(SPARKS.high * area / all)
      if (!count) continue
      const positions = new Float32Array(count * 3), seeds = new Float32Array(count)
      for (let i = 0; i < count; i++) {
        const target = random(seed++) * total
        let low = 0, high = cumulative.length - 1
        while (low < high) { const middle = (low + high) >> 1; if (cumulative[middle]! < target) low = middle + 1; else high = middle }
        let u = random(seed++), v = random(seed++)
        if (u + v > 1) { u = 1 - u; v = 1 - v }
        corner(a, low * 3); corner(b, low * 3 + 1).sub(a).multiplyScalar(u); corner(c, low * 3 + 2).sub(a).multiplyScalar(v)
        a.add(b).add(c).toArray(positions, i * 3)
        seeds[i] = random(seed++)
      }
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
      geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1))
      this.geometries.push(geometry)
      const points = new THREE.Points(geometry, this.spark)
      this.sparkClouds.push(points)
      this.add(mesh, points, 'HologramEdgeSparks')
    }
  }

  private add(parent: T.Object3D, object: T.Object3D, name: string): void {
    object.name = name; object.userData.cinema2HologramFx = true; object.frustumCulled = false; object.visible = false
    parent.add(object); this.objects.push(object)
  }

  setViewport(size: T.Vector2): void { this.uniforms.uCdViewport!.value = size.y }

  apply(frame: Cinema2HologramTransitionFrame, half: T.Vector3, color: T.Color, quality: 'low' | 'medium' | 'high'): void {
    const u = this.uniforms
    u.uCdCover!.value = frame.cover; u.uCdSweep!.value = frame.sweep; u.uCdWire!.value = frame.wire; u.uCdSparks!.value = frame.sparks; u.uCdGlow!.value = frame.glow
    u.uCdTime!.value = frame.time; u.uCdYaw!.value = frame.yaw; u.uCdDrift!.value = frame.drift
    ;(u.uCdHalf!.value as T.Vector3).copy(half); (u.uCdRight!.value as T.Vector3).set(Math.cos(frame.facing), 0, -Math.sin(frame.facing)); (u.uCdColor!.value as T.Color).copy(color)
    for (const object of this.objects) object.visible = frame.cover > 0 && (object.name === 'HologramGrid' ? frame.wire > 0 : frame.sparks > 0)
    for (const points of this.sparkClouds) points.geometry.setDrawRange(0, Math.ceil(points.geometry.getAttribute('position').count * SPARKS[quality] / SPARKS.high))
  }

  detach(): void {
    for (const object of this.objects) object.removeFromParent()
    for (const geometry of this.geometries) geometry.dispose()
    for (const { material, compile, key } of this.patches) {
      const target = material as Partial<Pick<T.Material, 'onBeforeCompile' | 'customProgramCacheKey'>>
      if (compile) material.onBeforeCompile = compile; else delete target.onBeforeCompile
      if (key) material.customProgramCacheKey = key; else delete target.customProgramCacheKey
      material.needsUpdate = true
    }
    this.objects.length = 0; this.sparkClouds.length = 0; this.geometries.length = 0; this.patches.length = 0
  }

  dispose(): void { this.detach(); this.wire.dispose(); this.spark.dispose() }
  estimateGpuBytes() { return this.geometries.reduce((sum, g) => sum + Object.values(g.attributes).reduce((n, a) => n + a.array.byteLength, 0), 0) }
}
