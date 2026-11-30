import type * as Three from 'three'
import type { Cinema2ManagedMediaResource } from '../../media/Cinema2MediaSlotRuntime'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { loudmouthProgram, type LoudmouthLook } from './LoudmouthPerformance'
import { LOUDMOUTH_RIM_SEGMENTS, loudmouthRimLevel } from './LoudmouthRimLighting'
import { OverdriveDisplayText } from '../overdrive/OverdriveDisplayText'

type Merge = typeof import('three/examples/jsm/utils/BufferGeometryUtils.js')['mergeGeometries']
const TAU = Math.PI * 2
const vertex = 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'
const screenFragment = `varying vec2 vUv;uniform sampler2D uMedia,uText;uniform vec3 uInk,uWhite;uniform vec2 uOffset;uniform float uPhase,uBass,uMid,uHigh,uEnergy,uGain,uMediaGain,uMode,uStyle,uActivity,uAspect,uSurfaceAspect,uScale,uAngle,uProgram,uReflection,uIsReflection;
void main(){vec2 uv=vUv;vec3 base=vec3(.002,.003,.006);vec2 q=uv-.5;float c=cos(uAngle),s=sin(uAngle);q=mat2(c,-s,s,c)*q/max(.1,uScale);float fit=uSurfaceAspect/max(.01,uAspect);if(fit>1.)q.x*=fit;else q.y/=fit;q+=.5;float inside=step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.);vec3 rgb=base;float a=0.;
if(uMode>2.5){vec4 t=texture2D(uMedia,vec2(q.x,1.-q.y));rgb=uStyle>1.5?mix(base,t.rgb*uMediaGain,t.a*inside):base+uInk*max(t.r,max(t.g,t.b))*t.a*inside*uGain;}
else if(uMode>1.5){a=texture2D(uText,q).r*inside;rgb=base+uInk*a*uGain;}
else if(uMode>.5){float y=.5+sin(uv.x*14.+uPhase)*(.1+uBass*.17)+sin(uv.x*28.-uPhase*.7)*.04;a=1.-smoothstep(.007,.025,abs(uv.y-y));rgb=base+uInk*a*uGain;}
else{
 vec2 p=(uv-.5)*vec2(uSurfaceAspect,1.)+uOffset;p.x+=uProgram*.18;
 for(int k=0;k<4;k++){float f=float(k);p+=vec2(sin(p.y*(2.1+f*.7)+uPhase*.22+f*1.6),cos(p.x*(1.8+f*.6)-uPhase*.18+f*.9))*(.22/(1.+f*.4));}
 float vein=sin(p.x*5.5+p.y*3.2+sin(p.y*4.4-uPhase*.2)*1.7+uPhase*.16);
 float fine=.5+.5*sin((p.x*5.5+p.y*3.2+sin(p.y*4.4-uPhase*.2)*1.7)*23.+uPhase*.3);float threads=pow(fine,10.)*.24;float white=clamp(smoothstep(.25,.8,vein)*(.76+.24*fine)+threads,0.,1.);
 vec3 dark=mix(base,uWhite*.12,smoothstep(-.8,.8,vein));rgb=mix(dark,uInk,white)*uGain*(.18+.82*uActivity);
}
if(uStyle<.5)rgb*=.3+.7*step(.18,fract(uv.x*160.))*step(.2,fract(uv.y*80.));else if(uStyle<1.5)rgb*=.88+.12*sin(uv.y*420.);
float alpha=mix(1.,uReflection*pow(max(0.,1.-uv.y),1.5),uIsReflection);gl_FragColor=vec4(rgb,alpha);}`;

const rimFragment = `varying vec2 vUv;uniform sampler2D uSegments;uniform vec3 uColor;uniform float uGain;
void main(){float sector=floor(fract(vUv.x)*64.);float cell=fract(vUv.x*64.);float seam=smoothstep(.025,.08,cell)*(1.-smoothstep(.92,.975,cell));float level=texture2D(uSegments,vec2((sector+.5)/64.,.5)).r;float lens=.7+.3*sin(vUv.y*3.14159265);gl_FragColor=vec4(vec3(.006,.008,.012)+uColor*level*uGain*seam*lens,1.);}`

