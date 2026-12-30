import type * as Three from 'three'
import type { Cinema2ManagedMediaResource } from '../../media/Cinema2MediaSlotRuntime'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import {
  CARDSTORM_CARDS, CARDSTORM_GLYPHS, CS_ATLAS_CELL, CS_ATLAS_COLUMNS, CS_CARD_H, CS_CARD_HALF_DEPTH, CS_CARD_R, CS_CARD_W, CS_CELL_SPAN, CS_EDGE_KEYS,
  CS_MAX_CARDS, cardstormGlyphAtlas,
} from './CardstormDomain'
import type { CardstormPerformance } from './CardstormPerformance'

/**
 * CARDSTORM's five draw calls: the void, the instanced card bodies (obsidian face, neon rim and inset frame drawn in the shader), the
 * instanced holographic ranks and suit pips, the instanced fog puffs and the instanced halo outside each card's rim. Fog and halo add light
 * and are depth tested against the cards, so nearer cards stand in front of them. All colors are written display-referred. The user's SVG
 * replaces every suit pip through its own alpha, so the foil, the stripes and the angle shift stay the scene's.
 */
const EDGE_COUNT = CS_EDGE_KEYS.length
/** How far the halo reaches outside a card, in card units. */
const HALO_REACH = 0.42
/** Loose wisps of colored fog, each on a path of its own through the deck. */
const WISP_COUNT = 30

/** A fixed, repeatable number from 0 to 1 for wisp `i`. */
const wispRoll = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v) }

/**
 * Where wisp `i` is at fog time `time`. It drifts across the picture at its own depth, height and pace, bobbing as it goes, and fades out
 * at one side before coming back in at the other. Nothing here depends on the cards.
 */
export function cardstormWisp(i: number, time: number) {
  const depth = 6 + wispRoll(i, 1) * 11 + Math.sin(time * 0.09 + i * 2.1) * 0.8
  const speed = (0.022 + wispRoll(i, 2) * 0.034) * (i % 3 ? 1 : -1)
  // -1 to 1 across the picture, wrapping.
  const across = ((wispRoll(i, 3) + time * speed / 2) % 1 + 1) % 1 * 2 - 1
  const height = wispRoll(i, 4) * 2 - 1 + Math.sin(time * (0.07 + wispRoll(i, 5) * 0.09) + i) * 0.3
  return {
    x: across * depth * 0.68, y: height * depth * 0.28, z: -depth,
    rx: 1.3 + wispRoll(i, 6) * 1.6, ry: 0.8 + wispRoll(i, 7) * 1,
    fade: Math.min(1, (1 - Math.abs(across)) * 3.5),
  }
}

/** The far banks of fog: centre x, y, z, radius x, y, opacity and palette color. */
const FOG_BANKS = [
  [-6, -2.8, -15, 5, 2.6, 0.2, 'violet'], [5.5, -3, -16, 5, 2.6, 0.2, 'blue'], [0, -3.6, -13, 4.5, 2, 0.18, 'cyan'],
  [-4.5, 2.6, -18, 5, 3, 0.16, 'cyan'], [4.8, 2.8, -17, 5, 3, 0.16, 'pink'], [0, 0.2, -22, 8, 4.5, 0.13, 'violet'],
  [-8, 0, -20, 5, 4, 0.15, 'mint'], [8, -0.5, -19, 5, 4, 0.15, 'amber'], [1.8, -2.2, -8.5, 2.6, 1.2, 0.09, 'violet'], [-2.6, 1.7, -9, 2.4, 1.3, 0.08, 'blue'],
] as const
const FOG_COUNT = WISP_COUNT + FOG_BANKS.length
const NOISE_SIDE = 128

/** How much of a card the fog takes, 0 to 0.8, by its distance behind the front of the deck. Haze 0 turns it off. */
const DEPTH_FADE = /* glsl */`uniform float uFadeStart; float csFade(float depth, float haze){ return min(0.8, 1.0 - exp(-max(0.0, depth - uFadeStart) * haze * 0.35)); }`

const COMMON = /* glsl */`
uniform vec3 uBackground; uniform float uHaze;
${DEPTH_FADE}
float csHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float csNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(csHash(i), csHash(i + vec2(1,0)), f.x), mix(csHash(i + vec2(0,1)), csHash(i + 1.0), f.x), f.y); }
// A far card loses color and contrast and settles into the dark murk behind it.
vec3 csFog(vec3 color, float depth){ float f = csFade(depth, uHaze); color = mix(color, vec3(dot(color, vec3(0.3, 0.55, 0.15))), f * 0.45); return mix(color, uBackground + vec3(0.008, 0.012, 0.022), f); }
`

