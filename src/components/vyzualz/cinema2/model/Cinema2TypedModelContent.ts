import { bundledGlyphShapes, bundledGlyphMetric, type BundledFont } from '../modules/typography/Cinema2BundledGlyphContours'
import type * as Three from 'three'
import type { Cinema2ParameterId, Cinema2ParameterManifest } from '../contracts/Cinema2NativePresetManifest'
import { Cinema2BeatChangeSequencer, Cinema2BeatPosition, type Cinema2BeatChangeTiming } from '../modules/Cinema2BeatQuantizedChange'
import type { Cinema2ModuleFrameReadContext, Cinema2ModuleParameterReadFacet } from '../modules/Cinema2ModuleContracts'
import { cinema2TextTransitionsEnabled, smooth } from '../modules/Cinema2TextChangeTransition'
import type { Cinema2ThreeLoadedAsset } from '../modules/three/Cinema2ThreeAssetCache'
import { describeCinema2LoadedModel } from '../modules/three/Cinema2ThreeAssetMetadata'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'

/**
 * A model preset's second kind of content: typed 3D text (two lines at most) in place of a model. The text is built as an ordinary model asset, so the
 * preset's effect, choreography and audio intelligence treat it exactly as they treat a 3D model. The user has a model or typed text, never both: the
 * `contentType` parameter says which one is on stage and the other is only kept as a saved setting.
 */
export const CINEMA2_TYPED_MODEL_MAX_LINES = 2
export const CINEMA2_TYPED_MODEL_MAX_CHARACTERS = 24
export const CINEMA2_TYPED_MODEL_FONTS = Object.freeze(['anton', 'stageless', 'moka'] as const)
export type Cinema2TypedModelFont = typeof CINEMA2_TYPED_MODEL_FONTS[number]
const FONT_LABELS: Readonly<Record<Cinema2TypedModelFont, string>> = Object.freeze({ anton: 'Anton', stageless: 'STAGELESS', moka: 'Moka' })
export const CINEMA2_TYPED_MODEL_DEFAULT_TEXT = 'DVYDRM'

/**
 * The outgoing content needs a beat of run-up (it dissolves into particles and is gone on the swap beat) and the incoming content gathers over the next
 * beat and a half; a model replacing a model keeps its own behaviour and is not routed through this.
 */
export const CINEMA2_TYPED_MODEL_TIMING: Readonly<Cinema2BeatChangeTiming> = Object.freeze({ minLeadBeats: 1, inBeats: 1.5 })

/**
 * The settings a model scene needs for typed text: which content is on stage (chosen by the Source tab's Text / Model cards), the two lines and the font.
 * The scene module reads them as `contentType`, `text`, `line2` and `font`.
 */
export function createCinema2TypedModelParameters(
  id: (property: 'contentType' | 'text' | 'line2' | 'font') => Cinema2ParameterId, behaviour: string,
): Cinema2ParameterManifest[] {
  const typed = [{ kind: 'parameter-equals' as const, parameterId: id('contentType'), value: 'text' }]
  const base = { section: 'Design', designParentGroup: 'design' as const, exposure: 'primary' as const, persistence: 'preset' as const, reset: 'authored-default' as const, modulatable: false, choreographable: false, automatable: false }
  const line = (property: 'text' | 'line2', label: string, value: string, order: number): Cinema2ParameterManifest => ({
    ...base, id: id(property), label, type: 'string', defaultValue: value, order, metadata: { sourceInput: 'line' }, visibleWhen: typed,
    description: `Typed 3D text, up to ${CINEMA2_TYPED_MODEL_MAX_CHARACTERS} characters per line and two lines. ${behaviour}`,
  })
  return [
    { ...base, id: id('contentType'), label: 'Content', type: 'enum', defaultValue: 'model', exposure: 'hidden', order: 0, options: [{ value: 'model', label: 'Model' }, { value: 'text', label: 'Typed Text' }], description: 'Which content is on stage: the model or the typed text. The other stays saved.' },
    line('text', 'Line 1', CINEMA2_TYPED_MODEL_DEFAULT_TEXT, 0),
    line('line2', 'Line 2', '', 1),
    { ...base, id: id('font'), label: 'Font', type: 'enum', defaultValue: 'anton', order: 2, metadata: { sourceInput: 'font' }, visibleWhen: typed, options: CINEMA2_TYPED_MODEL_FONTS.map(value => ({ value, label: FONT_LABELS[value] })), description: 'The bundled letter outlines used for typed text.' },
  ]
}

