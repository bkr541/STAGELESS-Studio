import type * as Three from 'three'
import type { ThunderGodMerge } from '../thunderGod/ThunderGodBuilder'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { AS_MOON } from './AfterstreetDomain'

export interface AfterstreetSkylineLook {
  timeSec: number
  night: Three.Color; warm: Three.Color; blue: Three.Color; pink: Three.Color
  glowLow: Three.Color; glowHigh: Three.Color
  bass: number; mid: number; high: number; energy: number; downbeat: number; drop: number
  dimmer: number
  haze: number
}

/** What a piece of the city is made of; the shader reads it per vertex. */
const BRICK = 0, STONE = 1, GLASS = 2, TRIM = 3, WOOD = 4, IRON = 5

const VERTEX = `
  attribute vec4 aPlace, aSize;
  varying vec3 vWorld, vNormal;
  varying vec4 vPlace, vSize;
  varying vec2 vUv;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz; vNormal = normal; vPlace = aPlace; vSize = aSize; vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`

const FRAGMENT = `
  uniform sampler2D brickMap, stoneMap;
  uniform vec3 night, warm, blue, pink, glowLow, glowHigh, moonDir;
  uniform vec4 bands;
  uniform float time, downbeat, drop, dimmer, veil;
  varying vec3 vWorld, vNormal;
  varying vec4 vPlace, vSize;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
  }
  // A soft-edged rectangle, its edge as wide as a pixel so distant windows do not crawl.
  float rect(vec2 p, vec2 size, vec2 w) {
    vec2 m = 1.0 - smoothstep(-w, w, abs(p) - size);
    return m.x * m.y;
  }

  void main() {
    int style = int(vPlace.w + 0.5);
    vec3 n = normalize(vNormal);
    float seed = vSize.w;
    bool flank = abs(n.x) > 0.5, roof = n.y > 0.5;
    float wide = flank ? vSize.z : vSize.x;
    float u = flank ? vWorld.z - vPlace.z : vWorld.x - vPlace.x;
    float v = vWorld.y - vPlace.y;
    vec2 px = fwidth(vec2(u, v)) * 0.8 + 1e-4;

    // Photographed surfaces, sampled before any branching so their mip level stays right.
    vec3 brick = texture2D(brickMap, vec2(u, v) / 1.6 + seed * 7.0).rgb;
    vec3 stone = texture2D(stoneMap, vec2(u, v) / 2.4 + seed * 3.0).rgb;
    float streak = noise(vec2(u * 5.0 + seed * 50.0, v * 0.45));
    float patchy = noise(vec2(u * 0.8, v * 0.6) + seed * 31.0);

    vec3 albedo = stone * 0.8;
    vec3 emit = vec3(0.0);
    float glass = 0.0, shade = 1.0;
    vec3 sky = mix(night * 0.7 + glowLow * 0.25, night * 2.2 + glowHigh * 0.3, smoothstep(2.0, 22.0, vWorld.y));

    if (style == ${BRICK}) {
      float pick = fract(seed * 13.7);
      vec3 tone = pick < 0.35 ? vec3(1.0, 0.82, 0.76) : pick < 0.6 ? vec3(0.66, 0.56, 0.58) : pick < 0.8 ? vec3(1.3, 1.12, 0.9) : vec3(0.78, 0.8, 0.9);
      albedo = brick * tone;
    } else if (style == ${STONE}) {
      albedo = stone * mix(vec3(0.62, 0.66, 0.78), vec3(1.05, 0.95, 0.82), step(0.55, fract(seed * 5.3)));
    } else if (style == ${GLASS}) {
      albedo = vec3(0.05, 0.065, 0.09);
    } else if (style == ${WOOD}) {
      float stave = fract(vUv.x * 30.0);
      albedo = vec3(0.16, 0.095, 0.055) * (0.6 + 0.7 * hash(vec2(floor(vUv.x * 30.0), seed))) * (0.55 + 0.45 * smoothstep(0.0, 0.18, stave));
      float hoop = 1.0 - smoothstep(0.03, 0.07, abs(fract(vUv.y * 4.0) - 0.5));
      albedo = mix(albedo, vec3(0.025), hoop);
    } else if (style == ${IRON}) {
      albedo = vec3(0.045, 0.05, 0.065) * (0.7 + 0.6 * patchy);
    } else {
      albedo = stone * 0.95;
    }
    albedo *= (0.72 + 0.42 * streak) * (0.8 + 0.4 * patchy);

    if (style <= ${GLASS} && !roof) {
      float bay = (style == ${BRICK} ? 0.8 : style == ${STONE} ? 0.66 : 0.52) * (0.9 + 0.25 * fract(seed * 3.1));
      float storey = (style == ${GLASS} ? 0.86 : 0.98) * (0.94 + 0.16 * fract(seed * 9.4));
      float columns = max(1.0, floor((wide - 0.2) / bay));
      float bayWide = (wide - 0.2) / columns;
      float across = (u + wide * 0.5 - 0.1) / bayWide;
      float column = floor(across), row = floor(v / storey);
      vec2 p = vec2((fract(across) - 0.5) * bayWide, (fract(v / storey) - 0.5) * storey);
      float inside = step(0.0, across) * step(across, columns) * step((row + 1.0) * storey, vSize.y - 0.18);
      vec2 half_ = style == ${BRICK} ? vec2(bayWide * 0.25, storey * 0.29) : style == ${STONE} ? vec2(bayWide * 0.31, storey * 0.34) : vec2(bayWide * 0.47, storey * 0.44);
      float window = rect(p, half_, px) * inside;

      if (style == ${BRICK}) {
        // Stone lintel over each window, a sill under it and the sill's shadow on the brick.
        float lintel = rect(p - vec2(0.0, half_.y + 0.075), vec2(half_.x + 0.07, 0.05), px) * inside;
        float sill = rect(p + vec2(0.0, half_.y + 0.05), vec2(half_.x + 0.08, 0.03), px) * inside;
        shade *= 1.0 - rect(p + vec2(0.0, half_.y + 0.125), vec2(half_.x + 0.07, 0.045), px) * inside * 0.6;
        albedo = mix(albedo, stone * 1.15, max(lintel, sill));
      } else if (style == ${STONE}) {
        // Piers stand proud between the bays; the panels between floors sit back.
        float pier = smoothstep(bayWide * 0.5 - 0.1 - px.x, bayWide * 0.5 - 0.1 + px.x, abs(p.x)) * inside;
        float spandrel = smoothstep(half_.y - px.y, half_.y + px.y, abs(p.y)) * (1.0 - pier) * inside;
        albedo *= 1.0 + pier * 0.3 - spandrel * 0.35;
        shade *= 1.0 - smoothstep(0.05, 0.0, abs(abs(p.x) - (bayWide * 0.5 - 0.13))) * 0.4 * inside;
      }
      float frame = rect(p, half_ + 0.035, px) * inside - window;
      if (style != ${GLASS}) albedo = mix(albedo, vec3(0.07, 0.065, 0.06) + step(0.7, fract(seed * 2.9)) * 0.12, clamp(frame, 0.0, 1.0));

      // Who is still up. Offices leave whole floors on; homes a room here and there.
      vec2 cell = vec2(column, row) + seed * 91.0 + (flank ? 17.0 : 0.0);
      float pick = hash(cell), kind = hash(cell + 4.2), other = hash(cell + 9.7);
      float on = step(pick, style == ${BRICK} ? 0.13 : style == ${STONE} ? 0.09 : 0.035);
      if (style == ${GLASS}) on = max(on, step(hash(vec2(row, seed * 57.0)), 0.13) * step(pick, 0.75) * 0.45);
      vec3 lamp = kind < 0.68 ? warm * vec3(1.0, 0.86, 0.66) : kind < 0.9 ? vec3(0.55, 0.68, 0.8) : vec3(0.2, 0.34, 0.75) * (0.7 + 0.3 * noise(vec2(time * 3.0, pick * 40.0)));
      vec3 room = lamp * (0.22 + 0.62 * other) * (0.35 + 0.65 * smoothstep(-half_.y, half_.y, p.y));
      // Curtains at the sides, a blind drawn part way, a shape against the light.
      room *= 1.0 - step(0.55, fract(other * 7.1)) * smoothstep(half_.x * 0.35, half_.x * 0.55, abs(p.x)) * 0.65;
      room *= 1.0 - step(fract(other * 3.7), 0.3) * step(half_.y * (0.1 + kind * 0.6), p.y) * (0.45 + 0.25 * step(0.5, fract(p.y * 16.0)));
      room *= 1.0 - rect(p - vec2((other - 0.5) * half_.x, -half_.y * 0.75), half_ * vec2(0.35, 0.3), px) * 0.7;

      // A few windows are the music's: each column follows its band.
      float band = bands[int(mod(column, 4.0))];
      float mine = step(0.955, hash(cell * 1.7 + 0.31));
      vec3 party = (kind < 0.5 ? blue : pink) * (band * band * 1.5 + downbeat * 0.5 + drop * 0.8) * mine * (0.25 + 0.75 * smoothstep(-half_.y, half_.y, p.y));

      // Dark glass gives back the sky, unevenly from pane to pane.
      vec3 dark = sky * (0.25 + 0.5 * kind) + vec3(0.002);
      dark *= 0.7 + 0.6 * smoothstep(0.35, 0.75, noise(vec2(u * 1.3 + v * 0.9, v * 0.25) + seed * 11.0));
      vec3 pane = mix(dark, room * (0.45 + 0.55 * dimmer), on) + party * dimmer;
      // The sash bar and the centre mullion.
      float bars = max(1.0 - smoothstep(0.012, 0.012 + px.y, abs(p.y - half_.y * 0.1)), (1.0 - smoothstep(0.008, 0.008 + px.x, abs(p.x))) * step(0.5, fract(seed * 4.4)));
      if (style != ${GLASS}) pane *= 1.0 - bars * 0.7;
      // The head of the reveal shades the top of the glass.
      pane *= 1.0 - smoothstep(half_.y * 0.55, half_.y, p.y) * 0.45;

      glass = window;
      emit += pane * window;
      // Lit rooms warm the wall around them.
      vec2 away = max(abs(p) - half_, 0.0);
      emit += lamp * albedo * on * inside * exp(-dot(away, away) * 90.0) * 0.14 * (1.0 - window);
      if (style == ${GLASS}) {
        float mullion = 1.0 - window;
        albedo = mix(albedo, vec3(0.11, 0.125, 0.16), mullion);
      }
    }

    // Moonlight from above and to the left, the sky's blue everywhere, and the streets' own glow from below.
    vec3 light = vec3(0.26, 0.31, 0.52)
      + vec3(0.62, 0.72, 1.05) * max(dot(n, normalize(vec3(-0.55, 0.65, 0.5))), 0.0)
      + vec3(0.3, 0.38, 0.62) * max(dot(n, moonDir), 0.0)
      + (glowLow * 4.5 + warm * 0.16) * exp(-max(vWorld.y - 6.0, 0.0) * 0.19);
    if (roof) light *= 1.6;
    // Shade in the angle under the parapet.
    if (style <= ${GLASS}) shade *= 1.0 - smoothstep(0.55, 0.0, vSize.y - v) * 0.45;
    vec3 color = albedo * light * shade * (1.0 - glass) + emit;

    // The night air thickens with distance and carries the city's glow low down.
    float far = clamp((-vWorld.z - 8.0) / 38.0, 0.0, 1.0);
    vec3 air = night * 0.7 + glowLow * (0.55 * exp(-max(vWorld.y - 6.0, 0.0) * 0.09)) + glowHigh * 0.22;
    color = mix(color, air, clamp(far * (0.62 + veil * 0.7), 0.0, 0.9));
    gl_FragColor = vec4(color, 1.0);
  }`

