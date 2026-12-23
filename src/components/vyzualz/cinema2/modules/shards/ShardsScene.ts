import type * as Three from 'three'
import type { Cinema2Color } from '../../contracts/Cinema2NativePresetManifest'
import type { Cinema2ManagedMediaResource } from '../../media/Cinema2MediaSlotRuntime'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { SH_MEDIA_DEPTH, SH_PANE_H, SH_PANE_W, shardShowsScreen } from './ShardsDomain'
import { emptyShardPose, shardsFormation, type ShardPose } from './ShardsFormations'
import type { Shard, ShardsWindow } from './ShardsGeometry'
import { SH_BREAK_BEATS, SH_SETTLE_BEATS, type ShardsPerformance } from './ShardsPerformance'

export type ShardsFeed = Readonly<Cinema2ManagedMediaResource>
export const SH_MAX_FEEDS = 4
/** How far into the file's burst the glass flies before it settles into a formation (seconds of the clip). */
const BURST_SECONDS = 1.9
const CRACK_WIDTH = 0.028

const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v))
const ease = (v: number) => { const x = clamp(v); return x * x * (3 - 2 * x) }

const common = `
uniform sampler2D uFeed0, uFeed1, uFeed2, uFeed3;
uniform vec4 uAspect;
uniform vec3 uBackground, uTint, uCrack, uEdge, uAccent, uGlow;
uniform float uBlur, uBright, uTime;
float shHash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float shNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = shHash(dot(i, vec2(1.0, 57.0))), b = shHash(dot(i + vec2(1.0, 0.0), vec2(1.0, 57.0)));
  float c = shHash(dot(i + vec2(0.0, 1.0), vec2(1.0, 57.0))), d = shHash(dot(i + vec2(1.0, 1.0), vec2(1.0, 57.0)));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
vec3 shLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c)); }
/** Stand-in scenery when no media is chosen: soft city lights, blurred by the same amount the media would be. */
vec3 shLights(vec2 uv, float soft) {
  vec3 col = mix(uBackground + uGlow * 0.09, uBackground, clamp(uv.y * 1.6, 0.0, 1.0));
  for (int i = 0; i < 16; i++) {
    float f = float(i);
    vec2 p = vec2(shHash(f + 1.0), shHash(f + 31.0) * 0.8 + 0.05);
    p.x += sin(uTime * 0.05 + f) * 0.02;
    float r = 0.018 + shHash(f + 71.0) * 0.06;
    float d = length((uv - p) * vec2(16.0 / 9.0, 1.0));
    vec3 tone = i % 3 == 0 ? uGlow : i % 3 == 1 ? uEdge : uAccent;
    col += tone * (1.0 - smoothstep(r - soft * 1.5 - 0.004, r + soft * 1.5 + 0.004, d)) * (0.16 + 0.34 * shHash(f + 5.0));
  }
  return col;
}
vec3 shTap(int feed, vec2 uv) {
  vec2 q = clamp(uv, 0.001, 0.999); q.y = 1.0 - q.y;
  if (feed == 0) return texture2D(uFeed0, q).rgb;
  if (feed == 1) return texture2D(uFeed1, q).rgb;
  if (feed == 2) return texture2D(uFeed2, q).rgb;
  return texture2D(uFeed3, q).rgb;
}
/** Media cover-fitted to a surface of the given shape, with a two-ring blur. */
vec3 shMedia(int feed, vec2 uv, float surface, float radius) {
  float aspect = feed == 0 ? uAspect.x : feed == 1 ? uAspect.y : feed == 2 ? uAspect.z : uAspect.w;
  if (aspect <= 0.0) return shLights(uv, radius);
  vec2 q = uv - 0.5;
  if (aspect > surface) q.x *= surface / aspect; else q.y *= aspect / surface;
  q += 0.5;
  vec3 sum = shTap(feed, q) * 2.0;
  vec2 step = vec2(radius / max(surface, 0.2), radius);
  for (int i = 0; i < 6; i++) {
    float a = float(i) * 1.0472;
    sum += shTap(feed, q + vec2(cos(a), sin(a)) * step * 0.5);
    sum += shTap(feed, q + vec2(cos(a + 0.5236), sin(a + 0.5236)) * step);
  }
  return shLinear(sum / 14.0) * uBright;
}
`

