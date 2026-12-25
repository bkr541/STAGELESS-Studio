import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { AS_PIECE, AS_WALL } from './AfterstreetDomain'
import { AFTERSTREET_TILE, type AfterstreetTextures } from './AfterstreetMaterials'
import { AS_PAINT_PIXELS, paintAfterstreetPiece } from './AfterstreetText'

/** Seconds a change of words takes to spray on, left to right. */
export const AFTERSTREET_TEXT_CHANGE_SEC = 1.4

export interface AfterstreetPaintLook {
  fillLow: Three.Color; fillHigh: Three.Color; cloud: Three.Color; block: Three.Color; key: Three.Color; highlight: Three.Color
  /** Lift of the fill above the light falling on it. */
  glow: number
  /** A band of light across the piece: position 0 to 1, and its strength. */
  sweep: number; sweepGain: number
  outlineLeft: number; outlineRight: number
  /** Lit from the foot up to this height of the piece. */
  climb: number
  /** Alternating upright stripes, and which set is on. */
  checker: number; checkerPhase: number
  /** The drop: the paint glows as under a blacklight. */
  drop: number
}

/** The end wall of the alley: brick, with the piece sprayed into it. */
export class AfterstreetWall {
  readonly mesh: Three.Mesh
  private readonly maps: Three.Texture[]
  private readonly geometry: Three.PlaneGeometry
  private readonly material: Three.MeshStandardMaterial
  private readonly canvases: HTMLCanvasElement[]
  private readonly textures: Three.CanvasTexture[]
  private readonly uniforms
  private words: string | null = null
  private scale = 0
  private changedAt: number | null = null
  letters = 0

