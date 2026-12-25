import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { DEADLOCK_WAVE_COUNT } from './DeadlockChoreography'
import {
  DEADLOCK_ARMS, DEADLOCK_ARM_CELLS, DEADLOCK_BAY_Z, DEADLOCK_CELL_COUNT, DEADLOCK_EMITTER, DEADLOCK_FAN_COUNT, DEADLOCK_FAN_Y, DEADLOCK_LIGHTS,
  DEADLOCK_TRIM_COUNT, DEADLOCK_TRIM_Y, DEADLOCK_WALLS, type DeadlockRole,
} from './DeadlockDomain'
import {
  DEADLOCK_BAR_LENGTH, DEADLOCK_BULB, DEADLOCK_MATERIALS, DEADLOCK_RING_DEPTH, DEADLOCK_TRIM, buildDeadlockGeometry, buildDeadlockRing, buildDeadlockRotor, buildDeadlockTrim,
  deadlockArmPoint, deadlockWallPoint, type DeadlockMaterial, type DeadlockTriangles,
} from './DeadlockGeometry'
import type { DeadlockPerformance } from './DeadlockPerformance'

/** Turns the study's light powers into Three's, at the falloff below. Set by eye, darker than the study so the LEDs stand out. */
export const DEADLOCK_LIGHT_SCALE = 1.9
const LIGHT_DECAY = 1
/** How much of each light's power shows as glow in the air. */
const AIR_SCALE = 0.00055
/** The textures are generated: 128 pixel roughness and normal maps, repeated by world position. */
const TEXTURE_SIZE = 128
const UV_SCALE = 0.55
/** Emission of the fan rings and LED sections: thin accents, bright enough to read as LEDs and catch the bloom. */
const RING_EMISSION = 1.6
const TRIM_EMISSION = 1.5
const BULB_EMISSION = 1.8

const AIR_AND_WAVES = `
uniform float dlWaveZ[${DEADLOCK_WAVE_COUNT}];
uniform float dlWaveGain[${DEADLOCK_WAVE_COUNT}];
uniform vec3 dlAirPosition[3];
uniform vec3 dlAirAxis[3];
uniform vec3 dlAirColor[3];
uniform float dlAirCos[3];
uniform vec3 dlWaveTint;
varying vec3 vDlWorld;
/* Light scattered toward the eye by thin haze: the closed-form integral of a point source along the view ray, limited to its cone. */
vec3 dlAir(vec3 point) {
  vec3 ray = point - cameraPosition;
  float reach = length(ray);
  ray /= reach;
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    vec3 toLight = dlAirPosition[i] - cameraPosition;
    float along = dot(toLight, ray);
    float apart = max(length(toLight - ray * along), 0.6);
    float glow = (atan((reach - along) / apart) - atan(-along / apart)) / apart;
    // The cone is tested a little short of the closest approach: at the lamp itself its direction says nothing.
    vec3 nearest = cameraPosition + ray * clamp(along - apart, 0.0, reach);
    float facing = dot(normalize(nearest - dlAirPosition[i] + vec3(0.0001)), dlAirAxis[i]);
    sum += dlAirColor[i] * glow * smoothstep(dlAirCos[i], dlAirCos[i] + 0.45, facing);
  }
  return sum;
}
`
const APPLY_AIR_AND_WAVES = `
float dlWave = 0.0;
for (int i = 0; i < ${DEADLOCK_WAVE_COUNT}; i++) {
  float d = (vDlWorld.z - dlWaveZ[i]) / 1.7;
  dlWave += dlWaveGain[i] * exp(-d * d);
}
outgoingLight = outgoingLight * (1.0 + dlWave) + dlWaveTint * diffuseColor.rgb * dlWave + dlAir(vDlWorld);
#include <opaque_fragment>
`

/**
 * Everything DEADLOCK puts in the shared Three scene: the chamber, the two gates, the X and the turbine walls (`DeadlockGeometry`),
 * the fans' turning parts, the LEDs (the X's bars, the fan rings and the wall sections) and the three rear spotlights with shadows. Created once per activation; nothing is allocated per frame.
 */