export type Cinema2TypedModelContentValue =
  | { readonly kind: 'model'; readonly binding: string; readonly key: string }
  | { readonly kind: 'text'; readonly lines: readonly string[]; readonly font: Cinema2TypedModelFont; readonly key: string }

export function normalizeCinema2TypedLine(value: unknown): string {
  // eslint-disable-next-line no-control-regex
  return typeof value === 'string' ? Array.from(value.replace(/[\u0000-\u001f\u007f]/g, ' ')).slice(0, CINEMA2_TYPED_MODEL_MAX_CHARACTERS).join('').trim() : ''
}

/** What the module's parameters say is on stage: typed text when `contentType` is `text`, otherwise the pinned (or built-in) model. */
export function readCinema2TypedModelContent(parameters: Pick<Cinema2ModuleParameterReadFacet, 'get'>): Cinema2TypedModelContentValue {
  if (parameters.get('contentType') !== 'text') {
    const binding = typeof parameters.get('userModel') === 'string' ? parameters.get('userModel') as string : 'default-model'
    return { kind: 'model', binding, key: `model:${binding}` }
  }
  const lines = [normalizeCinema2TypedLine(parameters.get('text')), normalizeCinema2TypedLine(parameters.get('line2'))]
  // A second line with no first line moves up; trailing blank lines are dropped, so a single typed line is centred.
  const used = lines.filter(Boolean)
  const saved = parameters.get('font')
  const font = CINEMA2_TYPED_MODEL_FONTS.find(value => value === saved) ?? 'anton'
  return { kind: 'text', lines: used, font, key: `text:${font}:${used.join('\n')}` }
}

/**
 * The typed lines as one extruded mesh in model units (the preset fits it to the stage like any model): letters are about one unit high, centred on the
 * origin, lines one unit and a bit apart. Spaces take room but have no geometry. Returns null when there is nothing to draw.
 */
export function buildCinema2TypedTextAsset(library: Cinema2ThreeLibrary, lines: readonly string[], font: Cinema2TypedModelFont): Cinema2ThreeLoadedAsset | null {
  const { THREE } = library
  const tracking = 0.03, lineHeight = 1.12, depth = 0.34
  const layouts = lines.map(line => {
    const glyphs = Array.from(line).map(character => ({ character, ...bundledGlyphMetric(character, font as BundledFont) }))
    return { glyphs, advance: glyphs.reduce((sum, glyph) => sum + glyph.metric.advance + tracking, 0) - (glyphs.length ? tracking : 0) }
  })
  const drawn = (glyph: { character: string; metric: { commands: readonly unknown[] } }) => glyph.character.trim() !== '' && glyph.metric.commands.length > 0
  if (!layouts.some(layout => layout.glyphs.some(drawn))) return null
  const positions: number[] = [], normals: number[] = [], uvs: number[] = []
  const top = ((layouts.length - 1) * lineHeight) / 2
  layouts.forEach((layout, row) => {
    let cursor = -layout.advance / 2
    const baseline = top - row * lineHeight - 0.43
    for (const glyph of layout.glyphs) {
      const x = cursor
      cursor += glyph.metric.advance + tracking
      if (!drawn(glyph)) continue
      const shapes = bundledGlyphShapes(THREE, glyph.metric)
      if (!shapes.length) continue
      const geometry = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1, curveSegments: 4 })
      geometry.translate(x, baseline, -depth / 2)
      const p = geometry.getAttribute('position'), n = geometry.getAttribute('normal'), uv = geometry.getAttribute('uv')
      for (let v = 0; v < p.count; v++) {
        positions.push(p.getX(v), p.getY(v), p.getZ(v)); normals.push(n.getX(v), n.getY(v), n.getZ(v)); uvs.push(uv.getX(v), uv.getY(v))
      }
      geometry.dispose()
    }
  })
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(positions), 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(normals), 3))
  geometry.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(uvs), 2))
  geometry.computeBoundingBox(); geometry.computeBoundingSphere()
  const material = new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.42, metalness: 0.12, name: 'typed-text' })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.name = 'typed-text'
  const scene = new THREE.Group()
  scene.name = 'TypedText'
  scene.add(mesh)
  return {
    id: 'typed-text', scene, triangleCount: positions.length / 9, gpuBytes: positions.length * 4 + normals.length * 4 + uvs.length * 4,
    animations: [], metadata: describeCinema2LoadedModel(scene),
  }
}

