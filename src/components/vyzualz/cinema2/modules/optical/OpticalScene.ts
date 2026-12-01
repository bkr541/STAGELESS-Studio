import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { blendOpticalPose, clamp01, OPTICAL_PROFILES } from './OpticalDomain'
import type { OpticalPerformance } from './OpticalPerformance'

const MAX = 36, SEGMENTS = 12, TAU = Math.PI * 2
/** Original scene content only. Camera, lighting, rendering and effects belong to the shared engine. */
export class OpticalScene {
  private readonly geometries = new Set<Three.BufferGeometry>()
  private readonly materials = new Set<Three.Material>()
  private readonly body: Three.InstancedMesh<Three.BoxGeometry, Three.MeshStandardMaterial>
  private readonly leds: Three.InstancedMesh<Three.BoxGeometry, Three.MeshBasicMaterial>
  private readonly caps: Three.InstancedMesh<Three.BoxGeometry, Three.MeshStandardMaterial>
  private readonly glow: Three.InstancedMesh<Three.PlaneGeometry, Three.ShaderMaterial>
  private readonly cage: Three.LineSegments<Three.BufferGeometry, Three.LineBasicMaterial>
  private readonly panels: Three.Mesh<Three.BufferGeometry, Three.MeshStandardMaterial>
  private readonly dummy: Three.Object3D
  private readonly part: Three.Object3D
  private readonly color: Three.Color
  private readonly second: Three.Color
  private readonly matrix: Three.Matrix4
  private disposed = false
  private count = MAX
  private dimensions: { width: number; thickness: number; length: number }[] = []