const CARD_VERTEX = /* glsl */`
attribute float aKind; attribute float aColor; attribute float aGlow;
varying vec2 vLocal; varying vec3 vNormal; varying vec3 vView; varying float vKind; varying float vColor; varying float vGlow; varying float vDepth;
void main(){
  vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vec4 view = viewMatrix * world;
  vLocal = position.xy; vKind = aKind; vColor = aColor; vGlow = aGlow; vDepth = -view.z;
  vNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
  vView = cameraPosition - world.xyz;
  gl_Position = projectionMatrix * view;
}
`

const ROUNDED_BOX = /* glsl */`float box(vec2 p, vec2 size, float r){ vec2 q = abs(p) - size * 0.5 + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }`
const PICK_EDGE = `vec3 edge = uEdge[0];
  ${Array.from({ length: EDGE_COUNT - 1 }, (_, i) => `if (vColor > ${i}.5) edge = uEdge[${i + 1}];`).join('\n  ')}`

const CARD_FRAGMENT = /* glsl */`
uniform vec3 uFace; uniform vec3 uEdge[${EDGE_COUNT}]; uniform float uNeon; uniform float uIntensity;
varying vec2 vLocal; varying vec3 vNormal; varying vec3 vView; varying float vKind; varying float vColor; varying float vGlow; varying float vDepth;
${COMMON}
${ROUNDED_BOX}
float cover(float d){ return clamp(0.5 - d / max(fwidth(d), 1e-5), 0.0, 1.0); }
void main(){
  ${PICK_EDGE}
  vec3 n = normalize(vNormal), v = normalize(vView);
  float facing = abs(dot(n, v));
  vec3 r = reflect(-v, n);
  // Two soft colored sources give the lacquer its sheen, as the offline cyan and magenta area lights did.
  float cyan = pow(max(dot(r, normalize(vec3(-0.75, -0.2, 0.62))), 0.0), 6.0);
  float magenta = pow(max(dot(r, normalize(vec3(0.8, 0.05, 0.6))), 0.0), 6.0);
  float soft = pow(max(dot(r, normalize(vec3(-0.35, 0.8, 0.45))), 0.0), 10.0);
  float glow = vGlow * uNeon * uIntensity;
  vec3 color;
  if (vKind < 1.5) {
    float grain = csNoise(vLocal * 90.0) * 0.012;
    color = uFace * (0.9 + 0.25 * (vLocal.y / ${CS_CARD_H.toFixed(3)} + 0.5)) + grain * 0.6;
    color += vec3(0.02, 0.20, 0.22) * cyan * 0.24 + vec3(0.22, 0.03, 0.24) * magenta * 0.3 + vec3(0.14, 0.18, 0.24) * soft * 0.3;
    float outer = box(vLocal, vec2(${(CS_CARD_W - .079).toFixed(4)}, ${(CS_CARD_H - .079).toFixed(4)}), 0.12);
    float inner = box(vLocal, vec2(${(CS_CARD_W - .109).toFixed(4)}, ${(CS_CARD_H - .109).toFixed(4)}), 0.107);
    float rim = cover(outer) * (1.0 - cover(inner));
    float spill = exp(-abs(outer + 0.015) * 34.0);
    color += edge * spill * 0.26 * glow;
    color = mix(color, (edge * 1.15 + vec3(0.32)) * (0.35 + 0.85 * glow), rim);
    float frame = cover(box(vLocal, vec2(${(CS_CARD_W - .285).toFixed(4)}, ${(CS_CARD_H - .31).toFixed(4)}), 0.084))
      * (1.0 - cover(box(vLocal, vec2(${(CS_CARD_W - .306).toFixed(4)}, ${(CS_CARD_H - .331).toFixed(4)}), 0.076)));
    color = mix(color, edge * (0.34 + 0.24 * glow), frame);
    if (vKind > 0.5) {
      // The reverse carries an engraved diamond around its emblem.
      float diamond = abs((abs(vLocal.x) / 0.57 + abs(vLocal.y) / 0.75) - 1.0) * 0.45 - 0.006;
      color = mix(color, edge * (0.3 + 0.2 * glow), cover(diamond));
    }
  } else {
    color = vec3(0.04, 0.065, 0.11) + edge * (0.10 + 0.30 * pow(1.0 - facing, 2.0)) * (0.4 + 0.6 * glow);
    color += vec3(0.2, 0.55, 0.65) * cyan * 0.4 + vec3(0.6, 0.15, 0.7) * magenta * 0.4;
  }
  gl_FragColor = vec4(csFog(color * (0.45 + 0.55 * uIntensity), vDepth), 1.0);
}
`