interface Driver { cone: Three.Group; mount: Three.Group; base: Three.Vector3; scale: number; sector: number }
interface Arm { upper: Three.Group; lower: Three.Group; side: number; index: number }
interface Panel { frame: Three.Group; base: Three.Vector3; index: number; side: number }
interface Channel { material: Three.MeshStandardMaterial; zone: string; sector: number; white: boolean }

/** Authored room content only. Rendering, camera, environment and postprocessing
 * remain owned by the existing Cinema2ThreeSceneBridge and render graph. */
export class LoudmouthScene {
  private readonly root: Three.Group
  private readonly hero: Three.Group
  private readonly rimData = new Uint8Array(LOUDMOUTH_RIM_SEGMENTS * 4)
  private readonly rimTexture: Three.DataTexture
  private readonly rimMaterial: Three.ShaderMaterial
  private readonly panels: Panel[] = []
  private readonly arms: Arm[] = []
  private readonly reflections: Three.ShaderMaterial[] = []
  private readonly drivers: Driver[] = []
  private readonly channels: Channel[] = []
  private readonly screens: Three.ShaderMaterial[] = []
  private readonly materials = new Set<Three.Material>()
  private readonly geometries = new Set<Three.BufferGeometry>()
  private readonly textures = new Set<Three.Texture>()
  private readonly metal: Three.MeshStandardMaterial
  private readonly hardware: Three.MeshStandardMaterial
  private readonly carbon: Three.MeshStandardMaterial
  private readonly rubber: Three.MeshStandardMaterial
  private readonly background: Three.MeshStandardMaterial
  private readonly floor: Three.MeshStandardMaterial
  private readonly grille: Three.MeshStandardMaterial
  private readonly key: Three.DirectionalLight
  private readonly fill: Three.HemisphereLight
  private readonly spill: Three.PointLight[] = []
  private readonly mediaTexture: Three.Texture
  private readonly textTexture: Three.DataTexture
  private readonly text = new OverdriveDisplayText('left')
  private renderer: Three.WebGLRenderer | null = null
  private media: Readonly<Cinema2ManagedMediaResource> | null = null
  private disposed = false
  private fogScene: Three.Scene | null = null
  private fog: Three.Fog | null = null
  get speakersReady() { return !this.disposed }

