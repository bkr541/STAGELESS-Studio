import type * as Three from 'three'
import type { Cinema2Color, Cinema2RenderQualityLevel } from '../../contracts/Cinema2NativePresetManifest'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { RAWR_GROUPS, rawrHash } from './RawrDomain'
import type { RawrPerformance } from './RawrPerformance'

/** Share of the scattered plants and trees drawn at each quality tier. */
const DETAIL: Record<Cinema2RenderQualityLevel, number> = { low: 0.5, medium: 0.75, high: 1 }
const TREES = 30, SHRUBS = 420, FERNS = 190, TUFTS = 900, CANOPY = 420, VINES = 34, SHAFTS = 9, MIST = 14, POLLEN = 500, DUST = 90
/** The camera never goes further out than this; everything solid and tall stands beyond it. */
export const RAWR_CAMERA_REACH = 21

const domeVertex = `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
// The far jungle, painted from the direction of view (so it has no seam): the fog's own color at eye level, leaf clumps above it
// darkening overhead, and bright sky through the gaps.
const domeFragment = `
uniform vec3 uHaze, uSun;
uniform float uFlash;
varying vec3 vDir;
float h(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float n(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h(i), h(i + vec3(1.0, 0.0, 0.0)), f.x), mix(h(i + vec3(0.0, 1.0, 0.0)), h(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(h(i + vec3(0.0, 0.0, 1.0)), h(i + vec3(1.0, 0.0, 1.0)), f.x), mix(h(i + vec3(0.0, 1.0, 1.0)), h(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}
float leaves(vec3 p) { return n(p) * 0.5 + n(p * 2.7) * 0.32 + n(p * 7.3) * 0.18; }
void main() {
  vec3 d = normalize(vDir);
  float up = d.y;
  float clumps = leaves(d * 17.0);
  vec3 col = mix(uHaze, uHaze * 0.3, smoothstep(0.02, 0.45, up));
  col *= 1.0 + (clumps - 0.5) * 1.5 * smoothstep(0.0, 0.09, up);
  col += uSun * smoothstep(0.6, 0.76, leaves(d * 11.0 + 4.0)) * smoothstep(0.16, 0.55, up) * 0.4;
  col += uSun * pow(max(0.0, dot(d, normalize(vec3(0.35, 0.34, -0.87)))), 14.0) * 0.35 * smoothstep(0.02, 0.2, up);
  gl_FragColor = vec4(col * (1.0 + uFlash * 0.5), 1.0);
  #include <colorspace_fragment>
}`
const softVertex = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
const shaftFragment = `uniform vec3 uColor; uniform float uAmount; varying vec2 vUv;
void main() {
  float across = pow(sin(vUv.x * 3.14159), 3.0);
  float along = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.7, 1.0, vUv.y));
  gl_FragColor = vec4(uColor * across * along * uAmount, 1.0);
  #include <colorspace_fragment>
}`
const mistFragment = `uniform vec3 uColor; uniform float uAmount; varying vec2 vUv;
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float a = (1.0 - smoothstep(0.1, 1.0, length(p))) * uAmount;
  gl_FragColor = vec4(uColor, a);
  #include <colorspace_fragment>
}`
const moteVertex = `attribute float aGroup; attribute float aSeed; uniform float uSize, uTime; uniform float uGroups[${RAWR_GROUPS}]; varying float vLight;
void main() {
  vec3 p = position;
  p.x += sin(uTime * (0.3 + aSeed) + aSeed * 20.0) * 0.8; p.y += sin(uTime * (0.2 + aSeed * 0.5) + aSeed * 50.0) * 0.6; p.z += cos(uTime * 0.25 + aSeed * 30.0) * 0.8;
  int g = int(aGroup + 0.5);
  float light = 0.0;
  for (int i = 0; i < ${RAWR_GROUPS}; i++) if (i == g) light = uGroups[i];
  vLight = light * (0.4 + 0.6 * aSeed);
  vec4 view = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = uSize * (0.5 + aSeed) * (30.0 / max(1.0, -view.z));
  gl_Position = projectionMatrix * view;
}`
const moteFragment = `uniform vec3 uColor; uniform float uAmount; varying float vLight;
void main() {
  float a = 1.0 - smoothstep(0.1, 0.5, length(gl_PointCoord - 0.5));
  gl_FragColor = vec4(uColor * a * vLight * uAmount * 2.2, 1.0);
  #include <colorspace_fragment>
}`
const dustFragment = `uniform vec3 uColor; uniform float uAmount; varying float vLight;
void main() {
  float a = 1.0 - smoothstep(0.05, 0.5, length(gl_PointCoord - 0.5));
  gl_FragColor = vec4(uColor, a * uAmount * 0.35);
  #include <colorspace_fragment>
}`

interface Scatter { mesh: Three.InstancedMesh; full: number }

/** A material's color map from a loaded carrier or model. */
function mapOf(source: Three.Object3D, name: string): Three.Texture | null {
  let found: Three.Texture | null = null
  source.traverse(object => {
    const mesh = object as Three.Mesh
    if (found || !mesh.isMesh) return
    const material = mesh.material as Three.MeshStandardMaterial
    if (mesh.name === name || material.name === name) found = material.map
  })
  return found
}

/**
 * Everything around the T-Rex, built so that no view can see out of the jungle: a painted far dome, a floor running past the fog, two
 * rings of banyans, and ferns, grass, a leaf canopy and vines of the scene's own geometry carrying the supplied textures.
 */
export class RawrJungle {
  readonly root: Three.Group
  private readonly own: { dispose(): void }[] = []
  private readonly scatters: Scatter[] = []
  private readonly fernTurn: { value: number } = { value: 0 }
  private readonly dome: Three.ShaderMaterial
  private readonly shafts: Three.ShaderMaterial[] = []
  private readonly mists: Three.ShaderMaterial
  private readonly mistMeshes: Three.Mesh[] = []
  private readonly pollen: Three.ShaderMaterial
  private readonly dust: Three.ShaderMaterial
  private readonly dustPoints: Three.Points
  private readonly leafMaterials: Three.MeshStandardMaterial[] = []
  private readonly floorMaterial: Three.MeshStandardMaterial
  private readonly scratch: Three.Color

  constructor(private readonly library: Cinema2ThreeLibrary, parent: Three.Object3D, banyan: Three.Object3D, foliage: Three.Object3D) {
    const T = library.THREE
    this.scratch = new T.Color()
    this.root = new T.Group(); this.root.name = 'rawr-jungle'
    parent.add(this.root)
    const keep = <V extends { dispose(): void }>(value: V) => { this.own.push(value); return value }
    const texture = (name: string) => {
      const source = mapOf(foliage, name)
      if (!source) return null
      const copy = keep(source.clone()); copy.needsUpdate = true
      return copy
    }

    this.dome = keep(new T.ShaderMaterial({ vertexShader: domeVertex, fragmentShader: domeFragment, side: T.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: { uHaze: { value: new T.Color() }, uSun: { value: new T.Color() }, uFlash: { value: 0 } } }))
    const dome = new T.Mesh(keep(new T.SphereGeometry(100, 48, 24)), this.dome)
    dome.renderOrder = -2; dome.frustumCulled = false
    this.root.add(dome)

    // The floor: flat in the clearing, broken ground beyond it, running out into the fog.
    const floorGeometry = keep(new T.PlaneGeometry(210, 210, 90, 90))
    floorGeometry.rotateX(-Math.PI / 2)
    const points = floorGeometry.getAttribute('position')
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i), z = points.getZ(i), r = Math.hypot(x, z)
      const rough = Math.max(0, Math.min(1, (r - 22) / 14))
      points.setY(i, rough * (Math.sin(x * 0.31) * Math.cos(z * 0.27) * 0.6 + rawrHash(i, 3) * 0.35))
    }
    floorGeometry.computeVertexNormals()
    const ground = texture('ground')
    if (ground) { ground.wrapS = ground.wrapT = T.MirroredRepeatWrapping; ground.repeat.set(17, 17); ground.anisotropy = 8 }
    this.floorMaterial = keep(new T.MeshStandardMaterial({ map: ground, roughness: 0.85, metalness: 0 }))
    const floor = new T.Mesh(floorGeometry, this.floorMaterial)
    floor.receiveShadow = true
    this.root.add(floor)

    this.plantTrees(banyan, keep)
    this.plantFerns(texture('fern'), keep)
    this.plantGrass([texture('grass'), texture('seed')], keep)
    const leafMaps: Three.Texture[] = []
    banyan.traverse(object => { const material = (object as Three.Mesh).material as Three.MeshStandardMaterial | undefined; if (material?.map && material.alphaTest > 0 && !leafMaps.includes(material.map)) leafMaps.push(material.map) })
    const oak = texture('oak')
    if (oak) leafMaps.push(oak)
    this.hangCanopy(leafMaps, keep)
    this.bankShrubs(leafMaps, keep)
    this.hangVines(keep)

    for (let i = 0; i < SHAFTS; i++) {
      const material = keep(new T.ShaderMaterial({ vertexShader: softVertex, fragmentShader: shaftFragment, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false, toneMapped: false, uniforms: { uColor: { value: new T.Color() }, uAmount: { value: 0 } } }))
      const shaft = new T.Mesh(keep(new T.PlaneGeometry(2.2 + rawrHash(i, 41) * 2.6, 30)), material)
      const angle = (i / SHAFTS) * Math.PI * 2 + rawrHash(i, 42) * 0.5, radius = 17 + rawrHash(i, 43) * 12
      shaft.position.set(Math.sin(angle) * radius, 11, Math.cos(angle) * radius)
      shaft.rotation.set(0, angle, 0.35, 'YXZ')
      this.root.add(shaft); this.shafts.push(material)
    }

    this.mists = keep(new T.ShaderMaterial({ vertexShader: softVertex, fragmentShader: mistFragment, transparent: true, depthWrite: false, fog: false, toneMapped: false, uniforms: { uColor: { value: new T.Color() }, uAmount: { value: 0 } } }))
    const bank = keep(new T.PlaneGeometry(18, 4.5))
    for (let i = 0; i < MIST; i++) {
      const mesh = new T.Mesh(bank, this.mists)
      const angle = (i / MIST) * Math.PI * 2, radius = 23 + rawrHash(i, 51) * 14
      mesh.position.set(Math.sin(angle) * radius, 1 + rawrHash(i, 52) * 1.6, Math.cos(angle) * radius)
      mesh.rotation.y = angle
      this.root.add(mesh); this.mistMeshes.push(mesh)
    }

    const motes = (count: number, place: (i: number) => [number, number, number]) => {
      const geometry = keep(new T.BufferGeometry())
      const position = new Float32Array(count * 3), group = new Float32Array(count), seed = new Float32Array(count)
      for (let i = 0; i < count; i++) { position.set(place(i), i * 3); group[i] = i % RAWR_GROUPS; seed[i] = rawrHash(i, 61) }
      geometry.setAttribute('position', new T.BufferAttribute(position, 3))
      geometry.setAttribute('aGroup', new T.BufferAttribute(group, 1))
      geometry.setAttribute('aSeed', new T.BufferAttribute(seed, 1))
      return geometry
    }
    const uniforms = (size: number) => ({ uColor: { value: new T.Color() }, uAmount: { value: 0 }, uSize: { value: size }, uTime: { value: 0 }, uGroups: { value: new Array<number>(RAWR_GROUPS).fill(0) } })
    this.pollen = keep(new T.ShaderMaterial({ vertexShader: moteVertex, fragmentShader: moteFragment, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, toneMapped: false, uniforms: uniforms(3) }))
    const pollen = new T.Points(motes(POLLEN, i => { const a = rawrHash(i, 62) * Math.PI * 2, r = 3 + rawrHash(i, 63) * 27; return [Math.sin(a) * r, 0.3 + rawrHash(i, 64) * 11, Math.cos(a) * r] }), this.pollen)
    pollen.frustumCulled = false
    this.root.add(pollen)
    this.dust = keep(new T.ShaderMaterial({ vertexShader: moteVertex, fragmentShader: dustFragment, transparent: true, depthWrite: false, fog: false, toneMapped: false, uniforms: uniforms(26) }))
    this.dustPoints = new T.Points(motes(DUST, i => { const a = rawrHash(i, 65) * Math.PI * 2, r = 1 + rawrHash(i, 66) * 4; return [Math.sin(a) * r, 0.1 + rawrHash(i, 67) * 0.7, Math.cos(a) * r] }), this.dust)
    this.dustPoints.frustumCulled = false
    this.root.add(this.dustPoints)
  }

  private scatter(geometry: Three.BufferGeometry, material: Three.Material, count: number, place: (i: number, dummy: Three.Object3D) => void) {
    const T = this.library.THREE
    const mesh = new T.InstancedMesh(geometry, material, count)
    const dummy = new T.Object3D()
    for (let i = 0; i < count; i++) { dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); place(i, dummy); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix) }
    mesh.instanceMatrix.needsUpdate = true
    mesh.frustumCulled = false
    this.root.add(mesh)
    this.scatters.push({ mesh, full: count })
    this.own.push(mesh)
  }

  private plantTrees(banyan: Three.Object3D, keep: <V extends { dispose(): void }>(value: V) => V) {
    const T = this.library.THREE
    banyan.updateMatrixWorld(true)
    const box = new T.Box3().setFromObject(banyan)
    const size = box.getSize(new T.Vector3()), centre = box.getCenter(new T.Vector3())
    const unit = 1 / Math.max(0.001, size.y)
    banyan.traverse(object => {
      const source = object as Three.Mesh
      if (!source.isMesh) return
      const geometry = keep(source.geometry.clone())
      // Stored positions may be quantized integers: bake them to floats, standing on y = 0 and one unit tall.
      for (const name of ['position', 'normal', 'uv']) {
        const attribute = geometry.getAttribute(name)
        if (!attribute) continue
        const values = new Float32Array(attribute.count * attribute.itemSize)
        for (let i = 0; i < attribute.count; i++) for (let j = 0; j < attribute.itemSize; j++) values[i * attribute.itemSize + j] = attribute.getComponent(i, j)
        geometry.setAttribute(name, new T.BufferAttribute(values, attribute.itemSize))
      }
      geometry.applyMatrix4(source.matrixWorld)
      geometry.translate(-centre.x, -box.min.y, -centre.z)
      geometry.scale(unit, unit, unit)
      const material = keep((source.material as Three.MeshStandardMaterial).clone())
      if (material.alphaTest > 0) this.leafMaterials.push(material)
      this.scatter(geometry, material, TREES, (i, tree) => {
        // An inner ring of 13 and an outer ring of 17, staggered so trunks cover each other's gaps.
        const inner = i % 30 < 13, n = inner ? 13 : 17, k = inner ? i : i - 13
        const angle = (k / n) * Math.PI * 2 + (inner ? 0.12 : 0.3) + rawrHash(i, 11) * 0.18
        const radius = inner ? 34 + rawrHash(i, 12) * 5 : 50 + rawrHash(i, 12) * 10
        const height = (inner ? 17 : 24) + rawrHash(i, 13) * 6
        tree.position.set(Math.sin(angle) * radius, -0.6, Math.cos(angle) * radius)
        tree.rotation.y = rawrHash(i, 14) * Math.PI * 2
        tree.scale.setScalar(height)
      })
    })
  }

  private plantFerns(map: Three.Texture | null, keep: <V extends { dispose(): void }>(value: V) => V) {
    const T = this.library.THREE
    // One plant: eight arching fronds, each a bent strip wearing one third of the frond sheet (stem at the image's top, tip at its bottom).
    const positions: number[] = [], uvs: number[] = [], index: number[] = [], segments = 7
    for (let f = 0; f < 8; f++) {
      const turn = (f / 8) * Math.PI * 2 + rawrHash(f, 21) * 0.5, lift = 0.75 + rawrHash(f, 22) * 0.5, length = 1.3 + rawrHash(f, 23) * 0.5, third = f % 3
      const start = positions.length / 3
      for (let s = 0; s <= segments; s++) {
        const t = s / segments, out = t * length, y = Math.sin(t * Math.PI * 0.78) * lift - t * t * 0.12, half = 0.04 + Math.sin(Math.min(1, t * 1.1) * Math.PI) * 0.34
        for (const side of [-1, 1]) {
          positions.push(Math.sin(turn) * out + Math.cos(turn) * side * half, y - Math.abs(side) * half * 0.25, Math.cos(turn) * out - Math.sin(turn) * side * half)
          uvs.push((third + (side < 0 ? 0.04 : 0.96)) / 3, 0.02 + t * 0.96)
        }
        if (s) { const b = start + (s - 1) * 2; index.push(b, b + 1, b + 2, b + 1, b + 3, b + 2) }
      }
    }
    const geometry = keep(new T.BufferGeometry())
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
    geometry.setIndex(index)
    geometry.computeVertexNormals()
    const material = keep(new T.MeshStandardMaterial({ map, alphaTest: 0.35, side: T.DoubleSide, roughness: 0.8, color: 0xffffff }))
    this.leafMaterials.push(material)
    this.scatter(geometry, material, FERNS, (i, fern) => {
      const angle = rawrHash(i, 24) * Math.PI * 2
      const radius = 6.5 + Math.pow(rawrHash(i, 25), 0.8) * 34
      // Low near the clearing so no view looks through a fern; tall toward the trees.
      const scale = radius < 17 ? 0.45 + rawrHash(i, 26) * 0.35 : 1.1 + rawrHash(i, 26) * 1.9
      fern.position.set(Math.sin(angle) * radius, -0.05, Math.cos(angle) * radius)
      fern.rotation.y = rawrHash(i, 27) * Math.PI * 2
      fern.scale.setScalar(scale)
    })
  }

  private plantGrass(maps: (Three.Texture | null)[], keep: <V extends { dispose(): void }>(value: V) => V) {
    const T = this.library.THREE
    // A tuft: three crossed cards showing one clump (roots at the top of the sheet, so the card is flipped to stand it up).
    const region: [number, number, number, number][] = [[0.04, 0.5, 0.48, 0.97], [0.06, 0.52, 0.46, 0.99]]
    maps.forEach((map, k) => {
      const [u0, v0, u1, v1] = region[k]!
      const positions: number[] = [], uvs: number[] = [], index: number[] = []
      for (let c = 0; c < 3; c++) {
        const a = (c / 3) * Math.PI, x = Math.cos(a) * 0.5, z = Math.sin(a) * 0.5, start = positions.length / 3
        positions.push(-x, 0, -z, x, 0, z, x, 1, z, -x, 1, -z)
        uvs.push(u0, v0, u1, v0, u1, v1, u0, v1)
        index.push(start, start + 1, start + 2, start, start + 2, start + 3)
      }
      const geometry = keep(new T.BufferGeometry())
      geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
      geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
      geometry.setAttribute('normal', new T.Float32BufferAttribute(Array.from({ length: positions.length / 3 }, () => [0, 1, 0]).flat(), 3))
      geometry.setIndex(index)
      const material = keep(new T.MeshStandardMaterial({ map, alphaTest: 0.3, side: T.DoubleSide, roughness: 0.9 }))
      this.leafMaterials.push(material)
      this.scatter(geometry, material, TUFTS / 2, (i, tuft) => {
        const angle = rawrHash(i, 31 + k) * Math.PI * 2
        const radius = 2.5 + Math.pow(rawrHash(i, 33 + k), 0.75) * 42
        const scale = (radius < 14 ? 0.3 : 0.7) + rawrHash(i, 35 + k) * (radius < 14 ? 0.45 : 1.1)
        tuft.position.set(Math.sin(angle) * radius, -0.04, Math.cos(angle) * radius)
        tuft.rotation.y = rawrHash(i, 37 + k) * Math.PI
        tuft.scale.set(scale * 1.3, scale, scale * 1.3)
      })
    })
  }

  private hangCanopy(maps: Three.Texture[], keep: <V extends { dispose(): void }>(value: V) => V) {
    const T = this.library.THREE
    const card = keep(new T.PlaneGeometry(1, 1))
    maps.forEach((map, k) => {
      const material = keep(new T.MeshStandardMaterial({ map, alphaTest: 0.45, side: T.DoubleSide, roughness: 0.8, emissive: 0x081208, emissiveMap: null }))
      this.leafMaterials.push(material)
      this.scatter(card, material, Math.ceil(CANOPY / maps.length), (i, leaf) => {
        const angle = rawrHash(i, 71 + k) * Math.PI * 2, radius = Math.sqrt(rawrHash(i, 75 + k)) * 46
        // Higher over the clearing (the Canopy view flies under it), hanging lower toward the trees.
        const height = radius < 24 ? 15.5 + rawrHash(i, 79 + k) * 7 : 10 + rawrHash(i, 79 + k) * 12
        leaf.position.set(Math.sin(angle) * radius, height, Math.cos(angle) * radius)
        leaf.rotation.set(-Math.PI / 2 + (rawrHash(i, 83 + k) - 0.5) * 1.5, rawrHash(i, 87 + k) * Math.PI * 2, rawrHash(i, 91 + k) * Math.PI * 2)
        leaf.scale.setScalar(4 + rawrHash(i, 95 + k) * 5)
      })
    })
  }

  /** Undergrowth between the clearing and the trees: it breaks the line where the floor meets the far haze. */
  private bankShrubs(maps: Three.Texture[], keep: <V extends { dispose(): void }>(value: V) => V) {
    const T = this.library.THREE
    const card = keep(new T.PlaneGeometry(1, 1))
    maps.forEach((map, k) => {
      const material = keep(new T.MeshStandardMaterial({ map, alphaTest: 0.45, side: T.DoubleSide, roughness: 0.85 }))
      this.leafMaterials.push(material)
      this.scatter(card, material, Math.ceil(SHRUBS / maps.length), (i, shrub) => {
        const angle = rawrHash(i, 111 + k) * Math.PI * 2, radius = 24 + rawrHash(i, 115 + k) * 40
        const scale = 2.5 + rawrHash(i, 119 + k) * 3.5 + (radius > 40 ? 2 : 0)
        shrub.position.set(Math.sin(angle) * radius, scale * 0.3, Math.cos(angle) * radius)
        // Turned toward the clearing, so each card is seen face on.
        shrub.rotation.set((rawrHash(i, 123 + k) - 0.5) * 0.5, angle + Math.PI + (rawrHash(i, 127 + k) - 0.5) * 1.1, (rawrHash(i, 131 + k) - 0.5) * 2.4)
        shrub.scale.setScalar(scale)
      })
    })
  }

  private hangVines(keep: <V extends { dispose(): void }>(value: V) => V) {
    const T = this.library.THREE
    const curve = new T.CatmullRomCurve3([new T.Vector3(0, 0, 0), new T.Vector3(0.05, -0.3, 0.02), new T.Vector3(-0.04, -0.65, -0.03), new T.Vector3(0.02, -1, 0)])
    const geometry = keep(new T.TubeGeometry(curve, 24, 0.008, 5, false))
    const material = keep(new T.MeshStandardMaterial({ color: 0x25301a, roughness: 0.95 }))
    this.scatter(geometry, material, VINES, (i, vine) => {
      const angle = rawrHash(i, 101) * Math.PI * 2, radius = 22 + rawrHash(i, 102) * 14
      vine.position.set(Math.sin(angle) * radius, 19, Math.cos(angle) * radius)
      vine.rotation.y = rawrHash(i, 103) * Math.PI * 2
      vine.scale.set(8, 8 + rawrHash(i, 104) * 9, 8)
    })
  }

  apply(look: RawrPerformance, quality: Cinema2RenderQualityLevel) {
    const T = this.library.THREE, { palette } = look
    const paint = (color: Three.Color, value: Cinema2Color) => color.setRGB(value[0], value[1], value[2], T.SRGBColorSpace)
    const share = DETAIL[quality] * look.density
    for (const { mesh, full } of this.scatters) mesh.count = Math.max(1, Math.round(full * (mesh.geometry.getAttribute('position').count > 2000 ? Math.max(0.75, share) : share)))
    const dome = this.dome.uniforms
    paint(dome.uHaze!.value, palette.haze); paint(dome.uSun!.value, palette.sun)
    if (look.light === 'day') (dome.uHaze!.value as Three.Color).multiplyScalar(1.6)
    dome.uFlash!.value = look.flash * 0.5
    paint(this.floorMaterial.color, palette.ground)
    for (const material of this.leafMaterials) paint(material.color, palette.canopy)
    this.shafts.forEach((material, i) => {
      paint(material.uniforms.uColor!.value, palette.sun)
      material.uniforms.uAmount!.value = look.shafts * look.intensity * (0.05 + 0.22 * look.groups[i % RAWR_GROUPS]!)
    })
    paint(this.mists.uniforms.uColor!.value, palette.haze)
    ;(this.mists.uniforms.uColor!.value as Three.Color).lerp(paint(this.scratch, palette.sun), 0.22)
    this.mists.uniforms.uAmount!.value = look.mistAmount * Math.min(1.2, look.mist) * 0.45
    this.mistMeshes.forEach((mesh, i) => { mesh.position.y = 1 + rawrHash(i, 52) * 1.6 + Math.sin(look.time * 0.2 + i) * 0.35 })
    for (const material of [this.pollen, this.dust]) {
      material.uniforms.uTime!.value = look.time
      const groups = material.uniforms.uGroups!.value as number[]
      for (let i = 0; i < RAWR_GROUPS; i++) groups[i] = look.groups[i]!
    }
    paint(this.pollen.uniforms.uColor!.value, palette.pollen)
    this.pollen.uniforms.uAmount!.value = look.pollen * look.intensity
    paint(this.dust.uniforms.uColor!.value, palette.ground)
    ;(this.dust.uniforms.uColor!.value as Three.Color).multiplyScalar(0.45)
    this.dust.uniforms.uAmount!.value = Math.min(1, look.stomp * 0.6 + look.shake)
    this.dustPoints.scale.setScalar(1 + (1 - Math.min(1, look.shake)) * 0.4)
  }

  triangles() {
    let sum = 0
    for (const { mesh } of this.scatters) sum += ((mesh.geometry.getIndex()?.count ?? mesh.geometry.getAttribute('position').count) / 3) * mesh.count
    return Math.round(sum)
  }

  dispose() {
    for (const item of this.own) item.dispose()
    this.own.length = 0
    this.root.removeFromParent()
  }
}
