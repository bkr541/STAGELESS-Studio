import type * as Three from 'three'
import type { Cinema2Color } from '../../contracts/Cinema2NativePresetManifest'
import type { Cinema2ManagedMediaResource } from '../../media/Cinema2MediaSlotRuntime'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { disposeObject } from '../three/Cinema2ThreeAssetCache'
import { loadOverdriveSpeakerModel, normalizeOverdriveSpeaker, prepareOverdriveDiaphragm, applyOverdriveDiaphragm } from './OverdriveSpeakers'
import { overdriveLightingLevel, overdriveSpeakerMotion, type OverdriveLightZone } from './OverdriveLighting'
import { OVERDRIVE_CORE_RADIUS, overdriveAssemblyPose, type OverdriveLook } from './OverdriveScene'

type Merge = typeof import('three/examples/jsm/utils/BufferGeometryUtils.js')['mergeGeometries']
const TAU = Math.PI * 2

/** OVERDRIVE (orbital): an LED sphere three times the original core, held in a gantry frame on side axles, with tilted orbital rails
 * carrying the ten speaker pods around it, inside a full chamber (towers, arch, stage floor, pedestal, haze and specks). */
export const OVERDRIVE_ORBITAL_CORE_RADIUS = OVERDRIVE_CORE_RADIUS * 3
/** The two speaker rails: radius, tilt (front edge down for positive), roll, and how many of the ten pods each carries. */
export const OVERDRIVE_ORBITAL_RINGS = [
  { radius: 9.2, tilt: .21, roll: -.07, pods: [0, 55, -55, 115, -115, 180] },
  { radius: 7.2, tilt: -.38, roll: .05, pods: [0, 75, -75, 180] },
] as const
export const OVERDRIVE_ORBITAL_FLOOR_Y = -7.4