  constructor(private readonly library: Cinema2ThreeLibrary, merge: Merge, parent: Three.Object3D) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'loudmouth-chamber'; parent.add(this.root)
    const mat = (color: number, metalness = .75, roughness = .4) => { const m = new T.MeshStandardMaterial({ color, metalness, roughness }); this.materials.add(m); return m }
    this.metal = mat(0x30343b, .55); this.hardware = mat(0x8896a3, .9, .26); this.carbon = mat(0x171b22, .3, .55)
    this.rubber = mat(0x15171b, .05, .78); this.background = mat(0x10141c, .15, .75); this.grille = mat(0x323b44, .65, .65); this.floor = mat(0x10151b, .8, .25)
    const own = <G extends Three.BufferGeometry>(g: G) => { this.geometries.add(g); return g }
    const add = (p: Three.Object3D, g: Three.BufferGeometry, m: Three.Material, x = 0, y = 0, z = 0) => { const mesh = new T.Mesh(own(g), m); mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; p.add(mesh); return mesh }
    const cabinet = (w: number, h: number, d: number) => {
      if (Math.min(w, h, d) < .2) return new T.BoxGeometry(w, h, d)
      const b = Math.min(.055, Math.min(w, h, d) * .12), shape = new T.Shape(), hw = w / 2 - b, hh = h / 2 - b
      shape.moveTo(-hw, -hh); shape.lineTo(hw, -hh); shape.lineTo(hw, hh); shape.lineTo(-hw, hh); shape.closePath()
      return new T.ExtrudeGeometry(shape, { depth: d - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, -d / 2 + b)
    }
    const box = (p: Three.Object3D, w: number, h: number, d: number, m: Three.Material, x = 0, y = 0, z = 0) => add(p, cabinet(w, h, d), m, x, y, z)
    const ring = (p: Three.Object3D, r: number, t: number, m: Three.Material, x = 0, y = 0, z = 0) => add(p, new T.TorusGeometry(r, t, 8, 64), m, x, y, z)
    const bar = (p: Three.Object3D, a: Three.Vector3, b: Three.Vector3, radius: number, m: Three.Material) => { const mesh = add(p, new T.CylinderGeometry(radius, radius, a.distanceTo(b), 8), m); mesh.position.copy(a).add(b).multiplyScalar(.5); mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize()); return mesh }
    const glow = (zone: string, sector: number, white = false) => { const m = mat(0x080a0e, .2, .35); m.emissive.setHex(white ? 0xe0efff : 0xff2108); this.channels.push({ material: m, zone, sector, white }); return m }
    const bolts = (p: Three.Object3D, w: number, h: number, z: number) => { for (const x of [-w / 2, w / 2]) for (const y of [-h / 2, h / 2]) add(p, new T.CylinderGeometry(.035, .035, .04, 6).rotateX(Math.PI / 2), this.hardware, x, y, z) }
    const driver = (p: Three.Object3D, x: number, y: number, z: number, radius: number, sector: number) => {
      const mount = new T.Group(); mount.position.set(x, y, z); p.add(mount)
      if (sector !== 0) box(mount, radius * 2.45, radius * 2.45, .62, this.carbon, 0, 0, -radius * .45 - .35)
      if (sector !== 0) { ring(mount, radius * 1.08, radius * .075, this.metal); ring(mount, radius * 1.13, .022, this.hardware, 0, 0, .03) }
      for (let k = 0; k < (sector === 0 ? 0 : 12); k++) { const a = k / 12 * TAU; add(mount, new T.CylinderGeometry(.04, .04, .05, 6).rotateX(Math.PI / 2), this.hardware, Math.cos(a) * radius * 1.08, Math.sin(a) * radius * 1.08, .08) }
      const cone = new T.Group(); cone.name = 'loudmouth-diaphragm'; mount.add(cone)
      // A real recessed diaphragm: concentric corrugations remain readable
      // under grazing light, with a domed dust cap and rolled rubber surround.
      const profile: Three.Vector2[] = []
      for (let j = 0; j <= 100; j++) {
        const r = .23 + j / 100 * .71
        const depth = -.19 * (1 - (r - .23) / .71) + Math.sin(j / 100 * Math.PI * 32) * .005
        profile.push(new T.Vector2(r * radius, depth * radius))
      }
      add(cone, new T.LatheGeometry(profile.reverse(), 72).rotateX(Math.PI / 2), this.rubber)
      const cap = add(cone, new T.SphereGeometry(radius * .245, 40, 24), this.rubber, 0, 0, -radius * .17); cap.scale.z = .55
      ring(cone, radius * .96, radius * .045, this.rubber, 0, 0, -.005)
      this.drivers.push({ cone, mount, base: mount.position.clone(), scale: radius, sector })
      return mount
    }
    const grille = (p: Three.Object3D, w: number, h: number, x: number, y: number, z: number) => {
      box(p, w, h, .04, this.rubber, x, y, z)
      for (let i = 0; i < Math.ceil(w / .13); i++) box(p, .018, h, .025, this.grille, x - w / 2 + .06 + i * .13, y, z + .03)
      for (let i = 0; i < Math.ceil(h / .16); i++) box(p, w, .018, .025, this.grille, x, y - h / 2 + .06 + i * .16, z + .03)
    }
    this.mediaTexture = new T.Texture(); this.textTexture = new T.DataTexture(new Uint8Array(512 * 128 * 4), 512, 128); this.textTexture.needsUpdate = true
    this.textures.add(this.mediaTexture); this.textures.add(this.textTexture)
    const display = (p: Three.Object3D, x: number, y: number, z: number, w: number, h: number, kind: number) => {
      const frame = new T.Group(); frame.position.set(x, y, z); p.add(frame)
      box(frame, w + .22, h + .22, .22, this.metal); box(frame, w + .045, h + .045, .03, this.hardware, 0, 0, .125)
      const m = new T.ShaderMaterial({ vertexShader: vertex, fragmentShader: screenFragment, toneMapped: false, uniforms: {
        uMedia: { value: this.mediaTexture }, uText: { value: this.textTexture }, uInk: { value: new T.Color() }, uWhite: { value: new T.Color() },
        uPhase: { value: 0 }, uBass: { value: 0 }, uMid: { value: 0 }, uHigh: { value: 0 }, uEnergy: { value: 0 }, uGain: { value: 1 }, uMediaGain: { value: 1 }, uKind: { value: kind },
        uMode: { value: 0 }, uStyle: { value: 1 }, uActivity: { value: .6 }, uAspect: { value: w / h }, uSurfaceAspect: { value: w / h }, uScale: { value: 1 }, uAngle: { value: 0 }, uProgram: { value: 0 }, uReflection: { value: 0 }, uIsReflection: { value: 0 }, uOffset: { value: new T.Vector2(x * .13, y * .11) },
      } }); this.materials.add(m); this.screens.push(m)
      const mesh = add(frame, new T.PlaneGeometry(w, h), m, 0, 0, .15); mesh.name = `loudmouth-display-${this.screens.length}`
      mesh.onBeforeRender = renderer => { this.renderer = renderer; const props = renderer.properties.get(this.mediaTexture) as { __webglTexture?: WebGLTexture; __version?: number }; if (this.media) { props.__webglTexture = this.media.texture; props.__version = this.mediaTexture.version } else { delete props.__webglTexture; delete props.__version } }
      bolts(frame, w + .12, h + .12, .15)
      this.panels.push({ frame, base: frame.position.clone(), index: this.panels.length, side: Math.sign(x) })
      // A restrained world-space reflected surface, sharing the screen shader.
      // This is an authored floor highlight, not another scene renderer.
      if (Math.abs(x) < 5) {
        const reflection = m.clone(); reflection.uniforms = { ...m.uniforms, uReflection: { value: .1 }, uIsReflection: { value: 1 } }; reflection.transparent = true; reflection.depthWrite = false; this.materials.add(reflection); this.reflections.push(reflection)
        const patch = add(this.root, new T.PlaneGeometry(w * .85, h * 2.4), reflection, x, -.925, 1.5 + this.reflections.length * .35); patch.rotation.x = -Math.PI / 2; patch.castShadow = false; patch.receiveShadow = false; patch.onBeforeRender = mesh.onBeforeRender
      }
      return frame
    }