const GLYPH_VERTEX = /* glsl */`
attribute vec4 aPlace; attribute vec3 aGlyph; attribute float aGlow;
uniform float uSuitSize;
varying vec2 vQuad; varying vec2 vCard; varying vec3 vNormal; varying vec3 vView; varying float vCell; varying float vSuit; varying float vSeed; varying float vGlow; varying float vDepth;
void main(){
  // aPlace: centre x, centre y, half size, turned (1 rotates the glyph 180 degrees). aGlyph: atlas cell, is a suit, seed.
  float size = aPlace.z * (aGlyph.y > 0.5 ? mix(1.0, uSuitSize, aPlace.z > 0.3 ? 0.55 : 1.0) : 1.0);
  float turn = aPlace.w > 0.5 ? -1.0 : 1.0;
  vec2 offset = position.xy * size * ${CS_CELL_SPAN.toFixed(3)} * turn;
  vec3 local = vec3(aPlace.xy + offset, 0.0);
  vec4 world = modelMatrix * instanceMatrix * vec4(local, 1.0);
  vec4 view = viewMatrix * world;
  vQuad = position.xy; vCard = local.xy; vCell = aGlyph.x; vSuit = aGlyph.y; vSeed = aGlyph.z; vGlow = aGlow; vDepth = -view.z;
  vNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * vec3(0.0, 0.0, 1.0));
  vView = cameraPosition - world.xyz;
  gl_Position = projectionMatrix * view;
}
`

const GLYPH_FRAGMENT = /* glsl */`
uniform sampler2D uAtlas; uniform sampler2D uArt; uniform float uCustom; uniform float uArtAspect;
uniform vec3 uRamp[7]; uniform float uPhase; uniform float uDiffraction; uniform float uIntensity;
varying vec2 vQuad; varying vec2 vCard; varying vec3 vNormal; varying vec3 vView; varying float vCell; varying float vSuit; varying float vSeed; varying float vGlow; varying float vDepth;
${COMMON}
vec3 spectrum(float f){
  float x = fract(f) * 7.0;
  float k = floor(x), t = smoothstep(0.0, 1.0, x - k);
  vec3 a = uRamp[0], b = uRamp[1];
  ${Array.from({ length: 6 }, (_, i) => `if (k > ${i}.5) { a = uRamp[${i + 1}]; b = uRamp[${(i + 2) % 7}]; }`).join('\n  ')}
  return mix(a, b, t);
}
void main(){
  float mask;
  if (vSuit > 0.5 && uCustom > 0.5) {
    // Contain-fit the user's artwork in the pip square. Image row 0 is its top.
    vec2 fit = uArtAspect > 1.0 ? vec2(1.0, 1.0 / uArtAspect) : vec2(uArtAspect, 1.0);
    vec2 q = vQuad * ${CS_CELL_SPAN.toFixed(3)} / (fit * 1.06);
    vec4 art = texture2D(uArt, vec2(q.x, -q.y) * 0.5 + 0.5);
    mask = art.a * step(abs(q.x), 1.0) * step(abs(q.y), 1.0);
  } else {
    vec2 cell = vec2(mod(vCell, ${CS_ATLAS_COLUMNS}.0), floor(vCell / ${CS_ATLAS_COLUMNS}.0));
    vec2 q = vec2(vQuad.x, -vQuad.y) * 0.5 + 0.5;
    mask = texture2D(uAtlas, (cell + q) / ${CS_ATLAS_COLUMNS}.0).a;
  }
  if (mask < 0.02) discard;
  float facing = 1.0 - abs(dot(normalize(vNormal), normalize(vView)));
  float f = vCard.x * 0.79 + vCard.y * 0.45 + facing * 0.52 + vSeed + 0.7 + uPhase + csNoise(vCard * 7.0) * 0.18;
  vec3 color = spectrum(f);
  // Diagonal diffraction grating, faded out where it would be finer than a pixel.
  float wave = (vCard.x * 0.62 + vCard.y * -0.36) * 220.0 + csNoise(vCard * 4.0) * 5.0;
  float amount = uDiffraction * clamp(1.7 - fwidth(wave) * 0.6, 0.0, 1.0);
  // Pearl the spectrum toward pastel, as the lacquered foil of the reference reads.
  color = mix(color, vec3(dot(color, vec3(0.3, 0.55, 0.15)) * 0.35 + 0.62), 0.2);
  color *= mix(1.0, 0.68 + 0.34 * (0.5 + 0.5 * sin(wave)), amount);
  color *= vGlow * (0.35 + 0.65 * uIntensity);
  gl_FragColor = vec4(csFog(color, vDepth), mask);
}
`

const HALO_VERTEX = /* glsl */`
attribute float aColor; attribute float aGlow;
varying vec2 vLocal; varying float vColor; varying float vGlow; varying float vDepth;
void main(){
  vec4 view = viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
  vLocal = position.xy; vColor = aColor; vGlow = aGlow; vDepth = -view.z;
  gl_Position = projectionMatrix * view;
}
`