const vertex = `
attribute float aKind;
attribute float aDist;
uniform mat4 uRootInverse;
varying vec2 vLocal;
varying vec3 vObjectNormal, vNormalW, vViewW, vPane;
varying float vKind, vDist;
void main() {
  vLocal = position.xy; vKind = aKind; vDist = aDist; vObjectNormal = normal;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vPane = (uRootInverse * world).xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vViewW = normalize(cameraPosition - world.xyz);
  gl_Position = projectionMatrix * viewMatrix * world;
}`

const fragment = `${common}
uniform vec3 uEye;
uniform vec4 uShard, uBox;
uniform vec2 uCentre;
uniform float uSeed, uImpact, uReveal, uFlash, uCrackLight, uEdgeGlow, uReflect, uGlitch, uIntensity;
varying vec2 vLocal;
varying vec3 vObjectNormal, vNormalW, vViewW, vPane;
varying float vKind, vDist;
void main() {
  float screen = uShard.x, light = uShard.z, carried = uShard.w;
  int feed = int(uShard.y + 0.5);
  vec3 col;
  if (vKind > 0.5) {
    // Outline: the spreading crack while whole, the lit edge of a loose shard after.
    if (carried < 0.02 && (uReveal <= 0.001 || vDist > uReveal)) discard;
    if (carried >= 0.02 && uEdgeGlow < 0.01) discard;
    float front = 1.0 - smoothstep(0.0, 0.08, uReveal - vDist);
    vec3 crack = uCrack * (0.5 + 0.55 * uCrackLight + front * 0.5);
    vec3 edge = uEdge * (0.05 + light * 0.8) * uEdgeGlow;
    col = mix(crack, edge, clamp(carried, 0.0, 1.0));
  } else if (abs(vObjectNormal.z) < 0.6) {
    col = uTint * 0.05 + uEdge * (0.06 + light * 0.55) * uEdgeGlow;
  } else {
    vec2 paneUv = (uCentre + vLocal) / vec2(${SH_PANE_W}.0, ${SH_PANE_H}.0) + 0.5;
    // Whole glass is looked through: the media sits behind it and shifts with the viewpoint.
    vec3 ray = vPane - uEye;
    float t = ray.z < -0.001 ? (-${SH_MEDIA_DEPTH} - uEye.z) / ray.z : -1.0;
    float cover = (max(uEye.z, 1.0) + ${SH_MEDIA_DEPTH}) / max(uEye.z, 1.0);
    vec2 through = t > 0.0 ? (uEye.xy + ray.xy * t) / (vec2(${SH_PANE_W}.0, ${SH_PANE_H}.0) * cover) + 0.5 : paneUv;
    vec2 uv = mix(through, paneUv, carried);
    float surface = ${SH_PANE_W}.0 / ${SH_PANE_H}.0;
    if (screen > 0.5) {
      vec2 size = max(uBox.zw - uBox.xy, vec2(0.01));
      uv = (vLocal - uBox.xy) / size;
      if (vObjectNormal.z < 0.0) uv.x = 1.0 - uv.x;
      surface = size.x / size.y;
    }
    float frost = uBlur * (1.0 - carried * 0.75);
    uv += (vec2(shNoise(vLocal * 7.0 + uSeed * 40.0), shNoise(vLocal * 7.0 + 19.0)) - 0.5) * 0.012 * frost;
    float radius = frost * 0.03;
    // A glitch tears the picture into slices and splits its colors.
    uv.x += uGlitch * (shHash(floor(uv.y * 14.0) + uSeed * 90.0 + floor(uTime * 24.0)) - 0.5) * 0.22;
    col = shMedia(feed, uv, surface, radius);
    if (uGlitch > 0.02) {
      col.r = shMedia(feed, uv + vec2(uGlitch * 0.03, 0.0), surface, radius).r;
      col.b = shMedia(feed, uv - vec2(uGlitch * 0.03, 0.0), surface, radius).b;
    }
    col = mix(col, col * uTint * 1.15, 0.3) + uTint * 0.008;
    float sweep = paneUv.x * 1.3 + paneUv.y * 0.9 + vViewW.x * 0.8 + vViewW.y * 0.4;
    float streak = pow(0.5 + 0.5 * sin(sweep * 6.2832), 24.0) * 0.14 + pow(0.5 + 0.5 * sin(sweep * 17.0 + 1.7), 60.0) * 0.08;
    float fresnel = pow(1.0 - abs(dot(normalize(vNormalW), vViewW)), 3.0);
    col += uTint * (streak + fresnel * 0.35) * uReflect;
    float lambert = abs(dot(normalize(vNormalW), normalize(vec3(0.35, 0.55, 0.75))));
    col *= mix(1.0, 0.62 + 0.42 * lambert, carried);
    col += uEdge * light * 0.035 * carried;
    col += uCrack * uFlash * 0.07 * (1.0 - smoothstep(0.0, 0.5, uImpact)) * (1.0 - carried);
    col *= 0.25 + 0.75 * uIntensity;
  }
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`

