import type * as Three from 'three'
import type { ThunderGodMerge } from '../thunderGod/ThunderGodBuilder'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { createAfterstreetBeam, type AfterstreetBeam } from './AfterstreetBeam'
import { AS_MOON } from './AfterstreetDomain'
import { AfterstreetSkyline } from './AfterstreetSkyline'

/**
 * Everything beyond the alley: a night sky with cloud, stars and a moon, the city's skyline (`AfterstreetSkyline`) with warning lamps
 * on its masts, searchlights and a passing plane.
 */
export interface AfterstreetSkyLook {
  timeSec: number
  beat: number
  blue: Three.Color; pink: Three.Color; warm: Three.Color; night: Three.Color
  /** Music, already scaled: 0 with no source. */
  bass: number; mid: number; high: number; energy: number; downbeat: number; drop: number
  /** Master dimmer, 0 to 1. */
  dimmer: number
  haze: number
}

const DOME_VERTEX = `
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`

const DOME_FRAGMENT = `
  uniform vec3 night, glowLow, glowHigh, moonDir;
  uniform float time, veil;
  varying vec3 vWorld;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 17.3; a *= 0.5; }
    return v;
  }
  void main() {
    vec3 dir = normalize(vWorld - cameraPosition);
    float up = clamp(dir.y, 0.0, 1.0);
    vec3 color = mix(night * 1.1, night * 0.25, smoothstep(0.1, 0.7, up));
    // The city's own light banked along the horizon.
    float low = exp(-up * 5.5);
    color += mix(glowHigh, glowLow, low) * (0.1 + low);

    // Cloud on a flat ceiling, drifting.
    vec2 sheet = dir.xz / (up + 0.2) * 2.2 + vec2(time * 0.018, time * 0.006);
    float body = fbm(sheet + fbm(sheet * 1.7) * 0.9);
    float cloud = smoothstep(0.4, 0.68, body) * smoothstep(0.03, 0.18, up);

    // Stars, hidden by the cloud and washed out low down.
    vec2 cell = vec2(atan(dir.x, -dir.z), asin(dir.y)) * 140.0, id = floor(cell);
    float pick = hash(id);
    float star = step(0.975, pick) * smoothstep(0.32, 0.05, length(fract(cell) - 0.5 - (vec2(hash(id + 7.0), hash(id + 13.0)) - 0.5) * 0.5));
    float twinkle = 0.65 + 0.35 * sin(time * (1.5 + pick * 3.0) + pick * 60.0);
    color += vec3(0.75, 0.82, 1.0) * star * twinkle * (pick - 0.975) * 55.0 * smoothstep(0.1, 0.45, up) * (1.0 - cloud);

    // The moon, its face mottled, behind a soft halo.
    float away = distance(dir, moonDir);
    const float R = 0.034;
    float disc = smoothstep(R, R * 0.93, away);
    vec3 face = normalize(dir - moonDir * dot(dir, moonDir) + 1e-5);
    vec2 on = (dir - moonDir).xy / R;
    float craters = fbm(on * 2.6 + 4.0) * 0.7 + fbm(on * 7.0) * 0.3;
    color = mix(color, vec3(1.0, 0.95, 0.86) * (0.35 + craters * 1.05), disc * (1.0 - cloud * 0.45));
    color += vec3(0.55, 0.62, 0.85) * (exp(-away * 17.0) * 0.28 + exp(-away * 60.0) * 0.3) * (1.0 - disc) * (0.6 + 0.4 * face.y);

    // Lit from below by the city, and rimmed by the moon where it passes near.
    float belly = fbm(sheet * 2.6 + 9.0);
    vec3 lit = night * 1.0 + mix(glowHigh, glowLow, clamp(low + belly - 0.45, 0.0, 1.0)) * (0.35 + 1.5 * belly * belly + low)
      + vec3(0.5, 0.56, 0.78) * exp(-away * 5.0) * 0.6 * smoothstep(0.74, 0.44, body);
    color = mix(color, lit, cloud * 0.92 * (1.0 - disc * 0.6));
    color += glowLow * veil * low * 0.12;
    gl_FragColor = vec4(color, 1.0);
  }`