  constructor(private readonly lib: Cinema2ThreeLibrary, private readonly root: Three.Object3D) {
    const T = lib.THREE
    this.dummy = new T.Object3D(); this.part = new T.Object3D(); this.color = new T.Color(); this.second = new T.Color(); this.matrix = new T.Matrix4()
    const box = this.geo(new T.BoxGeometry(1, 1, 1))
    this.body = new T.InstancedMesh(box, this.mat(new T.MeshStandardMaterial({ color: 0x132327, metalness: .72, roughness: .29 })), MAX)
    this.body.castShadow = true; this.body.receiveShadow = true; this.body.name = 'optical-metal-housings'
    this.leds = new T.InstancedMesh(box, this.mat(new T.MeshBasicMaterial({ color: 0xffffff })), MAX * SEGMENTS)
    this.leds.name = 'optical-addressable-led-segments'
    this.caps = new T.InstancedMesh(box, this.mat(new T.MeshStandardMaterial({ color: 0x263d42, metalness: .8, roughness: .2 })), MAX * 2)
    this.caps.castShadow = true; this.caps.name = 'optical-end-caps'
    const glowMaterial = this.mat(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { strength: { value: .3 } },
      vertexShader: `varying vec2 vUv; varying vec3 vTint; void main(){ vUv=uv; vTint=instanceColor; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 vUv; varying vec3 vTint; uniform float strength; void main(){ vec2 q=(vUv-.5)*2.; float halo=exp(-q.x*q.x*5.-q.y*q.y*2.5)*pow(max(0.,1.-dot(q,q)*.5),2.); gl_FragColor=vec4(vTint,halo*strength); #include <colorspace_fragment> }`.replace('#include <colorspace_fragment> }', '\n#include <colorspace_fragment>\n}'),
    }))
    this.glow = new T.InstancedMesh(this.geo(new T.PlaneGeometry(1, 1)), glowMaterial, MAX)
    this.glow.name = 'optical-local-light-volumes'; this.glow.renderOrder = 2
    // Allocate instanceColor before compiling the instanced glow shader.
    for (const mesh of [this.body, this.leds, this.caps, this.glow]) {
      mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, this.color.setRGB(1, 1, 1))
      root.add(mesh)
    }
    const lines: number[] = [], facets: number[] = []
    const point = (i: number, bank: number) => { const a = i * TAU / 12 + bank * .21; return [Math.cos(a) * (6.1 + bank * .3), Math.sin(a) * (6.1 + bank * .3), 1.5 - bank * 4.5] }
    for (let bank = 0; bank < 4; bank++) for (let i = 0; i < 12; i++) {
      const a = point(i, bank), b = point(i + 1, bank), c = point(i + (i % 3 === 0 ? 5 : 2), Math.min(bank + 1, 3))
      lines.push(...a, ...b, ...a, ...c)
      if (i % 3 === 0 && bank < 3) facets.push(...a, ...b, ...c)
    }
    this.cage = new T.LineSegments(this.geo(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(lines, 3))), this.mat(new T.LineBasicMaterial({ color: 0x24505b, transparent: true, opacity: .6 })))
    this.cage.name = 'optical-triangulated-framework'
    const facetGeometry = this.geo(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(facets, 3))); facetGeometry.computeVertexNormals()
    this.panels = new T.Mesh(facetGeometry, this.mat(new T.MeshStandardMaterial({ color: 0x102027, metalness: .65, roughness: .3, side: T.DoubleSide, transparent: true, opacity: .8 })))
    this.panels.name = 'optical-faceted-panels'; this.panels.receiveShadow = true
    root.add(this.cage, this.panels)
  }
  private geo<G extends Three.BufferGeometry>(g: G): G { this.geometries.add(g); return g }
  private mat<M extends Three.Material>(m: M): M { this.materials.add(m); return m }
  private tint(color: Three.Color, p: OpticalPerformance, role: Parameters<OpticalPerformance['color']>[0]) {
    const c = p.color(role); color.setRGB(c[0]!, c[1]!, c[2]!, this.lib.THREE.SRGBColorSpace)
  }
  private setPart(mesh: Three.InstancedMesh, index: number, x: number, y: number, z: number, sx: number, sy: number, sz: number) {
    this.part.position.set(x, y, z); this.part.rotation.set(0, 0, 0); this.part.scale.set(sx, sy, sz); this.part.updateMatrix()
    this.matrix.multiplyMatrices(this.dummy.matrix, this.part.matrix); mesh.setMatrixAt(index, this.matrix)
  }
  apply(p: OpticalPerformance, quality: string) {
    if (this.disposed) return
    const n = (key: string, fallback: number, min = 0, max = 1) => p.n(key, fallback, min, max)
    const a = (key: string) => p.response[key] ?? 0
    const motion = p.safety * n('movement', .65), phase = p.phase, weights = p.weights
    const gain = n('intensity', .75) * (1 - .93 * a('silence'))
    const count = Math.min(quality === 'low' ? 24 : MAX, Math.round(n('strip-count', 30, 6, MAX)))
    this.count = count; this.dimensions = []
    this.body.count = this.glow.count = count; this.caps.count = count * 2; this.leds.count = count * SEGMENTS
    this.tint(this.body.material.color, p, 'structural'); this.body.material.metalness = .2 + n('reflection', .45) * .7
    this.tint(this.caps.material.color, p, 'structural'); this.caps.material.color.multiplyScalar(1.8)
    this.tint(this.cage.material.color, p, 'structural'); this.cage.material.color.multiplyScalar(2.8)
    this.cage.material.opacity = n('framework', .65); this.cage.visible = this.cage.material.opacity > 0
    this.tint(this.panels.material.color, p, 'structural'); this.panels.material.color.multiplyScalar(.7)
    this.panels.material.opacity = n('panels', .8); this.panels.visible = this.panels.material.opacity > 0
    this.panels.material.metalness = .15 + .8 * n('reflection', .45)
    this.cage.scale.z = this.panels.scale.z = n('spatial-depth', 1, .5, 1.5)
    this.cage.rotation.z = this.panels.rotation.z = Math.sin(phase * .035) * .16 * motion
    this.glow.material.uniforms.strength!.value = n('beam-glow', .35) * gain * (.85 + .3 * a('energy'))
    this.glow.visible = n('beam-glow', .35) > 0
    const contrast = n('segment-contrast', .65), chase = n('led-chase', .65), accent = n('accent-amount', .4)
    for (let i = 0; i < count; i++) {
      const profile = OPTICAL_PROFILES[i % 3]!, pose = blendOpticalPose(weights, phase, i)
      // The program's rest shape remains visible with Movement=0. Motion and audio add around that shape.
      const rest = blendOpticalPose(weights, 0, i)
      const breathe = 1 + motion * (.12 * a('bass') - .16 * a('build') + .20 * a('drop') + .04 * a('phrase'))
      const spread = n('spread', 1, .65, 1.4) * breathe
      const blend = (key: 'x' | 'y' | 'z' | 'rx' | 'ry' | 'rz') => rest[key] + (pose[key] - rest[key]) * motion * (1 - .45 * a('vocal'))
      this.dummy.position.set(blend('x') * spread, blend('y') * spread, blend('z') * n('spatial-depth', 1, .5, 1.5))
      this.dummy.rotation.set(blend('rx'), blend('ry'), blend('rz'))
      this.dummy.scale.set(1, 1, 1); this.dummy.updateMatrix()
      const length = (1.1 + (i * 7 % 11) / 10 * 1.6) * n('strip-length', 1, .5, 1.6)
      const width = profile.width * n('strip-width', 1, .5, 2), thickness = profile.thickness * n('strip-thickness', 1, .5, 2)
      this.dimensions.push({ width, thickness, length })
      this.setPart(this.body, i, 0, 0, 0, width * 1.55 + .03, length + .18, thickness)
      for (let cap = 0; cap < 2; cap++) this.setPart(this.caps, i * 2 + cap, 0, (cap ? 1 : -1) * (length / 2 + .07), 0, width * 1.8 + .03, .16, thickness * 1.15)
      const bank = Math.floor(i / 12), slot = i % 12, hit = clamp01((slot % 2 ? a('snare') : a('kick')) * .8 + a('downbeat') * .4 + a('drop') * .7) * accent
      this.tint(this.color, p, bank % 2 ? 'secondary' : 'primary'); this.tint(this.second, p, 'accent')
      for (let segment = 0; segment < SEGMENTS; segment++) {
        const u = segment / SEGMENTS, wave = .5 + .5 * Math.cos((u - pose.chase) * TAU)
        const lit = (1 - chase) + chase * ((1 - contrast) + contrast * Math.pow(wave, 3))
        const voice = 1 - .35 * a('vocal') * (segment % 3 ? 1 : 0)
        const brightness = gain * (1.6 + pose.light * 1.5 + a('energy') * .5) * (lit * voice + hit + a('high') * .12 * (segment % 2))
        this.second.lerpColors(this.color, this.paletteColor(p, 'accent'), hit * (segment % 3 === 0 ? .65 : .15) + (segment === 0 || segment === 11 ? .28 : 0))
        this.second.multiplyScalar(brightness); this.leds.setColorAt(i * SEGMENTS + segment, this.second)
        this.setPart(this.leds, i * SEGMENTS + segment, 0, (u + .5 / SEGMENTS - .5) * length, thickness / 2 + .009, width, length / SEGMENTS * .89, .018)
      }
      this.tint(this.color, p, 'atmosphere-tint'); this.color.multiplyScalar(2.2 + hit * .8)
      this.glow.setColorAt(i, this.color)
      this.setPart(this.glow, i, 0, 0, -thickness * .55, 1.4 + width * 5, length * 1.8, 1)
    }
    for (const mesh of [this.body, this.leds, this.caps, this.glow]) { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true }
  }
  private paletteColor(p: OpticalPerformance, role: Parameters<OpticalPerformance['color']>[0]): Three.Color {
    // Reuse one scratch; never allocate per LED segment.
    if (!this.paletteScratchColor) this.paletteScratchColor = new this.lib.THREE.Color()
    this.tint(this.paletteScratchColor, p, role); return this.paletteScratchColor
  }
  private paletteScratchColor: Three.Color | null = null
  inspect() { return { stripCount: this.count, ledSegments: this.count * SEGMENTS, profiles: OPTICAL_PROFILES, dimensions: this.dimensions, procedural: true, geometry: 'original-led-chamber' } }
  dispose() {
    if (this.disposed) return; this.disposed = true
    for (const mesh of [this.body, this.leds, this.caps, this.glow]) mesh.dispose()
    for (const g of this.geometries) g.dispose()
    for (const m of this.materials) m.dispose()
    this.root.clear()
  }
}