// The room behind the window fills the screen from every view, so it has no edge to find.
const backdropVertex = `varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`
const backdropFragment = `${common}
uniform float uDim, uBackdropFeed;
varying vec2 vUv;
void main() {
  float vignette = 1.0 - smoothstep(0.3, 0.8, length(vUv - 0.5));
  vec3 col = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    float a = float(i) * 1.5708 + 0.4;
    col += shMedia(int(uBackdropFeed + 0.5), vUv + vec2(cos(a) * 0.5625, sin(a)) * 0.018, ${SH_PANE_W}.0 / ${SH_PANE_H}.0, 0.028);
  }
  gl_FragColor = vec4(mix(uBackground, col * 0.25, uDim * vignette), 1.0);
  #include <colorspace_fragment>
}`

interface ShardMesh { shard: Shard; mesh: Three.Mesh; material: Three.ShaderMaterial }

/** The window's geometry: every shard with its crack outline, posed each frame from the performance. */
export class ShardsScene {
  readonly root: Three.Group
  readonly meshes: ShardMesh[] = []
  readonly backdrop: Three.Mesh
  private readonly shared: Record<string, Three.IUniform>
  private readonly textures: Three.Texture[]
  private readonly feeds: (ShardsFeed | null)[] = [null, null, null, null]
  private readonly pose = emptyShardPose()
  private readonly from = emptyShardPose()
  private readonly eye: Three.Vector3
  private readonly turn: Three.Quaternion
  private readonly burstTurn: Three.Quaternion
  private readonly keyTurn: Three.Quaternion
  private readonly restTurn: Three.Quaternion
  private readonly euler: Three.Euler
  private renderer: Three.WebGLRenderer | null = null
  private puzzleFeed = 0
  private yawValue = 0
  private disposed = false

  constructor(private readonly library: Cinema2ThreeLibrary, parent: Three.Object3D, private readonly window: ShardsWindow) {
    const T = library.THREE
    this.root = new T.Group()
    this.root.name = 'shards-window-stage'
    parent.add(this.root)
    this.eye = new T.Vector3()
    this.turn = new T.Quaternion(); this.burstTurn = new T.Quaternion(); this.keyTurn = new T.Quaternion(); this.restTurn = new T.Quaternion(); this.euler = new T.Euler()
    this.textures = Array.from({ length: SH_MAX_FEEDS }, () => new T.Texture())
    this.shared = {
      uFeed0: { value: this.textures[0] }, uFeed1: { value: this.textures[1] }, uFeed2: { value: this.textures[2] }, uFeed3: { value: this.textures[3] },
      uAspect: { value: new T.Vector4() }, uBackground: { value: new T.Color() }, uTint: { value: new T.Color() }, uCrack: { value: new T.Color() },
      uEdge: { value: new T.Color() }, uAccent: { value: new T.Color() }, uGlow: { value: new T.Color() }, uBlur: { value: 0.4 }, uBright: { value: 1 }, uTime: { value: 0 },
      uRootInverse: { value: new T.Matrix4() }, uEye: { value: new T.Vector3(0, 0, 12) }, uReveal: { value: 0 }, uFlash: { value: 0 }, uCrackLight: { value: 0.5 },
      uEdgeGlow: { value: 1 }, uReflect: { value: 0.5 }, uGlitch: { value: 0 }, uIntensity: { value: 1 }, uDim: { value: 0 }, uBackdropFeed: { value: 0 },
    }

    const backdropMaterial = new T.ShaderMaterial({ vertexShader: backdropVertex, fragmentShader: backdropFragment, uniforms: this.shared, depthTest: false, depthWrite: false, toneMapped: false })
    this.backdrop = new T.Mesh(new T.PlaneGeometry(2, 2), backdropMaterial)
    this.backdrop.renderOrder = -1
    this.backdrop.frustumCulled = false
    this.root.add(this.backdrop)

    for (const shard of window.shards) {
      const material = new T.ShaderMaterial({
        vertexShader: vertex, fragmentShader: fragment, toneMapped: false,
        uniforms: {
          ...this.shared, uShard: { value: new T.Vector4() }, uBox: { value: new T.Vector4(...shard.box) }, uCentre: { value: new T.Vector2(shard.x, shard.y) },
          uSeed: { value: shard.seed }, uImpact: { value: shard.distance },
        },
      })
      const mesh = new T.Mesh(this.geometry(shard), material)
      mesh.name = `shard-${String(shard.index).padStart(3, '0')}`
      mesh.frustumCulled = false
      mesh.position.set(shard.x, shard.y, 0)
      this.root.add(mesh)
      this.meshes.push({ shard, mesh, material })
    }
  }