export class DeadlockScene {
  private readonly T: Cinema2ThreeLibrary['THREE']
  private readonly group: Three.Group
  private readonly bars: Three.InstancedMesh
  private readonly rings: Three.InstancedMesh
  private readonly trims: Three.InstancedMesh
  private readonly bulbs: Three.InstancedMesh
  /** The turning parts, one instanced mesh per wall and material; each keeps its fans' centres. */
  private readonly rotors: { mesh: Three.InstancedMesh; wall: number }[] = []
  private readonly centres: Three.Vector3[][]
  private readonly spin: Three.Matrix4
  private fanAngle = Number.NaN
  private readonly lights: Three.SpotLight[] = []
  private readonly roleColor: Record<DeadlockRole, Three.Color>
  private readonly color: Three.Color
  private readonly geometries = new Set<Three.BufferGeometry>()
  private readonly materials = new Set<Three.Material>()
  private readonly textures = new Set<Three.Texture>()
  private readonly uniforms
  private readonly aim = [0, 0, 0, 0]
  private quality = ''
  private triangleCount = 0
  private shadowScene: Three.Scene | null = null
  private disposed = false

  constructor(library: Cinema2ThreeLibrary, private readonly root: Three.Object3D) {
    const T = this.T = library.THREE
    this.color = new T.Color()
    this.roleColor = { bar: new T.Color(), core: new T.Color(), side: new T.Color() }
    this.group = new T.Group(); this.group.name = 'deadlock-chamber'
    this.uniforms = {
      dlWaveZ: { value: new Float32Array(DEADLOCK_WAVE_COUNT) }, dlWaveGain: { value: new Float32Array(DEADLOCK_WAVE_COUNT) },
      dlAirPosition: { value: DEADLOCK_LIGHTS.map(l => new T.Vector3(...l.position)) },
      dlAirAxis: { value: DEADLOCK_LIGHTS.map(l => new T.Vector3(...l.target).sub(new T.Vector3(...l.position)).normalize()) },
      dlAirColor: { value: DEADLOCK_LIGHTS.map(() => new T.Color(0, 0, 0)) },
      dlAirCos: { value: DEADLOCK_LIGHTS.map(l => Math.cos(l.cone * Math.PI / 180)) },
      dlWaveTint: { value: new T.Color(0, 0, 0) },
    }

    const geometry = buildDeadlockGeometry()
    const rotorTriangles: DeadlockTriangles[] = DEADLOCK_WALLS.map(wall => buildDeadlockRotor(wall))
    this.centres = DEADLOCK_WALLS.map(wall => DEADLOCK_BAY_Z.flatMap(z => DEADLOCK_FAN_Y.map(y => new T.Vector3(...deadlockWallPoint(wall, 0, y, z)))))
    this.spin = new T.Matrix4()
    for (const key of Object.keys(DEADLOCK_MATERIALS) as DeadlockMaterial[]) {
      const values = geometry.fixed[key].concat(geometry.paneling[key])
      if (!values.length && !rotorTriangles.some(t => t[key].length)) continue
      const material = this.makeMaterial(key)
      if (values.length) {
        const mesh = new T.Mesh(this.makeGeometry(values), material)
        mesh.name = `deadlock-${key}`; mesh.castShadow = true; mesh.receiveShadow = true
        this.group.add(mesh); this.triangleCount += values.length / 9
      }
      DEADLOCK_WALLS.forEach((wall, w) => {
        const turning = rotorTriangles[w]![key]
        if (!turning.length) return
        // The blades cast no shadow: the shadow maps are drawn only when a light moves, and the blades never stop.
        const mesh = new T.InstancedMesh(this.makeGeometry(turning), material, this.centres[w]!.length)
        mesh.name = `deadlock-rotor-${w}-${key}`; mesh.receiveShadow = true; mesh.frustumCulled = false
        this.group.add(mesh); this.rotors.push({ mesh, wall: w }); this.triangleCount += turning.length / 9 * this.centres[w]!.length
      })
    }

    // The glowing bars: each is one cylinder of the study, cut into segments so light can travel along it.
    const step = DEADLOCK_BAR_LENGTH / DEADLOCK_ARM_CELLS
    const segment = new T.CylinderGeometry(DEADLOCK_EMITTER.radius, DEADLOCK_EMITTER.radius, step, 20, 1); this.geometries.add(segment)
    const glow = new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false }); this.materials.add(glow)
    this.bars = new T.InstancedMesh(segment, glow, DEADLOCK_CELL_COUNT); this.bars.frustumCulled = false
    const matrix = new T.Matrix4(), turn = new T.Quaternion(), up = new T.Vector3(0, 1, 0), axis = new T.Vector3(), position = new T.Vector3(), one = new T.Vector3(1, 1, 1)
    DEADLOCK_ARMS.forEach((arm, a) => {
      turn.setFromUnitVectors(up, axis.set(arm.x, arm.y, 0).normalize())
      for (let k = 0; k < DEADLOCK_ARM_CELLS; k++) {
        const at = deadlockArmPoint(arm, DEADLOCK_EMITTER.from + (k + 0.5) * step, DEADLOCK_EMITTER.offsetZ)
        const i = a * DEADLOCK_ARM_CELLS + k
        this.bars.setMatrixAt(i, matrix.compose(position.set(...at), turn, one)); this.bars.setColorAt(i, this.color.setRGB(0, 0, 0))
      }
    })
    this.group.add(this.bars)

    // The LED ring on each fan and the bar of each wall section, in the fans' and sections' order.
    const led = (values: number[], count: number) => {
      const lamp = new T.InstancedMesh(this.makeGeometry(values), glow, count); lamp.frustumCulled = false
      this.group.add(lamp); this.triangleCount += values.length / 9 * count
      return lamp
    }
    this.rings = led(buildDeadlockRing(), DEADLOCK_FAN_COUNT)
    this.trims = led(buildDeadlockTrim(), DEADLOCK_TRIM_COUNT)
    let ring = 0, trim = 0
    for (const wall of DEADLOCK_WALLS) for (const z of DEADLOCK_BAY_Z) {
      for (const y of DEADLOCK_FAN_Y) { this.rings.setMatrixAt(ring, matrix.makeTranslation(...deadlockWallPoint(wall, DEADLOCK_RING_DEPTH, y, z))); this.rings.setColorAt(ring++, this.color.setRGB(0, 0, 0)) }
      this.trims.setMatrixAt(trim, matrix.makeTranslation(...deadlockWallPoint(wall, DEADLOCK_TRIM.depth, DEADLOCK_TRIM_Y, z))); this.trims.setColorAt(trim++, this.color.setRGB(0, 0, 0))
    }
    this.turnFans(0)

    // A dome of dark glass on each hub. It does not turn: it looks the same at every angle.
    const dome = new T.SphereGeometry(DEADLOCK_BULB.radius, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2); this.geometries.add(dome)
    this.bulbs = new T.InstancedMesh(dome, this.makeBulbMaterial(), DEADLOCK_FAN_COUNT); this.bulbs.name = 'deadlock-bulbs'; this.bulbs.frustumCulled = false
    const domed = new T.Vector3(1, DEADLOCK_BULB.rise / DEADLOCK_BULB.radius, 1)
    DEADLOCK_WALLS.forEach((wall, w) => {
      turn.setFromUnitVectors(up, axis.set(-wall, 0, 0))
      this.centres[w]!.forEach((centre, i) => {
        const index = w * this.centres[w]!.length + i
        position.set(centre.x - wall * DEADLOCK_BULB.depth, centre.y, centre.z)
        this.bulbs.setMatrixAt(index, matrix.compose(position, turn, domed)); this.bulbs.setColorAt(index, this.color.setRGB(0, 0, 0))
      })
    })
    this.group.add(this.bulbs); this.triangleCount += dome.index!.count / 3 * DEADLOCK_FAN_COUNT

    for (const spec of DEADLOCK_LIGHTS) {
      const light = new T.SpotLight(0xffffff, 0, 0, spec.cone * Math.PI / 180, 1, LIGHT_DECAY)
      light.name = `deadlock-light-${spec.id}`
      light.position.set(...spec.position); light.target.position.set(...spec.target)
      light.castShadow = true
      light.shadow.autoUpdate = false; light.shadow.needsUpdate = true
      light.shadow.bias = -0.0004; light.shadow.normalBias = 0.03
      light.shadow.camera.near = 0.4; light.shadow.camera.far = 48
      this.group.add(light, light.target); this.lights.push(light)
    }
    root.add(this.group)
  }

  private makeGeometry(values: readonly number[]) {
    const T = this.T, geometry = new T.BufferGeometry()
    const position = new Float32Array(values)
    geometry.setAttribute('position', new T.BufferAttribute(position, 3))
    geometry.computeVertexNormals()
    const normal = geometry.getAttribute('normal') as Three.BufferAttribute
    const uv = new Float32Array(position.length / 3 * 2)
    for (let i = 0; i < position.length / 3; i++) {
      const nx = Math.abs(normal.getX(i)), ny = Math.abs(normal.getY(i)), nz = Math.abs(normal.getZ(i))
      const [u, v] = nx >= ny && nx >= nz ? [2, 1] : ny >= nz ? [0, 2] : [0, 1]
      uv[i * 2] = position[i * 3 + u]! * UV_SCALE; uv[i * 2 + 1] = position[i * 3 + v]! * UV_SCALE
    }
    geometry.setAttribute('uv', new T.BufferAttribute(uv, 2))
    this.geometries.add(geometry)
    return geometry
  }

  private makeMaterial(key: DeadlockMaterial) {
    const T = this.T, spec = DEADLOCK_MATERIALS[key]
    const material = new T.MeshStandardMaterial({ metalness: spec.metalness, roughness: spec.roughness })
    material.color.setRGB(spec.color[0], spec.color[1], spec.color[2])
    if (spec.textured) {
      const { roughness, normal } = this.makeGrain(key, spec.roughness)
      material.roughness = 1; material.roughnessMap = roughness
      material.normalMap = normal; material.normalScale.set(0.65, 0.65)
    }
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this.uniforms)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vDlWorld;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 dlPosition = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\ndlPosition = instanceMatrix * dlPosition;\n#endif\nvDlWorld = (modelMatrix * dlPosition).xyz;')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${AIR_AND_WAVES}`)
        .replace('#include <opaque_fragment>', APPLY_AIR_AND_WAVES)
    }
    material.customProgramCacheKey = () => 'deadlock-air'
    this.materials.add(material)
    return material
  }

  /** Dark glossy glass that takes the room's light; its instance colour glows from within, hottest where it faces the eye. */
  private makeBulbMaterial() {
    const T = this.T
    const material = new T.MeshStandardMaterial({ color: 0x14100f, metalness: 0.1, roughness: 0.14, toneMapped: false })
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this.uniforms)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vDlWorld;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 dlPosition = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\ndlPosition = instanceMatrix * dlPosition;\n#endif\nvDlWorld = (modelMatrix * dlPosition).xyz;')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${AIR_AND_WAVES}`)
        .replace('#include <color_fragment>', '')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float dlFacing = max(dot(normal, normalize(vViewPosition)), 0.0);