const vertex = `varying vec3 vLocal; void main(){vLocal=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
// LED dot-matrix sphere: latitude rows with longitude columns scaled by cos(latitude), so the dots stay round over the whole ball.
// Content is sampled at each dot's centre and projected onto the front. Procedural mode is flowing two-colour wave ribbons.
const fragment = `varying vec3 vLocal; uniform sampler2D uMedia,uText; uniform vec3 uColor,uColor2; uniform float uMode,uStyle,uGain,uMediaGain,uPhase,uAspect,uScale,uAngle,uBass,uEnergy;
float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
  vec3 n=normalize(vLocal);
  float lat=asin(clamp(n.y,-1.,1.)),lon=atan(n.x,n.z),rows=120.,rowF=(lat/3.14159265+.5)*rows,row=floor(rowF);
  float latC=((row+.5)/rows-.5)*3.14159265,cols=max(6.,floor(rows*2.*cos(latC))),colF=(lon/6.2831853+.5)*cols,col=floor(colF);
  float lonC=((col+.5)/cols-.5)*6.2831853;vec3 c=vec3(cos(latC)*sin(lonC),sin(latC),cos(latC)*cos(lonC));
  vec2 cell=vec2(fract(colF)-.5,fract(rowF)-.5);float dotMask=1.-smoothstep(.26,.44,length(cell));
  vec2 q=(uStyle<.5?c.xy:n.xy)*.5;float cs=cos(uAngle),sn=sin(uAngle);q=mat2(cs,-sn,sn,cs)*q/max(.1,uScale);q.x/=min(1.,uAspect);q.y*=max(1.,uAspect);q+=.5;
  float inside=step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.)*smoothstep(-.05,.2,c.z);vec3 rgb=uColor;float a=0.;
  vec3 base=vec3(.008,.009,.02);
  if(uMode>2.5){
    vec4 t=texture2D(uMedia,vec2(q.x,1.-q.y));
    if(uStyle>1.5){gl_FragColor=vec4(mix(base,t.rgb*uMediaGain,t.a*inside),1.);return;}
    a=max(max(t.r,t.g),t.b)*t.a*inside;rgb=mix(uColor,uColor2,q.y);
  } else if(uMode>1.5){a=texture2D(uText,q).r*inside;rgb=mix(uColor,uColor2,q.y);}
  else if(uMode>.5){float y=sin(c.x*5.5+uPhase*2.)*(.12+uBass*.3)+sin(c.x*11.-uPhase)*.06;a=(1.-smoothstep(.02,.07,abs(c.y-y)))*smoothstep(-.1,.3,c.z);rgb=mix(uColor,uColor2,.5+.5*sin(c.x*3.+uPhase));}
  else {
    vec3 sum=vec3(0.);float cover=0.;
    for(int k=0;k<6;k++){float f=float(k);
      float y=(f-2.5)*.26+.2*sin(c.x*2.3+uPhase*(.55+.12*f)+f*1.9)+.06*sin(c.x*7.+uPhase*1.4+f*2.3);
      float w=.035+.025*uBass+.02*uEnergy;float band=1.-smoothstep(w,w+.07,abs(c.y-y));
      sum+=mix(uColor,uColor2,mod(f,2.)<.5?.08:(mod(f,3.)<.5?.55:.92))*band;cover+=band;}
    rgb=sum/max(cover,1e-3)*.6;a=clamp(cover,0.,1.);
    float spark=step(.965,h21(vec2(row,col)+floor(uPhase*2.5)));a=max(a,spark*.55);if(cover<.05)rgb=mix(uColor2,uColor,h21(vec2(col,row)));
  }
  if(uStyle<.5)a*=dotMask;
  vec3 ld=normalize(vec3(-.4,.7,.6));float spec=pow(max(0.,dot(reflect(-ld,n),vec3(0.,0.,1.))),28.);float fres=pow(1.-max(0.,n.z),3.);
  gl_FragColor=vec4(base+vec3(.12,.12,.16)*spec+uColor2*fres*.35*uGain*.25+rgb*a*uGain,1.);
}`

interface Channel { zone: OverdriveLightZone; sector: number; track: number; cyan: boolean; material: Three.MeshStandardMaterial }
interface Pod { root: Three.Group; cone: Three.Group; ring: number; angle: number; base: number; glow: Three.MeshStandardMaterial }
/** Pods turn most of the way toward the front of their rail and level out the rail's tilt, so their drivers face the audience. */
const POD_FACE_FRONT = .62, POD_SCALE = .85

/** Overdrive's orbital chamber. Same contract as OverdriveScene: speakers, apply(look), dispose. */
export class OverdriveOrbitalScene {
  private readonly group: Three.Group
  private readonly core: Three.Group
  private readonly rings: Three.Group[] = []
  private readonly decor: Three.Group
  private readonly pods: Pod[] = []
  private readonly lighting: Channel[] = []
  private readonly reactorLights: Three.PointLight[] = []
  private readonly geometries = new Set<Three.BufferGeometry>()
  private readonly materials = new Set<Three.Material>()
  private readonly metal: Three.MeshStandardMaterial
  private readonly titanium: Three.MeshStandardMaterial
  private readonly carbon: Three.MeshStandardMaterial
  private readonly dark: Three.MeshStandardMaterial
  private readonly shellMaterial: Three.MeshStandardMaterial
  private readonly screen: Three.ShaderMaterial
  private readonly mediaTexture: Three.Texture
  private readonly textTexture: Three.DataTexture
  private readonly key: Three.DirectionalLight
  private readonly rim: Three.DirectionalLight
  private readonly fill: Three.HemisphereLight
  private readonly spots: Three.SpotLight[] = []
  private readonly haze: { mesh: Three.Mesh; material: Three.MeshBasicMaterial; cyan: boolean }[] = []
  private readonly dust: Three.Points
  private readonly dustMaterial: Three.PointsMaterial
  private readonly speakerAbort = new AbortController()
  private readonly speakerMaterials = new Map<Three.MeshStandardMaterial, { color: Three.Color; emissiveIntensity: number }>()
  private speakerSource: Three.Object3D | null = null
  private renderer: Three.WebGLRenderer | null = null
  private media: Readonly<Cinema2ManagedMediaResource> | null = null
  private lastText = ''
  private disposed = false
  private readonly disposables: Three.Texture[] = []
  get speakersReady() { return this.speakerSource !== null }

  constructor(private readonly library: Cinema2ThreeLibrary, merge: Merge, root: Three.Object3D) {
    const T = library.THREE; this.group = new T.Group(); this.group.name = 'overdrive-orbital'; root.add(this.group)
    const R = OVERDRIVE_ORBITAL_CORE_RADIUS
    const mat = (color: number, metalness: number, roughness: number) => { const m = new T.MeshStandardMaterial({ color, metalness, roughness }); this.materials.add(m); return m }
    this.metal = mat(0x30343f, .82, .34); this.titanium = mat(0x9299a6, .92, .26); this.carbon = mat(0x14161a, .3, .5); this.dark = mat(0x090b10, .6, .55)
    this.shellMaterial = mat(0x090b10, .2, .9); this.shellMaterial.side = T.BackSide
    const own = <G extends Three.BufferGeometry>(g: G) => { this.geometries.add(g); return g }
    const add = (parent: Three.Object3D, g: Three.BufferGeometry, m: Three.Material, x = 0, y = 0, z = 0) => { own(g); const mesh = new T.Mesh(g, m); mesh.position.set(x, y, z); parent.add(mesh); return mesh }
    const combine = (parts: Three.BufferGeometry[]) => {
      const normalized = parts.some(p => p.index === null) ? parts.map(p => p.index ? p.toNonIndexed() : p) : parts
      for (const p of normalized) for (const name of Object.keys(p.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'uv') p.deleteAttribute(name)
      const g = merge(normalized); new Set([...parts, ...normalized]).forEach(p => p.dispose())
      if (!g) throw new Error('OVERDRIVE orbital geometry merge failed'); return g
    }
    const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new T.BoxGeometry(w, h, d).translate(x, y, z)
    const cylZ = (r: number, len: number, z = 0, seg = 32) => new T.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2).translate(0, 0, z)
    const cylX = (r: number, len: number, x = 0, seg = 32) => new T.CylinderGeometry(r, r, len, seg).rotateZ(Math.PI / 2).translate(x, 0, 0)
    const chamfer = (w: number, h: number, d: number, c: number) => {
      const hw = w / 2, hh = h / 2, s = new T.Shape()
      s.moveTo(-hw + c, -hh); s.lineTo(hw - c, -hh); s.lineTo(hw, -hh + c); s.lineTo(hw, hh - c); s.lineTo(hw - c, hh); s.lineTo(-hw + c, hh); s.lineTo(-hw, hh - c); s.lineTo(-hw, -hh + c); s.closePath()
      const b = Math.min(.05, d / 4); return new T.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, -d / 2 + b)
    }
    /** A chamfered rectangular-section rail ring around +Y (lying in the XZ plane). */
    const rail = (radius: number, width: number, height: number, segments = 160) => {
      const w = width / 2, h = height / 2, c = Math.min(w, h) * .35
      const profile = [[radius - w, -h + c], [radius - w + c, -h], [radius + w - c, -h], [radius + w, -h + c], [radius + w, h - c], [radius + w - c, h], [radius - w + c, h], [radius - w, h - c], [radius - w, -h + c]]
      return new T.LatheGeometry(profile.map(([x, y]) => new T.Vector2(x!, y!)), segments)
    }
    const fixture = (parent: Three.Object3D, g: Three.BufferGeometry, zone: OverdriveLightZone, sector: number, cyan = false, track = 0) => {
      const material = mat(0x0c0c12, .2, .4); material.emissive.setHex(cyan ? 0x22ccff : 0xff22ee); material.emissiveIntensity = 0
      const mesh = add(parent, g, material); mesh.name = `overdrive-light-${zone}`; this.lighting.push({ zone, sector, track, cyan, material }); return mesh
    }
    /** Pieces laid around a ring, merged per sector so each of the ten sectors is one choreographed light channel. */
    const sectorFixtures = (parent: Three.Object3D, count: number, piece: (angle: number) => Three.BufferGeometry | null, zone: OverdriveLightZone, cyan = false, track = 0) => {
      const bins: Three.BufferGeometry[][] = Array.from({ length: 10 }, () => [])
      for (let j = 0; j < count; j++) { const angle = j / count * TAU, g = piece(angle); if (g) bins[Math.floor(j / count * 10)]!.push(g) }
      bins.forEach((parts, sector) => { if (parts.length) fixture(parent, combine(parts), zone, sector, cyan, track) })
    }

    // ---------------------------------------------------------------- core: LED sphere in a gantry frame on side axles
    this.core = new T.Group(); this.core.name = 'overdrive-orbital-core'; this.group.add(this.core)
    this.mediaTexture = new T.Texture(); this.textTexture = new T.DataTexture(new Uint8Array(512 * 128 * 4), 512, 128); this.textTexture.needsUpdate = true
    this.screen = new T.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, toneMapped: false, uniforms: {
      uMedia: { value: this.mediaTexture }, uText: { value: this.textTexture }, uColor: { value: new T.Color() }, uColor2: { value: new T.Color() }, uMode: { value: 0 }, uStyle: { value: 0 },
      uGain: { value: 2 }, uMediaGain: { value: 1 }, uPhase: { value: 0 }, uAspect: { value: 1 }, uScale: { value: 1 }, uAngle: { value: 0 }, uBass: { value: 0 }, uEnergy: { value: 0 } } })
    this.materials.add(this.screen)
    const display = add(this.core, new T.SphereGeometry(R, 160, 112), this.screen); display.name = 'overdrive-led-surface'
    display.onBeforeRender = renderer => { this.renderer = renderer; const p = renderer.properties.get(this.mediaTexture) as { __webglTexture?: WebGLTexture; __version?: number }; if (this.media) { p.__webglTexture = this.media.texture; p.__version = this.mediaTexture.version } else { delete p.__webglTexture; delete p.__version } }
    // Gantry: a heavy chamfered frame around the sphere's silhouette, facing the camera, with clamps, bolts and lit segments.
    const frame = new T.Group(); frame.rotation.x = Math.PI / 2; this.core.add(frame)
    add(frame, rail(R + .55, .8, .9, 128), this.metal)
    for (const y of [-.47, .47]) add(frame, new T.TorusGeometry(R + .97, .05, 6, 128).rotateX(Math.PI / 2).translate(0, y, 0), this.titanium)
    // Lit segments on the frame face, leaving the eight clamp positions dark.
    const betweenClamps = (a: number) => Math.abs(((a / TAU * 8) % 1) - .5) > .18
    sectorFixtures(frame, 40, a => betweenClamps(a) ? box(.62, .07, .16).rotateY(a).translate(Math.sin(a) * (R + .55), .47, Math.cos(a) * (R + .55)) : null, 'core')
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * TAU, clamp = new T.Group(); clamp.rotation.y = a; frame.add(clamp)
      add(clamp, chamfer(1.1, .9, 1.3, .2).rotateX(-Math.PI / 2).translate(0, 0, R + .6), this.carbon)
      add(clamp, box(.7, .14, .3, 0, .62, R + .95), this.titanium)
      fixture(clamp, box(.5, .06, .06, 0, .7, R + 1.1), 'inner', k % 10)
    }
    // Side axles to bearing drums mounted on the towers, held behind the speaker rails.
    for (const side of [-1, 1]) {
      const axle = new T.Group(); axle.position.set(side * (R + .9), 0, -2.2); this.group.add(axle)
      add(axle, combine([cylX(.42, 13.5 - R, side * (13.5 - R) / 2, 24), cylX(.6, .5, side * 1.2, 24), cylX(.6, .5, side * 6.4, 24)]), this.titanium)
      add(axle, box(1.2, 1.4, 2.4, -side * .25, 0, 1.2), this.carbon)
      const drum = new T.Group(); drum.position.set(side * (13.5 - R), 0, 0); axle.add(drum)
      add(drum, cylX(1.7, 1.6, 0, 48), this.metal); add(drum, combine([cylX(1.85, .22, -.72, 48), cylX(1.85, .22, .72, 48)]), this.titanium)
      add(drum, cylX(1.2, 1.9, 0, 40), this.carbon)
      fixture(drum, combine([cylX(1.74, .12, -.35, 48), cylX(1.74, .12, .35, 48)]), 'inner', side < 0 ? 2 : 7)
      fixture(drum, combine([cylX(1.3, .06, -.5, 48), cylX(1.3, .06, .5, 48)]), 'spoke', side < 0 ? 3 : 8, true)
    }

    // ---------------------------------------------------------------- orbital rails and speaker pods
    const pod = {
      housing: own(new T.CylinderGeometry(.98, .98, 1.15, 8).rotateY(Math.PI / 8).rotateX(Math.PI / 2).translate(0, 0, -.18)),
      armor: own(combine([chamfer(1.25, .5, .9, .14).translate(0, .95, -.25), chamfer(1.25, .5, .9, .14).translate(0, -.95, -.25), chamfer(.5, 1.0, .9, .14).translate(.95, 0, -.25), chamfer(.5, 1.0, .9, .14).translate(-.95, 0, -.25)])),
      bezel: own(new T.TorusGeometry(.8, .09, 8, 8).rotateZ(Math.PI / 8).translate(0, 0, .42)),
      bolts: own(combine(Array.from({ length: 8 }, (_, k) => cylZ(.045, .08, .47, 6).translate(Math.cos(k * TAU / 8) * .8, Math.sin(k * TAU / 8) * .8, 0)))),
      ring: own(new T.TorusGeometry(.7, .035, 6, 48).translate(0, 0, .47)),
      strips: own(combine([box(.06, .55, .5, 1.24, 0, -.25), box(.06, .55, .5, -1.24, 0, -.25)])),
      mount: own(combine([box(.6, .5, 1.0, 0, 0, -1.2), box(.9, .3, .3, 0, .38, -1.55), box(.9, .3, .3, 0, -.38, -1.55)])),
    }
    let podIndex = 0
    OVERDRIVE_ORBITAL_RINGS.forEach((spec, ringIndex) => {
      const holder = new T.Group(); holder.rotation.set(spec.tilt, 0, spec.roll); this.group.add(holder)
      const ring = new T.Group(); ring.name = 'overdrive-orbital-ring'; holder.add(ring); this.rings.push(ring)
      const r = spec.radius
      add(ring, rail(r, 1.0, .64), this.metal)
      for (const y of [-.32, .32]) add(ring, new T.TorusGeometry(r + .5, .045, 6, 160).rotateX(Math.PI / 2).translate(0, y, 0), this.titanium)
      add(ring, new T.TorusGeometry(r - .5, .035, 6, 160).rotateX(Math.PI / 2).translate(0, .3, 0), this.titanium)
      const clear = (a: number) => spec.pods.every(deg => Math.abs(Math.atan2(Math.sin(a - deg * Math.PI / 180), Math.cos(a - deg * Math.PI / 180))) > .16)
      // Long lit panels on the outer face, short cyan ticks on the top face.
      sectorFixtures(ring, 30, a => clear(a) ? box(1.05, .24, .06).translate(0, 0, r + .52).rotateY(a) : null, 'ring', false, ringIndex)
      sectorFixtures(ring, 60, a => clear(a) ? box(.08, .04, .28).translate(0, .33, r).rotateY(a) : null, 'spoke', true)
      add(ring, combine(Array.from({ length: 48 }, (_, k) => cylZ(.04, .06, 0, 6).rotateX(Math.PI / 2).translate(0, .34, r + .38).rotateY(k / 48 * TAU))), this.titanium)
      for (const deg of spec.pods) {
        const index = podIndex++, slot = new T.Group(); slot.rotation.y = deg * Math.PI / 180; ring.add(slot)
        const radial = new T.Group(); radial.name = 'overdrive-acoustic-assembly'; slot.add(radial)
        const base = r + 1.95 * POD_SCALE; radial.position.z = base; radial.scale.setScalar(POD_SCALE)
        add(radial, pod.housing, this.carbon); add(radial, pod.armor, this.metal); add(radial, pod.bezel, this.titanium); add(radial, pod.bolts, this.titanium); add(radial, pod.mount, this.metal)
        fixture(radial, pod.ring, 'speaker', index); fixture(radial, pod.strips, 'cavity', index)
        const glow = mat(0x190b20, .12, .42); glow.emissive.setHex(0xb012c8); add(radial, box(.5, .06, .05, 0, -.62, .45), glow)
        const cone = new T.Group(); cone.name = 'overdrive-speaker-pulse'; radial.add(cone)
        this.pods.push({ root: radial, cone, ring: ringIndex, angle: deg * Math.PI / 180, base, glow })
      }
    })
    // A third, steeper decorative rail sweeping behind the sphere.
    this.decor = new T.Group(); const decorHolder = new T.Group(); decorHolder.rotation.set(1.12, 0, .62); decorHolder.position.z = -1.2; decorHolder.add(this.decor); this.group.add(decorHolder)
    add(this.decor, rail(R + 2.1, .5, .34, 128), this.metal)
    sectorFixtures(this.decor, 40, a => box(.5, .05, .14).translate(0, .18, R + 2.1).rotateY(a), 'spoke', true)

    // ---------------------------------------------------------------- chamber: stage, pedestal, towers, arch, rear portal, shell
    const floorY = OVERDRIVE_ORBITAL_FLOOR_Y
    const stage = new T.Group(); stage.position.y = floorY; this.group.add(stage)
    const floorMat = mat(0x0b0d12, .85, .22); this.materials.add(floorMat)
    add(stage, new T.CylinderGeometry(26, 26, .3, 96).translate(0, -.15, 0), floorMat)
    add(stage, new T.CylinderGeometry(7.5, 7.8, .45, 64).translate(0, .22, 0), this.metal)
    add(stage, new T.CylinderGeometry(5.2, 5.4, .4, 64).translate(0, .62, 0), this.carbon)
    fixture(stage, new T.TorusGeometry(7.55, .05, 6, 128).rotateX(Math.PI / 2).translate(0, .46, 0), 'panel', 0, true)
    fixture(stage, new T.TorusGeometry(5.3, .05, 6, 128).rotateX(Math.PI / 2).translate(0, .83, 0), 'core', 5)
    sectorFixtures(stage, 40, a => box(1.1, .03, .08).translate(0, .02, 12).rotateY(a), 'panel', true)
    sectorFixtures(stage, 30, a => box(1.6, .03, .1).translate(0, .02, 17).rotateY(a), 'rear', false)
    // Grating: radial slats over the stage ring.
    add(stage, combine(Array.from({ length: 72 }, (_, k) => box(.08, .04, 3.6, 0, .47, 9.6).rotateY(k / 72 * TAU))), this.titanium)
    // Pedestal and legs up to the frame.
    const top = -R - .95 - floorY
    add(stage, combine([new T.CylinderGeometry(1.4, 2.4, top - .8, 8).translate(0, .82 + (top - .8) / 2, 0), new T.CylinderGeometry(1.9, 1.9, .3, 8).translate(0, top - .1, 0)]), this.metal)
    for (const side of [-1, 1]) add(stage, box(.5, top + .3, .9).rotateZ(side * .45).translate(side * 2.2, top / 2 + .5, 0), this.carbon)
    fixture(stage, new T.CylinderGeometry(1.42, 2.42, .08, 8).translate(0, 1.4, 0), 'inner', 0)
    // Towers either side with cyan vents, magenta strips and hanging cables.
    for (const side of [-1, 1]) {
      const tower = new T.Group(); tower.position.set(side * 16.2, floorY, -3); this.group.add(tower)
      for (let k = 0; k < 7; k++) add(tower, chamfer(3.2, 2.7, 3, .4).translate(0, 1.5 + k * 2.85, 0), k % 2 ? this.metal : this.carbon)
      add(tower, box(.5, 21, .5, -side * 1.75, 10.5, 1.2), this.titanium)
      sectorFixtures(tower, 10, a => { const k = Math.round(a / TAU * 10); return combine(Array.from({ length: 4 }, (_, n) => box(.12, .9, .06, -side * .9 + (n - 1.5) * .24, 1.5 + k * 2.05, 1.53))) }, 'panel', true)
      sectorFixtures(tower, 10, a => { const k = Math.round(a / TAU * 10); return box(.12, 1.4, .06, -side * 1.55, 1.9 + k * 2.05, 1.53) }, 'rear')
      add(tower, combine(Array.from({ length: 5 }, (_, n) => new T.TubeGeometry(new T.CatmullRomCurve3([
        new T.Vector3(-side * (1.2 + n * .12), 20, 1.6), new T.Vector3(-side * (1.9 + n * .2), 14, 2.1 + n * .08), new T.Vector3(-side * (1.6 + n * .1), 9, 1.9), new T.Vector3(-side * (2.6 + n * .15), 5.5, 1.4)]), 40, .07, 6))), this.dark)
    }
    // Arch over the stage, with alternating magenta and cyan segments.
    const arch = new T.Group(); arch.position.set(0, -2, -6); this.group.add(arch)
    add(arch, new T.TorusGeometry(12.2, .7, 10, 120, Math.PI), this.metal)
    add(arch, new T.TorusGeometry(11.3, .2, 8, 120, Math.PI), this.titanium)
    sectorFixtures(arch, 36, a => { const t = a / 2; return t > .06 && t < Math.PI - .06 ? box(.9, .28, .06).translate(0, 12.2, .69).rotateZ(t - Math.PI / 2) : null }, 'rear', false, 1)
    sectorFixtures(arch, 36, a => { const t = a / 2 + Math.PI / 72; return t > .06 && t < Math.PI - .06 ? box(.2, .5, .06).translate(0, 11.65, .71).rotateZ(t - Math.PI / 2) : null }, 'panel', true)
    // Rear portal ring deep behind the sphere and the chamber shell.
    const portal = new T.Group(); portal.position.set(0, 0, -15); this.group.add(portal)
    add(portal, new T.TorusGeometry(13, .6, 8, 128), this.carbon)
    sectorFixtures(portal, 48, a => box(.7, .12, .05).translate(0, 13, .62).rotateZ(a), 'rear', true, 2)
    for (let k = 0; k < 16; k++) add(portal, box(.35, 9, .35).translate(0, 17.5, 0).rotateZ(k / 16 * TAU), this.dark)
    add(this.group, new T.CylinderGeometry(34, 34, 60, 64, 1, true), this.shellMaterial)
    add(this.group, new T.CircleGeometry(34, 64).translate(0, 0, -24), this.dark)

    // ---------------------------------------------------------------- light, haze and specks
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + Math.PI / 4, light = new T.PointLight(0xff22ee, 0, 14, 2)
      light.position.set(Math.cos(a) * (R + 3), Math.sin(a) * (R + 3), R + 2.5); light.name = 'overdrive-reactor-spill'; this.group.add(light); this.reactorLights.push(light)
    }
    this.key = new T.DirectionalLight(0xe2e8ff, 0); this.key.position.set(-8, 12, 14)
    this.rim = new T.DirectionalLight(0x88ccff, 0); this.rim.position.set(6, 8, -12)
    this.fill = new T.HemisphereLight(0x8899cc, 0x110a18, 0); this.group.add(this.key, this.rim, this.fill)
    for (const side of [-1, 1]) {
      const spot = new T.SpotLight(0x22ccff, 0, 45, .42, .6, 1.2); spot.position.set(side * 12, 15, 4); spot.target.position.set(side * 2, -1, 0)
      this.group.add(spot, spot.target); this.spots.push(spot)
    }
    // Floor haze: soft additive glow sheets low at the sides, magenta and cyan.
    const size = 64, pixels = new Uint8Array(size * size * 4)
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const dx = (x + .5) / size * 2 - 1, dy = (y + .5) / size * 2 - 1, v = Math.max(0, 1 - Math.hypot(dx, dy * 1.6)); pixels.set([255, 255, 255, Math.round(255 * v * v * (3 - 2 * v))], (y * size + x) * 4)
    }
    const gradient = new T.DataTexture(pixels, size, size); gradient.needsUpdate = true; this.disposables.push(gradient)
    for (const [x, z, w, cyan] of [[-12, 4, 16, false], [12, 3, 16, true], [-7, -6, 18, true], [8, -7, 18, false], [0, 9, 22, false]] as const) {
      const material = new T.MeshBasicMaterial({ map: gradient, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, opacity: 0 }); this.materials.add(material)
      const mesh = add(this.group, new T.PlaneGeometry(w, w * .32), material, x, floorY + w * .1, z); this.haze.push({ mesh, material, cyan })
    }
    const count = 700, positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) { const r = 5 + ((i * 7919) % 1000) / 1000 * 18, t = i * 2.399963, y = floorY + ((i * 104729) % 1000) / 1000 * 22; positions.set([Math.cos(t) * r, y, Math.sin(t) * r * .8 - 2], i * 3) }
    const dustGeometry = own(new T.BufferGeometry()); dustGeometry.setAttribute('position', new T.BufferAttribute(positions, 3))
    this.dustMaterial = new T.PointsMaterial({ size: .07, sizeAttenuation: true, transparent: true, opacity: .8, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }); this.materials.add(this.dustMaterial)
    this.dust = new T.Points(dustGeometry, this.dustMaterial); this.dust.name = 'overdrive-orbital-dust'; this.group.add(this.dust)
  }
  /** Ownership of the source transfers here, including on failure or late completion. */
  installSpeakers(source: Three.Object3D) {
    if (this.disposed || this.speakerSource) { if (source !== this.speakerSource) disposeObject(source); return }
    try {
      const model = normalizeOverdriveSpeaker(this.library.THREE, source)
      prepareOverdriveDiaphragm(this.library.THREE, model)
      model.traverse(object => {
        const mesh = object as Three.Mesh; if (!mesh.isMesh) return
        for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
          const standard = material as Three.MeshStandardMaterial
          if (standard.isMeshStandardMaterial && !this.speakerMaterials.has(standard)) this.speakerMaterials.set(standard, { color: standard.color.clone(), emissiveIntensity: standard.emissiveIntensity })
        }
      })
      this.pods.forEach(p => p.cone.add(model.clone(true)))
      this.speakerSource = source
    } catch (error) {
      this.pods.forEach(p => p.cone.clear()); this.speakerMaterials.clear(); disposeObject(source); throw error
    }
  }
  async loadSpeakers() {
    try { this.installSpeakers(await loadOverdriveSpeakerModel(this.library, this.speakerAbort.signal)) }
    catch (error) { if (!this.disposed) throw error }
  }
  private updateText(text: string) {
    if (text === this.lastText) return; this.lastText = text; if (typeof document === 'undefined') return
    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 128; const c = canvas.getContext('2d'); if (!c) return
    c.fillStyle = '#000'; c.fillRect(0, 0, 512, 128); c.font = 'bold 86px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(text.slice(0, 40), 256, 64, 490)
    const d = c.getImageData(0, 0, 512, 128).data, out = this.textTexture.image.data as Uint8Array
    for (let y = 0; y < 128; y++) out.set(d.subarray(y * 2048, (y + 1) * 2048), (127 - y) * 2048); this.textTexture.needsUpdate = true
  }

  apply(l: OverdriveLook, media: Readonly<Cinema2ManagedMediaResource> | null, quality: string, _aspect: number) {
    if (this.disposed) return
    const color = (out: Three.Color, c: Cinema2Color) => out.setRGB(c[0], c[1], c[2]); const p = l.pose, m = l.motion
    this.core.scale.setScalar(l.size); this.core.rotation.y = Math.sin(l.phase * .22) * .04 * l.rotation * m
    // Orbit: the rails turn in opposite directions with Rotation and the pattern's ring motion; pods ride along.
    const orbit = l.phase * l.rotation * (.35 + p[2]) * m * .11 + l.phrase * .08
    this.rings.forEach((ring, i) => { ring.rotation.y = (i ? -1.25 : 1) * orbit })
    this.decor.rotation.y = orbit * .6
    for (const [i, pod] of this.pods.entries()) {
      const v = overdriveAssemblyPose(i, l), vibration = overdriveSpeakerMotion(i, l)
      pod.root.position.z = pod.base + (v.radial - 3.24) * .55 + v.stroke * .5
      const along = Math.atan2(Math.sin(pod.angle + this.rings[pod.ring]!.rotation.y), Math.cos(pod.angle + this.rings[pod.ring]!.rotation.y))
      pod.root.rotation.set(-OVERDRIVE_ORBITAL_RINGS[pod.ring]!.tilt * Math.cos(along), -along * POD_FACE_FRONT, 0)
      pod.cone.position.z = Math.max(-.09, Math.min(.09, v.cone * .18 + vibration.axial)); pod.cone.rotation.set(vibration.tiltX, vibration.tiltY, 0); pod.cone.scale.set(vibration.scale, vibration.scale, 1)
      applyOverdriveDiaphragm(pod.cone, vibration.diaphragm)
      color(pod.glow.emissive, l.colors.conduit); pod.glow.emissiveIntensity = v.relay * l.intensity * p[7] * 2.7
    }
    color(this.metal.color, l.colors.metal); color(this.titanium.color, l.colors.titanium); color(this.carbon.color, l.colors.carbon); color(this.dark.color, l.colors.background); this.shellMaterial.color.copy(this.dark.color)
    const visibility = Math.min(1, l.intensity * p[7] * 1.5)
    for (const material of [this.metal, this.titanium, this.carbon, this.dark, this.shellMaterial]) material.color.multiplyScalar(visibility)
    for (const [material, base] of this.speakerMaterials) { material.color.copy(base.color).multiplyScalar(visibility); material.emissiveIntensity = base.emissiveIntensity * visibility }
    this.metal.roughness = l.roughness; this.titanium.roughness = Math.max(.19, l.roughness * .83)
    const impact = color(new this.library.THREE.Color(), l.colors.accent)
    for (const channel of this.lighting) {
      const concealed = channel.zone === 'rear' || channel.zone === 'cavity' || channel.zone === 'panel'
      color(channel.material.emissive, channel.cyan ? l.colors.rim : channel.zone === 'core' ? l.colors.core : l.colors.conduit)
      channel.material.emissive.lerp(impact, Math.min(.28, l.snare * .18 + l.drop * .10))
      channel.material.emissiveIntensity = overdriveLightingLevel(channel.zone, channel.sector, l, channel.track) * (concealed ? 3.4 : 5.6)
    }
    const gain = l.intensity * p[7], reveal = 1 - .57 * l.blackoutDepth * Math.min(1, l.reactorLighting), musicalGate = l.musical?.rest ? 0 : 1
    this.reactorLights.forEach((light, i) => { color(light.color, l.colors.core); light.intensity = quality === 'low' ? 0 : musicalGate * 60 * overdriveLightingLevel('rear', Math.floor(i * 2.5 + 1), l) * l.spill })
    this.key.intensity = 1.6 * l.key * gain * reveal; this.rim.intensity = 1.4 * l.key * gain * reveal; color(this.rim.color, l.colors.rim)
    this.fill.intensity = .12 * gain * reveal
    for (const spot of this.spots) { color(spot.color, l.colors.rim); spot.intensity = quality === 'low' ? 0 : musicalGate * 260 * l.spill * gain * (.6 + .4 * l.high + .5 * l.snare) }
    for (const [i, h] of this.haze.entries()) {
      color(h.material.color, h.cyan ? l.colors.rim : l.colors.core)
      h.material.opacity = Math.min(.9, gain * (.32 + .25 * l.bass + .2 * l.energy) * (.85 + .15 * Math.sin(l.phase * .4 + i * 1.7)))
      h.mesh.position.x += Math.sin(l.phase * .07 + i) * .0015
    }
    this.dust.rotation.y = l.phase * .02; this.dustMaterial.color.setRGB(l.colors.conduit[0], l.colors.conduit[1], l.colors.conduit[2]).multiplyScalar(1.4 + l.high + l.snare * 1.4)
    this.dustMaterial.opacity = Math.min(1, .5 * gain + .25 * l.energy)
    this.media = media; const u = this.screen.uniforms
    u.uMode!.value = l.mode === 'text' ? 2 : l.mode === 'waveform' ? 1 : (l.mode === 'media' || l.mode === 'pool') && media ? 3 : 0
    u.uStyle!.value = l.style === 'raster' ? 1 : l.style === 'color' ? 2 : 0
    u.uGain!.value = l.brightness * gain * (3 + l.beat * .65 + l.energy * .5 + l.vocal * .15)
    u.uMediaGain!.value = l.brightness * (l.pattern === 'blackout' ? l.pose[7] : 1)
    color(u.uColor!.value, l.colors.core); color(u.uColor2!.value, l.colors.rim)
    u.uPhase!.value = l.phase; u.uBass!.value = l.bass; u.uEnergy!.value = l.energy
    u.uAspect!.value = media ? media.width / Math.max(1, media.height) : l.mode === 'text' ? 4 : 1; u.uScale!.value = l.mediaScale; u.uAngle!.value = l.mediaRotation * Math.PI / 180
    if (l.mode === 'text') this.updateText(l.text)
  }

  dispose() {
    if (this.disposed) return; this.disposed = true; this.speakerAbort.abort()
    if (this.speakerSource) disposeObject(this.speakerSource); this.speakerSource = null; this.speakerMaterials.clear(); this.pods.forEach(p => p.cone.clear())
    this.renderer?.properties.remove(this.mediaTexture); this.mediaTexture.dispose(); this.textTexture.dispose(); this.disposables.forEach(t => t.dispose())
    this.geometries.forEach(g => g.dispose()); this.materials.forEach(m => m.dispose()); this.group.removeFromParent()
  }
}
