/**
 * Beam Lattice's laser rig: a room of beams about 36 wide, 20 tall and 36 deep, built from seven unlike families so that the frame has near and far,
 * thin and wide, steady and travelling light, and so that moving the camera really changes the picture. An eighth family, the crowd scanners, is aimed
 * past the viewer so that in every view beams cross overhead and by the sides.
 *
 *  fans    thin lasers sweeping up from six floor emitters
 *  shafts  wide soft cones panning down from the ceiling
 *  weave   a diamond lattice of pulsing diagonals on four depth planes
 *  rings   dashed and twin-rail hexagon gates receding into the room
 *  rakes   crisp lines thrown across from both side walls
 *  burst   a starburst of needles from the back of the room
 *  helix   a turning double helix with rungs
 *  crowd   scanners on the far side of the room: a sheet over the head, a turning tunnel around it and two crossing fans
 *
 * A pattern is a mix of families. Within a pattern the motion keeps changing: every sixteen beats it eases into another move (sway together, cross,
 * breathe, chase). All motion is a pure function of the musical phase, so pause holds it exactly.
 */
import type * as THREE from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { BEAM_LATTICE_PATTERN_IDS, type BeamLatticePattern } from './BeamLatticePatterns'

export const BEAM_FAMILIES = ['fans', 'shafts', 'weave', 'rings', 'rakes', 'burst', 'helix', 'crowd'] as const
export type BeamFamily = typeof BEAM_FAMILIES[number]
/** The four lighting groups the palette and lighting controls address. */
export const BEAM_ROLES = ['upper', 'lower', 'right', 'left'] as const

/** How strongly each family plays under each pattern, in BEAM_FAMILIES order. */
export const BEAM_LATTICE_MIX: Readonly<Record<BeamLatticePattern, readonly number[]>> = Object.freeze({
  //                 fans shafts weave rings rakes burst helix crowd
  'reference-fan':  [1,   .75,   0,    .42,  0,    .55,  0,    .9],
  'counter-sweep':  [.85, .3,    0,    0,    1,    0,    0,    .85],
  'iris-gate':      [0,   .25,   0,    1,    0,    .85,  0,    .7],
  'scissor-cross':  [.55, 0,     .8,   0,    1,    0,    0,    .85],
  'bank-relay':     [0,   1,     .85,  .5,   0,    0,    0,    .8],
  'pressure-cage':  [0,   0,     1,    .8,   0,    0,    .75,  .65],
  'radial-release': [.35, .45,   0,    0,    0,    1,    1,    1],
})

/** Shader styles: thin laser, travelling comets, moving dashes, soft volumetric shaft, twin rail, and a thin laser allowed to swell as it nears the viewer. */
const SOLID = 0, PULSE = 1, DASH = 2, SHAFT = 3, TWIN = 4, NEAR = 5

interface Beam { family: BeamFamily | 'floor'; role: 0 | 1 | 2 | 3; group: number; n: number; seed: number; style: number; width: number; gain: number }

export interface BeamRigFrame {
  phase: number
  weights: readonly number[]
  /** Spread of fans and shafts (1 = authored). */
  aperture: number
  /** Amplitude of the sweeping motion. */
  travel: number
  thickness: number
  intensity: number
  lighting: readonly number[]
  /** sRGB, per role. */
  colors: readonly (readonly number[])[]
  low: boolean
  /** Where the camera stands and faces, in the rig's own space. */
  viewer?: BeamViewer
}

export interface BeamViewer { at: readonly number[]; right: readonly number[]; up: readonly number[]; forward: readonly number[] }
/** Used before a camera is known: the Front Row position. */
const FRONT_ROW: BeamViewer = { at: [0, -3, 19], right: [1, 0, 0], up: [0, 1, 0], forward: [0, 0, -1] }

const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
const smooth = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x) }
const TAU = Math.PI * 2
const FLOOR = -9