  /** The shard's solid faces followed by a thin ribbon along its front outline. */
  private geometry(shard: Shard): Three.BufferGeometry {
    const T = this.library.THREE
    const solid = shard.positions.length / 3, segments = shard.outline.length / 4, total = solid + segments * 6
    const positions = new Float32Array(total * 3), normals = new Float32Array(total * 3), kinds = new Float32Array(total), distances = new Float32Array(total)
    positions.set(shard.positions); normals.set(shard.normals)
    const [ix, iy] = this.window.impact
    const front = Math.max(0.05, ...shard.positions.filter((_, i) => i % 3 === 2)) + 0.004
    let v = solid
    for (let s = 0; s < segments; s++) {
      const [x1, y1, x2, y2] = shard.outline.subarray(s * 4, s * 4 + 4) as unknown as [number, number, number, number]
      const length = Math.hypot(x2 - x1, y2 - y1) || 1
      const nx = (-(y2 - y1) / length) * CRACK_WIDTH / 2, ny = ((x2 - x1) / length) * CRACK_WIDTH / 2
      for (const [x, y] of [[x1 - nx, y1 - ny], [x2 - nx, y2 - ny], [x2 + nx, y2 + ny], [x1 - nx, y1 - ny], [x2 + nx, y2 + ny], [x1 + nx, y1 + ny]] as const) {
        positions.set([x, y, front], v * 3)
        normals.set([0, 0, 1], v * 3)
        kinds[v] = 1
        distances[v] = Math.min(1, Math.hypot(shard.x + x - ix, shard.y + y - iy) / this.window.reach)
        v++
      }
    }
    const index = new Uint32Array(shard.indices.length + segments * 6)
    index.set(shard.indices)
    for (let i = 0; i < segments * 6; i++) index[shard.indices.length + i] = solid + i
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.BufferAttribute(positions, 3))
    geometry.setAttribute('normal', new T.BufferAttribute(normals, 3))
    geometry.setAttribute('aKind', new T.BufferAttribute(kinds, 1))
    geometry.setAttribute('aDist', new T.BufferAttribute(distances, 1))
    geometry.setIndex(new T.BufferAttribute(index, 1))
    return geometry
  }

  /** The file's burst at a time of its clip, written to `out` and `burstTurn`. Depth is held in so pieces stay ahead of the lens. */
  private burst(out: ShardPose, shard: Shard, seconds: number) {
    const times = this.window.burstTimes
    let hi = 1
    while (hi < times.length - 1 && times[hi]! < seconds) hi++
    const lo = hi - 1
    const f = clamp((seconds - times[lo]!) / (times[hi]! - times[lo]!))
    const p = shard.burstPositions, q = shard.burstRotations
    out.x = p[lo * 3]! + (p[hi * 3]! - p[lo * 3]!) * f
    out.y = p[lo * 3 + 1]! + (p[hi * 3 + 1]! - p[lo * 3 + 1]!) * f
    out.z = (p[lo * 3 + 2]! + (p[hi * 3 + 2]! - p[lo * 3 + 2]!) * f) * 0.55
    out.scale = 1
    this.burstTurn.set(q[lo * 4]!, q[lo * 4 + 1]!, q[lo * 4 + 2]!, q[lo * 4 + 3]!).normalize()
    this.burstTurn.slerp(this.keyTurn.set(q[hi * 4]!, q[hi * 4 + 1]!, q[hi * 4 + 2]!, q[hi * 4 + 3]!).normalize(), f)
  }

  /** A formation's pose, its turn written to `target`. */
  private formation(out: ShardPose, target: Three.Quaternion, pattern: ShardsPerformance['pattern'], shard: Shard, look: ShardsPerformance) {
    if (pattern === 'burst') {
      this.burst(out, shard, BURST_SECONDS)
      // Frozen mid-flight, drifting and turning slowly.
      const drift = look.time * 0.12
      // The file leaves the outer pane almost in place; open it so every piece reads as loose.
      out.x = out.x * 1.16 + Math.sin(drift * 2 + shard.seed * 6.3) * 0.25
      out.y = out.y * 1.16 + Math.cos(drift * 1.6 + shard.seed * 6.3) * 0.25
      out.z += (shard.seed - 0.5) * 1.6
      target.copy(this.burstTurn).multiply(this.keyTurn.setFromEuler(this.euler.set(drift * (shard.seed - 0.5), drift * (0.5 - shard.seed) * 1.4, 0)))
    } else {
      shardsFormation(out, pattern, shard, look.time)
      target.setFromEuler(this.euler.set(out.rx, out.ry, out.rz))
    }
  }

  /** Where the shards float right now, including a morph from the previous formation. */
  private floating(out: ShardPose, target: Three.Quaternion, shard: Shard, look: ShardsPerformance) {
    this.formation(out, target, look.pattern, shard, look)
    if (look.morph < 1) {
      const blend = ease(look.morph)
      this.formation(this.from, this.restTurn, look.previousPattern, shard, look)
      out.x = this.from.x + (out.x - this.from.x) * blend
      out.y = this.from.y + (out.y - this.from.y) * blend
      out.z = this.from.z + (out.z - this.from.z) * blend
      out.scale = this.from.scale + (out.scale - this.from.scale) * blend
      target.slerp(this.restTurn, 1 - blend)
    }
    out.x *= look.spread; out.y *= look.spread
  }

  get yaw() { return this.yawValue }

  /** `chosen` says the first feed is the media the user picked for the window; the pool never replaces it behind the glass. */
  apply(look: ShardsPerformance, camera: readonly [number, number, number], feeds: readonly ShardsFeed[], chosen = false) {
    if (this.disposed) return
    const T = this.library.THREE, u = this.shared
    const paint = (color: Three.Color, value: Cinema2Color) => color.setRGB(value[0], value[1], value[2], T.SRGBColorSpace)
    for (let i = 0; i < SH_MAX_FEEDS; i++) this.feeds[i] = feeds[i] ?? null
    const count = feeds.length
    u.uAspect!.value.set(...this.feeds.map(r => r ? r.width / Math.max(1, r.height) : 0) as [number, number, number, number])
    paint(u.uBackground!.value, look.palette.background); paint(u.uTint!.value, look.palette.tint); paint(u.uCrack!.value, look.palette.crack)
    paint(u.uEdge!.value, look.palette.edge); paint(u.uAccent!.value, look.palette.accent); paint(u.uGlow!.value, look.palette.glow)
    u.uBlur!.value = look.blur; u.uBright!.value = look.brightness; u.uTime!.value = look.time; u.uReveal!.value = look.reveal; u.uFlash!.value = look.flash
    u.uCrackLight!.value = look.crackLight; u.uEdgeGlow!.value = look.edgeGlow; u.uReflect!.value = look.reflections
    u.uGlitch!.value = look.glitch * look.glitchStrength; u.uIntensity!.value = look.intensity

    const stage = look.stage, beats = look.stageBeats
    const closing = stage === 'closing' ? clamp(beats / Math.max(1, look.reassemblyBeats)) : 0
    // How much the window is still one pane: it turns to keep facing a travelling camera while it is.
    const whole = stage === 'intact' ? 1 : stage === 'breaking' ? 1 - ease(beats) : stage === 'closing' ? ease(closing) : 0
    const azimuth = Math.atan2(camera[0], camera[2])
    const facing = azimuth - 0.7 * Math.sin(azimuth)
    this.yawValue = Math.atan2(Math.sin(facing), Math.cos(facing)) * whole
    this.root.rotation.y = this.yawValue
    this.root.updateWorldMatrix(true, false)
    u.uRootInverse!.value.copy(this.root.matrixWorld).invert()
    u.uEye!.value.copy(this.eye.set(camera[0], camera[1], camera[2]).applyMatrix4(u.uRootInverse!.value))

    // With pool pictures only, each closed window brings the next one.
    if (stage === 'intact' && count) this.puzzleFeed = chosen ? 0 : look.cycle % count
    if (chosen || this.puzzleFeed >= count) this.puzzleFeed = 0
    u.uDim!.value = look.backdrop * (1 - whole)
    u.uBackdropFeed!.value = this.puzzleFeed
    this.backdrop.visible = whole < 0.999

    const pose = this.pose
    for (const { shard, mesh, material } of this.meshes) {
      let carried = 0
      if (stage === 'intact') {
        const loose = shard.distance <= look.reveal ? look.damage : 0
        pose.x = shard.x; pose.y = shard.y; pose.z = loose * (shard.seed - 0.5) * 0.02 + look.flash * 0.05 * (1 - shard.distance) * look.motion; pose.scale = 1
        // A cracked piece sits a hair out of true, so what is behind it breaks at the line.
        this.turn.setFromEuler(this.euler.set(loose * (shard.seed - 0.5) * 0.035, loose * (0.5 - shard.seed) * 0.03, 0))
      } else if (stage === 'breaking') {
        const flight = clamp(beats / SH_BREAK_BEATS - shard.distance * 0.2) / 0.8
        const settle = ease((beats - SH_BREAK_BEATS) / SH_SETTLE_BEATS)
        this.floating(pose, this.turn, shard, look)
        const x = pose.x, y = pose.y, z = pose.z, scale = pose.scale
        this.burst(this.from, shard, BURST_SECONDS * (1 - (1 - clamp(flight)) ** 2))
        pose.x = this.from.x + (x - this.from.x) * settle
        pose.y = this.from.y + (y - this.from.y) * settle
        pose.z = this.from.z + (z - this.from.z) * settle
        pose.scale = 1 + (scale - 1) * settle
        this.turn.slerp(this.burstTurn, 1 - settle)
        carried = clamp(beats * 1.5)
      } else {
        this.floating(pose, this.turn, shard, look)
        carried = 1
        if (stage === 'closing') {
          // The far pieces come home first; the impact closes last.
          const home = ease((closing - (1 - shard.distance) * 0.45) / 0.55)
          pose.x += (shard.x - pose.x) * home
          pose.y += (shard.y - pose.y) * home
          pose.z *= 1 - home
          pose.scale += (1 - pose.scale) * home
          this.turn.slerp(this.restTurn.identity(), home)
          carried = 1 - home
        }
      }
      const push = 1 + look.punch * 0.07 * look.motion * carried
      mesh.position.set(pose.x * push, pose.y * push, pose.z * push)
      mesh.quaternion.copy(this.turn)
      mesh.scale.setScalar(pose.scale)
      const screen = stage === 'intact' ? 0 : shardShowsScreen(look.fill, shard.area, shard.seed, look.screens, look.glitchStep)
      const feed = count === 0 ? 0 : screen ? (shard.sizeRank + look.cycle) % count : this.puzzleFeed
      const light = Math.min(2, (look.light[shard.group] ?? 0) + (shard.sizeRank < 8 ? look.heroLight : 0))
      material.uniforms.uShard!.value.set(screen, feed, light, carried)
    }
  }

  /** The media textures are owned by the engine: hand their GL handles to the renderer. */
  bindFeeds(renderer: Three.WebGLRenderer) {
    this.renderer = renderer
    for (let i = 0; i < SH_MAX_FEEDS; i++) {
      const texture = this.textures[i]!, resource = this.feeds[i]
      const properties = renderer.properties.get(texture) as { __webglTexture?: WebGLTexture; __version?: number }
      if (resource) { properties.__webglTexture = resource.texture; properties.__version = texture.version }
      else { delete properties.__webglTexture; delete properties.__version }
    }
  }

  triangles() { return this.meshes.reduce((sum, { mesh }) => sum + mesh.geometry.getIndex()!.count / 3, 0) }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    for (const texture of this.textures) { this.renderer?.properties.remove(texture); texture.dispose() }
    for (const { mesh, material } of this.meshes) { mesh.geometry.dispose(); material.dispose() }
    this.backdrop.geometry.dispose()
    ;(this.backdrop.material as Three.Material).dispose()
    this.root.removeFromParent()
  }
}