/** The three rows: distance, half width, spacing, heights and how often each kind of building turns up, nearest first. */
const ROWS = [
  { z: -12, reach: 24, step: 3.5, low: 11.5, high: 17, brick: 0.62, stone: 1 },
  { z: -23, reach: 36, step: 4.3, low: 17, high: 27, brick: 0.42, stone: 0.78 },
  { z: -37, reach: 52, step: 5.4, low: 24, high: 39, brick: 0.18, stone: 0.55 },
] as const

/**
 * The city behind the end wall, as one mesh: brick tenements, stone blocks and glass towers with framed windows, parapets, setbacks,
 * water tanks and rooftop plant. The windows, their rooms and the light on the walls are worked out in the shader from each building's
 * size, so no window costs any geometry.
 */
export class AfterstreetSkyline {
  readonly mesh: Three.Mesh
  /** Tops of the masts, where the warning lamps go. */
  readonly beacons: [number, number, number][] = []
  private readonly geometry: Three.BufferGeometry
  private readonly material: Three.ShaderMaterial

  constructor(library: Cinema2ThreeLibrary, merge: ThunderGodMerge, parent: Three.Object3D, brick: Three.Texture, stone: Three.Texture, random: () => number) {
    const T = library.THREE
    const parts: Three.BufferGeometry[] = []
    const part = (geometry: Three.BufferGeometry, at: readonly [number, number, number], style: number, seed: number, size: readonly [number, number, number], base: number) => {
      geometry.translate(...at)
      const count = geometry.getAttribute('position').count
      const place = new Float32Array(count * 4), sized = new Float32Array(count * 4)
      for (let i = 0; i < count; i++) { place.set([at[0], base, at[2], style], i * 4); sized.set([...size, seed], i * 4) }
      geometry.setAttribute('aPlace', new T.BufferAttribute(place, 4))
      geometry.setAttribute('aSize', new T.BufferAttribute(sized, 4))
      parts.push(geometry)
    }
    const box = (w: number, h: number, d: number, at: readonly [number, number, number], style: number, seed: number) =>
      part(new T.BoxGeometry(w, h, d), at, style, seed, [w, h, d], at[1] - h / 2)
    const post = (x: number, z: number, from: number, to: number, radius: number) =>
      part(new T.CylinderGeometry(radius, radius, to - from, 6), [x, (from + to) / 2, z], IRON, 0, [radius * 2, to - from, radius * 2], from)

    ROWS.forEach((row, i) => {
      for (let x = -row.reach; x <= row.reach; x += row.step) {
        // The middle stays low enough to leave the moon clear.
        const spread = random(), height = Math.abs(x) < 4 ? row.low * (0.86 + spread * 0.12) : row.low + spread * (row.high - row.low)
        const width = row.step * (0.72 + random() * 0.24), depth = 2.2 + random() * 1.4
        const at = x + (random() - 0.5) * 0.7, z = row.z - random() * 3, seed = random(), kind = random()
        const style = kind < row.brick ? BRICK : kind < row.stone ? STONE : GLASS
        box(width, height, depth, [at, height / 2, z], style, seed)
        box(width + 0.16, 0.2, depth + 0.16, [at, height + 0.1, z], TRIM, seed)
        if (style !== GLASS) box(width + 0.1, 0.1, depth + 0.1, [at, height - 1.15, z], TRIM, seed)
        const top = height + 0.2
        // A set-back upper storey gives a building its own outline.
        if (random() < 0.5) {
          const w = width * (0.5 + random() * 0.22), h = 1.3 + random() * 2.2, d = depth * 0.7, sx = at + (random() - 0.5) * (width - w)
          box(w, h, d, [sx, height + h / 2, z - 0.2], style, seed + 0.37)
          box(w + 0.12, 0.14, d + 0.12, [sx, height + h + 0.07, z - 0.2], TRIM, seed)
        }
        // Stair head, air plant and pipes along the front of the roof.
        for (let k = 0; k < 3; k++) if (random() < 0.55) {
          const w = 0.3 + random() * 0.55, h = 0.2 + random() * 0.45, ux = at + (random() - 0.5) * (width - w)
          box(w, h, 0.45, [ux, top + h / 2, z + depth * 0.3], random() < 0.4 ? STONE : IRON, seed)
          if (random() < 0.4) post(ux, z + depth * 0.3, top + h, top + h + 0.2 + random() * 0.35, 0.05)
        }
        const roll = random()
        if (roll < 0.2 && i < 2) {
          // A wooden water tank on a braced stand.
          const tx = at + (random() - 0.5) * width * 0.3, tz = z + depth * 0.18
          for (const lx of [-0.45, 0.45]) for (const lz of [-0.35, 0.35]) post(tx + lx, tz + lz, top, top + 1.1, 0.045)
          box(1.15, 0.08, 0.9, [tx, top + 0.62, tz], IRON, seed)
          part(new T.CylinderGeometry(0.66, 0.68, 1.3, 24), [tx, top + 1.75, tz], WOOD, seed, [1.3, 1.3, 1.3], top + 1.1)
          part(new T.ConeGeometry(0.76, 0.52, 24), [tx, top + 2.66, tz], IRON, seed, [1.5, 0.5, 1.5], top + 2.4)
        } else if (roll < 0.42) {
          const mast = top + 1.4 + random() * 2.6
          post(at, z, top, mast, 0.035)
          for (let k = 1; k < 4; k++) box(0.5 - k * 0.09, 0.025, 0.025, [at, top + (mast - top) * k / 4, z], IRON, seed)
          this.beacons.push([at, mast + 0.08, z])
        }
      }
    })
    this.geometry = merge(parts, false)!
    parts.forEach(g => g.dispose())
    const color = () => ({ value: new T.Color() })
    this.material = new T.ShaderMaterial({
      uniforms: {
        brickMap: { value: brick }, stoneMap: { value: stone },
        night: color(), warm: color(), blue: color(), pink: color(), glowLow: color(), glowHigh: color(),
        moonDir: { value: new T.Vector3(...AS_MOON).normalize() },
        bands: { value: new T.Vector4() }, time: { value: 0 }, downbeat: { value: 0 }, drop: { value: 0 }, dimmer: { value: 1 }, veil: { value: 0 },
      },
      vertexShader: VERTEX, fragmentShader: FRAGMENT,
    })
    this.material.name = 'skyline facades'
    this.mesh = new T.Mesh(this.geometry, this.material)
    this.mesh.name = 'afterstreet-skyline'
    this.mesh.frustumCulled = false
    parent.add(this.mesh)
  }

  apply(look: AfterstreetSkylineLook) {
    const u = this.material.uniforms
    u.night!.value.copy(look.night); u.warm!.value.copy(look.warm); u.blue!.value.copy(look.blue); u.pink!.value.copy(look.pink)
    u.glowLow!.value.copy(look.glowLow); u.glowHigh!.value.copy(look.glowHigh)
    u.bands!.value.set(look.bass, look.mid, look.high, look.energy)
    u.time!.value = look.timeSec; u.downbeat!.value = look.downbeat; u.drop!.value = look.drop; u.dimmer!.value = look.dimmer; u.veil!.value = look.haze
  }

  dispose() {
    this.geometry.dispose(); this.material.dispose()
    this.mesh.removeFromParent()
  }
}