    // A frontal, tiered speaker wall brought forward from the chamber family.
    this.hero = driver(this.root, 0, 2.8, -3.8, 1.9, 0); this.hero.name = 'loudmouth-hero-woofer'
    for (const side of [-1, 1]) {
      driver(this.root, side * 4.35, 5.15, -3.9, 1.18, side < 0 ? 1 : 2)
      driver(this.root, side * 4.35, .45, -3.9, 1.18, side < 0 ? 3 : 4)
      driver(this.root, side * 6.1, 2.8, -3.4, .69, side < 0 ? 5 : 6)
      for (const [row, y] of [5.9, 4.6, 1.25, -.12].entries()) driver(this.root, side * 2.68, y, -3.6, row === 3 ? .62 : row === 1 ? .4 : .48, 7 + row * 2 + (side > 0 ? 1 : 0))
    }
    display(this.root, 0, 6.55, -3.75, 3.85, 1.9, 0)
    display(this.root, 0, -.18, -3.45, 3.7, 1.30, 0)
    for (const side of [-1, 1]) {
      display(this.root, side * 3.75, 2.8, -3.35, 1.95, 1.5, 0)
      for (const y of [5.65, 2.8, -.05]) {
        const screen = display(this.root, side * 7.45, y, -2.45, 1.7, 1.9, 0); screen.rotation.y = -side * .4
        box(screen, 1.9, 2.1, .65, this.carbon, 0, 0, -.35)
        box(screen, .065, 1.95, .09, glow('screen-edge', this.panels.length), -side * .91, 0, .18)
      }
      for (const y of [1.1, 4.5]) box(this.root, .08, .95, .1, glow('inner-column', side < 0 ? 2 : 9), side * 2.2, y, -3.2)
    }
    // Circular machined cassette replaces the square face, diagonal braces
    // and corner blocks. The luminous rim sits proud of the dark housing.
    const housing = new T.Shape(); housing.absarc(0, 0, 2.32, 0, TAU, false)
    const opening = new T.Path(); opening.absarc(0, 0, 1.94, 0, TAU, true); housing.holes.push(opening)
    add(this.hero, new T.ExtrudeGeometry(housing, { depth: .28, bevelEnabled: true, bevelThickness: .025, bevelSize: .025, bevelSegments: 1, curveSegments: 96 }), this.carbon, 0, 0, -.34)
    ring(this.hero, 2.08, .15, this.metal, 0, 0, -.04)
    ring(this.hero, 2.30, .028, this.hardware, 0, 0, .01)
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * TAU, clamp = new T.Group(); clamp.position.set(Math.cos(a) * 2.28, Math.sin(a) * 2.28, .035); clamp.rotation.z = a; this.hero.add(clamp)
      box(clamp, .22, .14, .16, this.metal)
      add(clamp, new T.CylinderGeometry(.035, .035, .035, 6).rotateX(Math.PI / 2), this.hardware, 0, 0, .1)
    }
    this.rimTexture = new T.DataTexture(this.rimData, LOUDMOUTH_RIM_SEGMENTS, 1); this.rimTexture.needsUpdate = true; this.textures.add(this.rimTexture)
    this.rimMaterial = new T.ShaderMaterial({ vertexShader: vertex, fragmentShader: rimFragment, toneMapped: false, uniforms: { uSegments: { value: this.rimTexture }, uColor: { value: new T.Color() }, uGain: { value: 0 } } }); this.materials.add(this.rimMaterial)
    const rim = add(this.hero, new T.TorusGeometry(2.08, .075, 10, 256), this.rimMaterial, 0, 0, .16); rim.name = 'loudmouth-hero-led-rim'; rim.castShadow = false

    // Open steel scaffold: three depth planes, perforated uprights, diagonal
    // bracing, suspension bars and inset strips. The dark room stays visible.
    box(this.root, 21, 11, .35, this.background, 0, 4, -6.1)
    for (const z of [-5.7, -2, .4]) {
      for (const side of [-1, 1]) {
        const x = side * 9.1
        box(this.root, .24, 10, .3, this.metal, x, 4, z)
        for (let j = 0; j < 12; j++) add(this.root, new T.CylinderGeometry(.04, .04, .04, 6).rotateX(Math.PI / 2), this.hardware, x, -.5 + j * .8, z + .17)
        for (const y of [0, 3, 6, 9]) {
          bar(this.root, new T.Vector3(x, y, z), new T.Vector3(x - side * .55, y + 1.2, z), .055, this.hardware)
          box(this.root, 1.0, .17, .22, this.carbon, x - side * .1, y, z)
        }
      }
      for (const y of [8.3, 9]) box(this.root, 17.5, .2, .25, this.metal, 0, y, z)
    }
    for (const x of [-6.0, -3.3, 0, 3.3, 6.0]) {
      box(this.root, .17, .22, 11, this.metal, x, 8.5, -1)
      box(this.root, 1.4, .05, .26, glow('ceiling', Math.round(x + 6)), x, 8.3, -2.2)
      for (const y of [1, 4, 7]) grille(this.root, .65, 1.1, x === 0 ? 8.0 : x, y, -5.75)
    }
    for (const side of [-1, 1]) for (const y of [.9, 4.6]) box(this.root, .11, 2.1, .13, glow('upright', side < 0 ? 1 : 8), side * 8.6, y, -2.0)

    // Four articulated robot arms. Upper joints carry rectangular wash panels;
    // lower joints support the outer display wings. All pivots are physical.
    for (const side of [-1, 1]) for (const tier of [0, 1]) {
      const base = new T.Group(); base.position.set(side * 8.4, tier ? 3.9 : 7.6, tier ? -3.3 : -1.6); this.root.add(base)
      box(base, .65, .8, .7, this.metal); const upper = new T.Group(); base.add(upper)
      const length = tier ? 1.3 : 2.1, lower = new T.Group(); lower.position.x = -side * length; upper.add(lower)
      for (const [parent, len] of [[upper, length], [lower, length * .8]] as const) {
        for (const z of [-.2, .2]) bar(parent, new T.Vector3(), new T.Vector3(-side * len, 0, z), .12, this.metal)
        add(parent, new T.CylinderGeometry(.27, .27, .55, 24).rotateX(Math.PI / 2), this.hardware)
        ring(parent, .18, .025, this.carbon, 0, 0, .3)
        for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; add(parent, new T.CylinderGeometry(.025, .025, .03, 6).rotateX(Math.PI / 2), this.carbon, Math.sin(a) * .19, Math.cos(a) * .19, .3) }
      }
      const lamp = new T.Group(); lamp.position.set(-side * length * .8, -.1, 0); lower.add(lamp)
      box(lamp, tier ? .75 : 1.65, .27, .8, this.metal)
      for (let k = 0; k < (tier ? 3 : 8); k++) box(lamp, .27, .04, .28, glow('wash', this.arms.length, true), (k % 4 - 1.5) * .35, -.165, k < 4 ? -.2 : .2)
      this.arms.push({ upper, lower, side, index: this.arms.length })
    }
    // Dark polished steel tiles and low rectangular footlights, without a long
    // approach walkway. Reflected screen surfaces supply restrained highlights.
    box(this.root, 22, .2, 20, this.background, 0, -1.17, 0)
    for (let row = 0; row < 10; row++) for (let col = -5; col <= 5; col++) {
      const x = col * 1.7, z = 7.6 - row * 1.4
      box(this.root, 1.66, .1, 1.36, this.floor, x, -1, z)
      if (row % 3 === 0 && col % 2 === 0) for (const sign of [-1, 1]) add(this.root, new T.CylinderGeometry(.025, .025, .014, 6), this.carbon, x + sign * .7, -.942, z + .55)
    }
    for (let k = -4; k <= 4; k++) {
      box(this.root, 1.1, .14, .48, this.carbon, k * 1.9, -.82, -2.6)
      box(this.root, .85, .035, .3, glow('floor', k + 4), k * 1.9, -.73, -2.55)
    }
    this.key = new T.DirectionalLight(0xe9f0ff, 2.5); this.key.position.set(-4, 8, 8)
    this.fill = new T.HemisphereLight(0xbdc9df, 0x080b12, .28); this.root.add(this.key, this.fill)
    for (const side of [-1, 1]) { const light = new T.PointLight(0xe1eaff, 12, 13, 2); light.position.set(side * 5, 4, -.5); this.root.add(light); this.spill.push(light) }
    // Batch static siblings by material while preserving independent screen,
    // cabinet and robot joint transforms for the native choreography.
    const groups: Three.Object3D[] = []; this.root.traverse(o => { if (!('isMesh' in o)) groups.push(o) })
    for (const group of groups) {
      const buckets = new Map<Three.Material, Three.Mesh[]>()
      for (const child of group.children) { const mesh = child as Three.Mesh; if (mesh.isMesh && !Array.isArray(mesh.material) && !mesh.material.transparent && !(mesh.material instanceof T.ShaderMaterial)) { const list = buckets.get(mesh.material) ?? []; list.push(mesh); buckets.set(mesh.material, list) } }
      for (const [m, meshes] of buckets) if (meshes.length > 1) {
        const copies = meshes.map(mesh => { mesh.updateMatrix(); return mesh.geometry.clone().applyMatrix4(mesh.matrix) }), raw = copies.map(g => g.index ? g.toNonIndexed() : g)
        const geometry = merge(raw); new Set([...copies, ...raw]).forEach(g => g.dispose()); if (!geometry) throw new Error('LOUDMOUTH geometry merge failed')
        meshes.forEach(mesh => { group.remove(mesh); this.geometries.delete(mesh.geometry); mesh.geometry.dispose() }); add(group, geometry, m)
      }
    }
  }
  async loadSpeakers() { /* Procedural speaker geometry is ready immediately. */ }
  apply(l: LoudmouthLook, media: Readonly<Cinema2ManagedMediaResource> | null, quality: string, _aspect: number) {
    if (this.disposed) return
    const T = this.library.THREE, m = l.motion, phase = l.phase * (.25 + l.rotation), calm = l.pattern === 'negative-space' ? .45 : 1, gain = l.intensity * calm
    const color = (out: Three.Color, c: readonly number[]) => out.setRGB(c[0]!, c[1]!, c[2]!)
    for (const [material, c] of [[this.metal, l.colors.metal], [this.hardware, l.colors.titanium], [this.carbon, l.colors.carbon], [this.rubber, l.colors.carbon], [this.background, l.colors.background]] as const) { color(material.color, c); material.color.multiplyScalar(Math.min(1, gain * 1.5)) }
    this.background.envMapIntensity = 0; this.rubber.color.multiplyScalar(.5); color(this.floor.color, l.colors.metal); this.floor.color.multiplyScalar(.22 * gain)
    this.metal.roughness = l.roughness; this.hardware.roughness = Math.max(.12, l.roughness * .7); this.floor.roughness = Math.max(.12, l.roughness * .6)
    color(this.grille.color, l.colors.titanium); this.grille.color.multiplyScalar(.35 * l.detail)
    this.hero.scale.setScalar(l.size)
    for (const d of this.drivers) {
      const p = loudmouthProgram(l.pattern, d.sector, phase), side = Math.sign(d.base.x)
      d.mount.position.set(d.base.x + side * (l.separation * .65 + p.spread * m - l.compression * .25), d.base.y + p.lift * m, d.base.z + p.depth * m * .7)
      const audio = Math.min(1.5, l.bass * .8 + l.kick * .9 + l.drop * .35), vibration = Math.sin(l.phase * TAU * 2.1 + d.sector * .7)
      const excursion = l.speaker * m * audio * (.35 + .65 * p.light)
      d.cone.position.z = excursion * (.045 * l.kick + .035 * vibration) * d.scale; d.cone.scale.set(1 + excursion * .009 * vibration, 1 + excursion * .009 * vibration, 1 + excursion * .07 * vibration)
    }
    for (const panel of this.panels) {
      const p = loudmouthProgram(l.pattern, panel.index, phase), side = panel.side
      panel.frame.position.set(panel.base.x + side * (l.separation * .55 + p.spread * m), panel.base.y + p.lift * m, panel.base.z + p.depth * m * .35)
      panel.frame.rotation.set(p.fold * .13 * m, (Math.abs(panel.base.x) > 6 ? -side * .4 : 0) + p.fold * l.aperture * m, p.fold * .04 * m)
    }
    for (const arm of this.arms) {
      const p = loudmouthProgram(l.pattern, arm.index, phase)
      arm.upper.rotation.z = arm.side * .42 + p.fold * m * l.piston * 1.2
      arm.lower.rotation.z = -arm.side * .82 + (p.depth + Math.sin(phase * .6 + arm.index) * .15) * m * l.piston
      arm.lower.rotation.y = p.fold * .3 * m
    }
    const impact = new T.Color(); color(impact, l.colors.accent)
    for (const channel of this.channels) {
      const p = loudmouthProgram(l.pattern, channel.sector, phase), stage = channel.zone === 'wash' || channel.zone === 'ceiling'
      color(channel.material.emissive, stage ? l.colors.rim : l.colors.conduit); channel.material.emissive.lerp(impact, Math.min(.35, l.snare * .2 + l.drop * .15))
      const music = l.bass * .25 + l.kick * .35 + l.high * .18 + l.snare * .25 + l.mid * .1
      channel.material.emissiveIntensity = gain * (stage ? l.reactorLighting : l.radialLighting) * (.2 + p.light * (1.5 + music)) * (1 - l.blackoutDepth * (1 - p.light) * .65) * 3.5
    }
    for (let i = 0; i < LOUDMOUTH_RIM_SEGMENTS; i++) {
      const level = loudmouthRimLevel(l.pattern, i, phase, l)
      this.rimData.set([Math.round(level * 255), 0, 0, 255], i * 4)
    }
    this.rimTexture.needsUpdate = true
    color(this.rimMaterial.uniforms.uColor!.value, l.colors.conduit)
    this.rimMaterial.uniforms.uColor!.value.lerp(impact, Math.min(.35, l.snare * .2 + l.drop * .15))
    this.rimMaterial.uniforms.uGain!.value = 4.5 * l.intensity * l.radialLighting * (1 - l.blackoutDepth * .25)
    this.media = media; this.text.update(this.textTexture, l.text, l.textClockSec ?? 0, l.animateText === true)
    this.screens.forEach((screen, i) => {
      const u = screen.uniforms, p = loudmouthProgram(l.pattern, i, phase); color(u.uInk!.value, l.colors.core); color(u.uWhite!.value, l.colors.rim)
      u.uPhase!.value = l.phase * l.relay; u.uProgram!.value = p.flow * l.relay; u.uBass!.value = l.bass; u.uMid!.value = l.mid; u.uHigh!.value = l.high; u.uEnergy!.value = l.energy
      u.uGain!.value = l.brightness * gain * (1.15 + l.energy * .2 + l.beat * .12 - l.vocal * .08) * (l.pattern === 'negative-space' ? .2 + p.light : 1)
      u.uMediaGain!.value = l.brightness; u.uActivity!.value = l.relay; u.uMode!.value = l.mode === 'text' ? 2 : l.mode === 'waveform' ? 1 : media && (l.mode === 'media' || l.mode === 'pool') ? 3 : 0
      u.uStyle!.value = l.style === 'led' ? 0 : l.style === 'raster' ? 1 : 2; u.uAspect!.value = media ? media.width / Math.max(1, media.height) : l.mode === 'text' ? 4 : u.uSurfaceAspect!.value
      u.uScale!.value = l.mediaScale; u.uAngle!.value = l.mediaRotation * Math.PI / 180
    })
    for (const reflection of this.reflections) reflection.uniforms.uReflection!.value = Math.max(0, l.reflection * .24 * gain)
    const reveal = 1 - l.blackoutDepth * .5
    this.key.intensity = 2.6 * l.key * gain * reveal; this.fill.intensity = .25 * gain * reveal
    for (const light of this.spill) { color(light.color, l.colors.rim); light.intensity = quality === 'low' ? 0 : 15 * l.spill * gain * (1 + l.high * .2 + l.snare * .25) }
    if (!this.fogScene) { let scene: Three.Object3D = this.root; while (scene.parent) scene = scene.parent; const target = scene as Three.Scene; if (target.isScene && !target.fog) { this.fog = new T.Fog(0x080b12, 25, 55); target.fog = this.fog; this.fogScene = target } }
    if (this.fog) color(this.fog.color, l.colors.background)
  }
  dispose() {
    if (this.disposed) return
    this.disposed = true
    if (this.fogScene?.fog === this.fog) this.fogScene.fog = null
    this.renderer?.properties.remove(this.mediaTexture)
    this.textures.forEach(t => t.dispose()); this.geometries.forEach(g => g.dispose()); this.materials.forEach(m => m.dispose()); this.root.removeFromParent()
  }
}