const HALO_FRAGMENT = /* glsl */`
uniform vec3 uEdge[${EDGE_COUNT}]; uniform float uNeon; uniform float uIntensity; uniform float uHaze;
varying vec2 vLocal; varying float vColor; varying float vGlow; varying float vDepth;
${ROUNDED_BOX}
${DEPTH_FADE}
void main(){
  float d = box(vLocal, vec2(${CS_CARD_W.toFixed(4)}, ${CS_CARD_H.toFixed(4)}), ${CS_CARD_R.toFixed(4)});
  if (d <= 0.0) discard;
  ${PICK_EDGE}
  float fall = (exp(-d * 24.0) * 0.7 + exp(-d * 7.5) * 0.3) * (1.0 - smoothstep(${(HALO_REACH * .5).toFixed(3)}, ${HALO_REACH.toFixed(3)}, d));
  float strength = fall * min(1.8, vGlow * uNeon * uIntensity) * (0.45 + 0.55 * uIntensity) * pow(1.0 - csFade(vDepth, uHaze), 1.6);
  gl_FragColor = vec4((edge + 0.22 * exp(-d * 40.0)) * strength, 1.0);
}
`

const FOG_VERTEX = /* glsl */`
attribute vec3 aTint; attribute float aOpacity; attribute float aSeed;
varying vec2 vQuad; varying vec3 vTint; varying float vOpacity; varying float vSeed; varying float vDepth;
void main(){
  // A puff always faces the camera; its instance matrix gives only the centre and the two radii.
  vec4 view = viewMatrix * modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  view.xy += position.xy * vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
  vQuad = position.xy; vTint = aTint; vOpacity = aOpacity; vSeed = aSeed; vDepth = -view.z;
  gl_Position = projectionMatrix * view;
}
`

const FOG_FRAGMENT = /* glsl */`
uniform sampler2D uNoise; uniform float uDrift; uniform float uHaze;
varying vec2 vQuad; varying vec3 vTint; varying float vOpacity; varying float vSeed; varying float vDepth;
void main(){
  float r = length(vQuad);
  if (r >= 1.0) discard;
  vec2 uv = vQuad * 0.52 + vec2(vSeed * 0.37, vSeed * 0.61);
  float a = texture2D(uNoise, uv + vec2(uDrift, uDrift * 0.45)).r;
  float b = texture2D(uNoise, uv * 2.3 - vec2(uDrift * 0.8, uDrift * 1.4)).r;
  // Squared so the smoke breaks into bright billows and dark gaps instead of an even wash.
  float body = smoothstep(0.44, 0.74, a * 0.62 + b * 0.38);
  float alpha = body * body * pow(1.0 - r, 1.1) * vOpacity * uHaze * 5.0;
  // Puffs thin out right in front of the lens and in the far distance.
  alpha *= smoothstep(2.6, 6.0, vDepth) * exp(-max(0.0, vDepth - 16.0) * uHaze * 0.08);
  vec3 slate = dot(vTint, vec3(0.3, 0.55, 0.15)) * vec3(0.55, 0.72, 1.0);
  gl_FragColor = vec4(mix(slate, vTint, 0.3) * alpha, 1.0);
}
`

/** Tileable value noise, four octaves, for the fog puffs. */
function fogNoise(): Uint8Array {
  const data = new Uint8Array(NOISE_SIDE * NOISE_SIDE * 4)
  const hash = (x: number, y: number) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v) }
  for (let y = 0; y < NOISE_SIDE; y++) for (let x = 0; x < NOISE_SIDE; x++) {
    let value = 0
    for (let period = 4, weight = 0.53; period <= 32; period *= 2, weight *= 0.5) {
      const px = x / NOISE_SIDE * period, py = y / NOISE_SIDE * period, ix = Math.floor(px), iy = Math.floor(py)
      const fx = (px - ix) ** 2 * (3 - 2 * (px - ix)), fy = (py - iy) ** 2 * (3 - 2 * (py - iy))
      const at = (dx: number, dy: number) => hash((ix + dx) % period + period, (iy + dy) % period)
      value += weight * ((at(0, 0) * (1 - fx) + at(1, 0) * fx) * (1 - fy) + (at(0, 1) * (1 - fx) + at(1, 1) * fx) * fy)
    }
    data.fill(Math.round(Math.min(1, value) * 255), (y * NOISE_SIDE + x) * 4, (y * NOISE_SIDE + x) * 4 + 4)
  }
  return data
}

const VOID_VERTEX = `varying vec3 vDirection; void main(){ vDirection = position; vec4 view = viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = projectionMatrix * view; gl_Position.z = gl_Position.w * 0.99999; }`
const VOID_FRAGMENT = /* glsl */`
uniform float uLift; uniform vec3 uAccent; uniform vec3 uAccentB; uniform float uTime;
varying vec3 vDirection;
${COMMON}
void main(){
  vec3 d = normalize(vDirection);
  float up = smoothstep(-0.45, 0.45, d.y);
  vec3 color = uBackground * (0.72 + 0.62 * up);
  float left = exp(-6.0 * distance(d.xy, vec2(-0.42, -0.1)));
  float right = exp(-6.0 * distance(d.xy, vec2(0.45, 0.14)));
  color += (uAccent * left + uAccentB * right) * (0.012 + 0.09 * uLift) * (0.4 + uHaze * 2.0);
  color += (csHash(gl_FragCoord.xy + uTime) - 0.5) * 0.008;
  gl_FragColor = vec4(color, 1.0);
}
`