export interface Cinema2TypedModelHost {
  /** Shows the pinned (or built-in) model. `reselect` is true when the slot may already hold that binding (it was hidden behind typed text). */
  selectModel(binding: string, reselect: boolean): void
  /** Puts typed text on stage as the scene's model, or nothing when null. */
  showText(asset: Cinema2ThreeLoadedAsset | null): void
}

/**
 * Chooses what is on stage and when it changes. A change that involves typed text (text to text, a model to text, text to a model) never lands
 * instantly: with Animate Text Changes on, the outgoing content dissolves so that it is gone on the next beat, the new content is swapped in on that beat
 * and gathers over the beats after it. `transition()` is how far that dissolve has got (0 = none, 1 = fully dissolved) for the effect to follow. Model to
 * model changes, the first content and every change made with Animate Text Changes off take effect at once.
 */
export class Cinema2TypedModelContent {
  private readonly position = new Cinema2BeatPosition()
  private readonly sequencer = new Cinema2BeatChangeSequencer<Cinema2TypedModelContentValue>(
    (a, b) => a.key === b.key, CINEMA2_TYPED_MODEL_TIMING, (from, to) => from.kind === 'model' && to.kind === 'model',
  )
  private applied: Cinema2TypedModelContentValue | null = null
  private asset: Cinema2ThreeLoadedAsset | null = null
  private amount = 0

  constructor(private readonly library: Cinema2ThreeLibrary, private readonly host: Cinema2TypedModelHost) {}

  /** True while typed text (not a model) is what the scene shows, so a model that finishes loading late does not replace it. */
  get textActive(): boolean { return this.applied?.kind === 'text' }
  transition(): number { return this.amount }
  inspect() { return { contentKind: this.applied?.kind ?? null, contentKey: this.applied?.key ?? null, contentTransition: this.amount } }

  update(frame: Readonly<Cinema2ModuleFrameReadContext>, parameters: Pick<Cinema2ModuleParameterReadFacet, 'get'>): number {
    const beat = this.position.update(frame, parameters.get('bpmSync') !== false)
    const view = this.sequencer.update(readCinema2TypedModelContent(parameters), beat, cinema2TextTransitionsEnabled(frame))
    if (view.value.key !== this.applied?.key) this.apply(view.value)
    this.amount = view.phase === 'out' ? smooth(view.progress) : view.phase === 'in' ? 1 - smooth(view.progress) : 0
    return this.amount
  }

  private apply(content: Cinema2TypedModelContentValue): void {
    const previous = this.applied, old = this.asset
    this.applied = content
    this.asset = null
    if (content.kind === 'text') {
      this.asset = buildCinema2TypedTextAsset(this.library, content.lines, content.font)
      this.host.showText(this.asset)
    } else this.host.selectModel(content.binding, previous?.kind === 'text')
    // The bridge has replaced the old instance by now; its template geometry and material are ours to release.
    if (old) disposeAsset(old)
  }

  dispose(): void {
    const old = this.asset
    this.asset = null; this.applied = null; this.position.reset(); this.sequencer.reset()
    if (old) disposeAsset(old)
  }
}

function disposeAsset(asset: Cinema2ThreeLoadedAsset): void {
  asset.scene.traverse(object => {
    const mesh = object as Three.Mesh
    if (!mesh.isMesh) return
    mesh.geometry.dispose()
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) material.dispose()
  })
}