/** How much of each of the four moves is in play: one at a time, easing into the next. */
export function beamLatticeMoves(phase: number): [number, number, number, number] {
  const at = Math.max(0, phase) / 8, step = Math.floor(at), blend = smooth((at - step - .82) / .18)
  const moves: [number, number, number, number] = [0, 0, 0, 0]
  moves[step % 4]! += 1 - blend
  moves[(step + 1) % 4]! += blend
  return moves
}

const VERTEX = `
attribute vec3 iStart; attribute vec3 iEnd; attribute vec3 iColor; attribute vec2 iWidth; attribute vec2 iStyle;
uniform float uMirror;
varying vec3 vAt; varying vec3 vColor; varying vec2 vStyle;
void main() {
  vec3 from = iStart, to = iEnd;
  if (uMirror > .5) { from.y = 2.0 * ${FLOOR.toFixed(1)} - from.y; to.y = 2.0 * ${FLOOR.toFixed(1)} - to.y; }
  vec4 A = modelViewMatrix * vec4(from, 1.0), B = modelViewMatrix * vec4(to, 1.0);
  // Cut the beam at the near plane, so one passing the camera never folds over the screen.
  float near = -0.3, u0 = 0.0, u1 = 1.0;
  if (A.z > near && B.z > near) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  if (A.z > near) u0 = (near - A.z) / (B.z - A.z);
  if (B.z > near) u1 = (near - A.z) / (B.z - A.z);
  vec4 a = mix(A, B, u0), b = mix(A, B, u1);
  float u = mix(u0, u1, position.x);
  vec3 p = mix(a.xyz, b.xyz, position.x);
  vec3 side = normalize(cross(b.xyz - a.xyz, p));
  // Never thinner than about two pixels, so far beams stay solid lines.
  float width = max(mix(iWidth.x, iWidth.y, u), -p.z * 0.0026 / projectionMatrix[1][1]);
  float fade = 1.0;
  // A soft shaft seen end on would pile up into a solid blot; a near laser would grow into a slab.
  if (iStyle.x > 2.5 && iStyle.x < 3.5) fade = 1.0 - .85 * smoothstep(.8, .99, abs(dot(normalize(b.xyz - a.xyz), normalize(p))));
  else width = min(width, max(-p.z * (iStyle.x > 4.5 ? 0.032 : 0.013) / projectionMatrix[1][1], 0.0));
  p += side * position.y * width;
  // Offset and half width are passed apart and divided per pixel, so a widening shaft has no seam.
  vAt = vec3(u, position.y * width, width); vColor = iColor * fade; vStyle = iStyle;
  gl_Position = projectionMatrix * vec4(p, 1.0);
}`