/** A rounded-rectangle outline, counter-clockwise from the right edge. */
function outline(w: number, h: number, r: number, steps = 10): [number, number][] {
  const out: [number, number][] = []
  for (const [cx, cy, start] of [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 90], [-w / 2 + r, -h / 2 + r, 180], [w / 2 - r, -h / 2 + r, 270]] as const) {
    for (let j = 0; j <= steps; j++) { const a = (start + j * 90 / steps) * Math.PI / 180; out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]) }
  }
  return out
}

/** One finite-thickness card: front cap, back cap, two chamfers and the side wall. aKind is 0 front, 1 back, 2 edge. */
export function cardstormCardGeometry(T: typeof Three): Three.BufferGeometry {
  const position: number[] = [], kind: number[] = []
  const face = outline(CS_CARD_W - .065, CS_CARD_H - .065, .125), rim = outline(CS_CARD_W, CS_CARD_H, CS_CARD_R)
  const push = (points: [number, number, number][], k: number) => { for (const p of points) { position.push(...p); kind.push(k) } }
  const bridge = (a: [number, number][], za: number, b: [number, number][], zb: number) => {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length
      const p: [number, number, number] = [a[i]![0], a[i]![1], za], q: [number, number, number] = [a[j]![0], a[j]![1], za]
      const s: [number, number, number] = [b[j]![0], b[j]![1], zb], t: [number, number, number] = [b[i]![0], b[i]![1], zb]
      push([p, q, s, p, s, t], 2)
    }
  }
  bridge(face, -CS_CARD_HALF_DEPTH, rim, -.022); bridge(rim, -.022, rim, .022); bridge(rim, .022, face, CS_CARD_HALF_DEPTH)
  for (let i = 0; i < face.length; i++) {
    const a = face[i]!, b = face[(i + 1) % face.length]!
    push([[0, 0, CS_CARD_HALF_DEPTH], [a[0], a[1], CS_CARD_HALF_DEPTH], [b[0], b[1], CS_CARD_HALF_DEPTH]], 0)
    push([[0, 0, -CS_CARD_HALF_DEPTH], [b[0], b[1], -CS_CARD_HALF_DEPTH], [a[0], a[1], -CS_CARD_HALF_DEPTH]], 1)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geometry.setAttribute('aKind', new T.Float32BufferAttribute(kind, 1))
  geometry.computeVertexNormals()
  return geometry
}

export class CardstormScene {
  readonly root: Three.Group
  readonly cards: Three.InstancedMesh
  readonly glyphs: Three.InstancedMesh
  readonly halos: Three.InstancedMesh
  readonly fog: Three.InstancedMesh
  private readonly haloGeometry: Three.PlaneGeometry
  private readonly fogGeometry: Three.PlaneGeometry
  private readonly haloMaterial: Three.ShaderMaterial
  private readonly fogMaterial: Three.ShaderMaterial
  private readonly noise: Three.DataTexture
  private readonly fogTint: Three.InstancedBufferAttribute
  private readonly fogOpacity: Three.InstancedBufferAttribute
  private readonly cardGeometry: Three.BufferGeometry
  private readonly glyphGeometry: Three.PlaneGeometry
  private readonly voidGeometry: Three.SphereGeometry
  private readonly cardMaterial: Three.ShaderMaterial
  private readonly glyphMaterial: Three.ShaderMaterial
  private readonly voidMaterial: Three.ShaderMaterial
  private readonly atlas: Three.DataTexture
  private readonly art: Three.Texture
  private readonly cardGlow: Three.InstancedBufferAttribute
  private readonly glyphGlow: Three.InstancedBufferAttribute
  private readonly glyphLocal: Three.Matrix4[]
  private readonly matrix: Three.Matrix4
  private readonly glyphMatrix: Three.Matrix4
  private readonly point: Three.Vector3
  private readonly size: Three.Vector3
  private readonly rotation: Three.Quaternion
  private readonly cardMatrices: Three.Matrix4[]
  private readonly depths = new Float32Array(CS_MAX_CARDS)
  private media: Readonly<Cinema2ManagedMediaResource> | null = null
  private renderer: Three.WebGLRenderer | null = null
  private disposed = false

