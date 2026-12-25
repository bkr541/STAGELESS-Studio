/**
 * Bass Sigil's blue orbs. The source model merges them into two particle meshes; here each orb is its own instance, circling the sphere's centre on its
 * own tilted orbit while turning on its own axis. The active pattern adds its movement and a travelling light wave, and the shared audio channels
 * light the orbs by register: bass and kick, mids and snare, highs.
 */
import type * as THREE from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { BassSigilPattern } from './Cinema2BassSigilMotion'

export const BASS_SIGIL_ORB_CHANNELS = ['orbBass', 'orbMid', 'orbHigh', 'orbKick', 'orbSnare', 'orbDrop'] as const
/** Vertices of one orb in the source meshes (a 20-face solid, unindexed). */
const ORB_VERTICES = 60

export interface BassSigilOrbFrame {
  pattern: BassSigilPattern
  /** The pattern being left and how far the change has gone (0-1). */
  from: BassSigilPattern | null
  blend: number
  /** Continuous musical phase: orbit and spin. */
  orbit: number
  /** Phase of the pattern's accents (restarts on a performed drop). */
  accent: number
  extent: number
  depth: number
  density: number
  bass: number; mid: number; high: number; kick: number; snare: number; drop: number
}

interface Orb {
  home: THREE.Vector3
  radius: number
  axis: THREE.Vector3
  speed: number
  spinAxis: THREE.Vector3
  spin: number
  register: 0 | 1 | 2
  /** Stable 0-1 values for spreading phases. */
  a: number
  b: number
}

const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
const wave = (x: number) => .5 + .5 * Math.cos(x)

export class BassSigilOrbs {
  private readonly orbs: Orb[] = []
  private readonly core: THREE.InstancedMesh
  private readonly halo: THREE.InstancedMesh
  private readonly glow: THREE.InstancedBufferAttribute
  private readonly light: THREE.InstancedBufferAttribute
  private readonly haloMaterial: THREE.ShaderMaterial
  private readonly object: THREE.Object3D
  private readonly point: THREE.Vector3
  private readonly other: THREE.Vector3
  private readonly up: THREE.Vector3