const seeded = (seed: number) => () => {
  let t = (seed = (seed + 0x6d2b79f5) | 0)
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export class AfterstreetSky {
  readonly group: Three.Group
  private readonly geometries = new Set<Three.BufferGeometry>()
  private readonly materials = new Set<Three.Material>()
  private readonly dome: Three.ShaderMaterial
  private readonly skyline: AfterstreetSkyline
  private readonly beacons: Three.InstancedMesh
  private readonly plane: Three.InstancedMesh
  private readonly searchlights: AfterstreetBeam[] = []
  private readonly dummy: Three.Object3D
  private readonly color: Three.Color

  constructor(private readonly library: Cinema2ThreeLibrary, merge: ThunderGodMerge, parent: Three.Object3D, brick: Three.Texture, stone: Three.Texture) {
    const T = library.THREE
    this.group = new T.Group(); this.group.name = 'afterstreet-sky'; parent.add(this.group)
    this.dummy = new T.Object3D(); this.color = new T.Color()

    this.dome = new T.ShaderMaterial({
      uniforms: {
        night: { value: new T.Color() }, glowLow: { value: new T.Color() }, glowHigh: { value: new T.Color() },
        moonDir: { value: new T.Vector3(...AS_MOON).normalize() }, time: { value: 0 }, veil: { value: 0 },
      },
      vertexShader: DOME_VERTEX, fragmentShader: DOME_FRAGMENT, side: T.BackSide, depthWrite: false,
    })
    this.materials.add(this.dome)
    const domeGeometry = new T.SphereGeometry(90, 48, 24); this.geometries.add(domeGeometry)
    const dome = new T.Mesh(domeGeometry, this.dome); dome.name = 'afterstreet-dome'; dome.renderOrder = -10; dome.frustumCulled = false
    this.group.add(dome)

    this.skyline = new AfterstreetSkyline(library, merge, this.group, brick, stone, seeded(4711))

    const lamp = (name: string) => { const m = new T.MeshBasicMaterial({ color: 0xffffff }); m.name = name; this.materials.add(m); return m }
    const instanced = (geometry: Three.BufferGeometry, material: Three.Material, count: number) => {
      this.geometries.add(geometry)
      const mesh = new T.InstancedMesh(geometry, material, count)
      mesh.frustumCulled = false
      for (let i = 0; i < count; i++) mesh.setColorAt(i, this.color.setRGB(0, 0, 0))
      this.group.add(mesh)
      return mesh
    }
    const put = (mesh: Three.InstancedMesh, i: number, x: number, y: number, z: number, sx = 1, sy = 1) => {
      this.dummy.position.set(x, y, z); this.dummy.scale.set(sx, sy, 1); this.dummy.updateMatrix(); mesh.setMatrixAt(i, this.dummy.matrix)
    }
    this.beacons = instanced(new T.SphereGeometry(0.11, 8, 6), lamp('mast beacons'), this.skyline.beacons.length)
    this.skyline.beacons.forEach((at, i) => put(this.beacons, i, ...at))
    this.plane = instanced(new T.SphereGeometry(0.1, 8, 6), lamp('plane lights'), 3)

    for (const x of [-13, 14]) {
      const beam = createAfterstreetBeam(library, 2.4, 30)
      beam.mesh.position.set(x, 8, -30); this.geometries.add(beam.geometry); this.materials.add(beam.material)
      this.group.add(beam.mesh); this.searchlights.push(beam)
    }
  }

  apply(look: AfterstreetSkyLook) {
    const { timeSec: time, dimmer } = look, u = this.dome.uniforms
    u.night!.value.copy(look.night)
    u.glowLow!.value.copy(look.pink).lerp(look.warm, 0.45).multiplyScalar(0.2 + 0.08 * look.energy)
    u.glowHigh!.value.copy(look.blue).lerp(look.pink, 0.4).multiplyScalar(0.06 + 0.05 * look.energy)
    u.time!.value = time; u.veil!.value = look.haze

    this.skyline.apply({
      timeSec: time, night: look.night, warm: look.warm, blue: look.blue, pink: look.pink, glowLow: u.glowLow!.value, glowHigh: u.glowHigh!.value,
      bass: look.bass, mid: look.mid, high: look.high, energy: look.energy, downbeat: look.downbeat, drop: look.drop, dimmer, haze: look.haze,
    })

    for (let i = 0; i < this.beacons.count; i++) {
      const on = ((time * 0.7 + i * 0.37) % 1) < 0.18
      this.beacons.setColorAt(i, this.color.setRGB(on ? 3.2 : 0.25, on ? 0.18 : 0.02, on ? 0.14 : 0.02))
    }
    if (this.beacons.instanceColor) this.beacons.instanceColor.needsUpdate = true
    // A plane crossing high up, once every minute or so: two wing lights and a strobe.
    const along = ((time / 55) % 1) * 90 - 45
    for (let i = 0; i < 3; i++) {
      this.dummy.position.set(along + (i - 1) * 0.45, 30 + along * 0.05 + (i === 2 ? 0.16 : 0), -44); this.dummy.scale.set(1, 1, 1); this.dummy.updateMatrix()
      this.plane.setMatrixAt(i, this.dummy.matrix)
      const strobe = ((time * 1.1) % 1) < 0.08 ? 3 : 0.15
      this.plane.setColorAt(i, i === 0 ? this.color.setRGB(1.6, 0.1, 0.1) : i === 1 ? this.color.setRGB(0.1, 1.4, 0.3) : this.color.setRGB(strobe, strobe, strobe))
    }
    this.plane.instanceMatrix.needsUpdate = true; this.plane.instanceColor!.needsUpdate = true

    this.searchlights.forEach((beam, i) => {
      // The cones are built pointing down; turned over, they sweep the sky.
      beam.mesh.rotation.set(0, 0, Math.PI + Math.sin(time * 0.17 * (i ? 1.3 : 1) + i * 2.4) * 0.5)
      beam.color.copy(i ? look.pink : look.blue).lerp(this.color.setRGB(0.7, 0.75, 0.9), 0.5)
      beam.strength = (0.1 + 0.2 * look.energy + 0.2 * look.drop) * dimmer * (0.5 + look.haze)
    })
  }

  dispose() {
    this.skyline.dispose()
    for (const mesh of [this.beacons, this.plane]) mesh.dispose()
    this.geometries.forEach(g => g.dispose())
    this.materials.forEach(m => m.dispose())
    this.group.removeFromParent()
  }
}
