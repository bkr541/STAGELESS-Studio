import type * as Three from 'three'
import type { Cinema2ManagedMediaResource } from '../../media/Cinema2MediaSlotRuntime'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { overdriveFullColorGain, type OverdriveLook } from '../overdrive/OverdriveScene'
import { overdriveLightingLevel, overdriveSpeakerMotion, type OverdriveLightZone } from '../overdrive/OverdriveLighting'
import { OverdriveDisplayText } from '../overdrive/OverdriveDisplayText'

type Merge = typeof import('three/examples/jsm/utils/BufferGeometryUtils.js')['mergeGeometries']
const TAU = Math.PI * 2
const vertex = 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'
const screenFragment = `varying vec2 vUv;uniform sampler2D uMedia,uText;uniform vec3 uInk,uWhite;uniform float uPhase,uBass,uMid,uHigh,uEnergy,uGain,uMediaGain,uKind,uMode,uStyle,uActivity,uAspect,uSurfaceAspect,uScale,uAngle,uProgram;
float line(float d,float w){return 1.-smoothstep(w,w+.009,abs(d));}
void main(){vec2 uv=vUv;vec3 base=vec3(.003,.006,.01);vec2 q=uv-.5;float c=cos(uAngle),s=sin(uAngle);q=mat2(c,-s,s,c)*q/max(.1,uScale);float fit=uSurfaceAspect/max(.01,uAspect);if(fit>1.)q.x*=fit;else q.y/=fit;q+=.5;float inside=step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.);vec3 ink=uInk;float a=0.;
if(uMode>2.5){vec4 t=texture2D(uMedia,vec2(q.x,1.-q.y));if(uStyle>1.5){gl_FragColor=vec4(mix(base,t.rgb*uMediaGain,t.a*inside),1.);return;}a=max(t.r,max(t.g,t.b))*t.a*inside;}
else if(uMode>1.5){a=texture2D(uText,q).r*inside;}
else if(uMode>.5||uKind<.5){
 for(int j=0;j<9;j++){float f=float(j);float y=.5+sin(uv.x*7.+uPhase*(.65+f*.035)+f*.18+uProgram)*(.12+uBass*.15)+sin(uv.x*18.-uPhase+f*.12)*(.02+uHigh*.04);a+=line(uv.y-y+(f-4.)*.012,.003)*(.15+f*.07);}
 ink=mix(uWhite,uInk,smoothstep(.15,.85,uv.x));
}else if(uKind<1.5){float col=floor(uv.x*24.);float h=.12+(.4+.4*sin(col*.4+uPhase+uProgram))*(.35+uEnergy*.45)+uBass*.22*(1.-col/24.)+uHigh*.25*col/24.;float bar=step(.2,fract(uv.x*24.))*step(uv.y,min(.94,h))*step(.08,uv.y);a=bar;ink=mix(uWhite,uInk,smoothstep(.25,.7,uv.x));}
else{vec2 p=(uv-.5)*vec2(1.8,1.);float r=length(p);float angle=atan(p.y,p.x);float dash=step(.23,fract(angle/6.2831853*36.));a=line(r-.29,.012)+line(r-.37,.005)*dash+line(r-.22,.004)*step(.4,sin(angle*3.-uPhase-uProgram));a+=line(p.y,.002)*step(.45,abs(p.x))*step(abs(p.x),.78);ink=mix(uInk,uWhite,step(.5,abs(p.x)));}
float grid=(line(fract(uv.x*16.),.006)+line(fract(uv.y*8.),.006))*.025;float scan=uStyle<.5?step(.18,fract(uv.x*160.))*step(.22,fract(uv.y*60.)):uStyle<1.5?.82+.18*sin(uv.y*420.):1.;gl_FragColor=vec4(base+ink*(min(1.,a)*(.28+.72*uActivity)*scan+grid)*uGain,1.);}`

interface Driver { cone: Three.Group; scale: number; sector: number }
interface Head { pivot: Three.Group; beam: Three.Mesh; material: Three.MeshBasicMaterial; lens: Three.MeshStandardMaterial; index: number }
interface Channel { material: Three.MeshStandardMaterial; zone: OverdriveLightZone; sector: number; white: boolean }

/** Authored room content only. Rendering, camera, environment and postprocessing
 * remain owned by the existing Cinema2ThreeSceneBridge and render graph. */