totalEmissiveRadiance += vColor.rgb * (0.2 + 0.8 * dlFacing * dlFacing) + vec3(0.35 * vColor.r * pow(dlFacing, 8.0));`)
        .replace('#include <opaque_fragment>', APPLY_AIR_AND_WAVES)
    }
    material.customProgramCacheKey = () => 'deadlock-bulb'
    this.materials.add(material)
    return material
  }

  /** Brushed grain for the metals, blotchy grain for the rest; the same every activation. */
  private makeGrain(key: DeadlockMaterial, base: number) {
    const T = this.T, n = TEXTURE_SIZE, brushed = key === 'steel' || key === 'edge' || key === 'hardware' || key === 'grate'
    let seed = 610 + [...key].reduce((sum, c) => sum + c.charCodeAt(0), 0)
    const random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647 }
    const coarse = Array.from({ length: 16 * 16 }, () => random() - 0.5)
    const blotch = (x: number, y: number) => {
      const fx = x / n * 16, fy = y / n * 16, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy
      const at = (i: number, j: number) => coarse[((j + 16) % 16) * 16 + ((i + 16) % 16)]!
      return (at(ix, iy) * (1 - tx) + at(ix + 1, iy) * tx) * (1 - ty) + (at(ix, iy + 1) * (1 - tx) + at(ix + 1, iy + 1) * tx) * ty
    }
    const rows = Array.from({ length: n }, () => random() * 2 - 1)
    const grain = new Float32Array(n * n)
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const fine = (random() * 2 - 1) * 0.29
      grain[y * n + x] = brushed ? rows[y]! * 0.6 + fine + blotch(x, y) * 0.6 : fine + blotch(x, y) * 0.85
    }
    const texture = (write: (data: Uint8ClampedArray, i: number, x: number, y: number) => void) => {
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = n
      const context = canvas.getContext('2d')!, image = context.createImageData(n, n)
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; write(image.data, i, x, y); image.data[i + 3] = 255 }
      context.putImageData(image, 0, 0)
      const out = new T.CanvasTexture(canvas); out.wrapS = out.wrapT = T.RepeatWrapping; out.anisotropy = 4
      this.textures.add(out)
      return out
    }
    const height = (x: number, y: number) => grain[((y + n) % n) * n + ((x + n) % n)]! * 0.09
    return {
      roughness: texture((data, i, x, y) => { const r = Math.max(0.08, Math.min(0.96, base + grain[y * n + x]! * 0.085)) * 255; data[i] = data[i + 1] = data[i + 2] = r }),
      normal: texture((data, i, x, y) => {
        const dx = (height(x + 1, y) - height(x - 1, y)) * 0.5, dy = (height(x, y + 1) - height(x, y - 1)) * 0.5
        const scale = 1 / Math.hypot(dx, dy, 1)
        data[i] = (-dx * scale * 0.5 + 0.5) * 255; data[i + 1] = (-dy * scale * 0.5 + 0.5) * 255; data[i + 2] = (scale * 0.5 + 0.5) * 255
      }),
    }
  }

  /** Turns every fan about its own axis; the two walls turn opposite ways as seen from the camera end. */
  private turnFans(angle: number) {
    if (angle === this.fanAngle) return
    this.fanAngle = angle
    for (const { mesh, wall } of this.rotors) {
      this.centres[wall]!.forEach((centre, i) => mesh.setMatrixAt(i, this.spin.makeRotationX(angle).setPosition(centre)))
      mesh.instanceMatrix.needsUpdate = true
    }
  }

  get ready() { return !this.disposed }

  triangles() { return this.triangleCount + DEADLOCK_CELL_COUNT * 80 }

  /** Turns shadows on in the bridge's shared renderer; the lights belong to this scene. Called just before the draw. */
  prepareRender(renderer: Three.WebGLRenderer, scene: Three.Scene) {
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = this.T.PCFShadowMap
    if (this.shadowScene !== scene) { this.shadowScene = scene; for (const light of this.lights) light.shadow.needsUpdate = true }
  }

  private role(perf: DeadlockPerformance, role: DeadlockRole) {
    const value = perf.colors[role]
    return this.roleColor[role].setRGB(value[0], value[1], value[2], this.T.SRGBColorSpace)
  }

  apply(perf: DeadlockPerformance, quality: string) {
    if (this.disposed) return
    const field = perf.field, master = perf.intensity / 0.85
    if (quality !== this.quality) {
      this.quality = quality
      for (const light of this.lights) {
        const size = quality === 'low' ? 512 : 1024
        light.shadow.mapSize.set(size, size); light.shadow.map?.dispose(); light.shadow.map = null; light.shadow.needsUpdate = true
      }
    }

    const bar = this.role(perf, 'bar'), level = perf.emission * perf.barStrength * master
    const colors = this.bars.instanceColor!.array as Float32Array
    for (let i = 0; i < DEADLOCK_CELL_COUNT; i++) {
      // Squared, so the head of a travelling packet stands out from its tail.
      const value = field.cell[i]! ** 2 * level
      // Above the study's top level the bar runs past white, which the bloom picks up.
      const over = Math.max(0, value - 1.6) * 0.25
      colors[i * 3] = Math.min(1, bar.r * value) + over; colors[i * 3 + 1] = Math.min(1, bar.g * value) + over; colors[i * 3 + 2] = Math.min(1, bar.b * value) + over
    }
    this.bars.instanceColor!.needsUpdate = true

    // Wall LEDs: the rings take the side lights' colour, the sections the X's and the hub bulbs the core light's.
    this.writeLeds(this.rings, field.ring, this.role(perf, 'side'), RING_EMISSION * perf.wallLeds * master, perf.emission)
    this.writeLeds(this.trims, field.trim, this.role(perf, 'bar'), TRIM_EMISSION * perf.wallLeds * master, perf.emission)
    this.writeLeds(this.bulbs, field.bulb, this.role(perf, 'core'), BULB_EMISSION * perf.wallLeds * master, perf.emission)
    this.turnFans(perf.fanAngle)

    const core = this.role(perf, 'core'), side = this.role(perf, 'side')
    const strength = [field.core, field.left, field.right]
    const lift = [0, field.leftLift, field.rightLift], push = [0, field.leftPush, field.rightPush]
    for (let i = 0; i < this.lights.length; i++) {
      const light = this.lights[i]!, spec = DEADLOCK_LIGHTS[i]!
      const power = spec.power * perf.light * strength[i]! * perf.rearLights * master
      light.color.copy(i === 0 ? core : side)
      light.intensity = power * DEADLOCK_LIGHT_SCALE
      light.target.position.set(spec.target[0], spec.target[1] + lift[i]!, spec.target[2] + push[i]!)
      const air = this.uniforms.dlAirColor.value[i]!
      air.copy(light.color).multiplyScalar(power * perf.haze * 2 * AIR_SCALE)
      this.uniforms.dlAirAxis.value[i]!.copy(light.target.position).sub(light.position).normalize()
    }
    // Shadows are redrawn only when a side light has moved.
    for (let i = 1; i < 3; i++) {
      const at = (i - 1) * 2
      if (Math.abs(lift[i]! - this.aim[at]!) + Math.abs(push[i]! - this.aim[at + 1]!) > 0.02) {
        this.aim[at] = lift[i]!; this.aim[at + 1] = push[i]!; this.lights[i]!.shadow.needsUpdate = true
      }
    }

    const waveZ = this.uniforms.dlWaveZ.value, waveGain = this.uniforms.dlWaveGain.value
    for (let i = 0; i < DEADLOCK_WAVE_COUNT; i++) { waveZ[i] = perf.waveZ[i]!; waveGain[i] = perf.waveGain[i]! * perf.pulse }
    this.uniforms.dlWaveTint.value.copy(core).lerp(side, 0.5).multiplyScalar(0.07 * perf.light * master)
  }

  private writeLeds(mesh: Three.InstancedMesh, levels: Float32Array, color: Three.Color, gain: number, emission: number) {
    const array = mesh.instanceColor!.array as Float32Array
    // Rises with the music's level.
    const drive = gain * (0.45 + 0.55 * emission)
    for (let i = 0; i < levels.length; i++) {
      const value = levels[i]! ** 2 * drive
      array[i * 3] = color.r * value; array[i * 3 + 1] = color.g * value; array[i * 3 + 2] = color.b * value
    }
    mesh.instanceColor!.needsUpdate = true
  }

  dispose() {
    this.disposed = true
    this.root.remove(this.group)
    for (const light of this.lights) light.dispose()
    for (const geometry of this.geometries) geometry.dispose()
    for (const material of this.materials) material.dispose()
    for (const texture of this.textures) texture.dispose()
    this.bars.dispose(); this.rings.dispose(); this.trims.dispose(); this.bulbs.dispose()
    for (const { mesh } of this.rotors) mesh.dispose()
  }
}
