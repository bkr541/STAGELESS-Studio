import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { VacancyControls } from './Cinema2VacancyDomain'
import type { VacancyPerformanceFrame } from './Cinema2VacancyPerformance'

/** BLACKOUT: closed maintenance corridor, built in metres in the same world as the CRTs.
 * All resources here are private to the scene. No additional renderer, asset download or animation clock. */
export class Cinema2VacancyBlackoutRoom {
  readonly group: Three.Group
  private readonly geometries: Three.BufferGeometry[] = []
  private readonly materials: Three.MeshStandardMaterial[] = []
  private readonly textures: Three.Texture[] = []
  private readonly lights: Three.PointLight[] = []
  private readonly emergency: Three.MeshStandardMaterial
  private readonly fluorescent: Three.MeshStandardMaterial
  private readonly surfaces: { material: Three.MeshStandardMaterial; color: Three.Color }[] = []
  private readonly tint: Three.Color
  private readonly brickBatches: Three.InstancedMesh[] = []

  constructor(private readonly library: Cinema2ThreeLibrary) {
    const T = library.THREE
    this.group = new T.Group(); this.group.name = 'vacancy.blackout.corridor'
    this.tint = new T.Color()
    // Deterministic mottling and micro-pitting, shared by all structural materials.
    const pixels = new Uint8Array(128 * 128 * 4)
    let seed = 4711
    const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
      const m = .78 + .08 * Math.sin(x * .11 + Math.cos(y * .14) * 2) + .07 * Math.sin(y * .19 + x * .13) + .12 * rand()
      const i = (y * 128 + x) * 4; pixels[i] = pixels[i+1] = pixels[i+2] = Math.round(255 * Math.min(1, m)); pixels[i+3] = 255
    }
    const wear = new T.DataTexture(pixels, 128, 128, T.RGBAFormat)
    wear.wrapS = wear.wrapT = T.RepeatWrapping; wear.magFilter = T.LinearFilter; wear.minFilter = T.LinearMipmapLinearFilter
    wear.generateMipmaps = true; wear.needsUpdate = true; this.textures.push(wear)
    const material = (color: number, roughness = .86, metalness = 0, textured = true) => {
      const m = new T.MeshStandardMaterial({ color, roughness, metalness, map: textured ? wear : null,
        bumpMap: textured ? wear : null, bumpScale: .012, envMapIntensity: .08 })
      this.materials.push(m); this.surfaces.push({ material: m, color: m.color.clone() }); return m
    }
    const concrete = material(0x57595e), floor = material(0x55585c, .48), mortar = material(0x393031), brick = material(0x785048), steel = material(0x353c40, .61, .35), rubber = material(0x18191b, .95), debris = material(0x6e4c36)
    const boxGeo = new T.BoxGeometry(1, 1, 1); this.geometries.push(boxGeo)
    const box = (m: Three.Material, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0) => {
      const o = new T.Mesh(boxGeo, m); o.position.set(x,y,z); o.scale.set(w,h,d); o.rotation.y = yaw; o.castShadow = o.receiveShadow = true; this.group.add(o); return o
    }
    // Floor is exactly y=0, compatible with the existing reflective-floor output effect.
    box(floor, .46,-.09,-1.8,6.1,.18,13.6)
    box(concrete,.46,2.91,-1.8,6.1,.24,13.6)
    const left = -2.55, right = 3.47, back = -8.5, front = 4.8
    box(mortar,left,1.4,-1.85,.15,2.8,13.3); box(mortar,right,1.4,-1.85,.15,2.8,13.3)
    box(concrete,.46,1.4,back,6.1,2.8,.18)
    // Staggered brick courses with real mortar gaps and individual colour variation; two draw calls.
    const tmp = new T.Object3D(), shade = new T.Color()
    for (const side of [left, right]) {
      const rows = 14, cols = 35, mesh = new T.InstancedMesh(boxGeo, brick, rows * cols)
      mesh.name = 'vacancy.blackout.brickwork'; mesh.castShadow = mesh.receiveShadow = true
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const z = back + .22 + c * .378 + (r % 2) * .189
        tmp.position.set(side + (side === left ? .094 : -.094), .1 + r * .2, z)
        tmp.scale.set(.055,.18,.355); tmp.updateMatrix(); mesh.setMatrixAt(r * cols + c,tmp.matrix)
        shade.setScalar(.62 + .38 * rand()); mesh.setColorAt(r * cols + c,shade)
      }
      mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      this.group.add(mesh); this.brickBatches.push(mesh)
    }
    // Repeated concrete portal frames form the corridor's vanishing point.
    for (const z of [2.7,-.95,-3.8,-6.65]) {
      for (const x of [left+.24,right-.24]) box(concrete,x,1.4,z,.36,2.8,.36)
      box(concrete,.46,2.59,z,5.7,.32,.38)
      for (const x of [left+.28,right-.28]) box(steel,x,.96,z+.19,.26,.10,.025)
    }
    // Far recess: dark steel door, heavy surround and ventilation louvers.
    box(steel,.46,1.05,back+.13,1.42,2.1,.13)
    box(rubber,.46,1.00,back+.22,1.15,1.96,.055)
    box(steel,.90,1.03,back+.27,.12,.045,.06)
    const louver = (x: number, z: number) => {
      box(rubber,x,1.20,z,.85,.91,.09)
      for (let i=0;i<7;i++) box(steel,x,.84+i*.106,z+.06,.75,.035,.09)
    }
    louver(-1.47,-4.55); box(concrete,-1.47,1.4,-4.65,1.22,2.8,.12)
    // Long utility runs and clamps, physically suspended along the side walls.
    const cylinder = new T.CylinderGeometry(1,1,1,12); this.geometries.push(cylinder)
    const pipe = (m: Three.Material, a: Three.Vector3, b: Three.Vector3, radius: number) => {
      const obj = new T.Mesh(cylinder,m), direction = b.clone().sub(a)
      obj.position.copy(a).addScaledVector(direction,.5); obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction.clone().normalize())
      obj.scale.set(radius,direction.length(),radius); obj.castShadow = obj.receiveShadow = true; this.group.add(obj); return obj
    }
    const v = (x:number,y:number,z:number) => new T.Vector3(x,y,z)
    for (const x of [left+.48,right-.48]) for (const [y,r] of [[2.39,.088],[2.15,.046]] as const) {
      pipe(steel,v(x,y,back+.2),v(x,y,front),r)
      for (const z of [2.3,.4,-1.5,-3.4,-5.3,-7.2]) {
        pipe(steel,v(x,y,z-.055),v(x,y,z+.055),r*1.25)
        box(steel,x,y+.16,z,.045,.25,.06)
      }
    }
    // Right-hand emergency junction box, red diffuser and bundled cables.
    const lampX=2.93, lampY=1.99, lampZ=-1.55
    box(rubber,lampX+.07,lampY,lampZ,.18,.33,.34)
    this.emergency = material(0x582016,.52,0,false); this.emergency.emissive.setHex(0xff3218)
    box(this.emergency,lampX-.04,lampY,lampZ,.055,.24,.24)
    for(let i=0;i<4;i++) {
      const z=lampZ-.09+i*.05
      pipe(rubber,v(lampX+.09,lampY+.14,z),v(lampX+.09,2.53,z-.24),.012)
      pipe(rubber,v(lampX+.09,lampY-.14,z),v(lampX+.09,1.63,z+.21),.012)
    }
    this.fluorescent = material(0x74828b,.5,0,false); this.fluorescent.emissive.setHex(0xd6e7ff)
    box(steel,-.65,2.47,-3.25,1.37,.09,.22)
    box(this.fluorescent,-.65,2.409,-3.25,1.22,.035,.09)
    const red = new T.PointLight(0xff3218,0,6,2); red.position.set(lampX-.28,lampY,lampZ); this.group.add(red)
    const cold = new T.PointLight(0xa7bddb,0,7,2); cold.position.set(-.65,2.28,-3.25); this.group.add(cold)
    this.lights.push(red,cold)
    // Sparse grounded debris and a discarded cable loop, kept clear of the tower footprint.
    for (const [x,z,w,d,a] of [[-1.68,1.2,.29,.14,.2],[2.2,1.8,.37,.16,-.25],[2.72,.8,.21,.14,.17],[.12,2.2,.29,.13,.15],[-1.9,-.8,.18,.12,-.5],[2.45,-.55,.3,.11,.4]])
      box(debris,x!, .037,z!,w!,.074,d!,a!)
    const points = Array.from({length:49},(_,i) => {const a=i/48*Math.PI*2; return v(2.36+Math.cos(a)*.29,.025,1.28+Math.sin(a)*.19)})
    points.push(v(2.86,.025,1.55),v(3.18,.025,2.2),v(3.35,.025,3.1))
    const cableGeo = new T.TubeGeometry(new T.CatmullRomCurve3(points),64,.013,6,false); this.geometries.push(cableGeo)
    const cable = new T.Mesh(cableGeo,rubber); cable.receiveShadow=true; this.group.add(cable)
    // Floor expansion joints (subtle, not a stage/platform).
    for (const z of [-6,-3,0,3]) box(rubber,.46,.001,z,5.8,.002,.011)
  }

  apply(c: VacancyControls, p: VacancyPerformanceFrame, quality: 'low'|'medium'|'high'): void {
    const strength = c.roomVisibility * c.master / .85
    const peak = Math.max(...c.colors.background,.001)
    this.tint.setRGB(.65+.35*c.colors.background[0]/peak,.65+.35*c.colors.background[1]/peak,.65+.35*c.colors.background[2]/peak,this.library.THREE.SRGBColorSpace)
    for (const {material,color} of this.surfaces) material.color.copy(color).multiply(this.tint)
    // Red fault lighting accumulates into the build, then recedes as the CRTs recover.
    const fault = (.72 + .48*p.build + .12*p.snare + .15*p.signalLoss) * (1-.48*Math.min(1,p.drop))
    this.emergency.emissiveIntensity = strength * fault * 2.1
    this.fluorescent.emissiveIntensity = strength * (.55+.16*p.phrase)
    this.lights[0]!.intensity = strength * fault * 8.5
    this.lights[1]!.intensity = strength * (2.5+.7*p.phrase)
    for (const batch of this.brickBatches) batch.castShadow = quality !== 'low'
  }

  dispose(): void {
    this.group.removeFromParent(); for(const mesh of this.brickBatches) mesh.dispose()
    for(const light of this.lights) light.dispose()
    for(const geometry of this.geometries) geometry.dispose()
    for(const material of this.materials) material.dispose()
    for(const texture of this.textures) texture.dispose()
  }
}