  constructor(private readonly library: Cinema2ThreeLibrary, parent: Three.Object3D) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'cardstorm-deck'; parent.add(this.root)
    this.matrix = new T.Matrix4(); this.glyphMatrix = new T.Matrix4(); this.point = new T.Vector3(); this.size = new T.Vector3(); this.rotation = new T.Quaternion()
    this.cardMatrices = Array.from({ length: CS_MAX_CARDS }, () => new T.Matrix4())

    const background = { value: new T.Vector3() }, haze = { value: 0.2 }, intensity = { value: 1 }, fadeStart = { value: 11 }

    this.voidGeometry = new T.SphereGeometry(100, 32, 18)
    this.voidMaterial = new T.ShaderMaterial({
      vertexShader: VOID_VERTEX, fragmentShader: VOID_FRAGMENT, side: T.BackSide, depthWrite: false, toneMapped: false,
      uniforms: { uBackground: background, uHaze: haze, uLift: { value: 0 }, uAccent: { value: new T.Vector3() }, uAccentB: { value: new T.Vector3() }, uTime: { value: 0 } },
    })
    const dome = new T.Mesh(this.voidGeometry, this.voidMaterial); dome.name = 'void'; dome.frustumCulled = false; dome.renderOrder = -1; this.root.add(dome)

    this.cardGeometry = cardstormCardGeometry(T)
    this.cardGeometry.setAttribute('aColor', new T.InstancedBufferAttribute(new Float32Array(CARDSTORM_CARDS.map(card => card.color)), 1))
    this.cardGlow = new T.InstancedBufferAttribute(new Float32Array(CS_MAX_CARDS), 1); this.cardGlow.setUsage(T.DynamicDrawUsage)
    this.cardGeometry.setAttribute('aGlow', this.cardGlow)
    this.cardMaterial = new T.ShaderMaterial({
      vertexShader: CARD_VERTEX, fragmentShader: CARD_FRAGMENT, side: T.DoubleSide, toneMapped: false,
      uniforms: { uBackground: background, uHaze: haze, uFadeStart: fadeStart, uIntensity: intensity, uFace: { value: new T.Vector3() }, uEdge: { value: CS_EDGE_KEYS.map(() => new T.Vector3()) }, uNeon: { value: 1 } },
    })
    this.cards = new T.InstancedMesh(this.cardGeometry, this.cardMaterial, CS_MAX_CARDS)
    this.cards.name = 'cards'; this.cards.frustumCulled = false; this.cards.instanceMatrix.setUsage(T.DynamicDrawUsage); this.root.add(this.cards)

    this.atlas = new T.DataTexture(cardstormGlyphAtlas(), CS_ATLAS_COLUMNS * CS_ATLAS_CELL, CS_ATLAS_COLUMNS * CS_ATLAS_CELL, T.RGBAFormat)
    this.atlas.magFilter = T.LinearFilter; this.atlas.minFilter = T.LinearMipmapLinearFilter; this.atlas.generateMipmaps = true; this.atlas.needsUpdate = true
    this.art = new T.Texture()

