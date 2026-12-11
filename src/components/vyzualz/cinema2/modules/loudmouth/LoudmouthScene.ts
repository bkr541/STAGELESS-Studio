import type * as Three from 'three'
import type { Cinema2ManagedMediaResource } from '../../media/Cinema2MediaSlotRuntime'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { loudmouthProgram, type LoudmouthLook } from './LoudmouthPerformance'
import { LOUDMOUTH_RIM_SEGMENTS, loudmouthRimLevel } from './LoudmouthRimLighting'
import { OverdriveDisplayText } from '../overdrive/OverdriveDisplayText'

type ReflectorClass = typeof import('three/examples/jsm/objects/Reflector.js')['Reflector']
type FloorReflector = InstanceType<ReflectorClass>
type Merge = typeof import('three/examples/jsm/utils/BufferGeometryUtils.js')['mergeGeometries']
const TAU = Math.PI * 2
const vertex = 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'
const screenFragment = `varying vec2 vUv;uniform sampler2D uMedia,uText;uniform vec3 uInk,uWhite;uniform vec2 uOffset;uniform float uPhase,uBass,uMid,uHigh,uEnergy,uGain,uMediaGain,uMode,uStyle,uActivity,uAspect,uSurfaceAspect,uScale,uAngle,uProgram;
float hash21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise21(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),mix(hash21(i+vec2(0.,1.)),hash21(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int k=0;k<4;k++){v+=a*noise21(p);p=mat2(.8,-.6,.6,.8)*p*2.03+vec2(13.1,7.7);a*=.5;}return v;}
void main(){vec2 uv=vUv;vec3 base=vec3(.002,.003,.006);vec2 q=uv-.5;float c=cos(uAngle),s=sin(uAngle);q=mat2(c,-s,s,c)*q/max(.1,uScale);float fit=uSurfaceAspect/max(.01,uAspect);if(fit>1.)q.x*=fit;else q.y/=fit;q+=.5;float inside=step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.);vec3 rgb=base;float a=0.;
if(uMode>2.5){vec4 t=texture2D(uMedia,vec2(q.x,1.-q.y));rgb=uStyle>1.5?mix(base,t.rgb*uMediaGain,t.a*inside):base+uInk*max(t.r,max(t.g,t.b))*t.a*inside*uGain;}
else if(uMode>1.5){a=texture2D(uText,q).r*inside;rgb=base+uInk*a*uGain;}
else if(uMode>.5){float y=.5+sin(uv.x*14.+uPhase)*(.1+uBass*.17)+sin(uv.x*28.-uPhase*.7)*.04;a=1.-smoothstep(.007,.025,abs(uv.y-y));rgb=base+uInk*a*uGain;}
else{
 vec2 p=(uv-.5)*vec2(uSurfaceAspect,1.)+uOffset;
 float t=uPhase*.12; p+=vec2(uProgram*.10,t*.15);
 vec2 warp=vec2(fbm(p*1.7+vec2(t*.25,3.)),fbm(p*1.7+vec2(8.,-t*.21)))-.5;
 p+=warp*1.65;
 float field=p.x*2.2+p.y*1.8+1.25*sin(p.y*2.7+p.x*.65+t)+.75*fbm(p*3.+t*.12);
 float wave=.5+.5*sin(field*2.4);
 float ribbon=smoothstep(.70,.94,wave);
 float shoulder=smoothstep(.42,.88,wave)*(1.-ribbon);
 float edge=(wave-.63)*19.; float thin=exp(-edge*edge)*.36;
 float sheen=clamp(.3+.7*fbm(p*4.+vec2(t*.18,0.)),0.,1.);
 vec3 dark=mix(base,uWhite*vec3(.075,.10,.18),smoothstep(.12,.72,wave));
 vec3 alloy=mix(dark,uWhite*vec3(.36,.47,.72),shoulder*sheen+thin);
 rgb=mix(alloy,uInk,ribbon)*uGain*(.18+.82*uActivity);
}
if(uStyle<.5)rgb*=.3+.7*step(.18,fract(uv.x*160.))*step(.2,fract(uv.y*80.));else if(uStyle<1.5)rgb*=.88+.12*sin(uv.y*420.);
gl_FragColor=vec4(rgb,1.);}`;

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
  private reflector: FloorReflector | null = null
  private reflectionSupported = true
  private reflectionActive = false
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
  private readonly diaphragm: Three.MeshStandardMaterial
  private readonly dustCap: Three.MeshStandardMaterial
  private readonly background: Three.MeshStandardMaterial
  private readonly floor: Three.MeshStandardMaterial
  private readonly grille: Three.MeshStandardMaterial
  private readonly key: Three.DirectionalLight
  private readonly fill: Three.HemisphereLight
  private readonly spill: Three.PointLight[] = []
  private readonly footSpill: Three.PointLight[] = []
  private readonly supportLinks: { link: Three.Mesh; wrist: Three.Group; panel: Three.Group }[] = []
  private readonly mediaTexture: Three.Texture
  private readonly textTexture: Three.DataTexture
  private readonly text = new OverdriveDisplayText('left')
  private renderer: Three.WebGLRenderer | null = null
  private media: Readonly<Cinema2ManagedMediaResource> | null = null
  private disposed = false
  private fogScene: Three.Scene | null = null
  private fog: Three.Fog | null = null
  get speakersReady() { return !this.disposed }

  constructor(private readonly library: Cinema2ThreeLibrary, merge: Merge, parent: Three.Object3D, Reflector?: ReflectorClass) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'loudmouth-chamber'; parent.add(this.root)
    const mat = (color: number, metalness = .75, roughness = .4) => { const m = new T.MeshStandardMaterial({ color, metalness, roughness }); this.materials.add(m); return m }
    this.metal = mat(0x30343b, .55); this.hardware = mat(0x8896a3, .9, .26); this.carbon = mat(0x171b22, .3, .55)
    this.rubber = mat(0x0b0d10, .02, .74); this.diaphragm = mat(0x252a31, .18, .48); this.dustCap = mat(0x11151b, .12, .27); this.background = mat(0x10141c, .15, .75); this.grille = mat(0x323b44, .65, .65); this.floor = mat(0x10151b, .45, .22)
    this.background.name = 'loudmouth-room-surface'; this.floor.name = 'loudmouth-floor-tile'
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
    const beam = (p: Three.Object3D, a: Three.Vector3, b: Three.Vector3, w: number, d: number, m: Three.Material) => {
      const mesh = box(p, w, a.distanceTo(b), d, m); mesh.position.copy(a).add(b).multiplyScalar(.5); mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize()); return mesh
    }
    const glow = (zone: string, sector: number, white = false) => { const m = mat(0x080a0e, .2, .35); m.emissive.setHex(white ? 0xe0efff : 0xff2108); this.channels.push({ material: m, zone, sector, white }); return m }
    const bolts = (p: Three.Object3D, w: number, h: number, z: number) => { for (const x of [-w / 2, w / 2]) for (const y of [-h / 2, h / 2]) add(p, new T.CylinderGeometry(.035, .035, .04, 6).rotateX(Math.PI / 2), this.hardware, x, y, z) }
    const driver = (p: Three.Object3D, x: number, y: number, z: number, radius: number, sector: number) => {
      const mount = new T.Group(); mount.position.set(x, y, z); p.add(mount)
      if (sector !== 0) {
        const width = radius * 2.42, depth = Math.max(.52, radius * .85)
        // Recessed cabinet, dark machined face and separate gasket/fasteners.
        box(mount, width, width, depth, this.carbon, 0, 0, -radius * .34 - depth / 2)
        const plate = new T.Shape(), hw = width / 2, cut = radius * .16
        plate.moveTo(-hw+cut,-hw); plate.lineTo(hw-cut,-hw); plate.lineTo(hw,-hw+cut); plate.lineTo(hw,hw-cut); plate.lineTo(hw-cut,hw); plate.lineTo(-hw+cut,hw); plate.lineTo(-hw,hw-cut); plate.lineTo(-hw,-hw+cut); plate.closePath()
        const hole = new T.Path(); hole.absarc(0, 0, radius * 1.015, 0, TAU, true); plate.holes.push(hole)
        add(mount, new T.ExtrudeGeometry(plate, { depth: .12, bevelEnabled: true, bevelThickness: .018, bevelSize: .018, bevelSegments: 1, curveSegments: 64 }), this.metal, 0, 0, -.15)
        ring(mount, radius * 1.045, radius * .035, this.carbon, 0, 0, -.01)
        ring(mount, radius * 1.105, radius * .014, this.hardware, 0, 0, -.015)
        bolts(mount, width * .83, width * .83, -.015)
        for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; add(mount, new T.CylinderGeometry(radius * .025, radius * .025, .035, 6).rotateX(Math.PI / 2), this.carbon, Math.cos(a) * radius * 1.075, Math.sin(a) * radius * 1.075, .018) }
      }
      const cone = new T.Group(); cone.name = 'loudmouth-diaphragm'; mount.add(cone)
      // Correct lathe orientation: local +Y maps to +Z. Outer surround stays
      // mounted; only diaphragm and dust cap receive speaker excursion.
      const profile: Three.Vector2[] = []
      for (let j = 0; j <= 100; j++) {
        const u = j / 100, r = .23 + u * .70
        const depth = -.30 * (1 - Math.pow(u, 1.35)) + Math.sin(u * Math.PI * 48) * .0015
        profile.push(new T.Vector2(r * radius, depth * radius))
      }
      add(cone, new T.LatheGeometry(profile.reverse(), 96).rotateX(Math.PI / 2), this.diaphragm)
      const cap = add(cone, new T.SphereGeometry(radius * .29, 48, 32), this.dustCap, 0, 0, -radius * .235); cap.scale.z = .92
      ring(mount, radius * .965, radius * .065, this.rubber, 0, 0, -.025)
      this.drivers.push({ cone, mount, base: mount.position.clone(), scale: radius, sector })
      return mount
    }
    const grille = (p: Three.Object3D, w: number, h: number, x: number, y: number, z: number) => {
      for (let i = 0; i < Math.ceil(w / .13); i++) box(p, .018, h, .025, this.grille, x - w / 2 + .06 + i * .13, y, z + .03)
      for (let i = 0; i < Math.ceil(h / .16); i++) box(p, w, .018, .025, this.grille, x, y - h / 2 + .06 + i * .16, z + .03)
    }
    this.mediaTexture = new T.Texture(); this.textTexture = new T.DataTexture(new Uint8Array(512 * 128 * 4), 512, 128); this.textTexture.needsUpdate = true
    this.textures.add(this.mediaTexture); this.textures.add(this.textTexture)
    const display = (p: Three.Object3D, x: number, y: number, z: number, w: number, h: number, kind: number) => {
      const frame = new T.Group(); frame.position.set(x, y, z); p.add(frame)
      const outer = Math.abs(x) > 6, depth = outer ? 1.15 : .38
      box(frame, w + .22, h + .22, depth, this.carbon, 0, 0, .095 - depth / 2)
      for (const sign of [-1, 1]) {
        box(frame, w + .22, .10, .12, this.metal, 0, sign * (h / 2 + .055), .12)
        box(frame, .10, h, .12, this.metal, sign * (w / 2 + .055), 0, .12)
        box(frame, w + .025, .022, .025, this.hardware, 0, sign * (h / 2 + .012), .159)
        box(frame, .022, h, .025, this.hardware, sign * (w / 2 + .012), 0, .159)
      }
      const m = new T.ShaderMaterial({ vertexShader: vertex, fragmentShader: screenFragment, toneMapped: false, uniforms: {
        uMedia: { value: this.mediaTexture }, uText: { value: this.textTexture }, uInk: { value: new T.Color() }, uWhite: { value: new T.Color() },
        uPhase: { value: 0 }, uBass: { value: 0 }, uMid: { value: 0 }, uHigh: { value: 0 }, uEnergy: { value: 0 }, uGain: { value: 1 }, uMediaGain: { value: 1 }, uKind: { value: kind },
        uMode: { value: 0 }, uStyle: { value: 1 }, uActivity: { value: .6 }, uAspect: { value: w / h }, uSurfaceAspect: { value: w / h }, uScale: { value: 1 }, uAngle: { value: 0 }, uProgram: { value: 0 }, uOffset: { value: new T.Vector2(x * .13, y * .11) },
      } }); this.materials.add(m); this.screens.push(m)
      const mesh = add(frame, new T.PlaneGeometry(w, h), m, 0, 0, .15); mesh.name = `loudmouth-display-${this.screens.length}`
      mesh.onBeforeRender = renderer => { this.renderer = renderer; const props = renderer.properties.get(this.mediaTexture) as { __webglTexture?: WebGLTexture; __version?: number }; if (this.media) { props.__webglTexture = this.media.texture; props.__version = this.mediaTexture.version } else { delete props.__webglTexture; delete props.__version } }
      bolts(frame, w + .12, h + .12, .15)
      this.panels.push({ frame, base: frame.position.clone(), index: this.panels.length, side: Math.sign(x) })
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
        const screen = display(this.root, side * 7.45, y, -2.45, 1.7, 1.9, 0); screen.rotation.y = side * .17
        box(screen, .10, 2.02, .13, this.metal, -side * .96, 0, .12)
        box(screen, .065, 1.88, .045, glow('screen-edge', this.panels.length), -side * .96, 0, .205)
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
    // A recessed, jointed architectural shell gives the open rack a readable
    // depth plane. It is room geometry, not an image or the canvas clear color.
    const room = new T.Group(); room.name = 'loudmouth-rear-room'; this.root.add(room)
    box(room, 25, 14, .25, this.background, 0, 5, -12)
    for (const x of [-10.5, -7, -3.5, 0, 3.5, 7, 10.5]) {
      box(room, .065, 11.5, .12, this.carbon, x, 4.75, -11.8)
      box(room, .16, 11.5, .18, this.metal, x + .14, 4.75, -11.7)
    }
    for (const y of [-.65, 3.1, 6.9, 10.4]) box(room, 24, .10, .13, this.metal, 0, y, -11.7)
    box(room, 24, .32, .45, this.background, 0, -.7, -11.55)
    for (const side of [-1, 1]) box(room, .22, 12, 8, this.background, side * 11.7, 4.8, -8)
    for (const z of [-8.6, -5.5]) {
      for (const x of [-8.8, -5.7, -2.1, 2.1, 5.7, 8.8]) {
        box(this.root, .24, 9.7, .34, this.metal, x, 3.9, z)
        for (const y of [-.65, 2.2, 5.2, 8.25]) {
          box(this.root, .49, .48, .09, this.carbon, x, y, z + .21)
          for (const dx of [-.16,.16]) add(this.root,new T.CylinderGeometry(.038,.038,.04,6).rotateX(Math.PI/2),this.hardware,x+dx,y,z+.27)
        }
      }
      for (const y of [-.65, 2.0, 4.95, 8.3]) box(this.root, 18, .24, .3, this.metal, 0, y, z)
      for (const x of [-8.8,-5.7,2.1,5.7]) for (const y of [-.6,2.2,5.1]) {
        beam(this.root,new T.Vector3(x,y,z),new T.Vector3(x+3.0,y+2.7,z),.17,.20,this.metal)
        beam(this.root,new T.Vector3(x+3.0,y,z-.12),new T.Vector3(x,y+2.7,z-.12),.13,.16,this.carbon)
      }
    }
    // Visible load feet and open rack brackets beneath both speaker banks.
    for (const side of [-1,1]) {
      const x=side*4.35
      box(this.root,2.65,.18,.9,this.metal,x,-.78,-4.3)
      for (const dx of [-1.05,1.05]) {
        box(this.root,.34,.65,.65,this.metal,x+dx,-.50,-4.3)
        beam(this.root,new T.Vector3(x+dx,-.73,-3.8),new T.Vector3(x,-.2,-3.8),.14,.2,this.hardware)
      }
      grille(this.root,.95,2.7,side*8.7,1.05,-3.5)
    }
    for (const z of [-5.7, -2, .4]) {
      for (const side of [-1, 1]) {
        const x = side * 9.1
        box(this.root, .32, 10, .43, this.metal, x, 4, z)
        for (let j = 0; j < 12; j++) add(this.root, new T.CylinderGeometry(.04, .04, .04, 6).rotateX(Math.PI / 2), this.hardware, x, -.5 + j * .8, z + .17)
        for (const y of [0, 3, 6, 9]) {
          beam(this.root, new T.Vector3(x, y, z), new T.Vector3(x - side * .75, y + 1.2, z), .17, .23, this.metal)
          box(this.root, 1.0, .17, .22, this.carbon, x - side * .1, y, z)
        }
      }
      for (const y of [8.3, 9]) box(this.root, 17.5, .2, .25, this.metal, 0, y, z)
    }
    for (const x of [-6.0, -3.3, 0, 3.3, 6.0]) {
      box(this.root, .25, .38, 11, this.metal, x, 8.5, -1)
      box(this.root, 1.5, .18, .46, this.carbon, x, 8.26, -2.2)
      box(this.root, 1.35, .055, .32, glow('ceiling', Math.round(x + 6), true), x, 8.14, -2.2)
      for (const y of [1, 4, 7]) grille(this.root, .65, 1.1, x === 0 ? 8.0 : x, y, -5.75)
    }
    for (const side of [-1, 1]) for (const y of [.9, 4.6]) {
      box(this.root, .31, 2.36, .28, this.metal, side * 8.6, y, -2.08)
      box(this.root, .14, 2.1, .13, glow('upright', side < 0 ? 1 : 8), side * 8.6, y, -1.86)
    }

    // Four articulated robot arms. Upper joints carry rectangular wash panels;
    // lower joints support the outer display wings. All pivots are physical.
    for (const side of [-1, 1]) for (const tier of [0, 1]) {
      const base = new T.Group(); base.position.set(side * (tier ? 8.9 : 8.6), tier ? 3.75 : 7.7, tier ? -3.25 : -1.6); this.root.add(base)
      box(base, .65, .8, .7, this.metal); const upper = new T.Group(); base.add(upper)
      const length = tier ? .86 : 2.1, lower = new T.Group(); lower.position.x = -side * length; upper.add(lower)
      for (const [parent, len] of [[upper, length], [lower, length * .8]] as const) {
        for (const z of [-.20, .20]) {
          const shape = new T.Shape(), x = -side * len
          shape.moveTo(0,-.25); shape.lineTo(x,-.18); shape.lineTo(x,.18); shape.lineTo(0,.25); shape.closePath()
          add(parent,new T.ExtrudeGeometry(shape,{depth:.16,bevelEnabled:true,bevelThickness:.025,bevelSize:.025,bevelSegments:1,curveSegments:1}),this.metal,0,0,z-.08)
        }
        box(parent,len*.84,.27,.27,this.carbon,-side*len*.5,0,0)
        add(parent, new T.CylinderGeometry(.33, .33, .67, 40).rotateX(Math.PI / 2), this.metal)
        add(parent, new T.CylinderGeometry(.25, .25, .075, 32).rotateX(Math.PI / 2), this.hardware,0,0,.36)
        ring(parent, .19, .025, this.carbon, 0, 0, .41)
        for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; add(parent, new T.CylinderGeometry(.025, .025, .03, 6).rotateX(Math.PI / 2), this.carbon, Math.sin(a) * .28, Math.cos(a) * .28, .35) }
      }
      const lamp = new T.Group(); lamp.position.set(-side * length * .8, -.1, 0); lower.add(lamp)
      if (tier) {
        box(lamp,.40,.45,.42,this.metal)
        const panel=this.panels.find(p=>p.side===side && Math.abs(p.base.x)>6 && p.base.y===2.8)!.frame
        const support=new T.Group(); support.name='loudmouth-screen-support'; this.root.add(support)
        const link=box(support,.24,1,.26,this.metal); this.supportLinks.push({link,wrist:lamp,panel})
        box(panel,.36,.54,.23,this.metal,side*.45,0,-1.10)
      } else {
        box(lamp, 1.85, .34, .93, this.metal)
        for (let k = 0; k < 8; k++) box(lamp, .34, .045, .34, glow('wash', this.arms.length, true), (k % 4 - 1.5) * .42, -.20, k < 4 ? -.22 : .22)
      }
      this.arms.push({ upper, lower, side, index: this.arms.length })
    }
    // Polished steel tile fallback and low rectangular footlights. The optional
    // planar surface is installed after batching so its render callback survives.
    box(this.root, 22, .2, 20, this.background, 0, -1.17, 0)
    for (let row = 0; row < 10; row++) for (let col = -5; col <= 5; col++) {
      const x = col * 1.7, z = 7.6 - row * 1.4
      box(this.root, 1.66, .1, 1.36, this.floor, x, -1, z)
      if (row % 3 === 0 && col % 2 === 0) for (const sign of [-1, 1]) add(this.root, new T.CylinderGeometry(.025, .025, .014, 6), this.carbon, x + sign * .7, -.942, z + .55)
    }
    for (let k = -4; k <= 4; k++) {
      box(this.root, 1.1, .14, .48, this.carbon, k * 1.9, -.82, -2.6)
      box(this.root, .85, .035, .3, glow('floor', k + 4, true), k * 1.9, -.73, -2.55)
    }
    this.key = new T.DirectionalLight(0xe9f0ff, 2.5); this.key.position.set(-3, 4, 8)
    this.fill = new T.HemisphereLight(0xbdc9df, 0x080b12, .12); this.root.add(this.key, this.fill)
    for (const side of [-1, 1]) { const light = new T.PointLight(0xe1eaff, 12, 13, 2); light.position.set(side * 5, 5.8, -1.1); this.root.add(light); this.spill.push(light) }
    for (const x of [-5.7,0,5.7]) { const light = new T.PointLight(0xdceaff, 0, 5, 2); light.position.set(x,-.55,-2.35); this.root.add(light); this.footSpill.push(light) }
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
    if (Reflector) {
      // Same shared Three renderer/context; one bounded offscreen pass, no second
      // renderer. The same shader retains its lit base when capture is disabled;
      // opaque tiles underneath also support construction without a Reflector.
      const geometry = own(new T.PlaneGeometry(18.7, 14))
      const reflector = new Reflector(geometry, { textureWidth: 1, textureHeight: 1, clipBias: .003, multisample: 0, color: 0x606b80, shader: {
        uniforms: { color: { value: new T.Color() }, tDiffuse: { value: null }, textureMatrix: { value: new T.Matrix4() }, uStrength: { value: .5 } },
        vertexShader: `uniform mat4 textureMatrix; varying vec4 vMirror; varying vec2 vTile; void main(){vMirror=textureMatrix*vec4(position,1.);vTile=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `uniform sampler2D tDiffuse;uniform vec3 color;uniform float uStrength;varying vec4 vMirror;varying vec2 vTile;
          void main(){vec2 q=vTile*vec2(11.,10.);vec2 edge=min(fract(q),1.-fract(q));float seam=smoothstep(.012,.033,min(edge.x,edge.y));vec2 st=vMirror.xy/vMirror.w;vec3 r=vec3(0.);
          if(uStrength>0.){r=texture2D(tDiffuse,st).rgb*.52;
          r+=(texture2D(tDiffuse,st+vec2(.0018,0.)).rgb+texture2D(tDiffuse,st-vec2(.0018,0.)).rgb+texture2D(tDiffuse,st+vec2(0.,.0018)).rgb+texture2D(tDiffuse,st-vec2(0.,.0018)).rgb)*.12;
          }
          // The physical tile base survives at every reflection strength.
          // A restrained brushed finish breaks up the large foreground plane.
          float brush=.97+.03*sin(q.x*211.);
          vec3 base=color*brush;gl_FragColor=vec4(mix(base*.24,base+r*uStrength,seam),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          }`,
      } })
      reflector.name='loudmouth-planar-floor'; reflector.rotation.x=-Math.PI/2; reflector.position.set(0,-.938,1.3); reflector.castShadow=false; reflector.receiveShadow=false
      const before=reflector.onBeforeRender
      reflector.onBeforeRender=(renderer, scene, camera, geometry, material, group) => {
        if (!this.reflectionActive) return
        // The bridge may be running on its RGBA8 fallback. Do not allocate a
        // half-float render target when the context cannot render to it.
        if (!renderer.extensions.has('EXT_color_buffer_float')) { this.reflectionSupported=false; this.reflectionActive=false; (reflector.material as Three.ShaderMaterial).uniforms.uStrength!.value=0; return }
        before.call(reflector,renderer,scene,camera,geometry,material,group)
      }
      this.reflector=reflector; this.root.add(reflector)
    }
  }
  estimateAdditionalGpuBytes() { const target=this.reflector?.getRenderTarget(); return target ? target.width*target.height*12 : 0 }
  async loadSpeakers() { /* Procedural speaker geometry is ready immediately. */ }
  apply(l: LoudmouthLook, media: Readonly<Cinema2ManagedMediaResource> | null, quality: string, _aspect: number) {
    if (this.disposed) return
    const T = this.library.THREE, m = l.motion, phase = l.phase * (.25 + l.rotation), calm = l.pattern === 'negative-space' ? .45 : 1, gain = l.intensity * calm
    const reveal = 1 - l.blackoutDepth * .5
    const color = (out: Three.Color, c: readonly number[]) => out.setRGB(c[0]!, c[1]!, c[2]!)
    for (const [material, c] of [[this.metal, l.colors.metal], [this.hardware, l.colors.titanium], [this.carbon, l.colors.carbon], [this.rubber, l.colors.carbon], [this.background, l.colors.background]] as const) { color(material.color, c); material.color.multiplyScalar(Math.min(1, l.intensity * 3)) }
    // Background remains the room tint; titanium supplies actual wall paint so
    // a black clear color cannot erase the architecture behind the machinery.
    color(this.background.color, l.colors.titanium); this.background.color.multiplyScalar(.40)
    color(this.background.emissive, l.colors.background); this.background.color.add(this.background.emissive.multiplyScalar(.7))
    this.background.color.multiplyScalar(Math.min(1, l.intensity * 3))
    this.background.emissive.copy(this.background.color); this.background.emissiveIntensity = .14 * gain * reveal
    this.background.envMapIntensity = .15; this.rubber.color.multiplyScalar(.45)
    color(this.diaphragm.color,l.colors.carbon); this.diaphragm.color.multiplyScalar(2.4*Math.min(1,l.intensity*3))
    color(this.dustCap.color,l.colors.carbon); this.dustCap.color.multiplyScalar(.85*Math.min(1,l.intensity*3))
    this.diaphragm.roughness = Math.min(.8,Math.max(.35,l.roughness+.12)); this.dustCap.roughness=Math.max(.16,l.roughness*.72)
    color(this.floor.color, l.colors.titanium); this.floor.color.multiplyScalar(.50)
    color(this.floor.emissive, l.colors.metal); this.floor.color.add(this.floor.emissive.multiplyScalar(.5))
    this.floor.color.multiplyScalar(Math.min(1, l.intensity * 3))
    this.floor.emissive.copy(this.floor.color); this.floor.emissiveIntensity = .16 * gain * reveal
    this.metal.roughness = l.roughness; this.hardware.roughness = Math.max(.12, l.roughness * .7); this.floor.roughness = Math.max(.22, l.roughness * .65)
    color(this.grille.color, l.colors.titanium); this.grille.color.multiplyScalar(.35 * l.detail)
    this.hero.scale.setScalar(l.size)
    for (const d of this.drivers) {
      const p = loudmouthProgram(l.pattern, d.sector, phase), side = Math.sign(d.base.x)
      d.mount.position.set(d.base.x + side * (l.separation * .65 + p.spread * m - l.compression * .25), d.base.y + p.lift * m, d.base.z + p.depth * m * .7)
      const audio = Math.min(1.5, l.bass * .8 + l.kick * .9 + l.drop * .35), vibration = Math.sin(l.phase * TAU * 2.1 + d.sector * .7)
      const excursion = l.speaker * m * audio * (.35 + .65 * p.light)
      d.cone.position.z = excursion * (.045 * l.kick + .035 * vibration) * d.scale; d.cone.scale.set(1, 1, 1 + excursion * .035 * vibration)
    }
    for (const panel of this.panels) {
      const p = loudmouthProgram(l.pattern, panel.index, phase), side = panel.side
      panel.frame.position.set(panel.base.x + side * (l.separation * .55 + p.spread * m), panel.base.y + p.lift * m, panel.base.z + p.depth * m * .35)
      panel.frame.rotation.set(p.fold * .13 * m, (Math.abs(panel.base.x) > 6 ? side * .17 : 0) + p.fold * l.aperture * m, p.fold * .04 * m)
    }
    for (const arm of this.arms) {
      const p = loudmouthProgram(l.pattern, arm.index, phase)
      arm.upper.rotation.z = arm.side * .42 + p.fold * m * l.piston * 1.2
      arm.lower.rotation.z = -arm.side * .82 + (p.depth + Math.sin(phase * .6 + arm.index) * .15) * m * l.piston
      arm.lower.rotation.y = p.fold * .3 * m
    }
    this.root.updateWorldMatrix(true,true)
    for (const {link,wrist,panel} of this.supportLinks) {
      const a=this.root.worldToLocal(wrist.getWorldPosition(new T.Vector3())), b=this.root.worldToLocal(panel.localToWorld(new T.Vector3(Math.sign(panel.position.x)*.45,0,-1.10)))
      link.position.copy(a).add(b).multiplyScalar(.5); link.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize()); link.scale.y=Math.max(.01,a.distanceTo(b))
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
    if (this.reflector) {
      const enabled=quality!=='low' && l.reflection>0 && this.reflectionSupported
      // Keep the same tile finish when reflection is OFF or unavailable. Only
      // the offscreen capture is disabled; the lit architectural floor remains.
      this.reflectionActive=enabled
      const target=this.reflector.getRenderTarget(), size=enabled?(quality==='high'?1024:512):1
      if (target.width!==size) target.setSize(size,size)
      const uniforms=(this.reflector.material as Three.ShaderMaterial).uniforms
      uniforms.uStrength!.value=enabled?Math.min(.85,l.reflection*.64)*Math.min(1,gain)*(1-l.roughness*.35):0
      // Preserve the lit base independently of reflection strength.
      uniforms.color!.value.copy(this.floor.color).multiplyScalar((.25 + .30 * l.key) * gain * reveal)
    }
    this.key.intensity = 2.1 * l.key * gain * reveal; this.fill.intensity = .32 * gain * reveal
    for (const light of this.spill) { color(light.color, l.colors.rim); light.intensity = quality === 'low' ? 0 : 19 * l.spill * l.reactorLighting * gain * (1 + l.high * .2 + l.snare * .25) }
    for (const light of this.footSpill) { color(light.color,l.colors.conduit); light.intensity=quality==='low'?0:5*l.spill*l.radialLighting*gain*(1+l.kick*.5) }
    if (!this.fogScene) { let scene: Three.Object3D = this.root; while (scene.parent) scene = scene.parent; const target = scene as Three.Scene; if (target.isScene && !target.fog) { this.fog = new T.Fog(0x080b12, 25, 55); target.fog = this.fog; this.fogScene = target } }
    if (this.fog) color(this.fog.color, l.colors.background)
  }
  dispose() {
    if (this.disposed) return
    this.disposed = true
    if (this.fogScene?.fog === this.fog) this.fogScene.fog = null
    this.renderer?.properties.remove(this.mediaTexture)
    this.reflector?.dispose(); this.reflector=null
    this.textures.forEach(t => t.dispose()); this.geometries.forEach(g => g.dispose()); this.materials.forEach(m => m.dispose()); this.root.removeFromParent()
  }
}