  constructor(library: Cinema2ThreeLibrary, brick: AfterstreetTextures['brick']) {
    const T = library.THREE
    // The wall is one plane, so it needs its own copies of the maps, repeated to brick size.
    const [map, normalMap, roughnessMap] = this.maps = [brick.color, brick.normal, brick.roughness].map(source => {
      const texture = source.clone()
      texture.repeat.set(AS_WALL.halfWidth * 2 / AFTERSTREET_TILE.brick, AS_WALL.height / AFTERSTREET_TILE.brick)
      return texture
    })
    this.canvases = [0, 1, 2].map(() => { const c = document.createElement('canvas'); c.width = AS_PAINT_PIXELS[0]; c.height = AS_PAINT_PIXELS[1]; return c })
    this.textures = this.canvases.map(canvas => {
      const texture = new T.CanvasTexture(canvas)
      texture.colorSpace = T.NoColorSpace; texture.anisotropy = 8
      return texture
    })
    const span = AS_WALL.halfWidth * 2
    this.uniforms = {
      paintA: { value: this.textures[0]! }, paintB: { value: this.textures[1]! }, paintFace: { value: this.textures[2]! },
      piece: { value: new T.Vector4(0.5 - AS_PIECE.width / 2 / span, AS_PIECE.width / span, AS_PIECE.bottom / AS_WALL.height, (AS_PIECE.top - AS_PIECE.bottom) / AS_WALL.height) },
      fillLow: { value: new T.Color() }, fillHigh: { value: new T.Color() }, cloud: { value: new T.Color() },
      block: { value: new T.Color() }, keyline: { value: new T.Color() }, highlight: { value: new T.Color() },
      reveal: { value: 1.2 }, glow: { value: 0 }, sweep: { value: new T.Vector2() }, outline: { value: new T.Vector2() },
      climb: { value: 0 }, checker: { value: new T.Vector2() }, drop: { value: 0 },
    }
    this.geometry = new T.PlaneGeometry(span, AS_WALL.height)
    this.material = new T.MeshStandardMaterial({ map, normalMap, roughnessMap, color: 0xe6d8d4, roughness: 1, metalness: 0 })
    this.material.normalScale.set(1.8, 1.8)
    this.material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this.uniforms)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vPaintUv;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvPaintUv = uv;')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec2 vPaintUv;
          uniform sampler2D paintA, paintB, paintFace;
          uniform vec4 piece;
          uniform vec3 fillLow, fillHigh, cloud, block, keyline, highlight;
          uniform float reveal, glow, climb, drop;
          uniform vec2 sweep, outline, checker;
          float asHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float asNoise(vec2 p) {
            vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(asHash(i), asHash(i + vec2(1.0, 0.0)), f.x), mix(asHash(i + vec2(0.0, 1.0)), asHash(i + 1.0), f.x), f.y);
          }
          float asFbm(vec2 p) { return asNoise(p) * 0.55 + asNoise(p * 2.1 + 7.3) * 0.3 + asNoise(p * 4.3 + 19.1) * 0.15; }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
          // Mortar is the greyer part of the photograph; paint lies thinner in it.
          vec3 asBrick = texture2D(map, vMapUv).rgb;
          float asMortar = 1.0 - smoothstep(0.5, 0.78, (max(asBrick.r, max(asBrick.g, asBrick.b)) - min(asBrick.r, min(asBrick.g, asBrick.b))) / max(max(asBrick.r, max(asBrick.g, asBrick.b)), 0.001));
          vec3 asA = texture2D(paintA, vPaintUv).rgb, asB = texture2D(paintB, vPaintUv).rgb;
          // Weather on the brick, under the paint: uneven tone, damp rising from the street and soot run down from the coping.
          vec2 asWall = vPaintUv * vec2(${(AS_WALL.halfWidth * 2).toFixed(2)}, ${AS_WALL.height.toFixed(2)});
          float asDamp = smoothstep(1.5, 0.0, asWall.y + (asFbm(asWall * 1.3) - 0.5) * 1.4);
          float asSoot = smoothstep(0.45, 0.85, asFbm(vec2(asWall.x * 2.6, asWall.y * 0.35))) * smoothstep(2.6, ${AS_WALL.height.toFixed(2)}, asWall.y);
          diffuseColor.rgb *= (0.72 + 0.56 * asFbm(asWall * 0.55 + 3.1)) * (1.0 - asDamp * 0.4) * (1.0 - asSoot * 0.45);
          float asSpray = asHash(floor(vPaintUv * vec2(900.0, 480.0)));
          // A change of words sprays on from the left behind a ragged edge.
          float asOn = 1.0 - smoothstep(reveal - 0.02, reveal, vPaintUv.x + (asSpray - 0.5) * 0.04);
          vec2 asAt = clamp((vPaintUv - piece.xz) / piece.yw, 0.0, 1.0);

          // The surface of each letter, sprayed in layers over a wall measured in metres.
          vec3 asC = texture2D(paintFace, vPaintUv).rgb;
          float asRelief = asC.r, asUp = asC.g, asSeed = asC.b;
          vec2 asMetres = vPaintUv * vec2(${(AS_WALL.halfWidth * 2).toFixed(2)}, ${AS_WALL.height.toFixed(2)});
          vec2 asStep = 2.5 / vec2(${AS_PAINT_PIXELS[0].toFixed(1)}, ${AS_PAINT_PIXELS[1].toFixed(1)});
          vec2 asSlope = vec2(
            texture2D(paintFace, vPaintUv + vec2(asStep.x, 0.0)).r - texture2D(paintFace, vPaintUv - vec2(asStep.x, 0.0)).r,
            texture2D(paintFace, vPaintUv + vec2(0.0, asStep.y)).r - texture2D(paintFace, vPaintUv - vec2(0.0, asStep.y)).r);
          // A fade with a soft, uneven spray line, at a different height in every letter.
          float asMottle = asFbm(asMetres * 4.5);
          vec3 asFill = mix(fillLow, fillHigh, smoothstep(0.34, 0.66, asUp + (asMottle - 0.5) * 0.7 + (asSeed - 0.5) * 0.35));
          // Bursts of the second colour, a hot pale top, and darker runs where the can lingered.
          asFill = mix(asFill, cloud * 2.4, smoothstep(0.56, 0.74, asFbm(asMetres * 2.3 + asSeed * 17.0)) * 0.85);
          asFill = mix(asFill, highlight, smoothstep(0.78, 1.04, asUp + (asMottle - 0.5) * 0.4) * 0.55);
          asFill = max(mix(vec3(dot(asFill, vec3(0.299, 0.587, 0.114))), asFill, 1.45), vec3(0.0));
          float asRun = smoothstep(0.66, 0.86, asNoise(vec2(asMetres.x * 24.0, asSeed * 9.0 + asMetres.y * 0.7))) * smoothstep(0.8, 0.1, asUp);
          asFill *= 1.0 - asRun * 0.32;
          // Overspray: stray dots from the other cans.
          vec2 asCell = asMetres * 55.0;
          float asPick = asHash(floor(asCell));
          float asSpeck = step(0.9, asPick) * smoothstep(0.42, 0.16, length(fract(asCell) - 0.5));
          asFill = mix(asFill, asPick > 0.95 ? keyline : cloud * 2.4, asSpeck * 0.75);
          // Thick enamel: shaded shoulders, a glossy edge toward the light and the painter's white shine lines.
          // Drips run below the letters, where there is no relief: they keep their colour.
          asFill *= mix(0.92, mix(0.38, 1.0, smoothstep(0.3, 0.92, asRelief)), smoothstep(0.02, 0.15, asRelief)) * (0.86 + asSpray * 0.28);
          vec3 asTilt = normalize(vec3(-asSlope * 2.6, 1.0));
          float asGloss = pow(max(dot(asTilt, vec3(-0.29, 0.43, 0.855)), 0.0), 38.0) * step(0.02, length(asSlope));
          float asShine = smoothstep(0.55, 0.66, asRelief) * smoothstep(0.9, 0.76, asRelief)
            * smoothstep(0.55, 0.92, dot(-asSlope / max(length(asSlope), 0.0001), vec2(-0.55, 0.835)))
            * smoothstep(0.3, 0.5, asUp);
          float asLine = clamp(asB.r - asA.r - asA.g - asA.b - asB.g - asB.b, 0.0, 1.0);
          vec3 asPaint = (asA.r * asFill + asA.g * keyline + asA.b * cloud + asB.g * highlight + asB.b * block + asLine * vec3(0.006)) / max(asB.r, 0.001);
          float asCover = asB.r * asOn * (1.0 - asMortar * 0.22) * (0.9 + asSpray * 0.1);
          diffuseColor.rgb = mix(diffuseColor.rgb, asPaint * (0.86 + asSpray * 0.2), asCover);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, mix(0.55, 0.24, asA.r), asCover);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          // Enamel fills the brick a little and stands proud of it at the edges.
          normal = normalize(mix(normal, nonPerturbedNormal, asA.r * asOn * 0.4) + (viewMatrix * vec4(-asSlope * 1.3, 0.0, 0.0)).xyz * asA.r * asOn);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float asFillOn = asA.r * asOn, asKeyOn = asA.g * asOn;
          // A little of the paint's own colour, so the piece reads even between hits.
          totalEmissiveRadiance += asPaint * asCover * 0.008 + asFill * asFillOn * (glow + 0.07)
            + vec3(asShine * 0.55 + asGloss * 0.4) * asFillOn;
          float asBand = exp(-pow((asAt.x - sweep.x) / 0.075, 2.0)) * sweep.y;
          totalEmissiveRadiance += (asFill * asFillOn + keyline * asKeyOn) * asBand * 1.5;
          totalEmissiveRadiance += keyline * asKeyOn * (asAt.x < 0.5 ? outline.x : outline.y) * 1.9;
          totalEmissiveRadiance += asFill * asFillOn * step(asAt.y, climb) * step(0.001, climb) * 0.8;
          totalEmissiveRadiance += asFill * asFillOn * step(0.5, fract(asAt.x * 4.0 + checker.y * 0.5)) * checker.x;
          totalEmissiveRadiance += (asFill * asFill * asFillOn * 1.6 + keyline * asKeyOn * 1.8 + highlight * asB.g * asOn) * drop;`)
    }
    this.material.customProgramCacheKey = () => 'afterstreet-wall'
    this.mesh = new T.Mesh(this.geometry, this.material)
    this.mesh.name = 'afterstreet-wall'
    this.mesh.position.set(0, AS_WALL.height / 2, AS_WALL.z)
    this.mesh.receiveShadow = true
  }

  /** Repaints only when the words or their size change; new words spray on when `animate` is on. */
  set(lines: readonly string[], scale: number, timeSec: number, animate: boolean) {
    const words = lines.filter(Boolean).join('\n')
    if (words === this.words && scale === this.scale) return
    const reworded = this.words !== null && this.words !== words
    this.words = words; this.scale = scale
    this.letters = paintAfterstreetPiece(this.canvases[0]!.getContext('2d')!, this.canvases[1]!.getContext('2d')!, this.canvases[2]!.getContext('2d')!, lines, scale)
    this.textures.forEach(texture => { texture.needsUpdate = true })
    if (reworded) this.changedAt = animate ? timeSec : null
  }

  apply(look: AfterstreetPaintLook, timeSec: number) {
    const u = this.uniforms
    const progress = this.changedAt === null ? 1 : Math.max(0, Math.min(1, (timeSec - this.changedAt) / AFTERSTREET_TEXT_CHANGE_SEC))
    if (progress >= 1) this.changedAt = null
    u.reveal.value = progress >= 1 ? 1.2 : progress * 1.06
    u.fillLow.value.copy(look.fillLow); u.fillHigh.value.copy(look.fillHigh); u.cloud.value.copy(look.cloud)
    u.block.value.copy(look.block); u.keyline.value.copy(look.key); u.highlight.value.copy(look.highlight)
    u.glow.value = look.glow; u.sweep.value.set(look.sweep, look.sweepGain); u.outline.value.set(look.outlineLeft, look.outlineRight)
    u.climb.value = look.climb; u.checker.value.set(look.checker, look.checkerPhase); u.drop.value = look.drop
  }

  dispose() {
    this.geometry.dispose(); this.material.dispose()
    this.textures.forEach(t => t.dispose())
    this.maps.forEach(t => t.dispose())
    this.words = null; this.changedAt = null
  }
}