    const count = CARDSTORM_GLYPHS.length
    this.glyphGeometry = new T.PlaneGeometry(2, 2)
    const place = new Float32Array(count * 4), meta = new Float32Array(count * 3)
    this.glyphLocal = CARDSTORM_GLYPHS.map((glyph, i) => {
      place.set([glyph.x, glyph.y, glyph.size, glyph.flipped ? 1 : 0], i * 4)
      meta.set([glyph.cell, glyph.suit ? 1 : 0, CARDSTORM_CARDS[glyph.card]!.color * .19], i * 3)
      // A back-face glyph is the front placement turned about the card's upright axis, so artwork is never mirrored.
      const local = new T.Matrix4()
      if (glyph.side < 0) local.makeRotationY(Math.PI)
      return local.multiply(new T.Matrix4().makeTranslation(0, 0, CS_CARD_HALF_DEPTH + .004))
    })
    this.glyphGeometry.setAttribute('aPlace', new T.InstancedBufferAttribute(place, 4))
    this.glyphGeometry.setAttribute('aGlyph', new T.InstancedBufferAttribute(meta, 3))
    this.glyphGlow = new T.InstancedBufferAttribute(new Float32Array(count), 1); this.glyphGlow.setUsage(T.DynamicDrawUsage)
    this.glyphGeometry.setAttribute('aGlow', this.glyphGlow)
    this.glyphMaterial = new T.ShaderMaterial({
      vertexShader: GLYPH_VERTEX, fragmentShader: GLYPH_FRAGMENT, toneMapped: false, transparent: true, depthWrite: false,
      uniforms: {
        uBackground: background, uHaze: haze, uFadeStart: fadeStart, uIntensity: intensity, uAtlas: { value: this.atlas }, uArt: { value: this.art }, uCustom: { value: 0 }, uArtAspect: { value: 1 },
        uRamp: { value: Array.from({ length: 7 }, () => new T.Vector3()) }, uPhase: { value: 0 }, uDiffraction: { value: 0.6 }, uSuitSize: { value: 1 },
      },
    })
    this.glyphs = new T.InstancedMesh(this.glyphGeometry, this.glyphMaterial, count)
    this.glyphs.name = 'glyphs'; this.glyphs.frustumCulled = false; this.glyphs.instanceMatrix.setUsage(T.DynamicDrawUsage); this.root.add(this.glyphs)
    this.noise = new T.DataTexture(fogNoise(), NOISE_SIDE, NOISE_SIDE, T.RGBAFormat)
    this.noise.wrapS = this.noise.wrapT = T.RepeatWrapping; this.noise.magFilter = T.LinearFilter; this.noise.minFilter = T.LinearFilter; this.noise.needsUpdate = true
    this.fogGeometry = new T.PlaneGeometry(2, 2)
    this.fogTint = new T.InstancedBufferAttribute(new Float32Array(FOG_COUNT * 3), 3); this.fogTint.setUsage(T.DynamicDrawUsage)
    this.fogOpacity = new T.InstancedBufferAttribute(new Float32Array(FOG_COUNT), 1); this.fogOpacity.setUsage(T.DynamicDrawUsage)
    this.fogGeometry.setAttribute('aTint', this.fogTint); this.fogGeometry.setAttribute('aOpacity', this.fogOpacity)
    this.fogGeometry.setAttribute('aSeed', new T.InstancedBufferAttribute(Float32Array.from({ length: FOG_COUNT }, (_, i) => (i * 0.618034) % 1 * 7), 1))
    this.fogMaterial = new T.ShaderMaterial({
      vertexShader: FOG_VERTEX, fragmentShader: FOG_FRAGMENT, toneMapped: false, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { uNoise: { value: this.noise }, uDrift: { value: 0 }, uHaze: haze },
    })
    this.fog = new T.InstancedMesh(this.fogGeometry, this.fogMaterial, FOG_COUNT)
    this.fog.name = 'fog'; this.fog.frustumCulled = false; this.fog.renderOrder = 1; this.fog.instanceMatrix.setUsage(T.DynamicDrawUsage); this.root.add(this.fog)

    this.haloGeometry = new T.PlaneGeometry(CS_CARD_W + 2 * HALO_REACH, CS_CARD_H + 2 * HALO_REACH)
    this.haloGeometry.setAttribute('aColor', this.cardGeometry.getAttribute('aColor'))
    this.haloGeometry.setAttribute('aGlow', this.cardGlow)
    const cardUniforms = this.cardMaterial.uniforms
    this.haloMaterial = new T.ShaderMaterial({
      vertexShader: HALO_VERTEX, fragmentShader: HALO_FRAGMENT, side: T.DoubleSide, toneMapped: false, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { uEdge: cardUniforms.uEdge!, uNeon: cardUniforms.uNeon!, uIntensity: intensity, uHaze: haze, uFadeStart: fadeStart },
    })
    this.halos = new T.InstancedMesh(this.haloGeometry, this.haloMaterial, CS_MAX_CARDS)
    this.halos.name = 'halos'; this.halos.frustumCulled = false; this.halos.renderOrder = 2; this.halos.instanceMatrix.setUsage(T.DynamicDrawUsage); this.root.add(this.halos)