const FRAGMENT = `
uniform float uTime; uniform float uDim;
varying vec3 vAt; varying vec3 vColor; varying vec2 vStyle;
void main() {
  float u = vAt.x, across = vAt.y / vAt.z, v = abs(across), edge = max(0.0, 1.0 - v), style = vStyle.x, offset = vStyle.y;
  float core = smoothstep(.3, .04, v), light = core + edge * edge * edge * .5, along = 1.0;
  if (style > 4.5) along = .7 + 1.1 * smoothstep(.3, .74, u);
  else if (style > 3.5) { core = smoothstep(.2, .0, abs(v - .58)); light = core + edge * .18; }
  else if (style > 2.5) {
    core = 0.0;
    float smoke = .72 + .18 * sin(u * 19.0 - uTime * 2.3 + offset * 7.0 + across * 2.0) + .1 * sin(u * 43.0 + uTime * 3.1 + across * 5.0);
    light = pow(edge, 1.7) * .42 * smoke;
    along = mix(1.0, .25, u);
  }
  else if (style > 1.5) along = .1 + .9 * smoothstep(.62, .5, fract(u * 9.0 - uTime * 1.4 + offset));
  else if (style > .5) along = .45 + 2.2 * pow(fract(u * 2.0 - uTime * .9 + offset), 7.0);
  // A scanner beam keeps its strength to the end: the end is the part that passes the viewer.
  along *= smoothstep(0.0, .015, u) * (style > 4.5 ? 1.0 : smoothstep(1.0, .78, u));
  // A white-hot centre inside the coloured light.
  vec3 color = (vColor * light + vec3(dot(vColor, vec3(.4))) * core * core * .55) * along * uDim;
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export class BeamLatticeRig {
  readonly group: THREE.Group
  readonly beams: readonly Beam[]
  private readonly geometry: THREE.InstancedBufferGeometry
  private readonly attributes: Record<'iStart' | 'iEnd' | 'iColor' | 'iWidth' | 'iStyle', THREE.InstancedBufferAttribute>
  private readonly materials: THREE.ShaderMaterial[] = []
  private readonly flares: THREE.InstancedBufferGeometry
  private readonly flareMaterial: THREE.ShaderMaterial
  private readonly flarePosition: THREE.InstancedBufferAttribute
  private readonly flareColor: THREE.InstancedBufferAttribute
  private readonly tint: THREE.Color
  private visible = 0

  constructor(library: Cinema2ThreeLibrary) {
    const T = library.THREE
    this.group = new T.Group(); this.group.name = 'beam-lattice-rig'; this.tint = new T.Color()
    this.beams = createBeams()
    const count = this.beams.length
    this.geometry = new T.InstancedBufferGeometry()
    this.geometry.setAttribute('position', new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3))
    this.geometry.setIndex([0, 1, 2, 0, 2, 3])
    const instanced = (size: number, capacity = count) => new T.InstancedBufferAttribute(new Float32Array(capacity * size), size).setUsage(T.DynamicDrawUsage)
    this.attributes = { iStart: instanced(3), iEnd: instanced(3), iColor: instanced(3), iWidth: instanced(2), iStyle: instanced(2) }
    for (const [name, attribute] of Object.entries(this.attributes)) this.geometry.setAttribute(name, attribute)
    const additive = { transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, side: T.DoubleSide } as const
    // The beams, and their faint reflection in a polished floor.
    for (const [mirror, dim] of [[0, 1], [1, .2]] as const) {
      const material = new T.ShaderMaterial({ ...additive, uniforms: { uTime: { value: 0 }, uDim: { value: dim }, uMirror: { value: mirror } }, vertexShader: VERTEX, fragmentShader: FRAGMENT })
      const mesh = new T.Mesh(this.geometry, material); mesh.name = mirror ? 'beam-lattice-reflection' : 'beam-lattice-beams'; mesh.frustumCulled = false
      this.materials.push(material); this.group.add(mesh)
    }
    this.flares = new T.InstancedBufferGeometry()
    this.flares.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
    this.flares.setIndex([0, 1, 2, 0, 2, 3])
    this.flarePosition = instanced(3); this.flareColor = instanced(3)
    this.flares.setAttribute('iAt', this.flarePosition); this.flares.setAttribute('iColor', this.flareColor)
    this.flareMaterial = new T.ShaderMaterial({
      ...additive,
      vertexShader: `attribute vec3 iAt; attribute vec3 iColor; varying vec2 vAt; varying vec3 vColor;
        void main() { vAt = position.xy; vColor = iColor; vec4 p = modelViewMatrix * vec4(iAt, 1.0); p.xy += position.xy * .85; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `varying vec2 vAt; varying vec3 vColor;
        void main() {
          float r = length(vAt), glow = pow(max(0.0, 1.0 - r), 3.0), core = smoothstep(.2, .0, r);
          gl_FragColor = vec4(vColor * glow + vec3(dot(vColor, vec3(.5))) * core, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })
    const emitters = new T.Mesh(this.flares, this.flareMaterial); emitters.name = 'beam-lattice-emitters'; emitters.frustumCulled = false
    this.group.add(emitters)
  }

  get visibleBeams() { return this.visible }

  apply(f: BeamRigFrame) {
    const family = BEAM_FAMILIES.map((_, k) => BEAM_LATTICE_PATTERN_IDS.reduce((sum, id, i) => sum + (f.weights[i] ?? 0) * BEAM_LATTICE_MIX[id][k]!, 0))
    const moves = beamLatticeMoves(f.phase)
    const colors = f.colors.map(rgb => { this.tint.setRGB(rgb[0]!, rgb[1]!, rgb[2]!, 'srgb'); return [this.tint.r, this.tint.g, this.tint.b] })
    const { iStart, iEnd, iColor, iWidth, iStyle } = this.attributes
    const a = [0, 0, 0], b = [0, 0, 0]
    let used = 0, flares = 0
    this.beams.forEach((beam, index) => {
      const mix = beam.family === 'floor' ? 1 : family[BEAM_FAMILIES.indexOf(beam.family)]!
      if (mix < .004 || f.low && beam.family !== 'floor' && beam.family !== 'rings' && index % 2) return
      const shape = place(beam, f, moves, a, b)
      const light = mix * beam.gain * shape.light * f.intensity * f.lighting[shape.role]! * 1.25
      const color = colors[shape.role]!
      iStart.setXYZ(used, a[0]!, a[1]!, a[2]!); iEnd.setXYZ(used, b[0]!, b[1]!, b[2]!)
      iColor.setXYZ(used, color[0]! * light, color[1]! * light, color[2]! * light)
      // Families fading in also widen into place.
      const scale = f.thickness / 2 * (.35 + .65 * Math.min(1, mix * 1.4))
      iWidth.setXY(used, beam.width * scale, beam.width * scale * shape.flare)
      iStyle.setXY(used, beam.style, beam.seed)
      used++
      if (shape.emitter) {
        this.flarePosition.setXYZ(flares, a[0]!, a[1]!, a[2]!)
        this.flareColor.setXYZ(flares, color[0]! * light * .7, color[1]! * light * .7, color[2]! * light * .7)
        flares++
      }
    })
    this.visible = used
    this.geometry.instanceCount = used; this.flares.instanceCount = flares
    for (const attribute of [...Object.values(this.attributes), this.flarePosition, this.flareColor]) attribute.needsUpdate = true
    for (const material of this.materials) material.uniforms.uTime!.value = f.phase
  }

  dispose() {
    this.group.removeFromParent()
    this.geometry.dispose(); this.flares.dispose(); this.flareMaterial.dispose()
    for (const material of this.materials) material.dispose()
  }
}

function createBeams(): Beam[] {
  const beams: Beam[] = []
  const add = (family: Beam['family'], role: Beam['role'], group: number, n: number, style: number, width: number, gain: number) =>
    beams.push({ family, role, group, n, style, width, gain, seed: hash(beams.length + 1) })
  // Floor emitters alternate colours from side to side.
  const fanRoles = [3, 1, 3, 2, 1, 2] as const
  for (let e = 0; e < 6; e++) for (let k = 0; k < 11; k++) add('fans', fanRoles[e]!, e, k / 10, SOLID, k % 5 === 0 ? .2 : .085, k % 5 === 0 ? 1.1 : .8)
  for (let i = 0; i < 12; i++) add('shafts', i % 2 === 0 ? 0 : i < 6 ? 3 : 2, i, i / 11, SHAFT, .14, .85)
  for (let plane = 0; plane < 4; plane++) for (const direction of [1, -1]) for (let k = 0; k < 7; k++) {
    add('weave', direction > 0 ? (plane % 2 ? 2 : 0) : (plane % 2 ? 1 : 3), plane * direction || direction * .5, k / 7, PULSE, .14, 1.15 - plane * .1)
  }
  for (let ring = 0; ring < 9; ring++) for (let side = 0; side < 6; side++) add('rings', 0, ring, side / 6, ring % 2 ? DASH : TWIN, ring % 2 ? .17 : .3, 1 - ring * .055)
  for (let side = 0; side < 2; side++) for (let j = 0; j < 16; j++) add('rakes', side ? 3 : 2, side, j / 15, j % 4 === 0 ? TWIN : SOLID, j % 4 === 0 ? .24 : .07, .85)
  for (let i = 0; i < 84; i++) add('burst', ([2, 0, 3, 1] as const)[Math.floor(((i / 84 + .125) % 1) * 4)]!, i % 2, i / 84, i % 3 === 0 ? PULSE : SOLID, i % 7 === 0 ? .2 : .07, .7)
  for (const strand of [0, 1]) for (let j = 0; j < 36; j++) add('helix', strand ? 3 : 2, strand, j / 36, SOLID, .16, .95)
  for (let j = 0; j < 18; j++) add('helix', 0, 2, j / 18, TWIN, .14, .65)
  // Crowd scanners: a sheet (group 0), the two halves of a tunnel (1, 2) and two crossing fans (3, 4).
  for (let i = 0; i < 17; i++) add('crowd', 1, 0, i / 16, NEAR, i % 4 === 0 ? .24 : .13, .95)
  for (const half of [0, 1]) for (let i = 0; i < 12; i++) add('crowd', half ? 2 : 3, 1 + half, (i + half * .5) / 12, NEAR, .12, .9)
  for (const side of [0, 1]) for (let i = 0; i < 7; i++) add('crowd', side ? 1 : 0, 3 + side, i / 6, NEAR, .15, .95)
  // A faint floor grid: the fixed thing that shows where the camera is.
  for (let i = 0; i < 9; i++) add('floor', 1, 0, i / 8, SOLID, .035, .12)
  for (let i = 0; i < 9; i++) add('floor', 1, 1, i / 8, SOLID, .035, .12)
  return beams
}

/** Writes one beam's ends into `a` and `b`; returns its light and lighting group, how much its far end widens, and whether it starts at a visible emitter. */
function place(beam: Beam, f: BeamRigFrame, moves: readonly number[], a: number[], b: number[]) {
  const t = f.phase, travel = f.travel, [together, crossing, breathing, chase] = moves as [number, number, number, number]
  const w = (pattern: BeamLatticePattern) => f.weights[BEAM_LATTICE_PATTERN_IDS.indexOf(pattern)] ?? 0
  const set = (out: number[], x: number, y: number, z: number) => { out[0] = x; out[1] = y; out[2] = z }
  let light = 1, flare = 1, emitter = false, role: number = beam.role
  switch (beam.family) {
    case 'fans': {
      const e = beam.group, x = -15 + e * 6, z = [-17, -9, -22, -22, -9, -17][e]!
      const alternate = 1 - 2 * Math.min(1, crossing + w('counter-sweep')) * (e % 2)
      const sway = Math.sin(t * 1.05 + e * .75 * together) * .55 * travel * alternate * (1 - w('scissor-cross')) + Math.sin(t * 1.5) * .75 * travel * (e < 3 ? 1 : -1) * w('scissor-cross')
      const spread = (1.15 + .85 * breathing * Math.sin(t * 1.7 + e)) * f.aperture
      const angle = sway + (beam.n - .5) * spread, lean = .28 + .3 * Math.sin(t * .55 + e * 1.3) * travel
      set(a, x, FLOOR, z)
      set(b, x + Math.sin(angle) * 27, FLOOR + Math.cos(angle) * Math.cos(lean) * 27, z + Math.cos(angle) * Math.sin(lean) * 27)
      light = 1 - Math.min(1, chase + w('bank-relay')) * .7 * (1 - (.5 + .5 * Math.cos(t * 4 - e * 1.05)) ** 4)
      emitter = beam.n === .5
      flare = 1.5
      break
    }
    case 'shafts': {
      const i = beam.group, x = -16.5 + i * 3, z = i % 2 ? -7 : -19
      const pan = Math.sin(t * .72 + i * (.5 * together + Math.PI * crossing + .2)) * .55 * travel, tilt = Math.cos(t * .46 + i * .8) * .32
      set(a, x, 11, z)
      set(b, x + Math.sin(pan) * 23, 11 - Math.cos(pan) * 23, z + Math.sin(tilt) * 16)
      flare = 16 * f.aperture * (1 + .35 * breathing * Math.sin(t * 2 + i))
      light = 1 - Math.min(1, chase + w('bank-relay')) * .7 * (1 - (.5 + .5 * Math.cos(t * 3.2 - i * .8)) ** 3)
      emitter = true
      break
    }
    case 'weave': {
      const plane = Math.floor(Math.abs(beam.group)), direction = Math.sign(beam.group), z = -4 - plane * 6.5
      // Diagonals slide across the room and wrap, fading at the walls so the wrap is never seen.
      const at = ((beam.n * 49 + t * 2.2 * (plane % 2 ? -1 : 1) * direction + plane * 1.7) % 49 + 49) % 49 - 24.5
      const lean = 10 + 3 * Math.sin(t * .6 + plane) * crossing, squeeze = 1 - .3 * w('pressure-cage') * (.5 + .5 * Math.sin(t * TAU / 2 - plane * .8))
      set(a, (at - direction * lean) * squeeze, FLOOR * squeeze, z)
      set(b, (at + direction * lean) * squeeze, 11 * squeeze, z)
      light = smooth((24.5 - Math.abs(at)) / 6) * (1 - chase * .7 * (1 - (.5 + .5 * Math.cos(t * 3 - plane * 1.6)) ** 3))
      break
    }
    case 'rings': {
      const ring = beam.group, side = beam.n * 6, z = 3 - ring * 3.6
      const iris = 1 - .5 * w('iris-gate') * (.5 + .5 * Math.sin(t * 2 - ring * .8))
      const radius = (7.6 + 1.6 * Math.sin(t * 1.5 - ring * .7) * (breathing + w('iris-gate') * .5)) * iris * (.55 + .45 * f.aperture)
      const turn = t * .34 * (ring % 2 ? 1 : -1) * (.4 + travel * .6) + ring * .22 * crossing
      const from = turn + side * TAU / 6, to = turn + (side + .86) * TAU / 6, middle = (from + to) / 2
      set(a, Math.cos(from) * radius * 1.35, 1 + Math.sin(from) * radius, z)
      set(b, Math.cos(to) * radius * 1.35, 1 + Math.sin(to) * radius, z)
      role = Math.abs(Math.cos(middle)) > Math.abs(Math.sin(middle)) ? (Math.cos(middle) > 0 ? 2 : 3) : (Math.sin(middle) > 0 ? 0 : 1)
      light = 1 - Math.min(1, chase + w('bank-relay')) * .65 * (1 - (.5 + .5 * Math.cos(t * 4 - ring * .9)) ** 3)
      break
    }
    case 'rakes': {
      const side = beam.group ? -1 : 1, j = Math.round(beam.n * 15), y = -7 + (j % 8) * 2.4, z = -3 - Math.floor(j / 8) * 13
      const scissor = w('scissor-cross'), lift = Math.sin(t * 1.1 + j * .42 * (1 - crossing) + crossing * Math.PI * (j % 2)) * 6.5 * travel
      set(a, side * 19, y, z)
      set(b, -side * 12, y * (1 - 2 * scissor) + lift, z + Math.cos(t * .8 + j * .3) * 9 * travel - 2)
      light = 1 - chase * .8 * (1 - (.5 + .5 * Math.cos(t * 5 - j * .7)) ** 4)
      emitter = true
      break
    }
    case 'burst': {
      const i = Math.round(beam.n * 84), angle = beam.n * TAU + t * .13 * (beam.group ? -1 : 1) * (.35 + travel * .65)
      const inner = 1.1 + 2.2 * breathing * (.5 + .5 * Math.sin(t * 2 + beam.seed * TAU))
      const length = (9 + 17 * hash(i * 3 + 2)) * (1 + .4 * w('radial-release') * Math.sin(t * TAU / 2 - beam.seed * TAU))
      const forward = .2 + .7 * hash(i * 3 + 5), flat = Math.sqrt(1 - forward * forward * .5)
      set(a, Math.cos(angle) * inner, 1 + Math.sin(angle) * inner, -28)
      set(b, Math.cos(angle) * length * flat, 1 + Math.sin(angle) * length * flat, -28 + forward * length)
      light = .65 + .35 * Math.sin(t * 2.6 + beam.seed * 40) - chase * .5 * (.5 + .5 * Math.cos(t * 4 - beam.n * TAU * 3))
      emitter = i === 0
      flare = 2.4
      break
    }
    case 'helix': {
      const swell = 1 + .3 * (breathing + w('radial-release')) * .5
      const at = (j: number) => 2 - j * .9
      const point = (out: number[], strand: number, z: number) => {
        const angle = z * .42 + t * 1.25 * (.3 + travel * .7) + strand * Math.PI, radius = 4.6 * swell * (1 + .16 * Math.sin(z * .3 + t * 2))
        set(out, Math.cos(angle) * radius, 1 + Math.sin(angle) * radius, z)
      }
      if (beam.group === 2) { const z = at(Math.round(beam.n * 18) * 2); point(a, 0, z); point(b, 1, z) }
      else { const j = Math.round(beam.n * 36); point(a, beam.group, at(j)); point(b, beam.group, at(j + 1.12)) }
      light = 1 - chase * .7 * (1 - (.5 + .5 * Math.cos(t * 5 - beam.n * 14)) ** 3)
      break
    }
    case 'crowd': {
      const { at, right, up, forward } = f.viewer ?? FRONT_ROW, group = beam.group, side = group === 1 || group === 3 ? -1 : 1
      // Where this scanner hangs: on the far side of the room from the viewer, so its beams come out of the depth toward them.
      const sx = group === 0 ? 0 : side * (group < 3 ? 9 : 15), sy = group === 0 ? 6 : group < 3 ? -3 : 2
      const low = [-18, -8.5, -30], high = [18, 11, 6]
      for (let k = 0; k < 3; k++) a[k] = Math.min(high[k]!, Math.max(low[k]!, at[k]! + forward[k]! * 48 + right[k]! * sx + up[k]! * sy))
      // The point beside the viewer that the beam passes through: across to the right (ox) and up (oy).
      let ox: number, oy: number
      if (group === 0) {
        ox = (beam.n - .5) * (20 + 6 * breathing * Math.sin(t * 1.7))
        oy = 2.6 + 3.2 * Math.sin(t * .85) * travel + crossing * (beam.n - .5) * 5 * Math.sin(t * 1.3)
      } else if (group < 3) {
        const angle = beam.n * TAU + t * .42 * side * (.4 + travel * .6)
        const radius = 3.6 + 1.4 * Math.sin(t * 1.4 + beam.n * TAU * 2) * (.35 + breathing)
        ox = Math.cos(angle) * radius * 1.5; oy = Math.sin(angle) * radius
      } else {
        // Each fan throws to the opposite side, so the two cross over the viewer's head.
        ox = -side * (1 + beam.n * 9) + Math.sin(t * 1.1 + beam.n * 3) * 2 * travel
        oy = 1.4 + beam.n * 3.2 + Math.sin(t * .7 + beam.n * 4 + side) * 2.4 * travel
      }
      // It carries on past them and out of sight.
      for (let k = 0; k < 3; k++) b[k] = a[k]! + (at[k]! + forward[k]! * 2 + right[k]! * ox + up[k]! * oy - a[k]!) * 1.35
      light = 1 - Math.min(1, chase + w('bank-relay')) * .7 * (1 - (.5 + .5 * Math.cos(t * 4 - beam.n * TAU - group)) ** 3)
      emitter = beam.n === .5
      break
    }
    case 'floor': {
      const x = -18 + beam.n * 36, z = 4 - beam.n * 34
      if (beam.group === 0) { set(a, x, FLOOR - .05, 4); set(b, x, FLOOR - .05, -34) }
      else { set(a, -20, FLOOR - .05, z); set(b, 20, FLOOR - .05, z) }
      break
    }
  }
  return { light: Math.max(0, light), flare, emitter, role }
}