export class RedlineScene {
  private readonly root: Three.Group
  private readonly hero: Three.Group
  private readonly banks: { root: Three.Group; side: number }[] = []
  private readonly rods: { root: Three.Group; sector: number }[] = []
  private readonly drivers: Driver[] = []
  private readonly heads: Head[] = []
  private readonly channels: Channel[] = []
  private readonly screens: Three.ShaderMaterial[] = []
  private readonly haze: { mesh: Three.Mesh; material: Three.MeshBasicMaterial; baseX: number }[] = []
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
    this.root = new T.Group(); this.root.name = 'redline-chamber'; parent.add(this.root)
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
    const glow = (zone: OverdriveLightZone, sector: number, white = false) => { const m = mat(0x080a0e, .2, .35); m.emissive.setHex(white ? 0xe0efff : 0xff2108); this.channels.push({ material: m, zone, sector, white }); return m }
    const bolts = (p: Three.Object3D, w: number, h: number, z: number) => { for (const x of [-w / 2, w / 2]) for (const y of [-h / 2, h / 2]) add(p, new T.CylinderGeometry(.035, .035, .04, 6).rotateX(Math.PI / 2), this.hardware, x, y, z) }
    const driver = (p: Three.Object3D, x: number, y: number, z: number, radius: number, sector: number) => {
      const mount = new T.Group(); mount.position.set(x, y, z); p.add(mount)
      box(mount, radius * 2.45, radius * 2.45, .62, this.carbon, 0, 0, -radius * .45 - .35)
      ring(mount, radius * 1.08, radius * .075, this.metal); ring(mount, radius * 1.13, .022, this.hardware, 0, 0, .03)
      for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; add(mount, new T.CylinderGeometry(.04, .04, .05, 6).rotateX(Math.PI / 2), this.hardware, Math.cos(a) * radius * 1.08, Math.sin(a) * radius * 1.08, .08) }
      const cone = new T.Group(); mount.add(cone)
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
      this.drivers.push({ cone, scale: radius, sector })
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
        uMode: { value: 0 }, uStyle: { value: 1 }, uActivity: { value: .6 }, uAspect: { value: w / h }, uSurfaceAspect: { value: w / h }, uScale: { value: 1 }, uAngle: { value: 0 }, uProgram: { value: 0 },
      } }); this.materials.add(m); this.screens.push(m)
      const mesh = add(frame, new T.PlaneGeometry(w, h), m, 0, 0, .15); mesh.name = `redline-display-${this.screens.length}`
      mesh.onBeforeRender = renderer => { this.renderer = renderer; const props = renderer.properties.get(this.mediaTexture) as { __webglTexture?: WebGLTexture; __version?: number }; if (this.media) { props.__webglTexture = this.media.texture; props.__version = this.mediaTexture.version } else { delete props.__webglTexture; delete props.__version } }
      bolts(frame, w + .12, h + .12, .15)
    }

    // Center stack: hero woofer, ribbon display, lower instrumentation and
    // graduated speaker towers. Fixed architectural focal point in every program.
    this.hero = driver(this.root, 0, 2.8, -5, 2.1, 0); this.hero.name = 'redline-hero-woofer'
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + .65, m = glow('core', k)
      add(this.hero, new T.TorusGeometry(2.45, .06, 6, 24, .42).rotateZ(a), m, 0, 0, .05)
    }
    display(this.root, 0, 6.15, -4.95, 3.8, 1.45, 0)
    display(this.root, 0, -.15, -4.65, 3.7, 1.05, 2)
    for (const side of [-1, 1]) {
      driver(this.root, side * 3.65, 1.45, -4.8, 1.38, side < 0 ? 1 : 2)
      driver(this.root, side * 3.75, 4.25, -4.9, .92, side < 0 ? 3 : 4)
      driver(this.root, side * 2.6, 5.35, -5, .65, side < 0 ? 5 : 6)
      driver(this.root, side * 2.75, 3.95, -4.8, .45, 7)
      driver(this.root, side * 2.8, 2.65, -4.65, .35, 8)
      const brace = new T.Group(); brace.position.set(side * 2.2, -.7, -4.25); brace.rotation.z = -side * .4; this.root.add(brace)
      box(brace, .35, 1.6, .5, this.metal, 0, .8); add(brace, new T.CylinderGeometry(.085, .085, 1.7, 12), this.hardware, 0, 1.2, .3)
      box(this.root, 1, .14, .3, glow('panel', side < 0 ? 0 : 5), side * 1.7, -.68, -3.8)
    }
    // Enclosing side walls. Large front-facing bass drivers are framed by
    // inward-facing screens, smaller drivers, hydraulic braces and vent panels.
    for (const side of [-1, 1]) {
      const bank = new T.Group(); bank.name = 'redline-side-bank'; bank.position.set(side * 6.5, 0, -.6); bank.rotation.y = -side * .42; this.root.add(bank); this.banks.push({ root: bank, side })
      box(bank, 4.7, 9, .8, this.background, 0, 3.4, -1.4)
      driver(bank, side * .45, 2.3, 0, 1.65, side < 0 ? 1 : 6)
      driver(bank, side * .6, 6.7, -.1, 1.22, side < 0 ? 2 : 7)
      driver(bank, -side * 1.35, 1.35, .12, .55, side < 0 ? 3 : 8)
      driver(bank, -side * 1.4, 2.75, .12, .48, side < 0 ? 4 : 9)
      display(bank, -side * 1.05, 5.15, .18, 2.45, 1.18, 0)
      display(bank, -side * 1.35, 3.7, .35, 1.95, 1.05, 1)
      display(bank, -side * 1.35, -.05, .2, 1.8, .85, 2)
      for (let k = 0; k < 5; k++) {
        box(bank, .08, .8, .12, glow('spoke', k + (side < 0 ? 0 : 5)), side * 2.15, -.6 + k * 2, .5)
        grille(bank, .3, .48, side * 2.18, .05 + k * 1.8, .1)
      }
      for (const edge of [-1, 1]) {
        const brace = new T.Group(); brace.position.set(edge * 2.03, 3.1, .25); brace.rotation.z = edge * .14; bank.add(brace)
        add(brace, new T.CylinderGeometry(.13, .13, 5.3, 12), this.hardware)
        for (const y of [-2.4, 2.4]) { box(brace, .6, .7, .5, this.metal, 0, y, .1); ring(brace, .16, .035, glow('cavity', edge < 0 ? 2 : 7), 0, y, .38) }
        const rod = new T.Group(); rod.position.y = .2; brace.add(rod); box(rod, .34, 1.5, .4, this.carbon, 0, .4); this.rods.push({ root: rod, sector: edge < 0 ? 2 : 7 })
      }
    }
    const overhead = driver(this.root, 0, 7.5, -2.8, 1.3, 9); overhead.rotation.x = 1.0

    // Recessed steel walkway. Alternating metal panels, grates, inset light
    // channels and guardrails give physical scale and foreground perspective.
    box(this.root, 23, .35, 27, this.background, 0, -1.2, -1)
    for (let row = 0; row < 11; row++) {
      const z = 9.5 - row * 1.45
      for (let col = -3; col <= 3; col++) {
        const x = col * 1.6
        box(this.root, 1.56, .1, 1.4, this.floor, x, -1, z)
        if (Math.abs(col) === 1 && row % 2 === 0) { const g = new T.Group(); g.position.set(x, -.934, z); g.rotation.x = -Math.PI / 2; this.root.add(g); grille(g, 1.28, 1.1, 0, 0, 0) }
        for (const sign of [-1, 1]) add(this.root, new T.CylinderGeometry(.025, .025, .015, 6), this.carbon, x + sign * .65, -.935, z + .55)
      }
      for (const side of [-1, 1]) box(this.root, .09, .025, 1.18, glow('ring', row % 10), side * 3.1, -.92, z)
    }
    for (const side of [-1, 1]) for (let k = 0; k < 6; k++) {
      const z = 5.5 - k * 1.65, x = side * 5.5
      box(this.root, .6, .65, 1.5, this.carbon, x, -.65, z)
      box(this.root, .08, .12, .9, glow('panel', k), x - side * .32, -.4, z)
      bar(this.root, new T.Vector3(x, -.25, z), new T.Vector3(x, 1.05, z), .045, this.hardware)
      if (k < 5) for (const y of [.45, 1.05]) bar(this.root, new T.Vector3(x, y, z), new T.Vector3(x, y, z - 1.65), .045, this.hardware)
    }
    // Rear wall and ceiling ribs. The room encloses the view without a flat
    // screenshot, mirror plane or independently rendered background.
    box(this.root, 20, 12, .5, this.background, 0, 4.3, -6.4)
    for (let k = -4; k <= 4; k++) {
      box(this.root, .16, 10, .2, this.metal, k * 2, 4, -6.08)
      box(this.root, .2, .24, 15, this.metal, k * 2, 9, .5)
      box(this.root, .1, .05, 1.4, glow('rear', (k + 5) % 10, k % 2 === 0), k * 2, 8.83, 2.3)
    }
    for (let k = 0; k < 6; k++) box(this.root, 19, .18, .18, this.metal, 0, 8.9, -5 + k * 2.5)

    // Overhead circular concert truss, triangulated between its two chords.
    const truss = new T.Group(); truss.position.set(0, 6.9, -3.2); this.root.add(truss)
    for (const y of [-.22, .22]) add(truss, new T.TorusGeometry(5.9, .055, 6, 100).rotateX(Math.PI / 2), this.hardware, 0, y)
    for (let k = 0; k < 40; k++) {
      const a = k / 40 * TAU, b = (k + 1) / 40 * TAU
      bar(truss, new T.Vector3(Math.sin(a) * 5.9, -.22, Math.cos(a) * 5.9), new T.Vector3(Math.sin(b) * 5.9, .22, Math.cos(b) * 5.9), .028, this.hardware)
      bar(truss, new T.Vector3(Math.sin(a) * 5.9, -.22, Math.cos(a) * 5.9), new T.Vector3(Math.sin(a) * 5.9, .22, Math.cos(a) * 5.9), .025, this.hardware)
      if (k % 4 === 0) { const strip = box(truss, .65, .06, .08, glow('ring', k / 4), Math.sin(a) * 5.9, -.28, Math.cos(a) * 5.9); strip.rotation.y = a }
    }
    const hazePixels = new Uint8Array(64 * 64 * 4)
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const r = Math.hypot((x - 31.5) / 32, (y - 31.5) / 32); hazePixels.set([255, 255, 255, Math.round(Math.max(0, 1 - r) * (.55 + .22 * Math.sin(x * .37 + y * .23) + .18 * Math.sin(y * .51 - x * .19)) * 255)], (y * 64 + x) * 4) }
    const hazeMap = new T.DataTexture(hazePixels, 64, 64); hazeMap.needsUpdate = true; this.textures.add(hazeMap)
    for (let k = 0; k < 8; k++) {
      const a = (k + .5) / 8 * TAU, fixture = new T.Group(); fixture.position.set(Math.sin(a) * 5.9, -.45, Math.cos(a) * 5.9); truss.add(fixture)
      box(fixture, .65, .32, .5, this.metal); box(fixture, .3, .04, .05, glow('panel', k), 0, 0, .28)
      for (const side of [-1, 1]) box(fixture, .1, .65, .18, this.hardware, side * .3, -.4)
      const pivot = new T.Group(); pivot.position.y = -.55; fixture.add(pivot)
      add(pivot, new T.CylinderGeometry(.24, .3, .55, 16), this.carbon, 0, -.2)
      const lens = glow('speaker', k, k % 3 === 0); add(pivot, new T.CircleGeometry(.23, 24).rotateX(Math.PI / 2), lens, 0, -.49)
      const bm = new T.MeshBasicMaterial({ color: 0xff310a, transparent: true, opacity: .08, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, toneMapped: false }); this.materials.add(bm)
      const beam = add(pivot, new T.ConeGeometry(1.15, 7, 28, 1, true), bm, 0, -4); beam.castShadow = false; beam.receiveShadow = false
      this.heads.push({ pivot, beam, material: bm, lens, index: k })
    }
    for (let k = 0; k < 7; k++) {
      const hm = new T.MeshBasicMaterial({ map: hazeMap, transparent: true, depthWrite: false, blending: T.AdditiveBlending, color: 0x8a9aac, opacity: .1, toneMapped: false }); this.materials.add(hm)
      const x = (k % 2 ? 1 : -1) * (3.5 + k * .35), mesh = add(this.root, new T.PlaneGeometry(5.5, 2.1), hm, x, -.35 + k * .11, 4 - k * 1.5); mesh.castShadow = false
      this.haze.push({ mesh, material: hm, baseX: x })
    }
    this.key = new T.DirectionalLight(0xe9f0ff, 3); this.key.position.set(-4, 8, 8)
    this.fill = new T.HemisphereLight(0xc6d8ee, 0x1b1110, .35); this.root.add(this.key, this.fill)
    for (const side of [-1, 1]) { const light = new T.PointLight(0xff2308, 25, 15, 2); light.position.set(side * 4, 1.5, 1); this.root.add(light); this.spill.push(light) }

    // Merge static siblings by material, retaining articulated parent transforms.
    // This keeps the hundreds of small bolts, grilles and truss bars economical.
    const groups: Three.Object3D[] = []; this.root.traverse(object => { if (object.isObject3D && !('isMesh' in object)) groups.push(object) })
    for (const group of groups) {
      const buckets = new Map<Three.Material, Three.Mesh[]>()
      for (const child of group.children) { const mesh = child as Three.Mesh; if (mesh.isMesh && !Array.isArray(mesh.material) && !(mesh.material instanceof T.ShaderMaterial) && !mesh.material.transparent) { const list = buckets.get(mesh.material) ?? []; list.push(mesh); buckets.set(mesh.material, list) } }
      for (const [material, meshes] of buckets) if (meshes.length > 1) {
        const copies = meshes.map(mesh => { mesh.updateMatrix(); return mesh.geometry.clone().applyMatrix4(mesh.matrix) })
        const nonindexed = copies.map(g => g.index ? g.toNonIndexed() : g)
        const g = merge(nonindexed); new Set([...copies, ...nonindexed]).forEach(part => part.dispose())
        if (!g) throw new Error('REDLINE static geometry merge failed')
        meshes.forEach(mesh => { group.remove(mesh); this.geometries.delete(mesh.geometry); mesh.geometry.dispose() }); add(group, g, material)
      }
    }
  }

  async loadSpeakers() { /* Procedural diaphragms are ready with the room. */ }

  apply(l: OverdriveLook, media: Readonly<Cinema2ManagedMediaResource> | null, quality: string, _aspect: number) {
    if (this.disposed) return
    const T = this.library.THREE, gain = l.intensity * l.pose[7], motion = l.motion, phase = l.phase
    const color = (m: Three.Color, c: readonly number[]) => m.setRGB(c[0]!, c[1]!, c[2]!)
    for (const [m, c] of [[this.metal, l.colors.metal], [this.hardware, l.colors.titanium], [this.carbon, l.colors.carbon], [this.rubber, l.colors.carbon], [this.background, l.colors.background]] as const) { color(m.color, c); m.color.multiplyScalar(Math.min(1, gain * 1.5)) }
    this.rubber.color.multiplyScalar(.45)
    color(this.floor.color, l.colors.metal); this.floor.color.multiplyScalar(.38 * Math.min(1, gain * 1.5)); this.floor.roughness = Math.max(.12, l.roughness * .65)
    color(this.grille.color, l.colors.titanium); this.grille.color.multiplyScalar(l.detail * .45)
    this.metal.roughness = l.roughness; this.hardware.roughness = Math.max(.12, l.roughness * .7)
    this.hero.scale.setScalar(l.size)
    for (const bank of this.banks) bank.root.position.x = bank.side * (6.5 + l.separation * 1.3 - l.compression * .55 - l.pose[0] * motion * .25)
    for (const rod of this.rods) rod.root.position.y = .2 + l.piston * motion * (Math.sin(phase * 1.3 + rod.sector) * l.pose[1] * .4 + l.bass * .2 + l.kick * .15)
    for (const driver of this.drivers) { const v = overdriveSpeakerMotion(driver.sector, l); driver.cone.position.z = v.axial * driver.scale * 2.5; driver.cone.rotation.set(v.tiltX, v.tiltY, 0); driver.cone.scale.set(v.scale, v.scale, 1 + v.diaphragm * .06) }
    for (const channel of this.channels) { color(channel.material.emissive, channel.white ? l.colors.rim : channel.zone === 'core' ? l.colors.core : l.colors.conduit); channel.material.emissive.lerp(new T.Color(...l.colors.accent.slice(0, 3) as [number, number, number]), Math.min(.25, l.snare * .15 + l.drop * .1)); channel.material.emissiveIntensity = overdriveLightingLevel(channel.zone, channel.sector, l) * 5.5 }
    const program = ['core-lock', 'piston-wave', 'counterforce', 'compression', 'expansion', 'acoustic-array', 'core-fracture', 'energy-relay', 'iris', 'vortex', 'overload', 'blackout'].indexOf(l.pattern)
    for (const head of this.heads) {
      const i = head.index, a = i / 8 * TAU, t = phase * l.rotation * motion
      let pan = Math.sin(t * .55 + a) * .3, tilt = Math.cos(t * .4 + a) * .25
      if (l.pattern === 'counterforce') { pan = (i % 2 ? 1 : -1) * Math.sin(t) * .65; tilt = .35 }
      if (l.pattern === 'compression') { pan = -Math.sin(a) * .45; tilt = -Math.cos(a) * .45 }
      if (l.pattern === 'expansion') { pan = Math.sin(a) * .7; tilt = Math.cos(a) * .6 }
      if (l.pattern === 'core-fracture') { pan = Math.sin(t + i % 3 * TAU / 3) * .65; tilt = Math.cos(t * .7 + i) * .4 }
      if (l.pattern === 'vortex') { pan = Math.sin(t + a) * .65; tilt = Math.cos(t + a) * .65 }
      if (l.pattern === 'overload') { pan = Math.sin(t * 1.8 + a) * .75; tilt = Math.cos(t * 1.3 - a) * .55 }
      head.pivot.rotation.set(tilt * motion, 0, pan * motion)
      const aperture = .35 + l.aperture * .9 + (l.pattern === 'iris' ? (.5 + .5 * Math.sin(t + a)) * .65 * motion : 0)
      head.beam.scale.set(aperture, 1, aperture)
      color(head.material.color, i % 3 === 0 ? l.colors.rim : l.colors.conduit)
      head.material.opacity = quality === 'low' ? 0 : Math.min(.22, overdriveLightingLevel('speaker', i, l) * .22 * l.reactorLighting)
    }
    this.media = media; this.text.update(this.textTexture, l.text, l.textClockSec ?? 0, l.animateText === true)
    this.screens.forEach((screen, i) => {
      const u = screen.uniforms; color(u.uInk!.value, l.colors.core); color(u.uWhite!.value, l.colors.rim)
      u.uPhase!.value = phase * (.7 + l.relay * .6); u.uBass!.value = l.bass; u.uMid!.value = l.mid; u.uHigh!.value = l.high; u.uEnergy!.value = l.energy
      u.uGain!.value = l.brightness * gain * (1.25 + l.beat * .2 + l.energy * .25 + l.vocal * .1)
      u.uMediaGain!.value = overdriveFullColorGain(l); u.uActivity!.value = l.relay; u.uProgram!.value = program * .31 + i * .25
      u.uMode!.value = l.mode === 'text' ? 2 : l.mode === 'waveform' ? 1 : media && (l.mode === 'media' || l.mode === 'pool') ? 3 : 0
      u.uStyle!.value = l.style === 'led' ? 0 : l.style === 'raster' ? 1 : 2; u.uAspect!.value = media ? media.width / Math.max(1, media.height) : l.mode === 'text' ? 4 : 1
      u.uScale!.value = l.mediaScale; u.uAngle!.value = l.mediaRotation * Math.PI / 180
    })
    const reveal = 1 - l.blackoutDepth * .55
    this.key.intensity = 2.8 * l.key * gain * reveal; this.fill.intensity = .45 * gain * reveal
    for (const light of this.spill) { color(light.color, l.colors.conduit); light.intensity = quality === 'low' ? 0 : 30 * l.spill * gain * (.55 + l.bass * .3 + l.kick * .25) }
    for (const [i, h] of this.haze.entries()) { color(h.material.color, l.colors.rim); h.material.opacity = Math.min(.5, gain * l.reactorLighting * (.45 + l.bass * .06 + l.energy * .04)); h.mesh.position.x = h.baseX + Math.sin(phase * .09 + i) * .3 * motion }
    if (!this.fogScene) { let scene: Three.Object3D = this.root; while (scene.parent) scene = scene.parent; const target = scene as Three.Scene; if (target.isScene && !target.fog) { this.fog = new T.Fog(0x10141c, 18, 42); target.fog = this.fog; this.fogScene = target } }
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