  /** Takes the source meshes' place under `parent`; their shared material keeps Particle colour and Intensity. */
  constructor(library: Cinema2ThreeLibrary, private readonly parent: THREE.Object3D, sources: readonly THREE.Mesh[], private readonly centre: THREE.Vector3, material: THREE.MeshStandardMaterial) {
    const T = library.THREE
    this.object = new T.Object3D(); this.point = new T.Vector3(); this.other = new T.Vector3(); this.up = new T.Vector3(0, 1, 0)
    parent.updateWorldMatrix(true, true)
    const toParent = parent.matrixWorld.clone().invert()
    let unit: THREE.BufferGeometry | null = null
    const groups = sources.map(mesh => {
      const position = mesh.geometry.getAttribute('position'), index = mesh.geometry.getIndex()
      const total = index?.count ?? position.count, found: { home: THREE.Vector3; radius: number }[] = []
      const matrix = toParent.clone().multiply(mesh.matrixWorld)
      for (let start = 0; start + ORB_VERTICES <= total; start += ORB_VERTICES) {
        const points = Array.from({ length: ORB_VERTICES }, (_, i) => new T.Vector3().fromBufferAttribute(position, index ? index.getX(start + i) : start + i).applyMatrix4(matrix))
        const home = points.reduce((sum, p) => sum.add(p), new T.Vector3()).divideScalar(points.length)
        const radius = Math.max(...points.map(p => p.distanceTo(home)))
        unit ??= new T.BufferGeometry().setFromPoints(points.map(p => p.clone().sub(home).divideScalar(radius)))
        found.push({ home: home.sub(centre), radius })
      }
      return found
    })
    // Interleaved, so lowering Particle Density thins both of the source's clouds evenly.
    const count = Math.max(0, ...groups.map(group => group.length))
    for (let i = 0; i < count; i++) for (const group of groups) {
      const found = group[i]
      if (!found) continue
      const n = this.orbs.length, direction = (k: number) => new T.Vector3(hash(n * 9 + k) - .5, hash(n * 9 + k + 1) - .5, hash(n * 9 + k + 2) - .5).normalize()
      // Orbit axes lean up to about 55 degrees from vertical, in either direction of travel.
      const axis = direction(1).multiplyScalar(1.4).add(this.up).normalize()
      this.orbs.push({
        ...found, axis, speed: (.07 + hash(n * 9 + 4) * .16) * (hash(n * 9 + 5) < .5 ? -1 : 1),
        spinAxis: direction(6), spin: .7 + hash(n * 9 + 3) * 1.3, register: (n % 3) as 0 | 1 | 2, a: hash(n * 9 + 7), b: hash(n * 9 + 8),
      })
    }
    const shape: THREE.BufferGeometry = unit ?? new T.BufferGeometry()
    shape.computeVertexNormals()
    this.glow = new T.InstancedBufferAttribute(new Float32Array(this.orbs.length), 1); this.glow.setUsage(T.DynamicDrawUsage)
    shape.setAttribute('aGlow', this.glow)
    material.flatShading = true; material.depthWrite = false
    material.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;')
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;')
        // Each facet is lit by its own angle, so an orb turning on its axis visibly turns.
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float facet = max(0., dot(normal, normalize(vec3(.6, .65, .45))));
          float edge = 1.0 - abs(dot(normal, normalize(vViewPosition)));
          float shade = .08 + 1.6 * facet * facet * facet + .45 * edge * edge;
          totalEmissiveRadiance *= vGlow * shade;
          totalEmissiveRadiance += vec3(.45, .65, 1.) * emissive.b * max(0., vGlow - 1.2) * .5 * facet * facet * facet;
          diffuseColor.rgb *= .35 + facet;
          diffuseColor.a = min(1., diffuseColor.a * (1.6 + vGlow));`)
    }
    material.customProgramCacheKey = () => 'bass-sigil-orb'
    material.needsUpdate = true

    const quad = new T.PlaneGeometry(2, 2)
    this.light = new T.InstancedBufferAttribute(new Float32Array(this.orbs.length), 1); this.light.setUsage(T.DynamicDrawUsage)
    quad.setAttribute('aLight', this.light)
    this.haloMaterial = new T.ShaderMaterial({
      // The colour is the orbs' own emissive, so Particle colour and Intensity carry to the halo.
      uniforms: { uColor: { value: material.emissive } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `attribute float aLight; varying float vLight; varying vec2 vAt;
        void main() {
          vLight = aLight; vAt = position.xy;
          vec4 centre = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.);
          float size = length((modelMatrix * instanceMatrix)[0].xyz);
          centre.xy += position.xy * size;
          gl_Position = projectionMatrix * centre;
        }`,
      fragmentShader: `uniform vec3 uColor; varying float vLight; varying vec2 vAt;
        void main() {
          float falloff = max(0., 1. - length(vAt));
          gl_FragColor = vec4(uColor * vLight * falloff * falloff, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })
    this.core = new T.InstancedMesh(shape, material, this.orbs.length); this.core.name = 'bass-sigil-orbs'
    this.halo = new T.InstancedMesh(quad, this.haloMaterial, this.orbs.length); this.halo.name = 'bass-sigil-orb-halos'
    for (const mesh of [this.core, this.halo]) { mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); parent.add(mesh) }
    for (const mesh of sources) mesh.removeFromParent()
  }

  /** Where one orb is under a pattern (relative to the centre, into `out`) and how strongly that pattern's wave lights it. */
  private choreograph(pattern: BassSigilPattern, orb: Orb, index: number, f: BassSigilOrbFrame, out: THREE.Vector3): number {
    const t = f.orbit, reach = .4 + f.extent
    // Every orb keeps its own orbit; the pattern moves on top of it.
    out.copy(orb.home).applyAxisAngle(orb.axis, t * orb.speed * (pattern === 'orbital-weave' ? 2.4 : 1))
    const azimuth = Math.atan2(out.x, out.z), flat = Math.hypot(out.x, out.z)
    switch (pattern) {
      case 'reference-vortex':
        out.applyAxisAngle(this.up, t * (.08 + .5 / (1 + flat * .5)))
        return wave(Math.atan2(out.x, out.z) * 2 + flat * 1.1 - t * 2) ** 3
      case 'countercurrent': {
        const side = index % 2 ? -1 : 1
        out.applyAxisAngle(this.up, t * .32 * side)
        return wave(f.accent * 2 + (side > 0 ? 0 : Math.PI)) ** 2
      }
      case 'axial-pressure':
        out.z *= 1 - .45 * reach * wave(f.accent * 1.5 + out.y * .5)
        out.x *= 1 + .12 * reach * wave(f.accent * 1.5 + Math.PI)
        return wave(orb.home.z * .9 - t * 3) ** 4
      case 'orbital-weave':
        return wave(f.accent * 2 - index % 3 * Math.PI * 2 / 3) ** 3
      case 'broken-crown':
        out.applyAxisAngle(this.up, t * .12)
        out.y += Math.sin(azimuth * 3 + t) * reach * 1.3
        return wave(azimuth * 6 - t * 2) ** 5
      case 'tidal-ribbon':
        out.y += Math.sin(azimuth * 2 + t * 1.3) * reach * 1.6
        out.multiplyScalar(1 + .14 * reach * Math.sin(azimuth * 3 - t))
        return wave(azimuth * 2 + t * 1.3 - Math.PI / 2) ** 3
      case 'lens-collapse':
        out.multiplyScalar(.82 - .2 * reach * wave(f.accent + orb.a * .6))
        return Math.max(0, 1 - out.length() / 6) * (.6 + .4 * wave(f.accent * 3))
      case 'shock-bloom': {
        const burst = wave(f.accent - orb.a * .5) ** 4
        out.multiplyScalar(1 + .45 * reach * burst)
        return burst
      }
    }
  }

  apply(f: BassSigilOrbFrame) {
    const changing = f.from !== null && f.blend < 1
    const visible = Math.floor(this.orbs.length * f.density)
    for (let i = 0; i < visible; i++) {
      const orb = this.orbs[i]!
      let light = this.choreograph(f.pattern, orb, i, f, this.point)
      if (changing) {
        const before = this.choreograph(f.from!, orb, i, f, this.other)
        this.point.lerpVectors(this.other, this.point, f.blend)
        light = before + (light - before) * f.blend
      }
      const register = orb.register === 0 ? f.bass : orb.register === 1 ? f.mid : f.high
      const hit = orb.register === 0 ? f.kick : orb.register === 1 ? f.snare : (f.kick + f.snare) * .25
      this.point.multiplyScalar(1 + (orb.register === 0 ? .14 * f.kick : 0) + .28 * f.drop)
      this.point.z *= f.depth
      const glow = .45 + light * 1.1 + register * (.5 + orb.b) * .9 + hit * 1.8 + f.drop * 2
      const size = orb.radius * (1 + .25 * light + .2 * register + .5 * hit + .55 * f.drop)
      this.object.position.copy(this.point).add(this.centre)
      this.object.quaternion.setFromAxisAngle(orb.spinAxis, orb.a * Math.PI * 2 + f.orbit * orb.spin + f.snare * .9)
      this.object.scale.setScalar(size); this.object.updateMatrix(); this.core.setMatrixAt(i, this.object.matrix)
      this.object.scale.setScalar(size * (2.6 + .5 * glow)); this.object.updateMatrix(); this.halo.setMatrixAt(i, this.object.matrix)
      this.glow.setX(i, glow); this.light.setX(i, Math.min(1.6, .12 + glow * glow * .09))
    }
    for (const mesh of [this.core, this.halo]) { mesh.count = visible; mesh.instanceMatrix.needsUpdate = true }
    this.glow.needsUpdate = true; this.light.needsUpdate = true
  }

  dispose() {
    for (const mesh of [this.core, this.halo]) { this.parent.remove(mesh); mesh.geometry.dispose(); mesh.dispose() }
    this.haloMaterial.dispose()
  }
}