    // The engine owns the user's decoded texture; point Three at it for the draw instead of uploading a second copy.
    this.glyphs.onBeforeRender = renderer => {
      this.renderer = renderer as Three.WebGLRenderer
      const properties = renderer.properties.get(this.art) as { __webglTexture?: WebGLTexture; __version?: number }
      if (this.media) { properties.__webglTexture = this.media.texture; properties.__version = this.art.version }
      else { delete properties.__webglTexture; delete properties.__version }
    }
  }

  get ready() { return !this.disposed }
  /** True while the pips are drawn from the user's artwork. */
  get customSuit() { return this.glyphMaterial.uniforms.uCustom!.value === 1 }

  apply(look: CardstormPerformance, media: Readonly<Cinema2ManagedMediaResource> | null, elapsedSec = 0) {
    if (this.disposed) return
    const palette = look.palette
    const rgb = (target: Three.Vector3, color: readonly number[]) => target.set(color[0]!, color[1]!, color[2]!)
    this.media = media && media.width > 0 && media.height > 0 ? media : null
    const glyph = this.glyphMaterial.uniforms, card = this.cardMaterial.uniforms, back = this.voidMaterial.uniforms
    glyph.uCustom!.value = this.media ? 1 : 0
    glyph.uArtAspect!.value = this.media ? this.media.width / this.media.height : 1
    rgb(card.uBackground!.value, palette.background); rgb(card.uFace!.value, palette.face)
    card.uHaze!.value = look.haze; card.uIntensity!.value = look.intensity; card.uNeon!.value = look.neon
    CS_EDGE_KEYS.forEach((key, i) => rgb(card.uEdge!.value[i], palette[key]))
    const ramp = [palette.cyan, palette.blue, palette.violet, palette.pink, palette.amber, palette.highlight, palette.mint]
    ramp.forEach((color, i) => rgb(glyph.uRamp!.value[i], color))
    glyph.uPhase!.value = look.foilPhase; glyph.uDiffraction!.value = look.diffraction; glyph.uSuitSize!.value = look.suitSize
    back.uLift!.value = look.voidLift; rgb(back.uAccent!.value, palette.cyan); rgb(back.uAccentB!.value, palette.violet); back.uTime!.value = elapsedSec % 7

    for (let i = 0; i < CS_MAX_CARDS; i++) {
      const size = look.scale[i]!
      this.matrix.compose(
        this.point.set(look.position[i * 3]!, look.position[i * 3 + 1]!, look.position[i * 3 + 2]!),
        this.rotation.set(look.quat[i * 4]!, look.quat[i * 4 + 1]!, look.quat[i * 4 + 2]!, look.quat[i * 4 + 3]!),
        this.size.setScalar(size),
      )
      this.cardMatrices[i]!.copy(this.matrix)
      this.cards.setMatrixAt(i, this.matrix)
      this.halos.setMatrixAt(i, this.matrix)
      this.cardGlow.setX(i, look.edge[i]!)
    }
    // The fade is measured from the front of the deck (its nearer cards), so a formation that stands far back is not washed out as a whole.
    let visible = 0
    for (let i = 0; i < CS_MAX_CARDS; i++) if (look.scale[i]! > 0) this.depths[visible++] = -look.position[i * 3 + 2]!
    this.depths.subarray(0, visible).sort()
    card.uFadeStart!.value = Math.max(9, Math.min(20, this.depths[Math.floor(visible * 0.15)]!))
    const time = look.fogTime
    for (let i = 0; i < WISP_COUNT; i++) {
      const wisp = cardstormWisp(i, time)
      this.puff(i, wisp.x, wisp.y, wisp.z, wisp.rx, wisp.ry, palette[CS_EDGE_KEYS[i % EDGE_COUNT]!], 0.3 * wisp.fade * (0.8 + look.voidLift))
    }
    FOG_BANKS.forEach(([x, y, z, rx, ry, opacity, color], i) => {
      this.puff(WISP_COUNT + i, x + Math.sin(time * 0.11 + i * 1.7) * 1.6, y + Math.cos(time * 0.08 + i) * 0.55, z, rx, ry, palette[color], opacity * 1.05 * (0.8 + look.voidLift))
    })
    // The smoke inside each puff keeps churning.
    this.fogMaterial.uniforms.uDrift!.value = time * 0.022
    this.fog.instanceMatrix.needsUpdate = true; this.halos.instanceMatrix.needsUpdate = true
    this.fogTint.needsUpdate = true; this.fogOpacity.needsUpdate = true
    for (let i = 0; i < CARDSTORM_GLYPHS.length; i++) {
      const owner = CARDSTORM_GLYPHS[i]!.card
      this.glyphs.setMatrixAt(i, this.glyphMatrix.multiplyMatrices(this.cardMatrices[owner]!, this.glyphLocal[i]!))
      this.glyphGlow.setX(i, look.foil[owner]!)
    }
    this.cards.instanceMatrix.needsUpdate = true; this.glyphs.instanceMatrix.needsUpdate = true
    this.cardGlow.needsUpdate = true; this.glyphGlow.needsUpdate = true
  }

  private puff(i: number, x: number, y: number, z: number, rx: number, ry: number, color: readonly number[], opacity: number) {
    this.fog.setMatrixAt(i, this.glyphMatrix.makeScale(rx, ry, 1).setPosition(x, y, z))
    this.fogTint.setXYZ(i, color[0]!, color[1]!, color[2]!)
    this.fogOpacity.setX(i, opacity)
  }

  triangles() {
    return Math.round((this.cardGeometry.getAttribute('position').count / 3) * CS_MAX_CARDS + 2 * (CARDSTORM_GLYPHS.length + CS_MAX_CARDS + FOG_COUNT) + (this.voidGeometry.index?.count ?? 0) / 3)
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    // Never let Three delete the engine-owned texture.
    this.renderer?.properties.remove(this.art)
    this.media = null
    this.cards.dispose(); this.glyphs.dispose(); this.halos.dispose(); this.fog.dispose()
    for (const item of [this.cardGeometry, this.glyphGeometry, this.haloGeometry, this.fogGeometry, this.voidGeometry, this.cardMaterial, this.glyphMaterial, this.haloMaterial, this.fogMaterial, this.voidMaterial, this.atlas, this.noise, this.art]) item.dispose()
    this.root.removeFromParent()
  }
}
