import type * as THREE from 'three'
import { cinema2StableId, type Cinema2ModuleTypeId } from '../contracts/Cinema2NativePresetManifest'
import { Cinema2BeatClock, CINEMA2_BEAT_CLOCK_REFERENCE_BPM } from './Cinema2BeatClock'
import type { Cinema2ModuleFrameReadContext, Cinema2ModuleUpdateContext } from './Cinema2ModuleContracts'
import { cinema2TextTransitionsEnabled, smooth, staggered } from './Cinema2TextChangeTransition'
import { createCinema2ThreeSceneModuleDefinition } from './Cinema2ThreeSceneModule'
import { faultlineShapes } from './faultline/Cinema2FaultlineGeometry'
import { faultlineMetric, type FaultlineFont } from './faultline/Cinema2FaultlineTypography'
import type { Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary'

export const CINEMA2_OPENDECKS_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('opendecks')

/** The USB's interior and the span the segment lighting's phase runs across (plug end to far end). Mirrors `usb` in generate-opendecks.mjs; a test keeps them equal. */
export const CINEMA2_OPENDECKS_TEXT_WINDOW = Object.freeze({
  centre: Object.freeze([0.95, -5.75] as const), width: 8.44, height: 1.54, depth: 0.5, phaseSpan: Object.freeze([-5.55, 5.55] as const),
})
export const CINEMA2_OPENDECKS_TEXT_MAX_CHARACTERS = 24
export const CINEMA2_OPENDECKS_DEFAULT_TEXT = 'DVYDRM'
export const CINEMA2_OPENDECKS_FONTS = Object.freeze(['anton', 'stageless'] as const)
export type OpendecksFont = typeof CINEMA2_OPENDECKS_FONTS[number]
/** Name of the stand-in mesh in the GLB whose geometry the typed letters replace. */
export const CINEMA2_OPENDECKS_TEXT_PART = 'text'

/**
 * A typed change never lands instantly: the old letters retract so that they are gone exactly ON a beat, the new letters are built on that beat and rise
 * over the next `IN_BEATS`. The retraction needs at least `MIN_LEAD_BEATS` of run-up, so a change typed just before a beat waits for the following one.
 */
export const OPENDECKS_TEXT_MIN_LEAD_BEATS = 0.25
export const OPENDECKS_TEXT_IN_BEATS = 0.75

export interface OpendecksText { readonly text: string; readonly font: OpendecksFont }
export interface OpendecksTextView extends OpendecksText {
  readonly phase: 'idle' | 'out' | 'in'
  /** 0 → 1 within the phase. */
  readonly progress: number
  /** The beat position the retraction ends on (the swap), while `phase` is `out`. */
  readonly swapBeat: number | null
}

export function normalizeOpendecksText(value: unknown): string {
  const raw = typeof value === 'string' ? value : CINEMA2_OPENDECKS_DEFAULT_TEXT
  // eslint-disable-next-line no-control-regex
  return Array.from(raw.replace(/[\u0000-\u001f\u007f]/g, ' ')).slice(0, CINEMA2_OPENDECKS_TEXT_MAX_CHARACTERS).join('').trim()
}
export const normalizeOpendecksFont = (value: unknown): OpendecksFont => value === 'stageless' ? 'stageless' : 'anton'
const sameText = (a: OpendecksText, b: OpendecksText) => a.text === b.text && a.font === b.font

/**
 * Decides which text is on stage and how far its change has got, from the beat position alone (no wall clock, so every step lands on a beat).
 * The first text appears at once, and so does every text while Animate Text Changes is off.
 */
export class OpendecksTextSequencer {
  private shown: OpendecksText | null = null
  private phase: 'idle' | 'out' | 'in' = 'idle'
  private start = 0
  private end = 0
  private inStart = 0

  reset(): void { this.shown = null; this.phase = 'idle' }

  update(desired: OpendecksText, beat: number, animate: boolean): OpendecksTextView {
    if (!this.shown || !animate) { this.shown = desired; this.phase = 'idle'; return this.view(1, null) }
    // A backward seek abandons whatever was running rather than waiting for a beat that already passed.
    if ((this.phase === 'out' && beat < this.start - 1e-6) || (this.phase === 'in' && beat < this.inStart - 1e-6)) { this.shown = desired; this.phase = 'idle'; return this.view(1, null) }
    if (this.phase === 'out') {
      if (beat >= this.end) { this.shown = desired; this.phase = 'in'; this.inStart = this.end }
      else return this.view((beat - this.start) / (this.end - this.start), this.end)
    }
    if (this.phase === 'in') {
      const progress = (beat - this.inStart) / OPENDECKS_TEXT_IN_BEATS
      if (sameText(desired, this.shown) && progress < 1) return this.view(progress, null)
      if (progress >= 1 && sameText(desired, this.shown)) { this.phase = 'idle'; return this.view(1, null) }
      // Typed again while the new letters are rising: retract them and change over on the next beat.
    }
    if (sameText(desired, this.shown)) return this.view(1, null)
    this.phase = 'out'
    this.start = beat
    this.end = Math.ceil(beat + OPENDECKS_TEXT_MIN_LEAD_BEATS - 1e-9)
    return this.view(0, this.end)
  }

  private view(progress: number, swapBeat: number | null): OpendecksTextView {
    return { ...this.shown!, phase: this.phase, progress: Math.min(1, Math.max(0, progress)), swapBeat }
  }
}

/**
 * The musical position text changes are quantised on, in beats. It is the shared beat clock (locked to the track's grid while one plays, free-running at the
 * 120 BPM reference otherwise); where the clock stands still (playback paused) it keeps counting at the reference tempo, so a change typed while the music is
 * stopped still lands on a beat instead of waiting forever.
 */
export class OpendecksBeatPosition {
  private readonly clock = new Cinema2BeatClock()
  private last: number | null = null
  private lastMs: number | null = null
  private fallback = 0
  private position = 0

  reset(): void { this.clock.reset(); this.last = null; this.lastMs = null }

  update(frame: Readonly<Cinema2ModuleFrameReadContext>, sync: boolean): number {
    const clock = this.clock.update(frame, sync).beats
    // Wall time, not `deltaTimeSec`: the runtime reports a zero frame delta whenever the music is stopped or paused, which is exactly when this fallback runs.
    const wall = this.lastMs === null || !Number.isFinite(frame.timestampMs) ? 0 : Math.min(Math.max((frame.timestampMs - this.lastMs) / 1000, 0), 0.25)
    this.lastMs = Number.isFinite(frame.timestampMs) ? frame.timestampMs : this.lastMs
    const delta = this.last === null ? null : clock - this.last
    this.last = clock
    if (delta === null || Math.abs(delta) >= 1.5 || delta > 1e-6) { this.position = clock; this.fallback = clock }
    else { this.fallback += (wall * CINEMA2_BEAT_CLOCK_REFERENCE_BPM) / 60; this.position = this.fallback }
    return this.position
  }
}

interface LetterMesh {
  readonly geometry: THREE.BufferGeometry
  readonly base: Float32Array
  readonly letterOfVertex: Uint16Array
  readonly centres: Float32Array
  readonly count: number
}

const unitHash = (a: number) => { const x = Math.sin(a * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** The typed text as one extruded mesh fitted into the USB's window, with the segment-lighting attributes every letter needs. Spaces take room but have no geometry. */
export function buildOpendecksLetters(library: Cinema2ThreeLibrary, { text, font }: OpendecksText): LetterMesh {
  const { THREE } = library
  const box = CINEMA2_OPENDECKS_TEXT_WINDOW
  const tracking = 0.04
  const glyphs = Array.from(text).map(character => ({ character, ...faultlineMetric(character, font as FaultlineFont) }))
  const advance = glyphs.reduce((sum, glyph) => sum + glyph.metric.advance + tracking, 0) - (glyphs.length ? tracking : 0)
  let minY = Infinity, maxY = -Infinity
  for (const glyph of glyphs) if (glyph.character.trim() && glyph.metric.commands.length) { minY = Math.min(minY, glyph.metric.minY); maxY = Math.max(maxY, glyph.metric.maxY) }
  const visible = glyphs.filter(glyph => glyph.character.trim() && glyph.metric.commands.length).length
  const empty = (): LetterMesh => ({ geometry: new THREE.BufferGeometry(), base: new Float32Array(0), letterOfVertex: new Uint16Array(0), centres: new Float32Array(0), count: 0 })
  if (!visible || !(advance > 0) || !(maxY > minY)) return empty()
  const scale = Math.min((box.width * 0.96) / advance, (box.height * 0.82) / (maxY - minY), box.height * 1.1)
  const x0 = box.centre[0] - (advance * scale) / 2, yShift = box.centre[1] - ((minY + maxY) / 2) * scale
  const positions: number[] = [], normals: number[] = [], segment: number[] = [], phase: number[] = [], letterOfVertex: number[] = [], centres: number[] = []
  let cursor = 0, letter = 0
  for (const glyph of glyphs) {
    const originX = x0 + cursor * scale
    cursor += glyph.metric.advance + tracking
    if (!glyph.character.trim() || !glyph.metric.commands.length) continue
    const shapes = faultlineShapes(THREE, glyph.metric)
    if (!shapes.length) continue
    const geometry = new THREE.ExtrudeGeometry(shapes, { depth: box.depth / scale, bevelEnabled: false, curveSegments: 4 })
    geometry.scale(scale, scale, scale)
    geometry.translate(originX, yShift, 0)
    const p = geometry.getAttribute('position'), n = geometry.getAttribute('normal')
    const cx = originX + ((glyph.metric.minX + glyph.metric.maxX) / 2) * scale, cy = yShift + ((glyph.metric.minY + glyph.metric.maxY) / 2) * scale
    const along = visible > 1 ? letter / (visible - 1) : 0.5
    const side = clamp((cx - box.centre[0]) / (box.width / 2), -1, 1)
    const random = unitHash(letter * 7.3 + cx)
    const glow = clamp((cx - box.phaseSpan[0]) / (box.phaseSpan[1] - box.phaseSpan[0]), 0, 1)
    for (let v = 0; v < p.count; v++) {
      positions.push(p.getX(v), p.getY(v), p.getZ(v)); normals.push(n.getX(v), n.getY(v), n.getZ(v))
      segment.push((letter % 8) / 7, along, side, random); phase.push(glow); letterOfVertex.push(letter)
    }
    centres.push(cx, cy)
    geometry.dispose()
    letter++
  }
  const geometry = new THREE.BufferGeometry()
  const base = Float32Array.from(positions)
  geometry.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(positions), 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(normals), 3))
  geometry.setAttribute('_segment', new THREE.BufferAttribute(Float32Array.from(segment), 4))
  geometry.setAttribute('_glow_phase', new THREE.BufferAttribute(Float32Array.from(phase), 1))
  geometry.computeBoundingSphere()
  return { geometry, base, letterOfVertex: Uint16Array.from(letterOfVertex), centres: Float32Array.from(centres), count: letter }
}

/** How raised letter `index` of `count` is: 0 flat and gone, 1 standing. Letters move one after another from the plug end. */
export function opendecksLetterHeight(view: Pick<OpendecksTextView, 'phase' | 'progress'>, index: number, count: number): number {
  if (view.phase === 'idle') return 1
  const local = smooth(staggered(view.progress, index, count, 0.55))
  return view.phase === 'out' ? 1 - local : local
}

/** The typed letters inside the USB. The shared three-scene module owns loading, materials, the segment lighting and disposal; this owns only the letters' geometry and its beat-quantised changes. */
export class Cinema2OpendecksController {
  private readonly beat = new OpendecksBeatPosition()
  private readonly sequencer = new OpendecksTextSequencer()
  private mesh: THREE.Mesh | null = null
  private letters: LetterMesh | null = null
  private builtKey: string | null = null
  private desired: OpendecksText = { text: CINEMA2_OPENDECKS_DEFAULT_TEXT, font: 'anton' }
  private view: OpendecksTextView | null = null
  private appliedKey = ''

  constructor(private readonly library: Cinema2ThreeLibrary) {}

  attach(root: THREE.Object3D, userModel?: boolean) {
    if (userModel) return
    root.traverse(object => { if (object.name === CINEMA2_OPENDECKS_TEXT_PART && (object as THREE.Mesh).isMesh) this.mesh = object as THREE.Mesh })
    if (!this.mesh) return
    // The stand-in's node carries the GLB's quantisation transform; the letters are built in model space.
    this.mesh.position.set(0, 0, 0); this.mesh.scale.set(1, 1, 1); this.mesh.quaternion.identity(); this.mesh.frustumCulled = false
    this.builtKey = null; this.appliedKey = ''
    this.apply()
  }

  detach(root: THREE.Object3D) {
    if (this.mesh && root.getObjectById(this.mesh.id)) { this.releaseLetters(); this.mesh = null }
  }

  update(context: Cinema2ModuleUpdateContext) {
    const { frame, parameters } = context
    this.desired = { text: normalizeOpendecksText(parameters.get('text')), font: normalizeOpendecksFont(parameters.get('font')) }
    const beat = this.beat.update(frame, parameters.get('segmentSync') !== false)
    this.view = this.sequencer.update(this.desired, beat, cinema2TextTransitionsEnabled(frame))
    this.apply()
  }

  private apply() {
    const view = this.view
    if (!this.mesh || !view) return
    const key = `${view.font}\n${view.text}`
    if (key !== this.builtKey) {
      this.releaseLetters()
      this.letters = buildOpendecksLetters(this.library, view)
      this.builtKey = key
      this.mesh.geometry.dispose()
      this.mesh.geometry = this.letters.geometry
      this.appliedKey = ''
    }
    const letters = this.letters
    if (!letters || letters.count === 0) return
    const stamp = `${key}|${view.phase}|${view.progress.toFixed(4)}`
    if (stamp === this.appliedKey) return
    this.appliedKey = stamp
    const attribute = letters.geometry.getAttribute('position') as THREE.BufferAttribute
    const out = attribute.array as Float32Array
    const heights = Array.from({ length: letters.count }, (_, index) => opendecksLetterHeight(view, index, letters.count))
    for (let v = 0; v < letters.letterOfVertex.length; v++) {
      const letter = letters.letterOfVertex[v]!, h = heights[letter]!
      // Letters fold down onto the wall and shrink to nothing at the ends, so a letter never sits flush on the granite.
      const grow = smooth(h / 0.2) * (0.7 + 0.3 * h), cx = letters.centres[letter * 2]!, cy = letters.centres[letter * 2 + 1]!
      out[v * 3] = cx + (letters.base[v * 3]! - cx) * grow
      out[v * 3 + 1] = cy + (letters.base[v * 3 + 1]! - cy) * grow
      out[v * 3 + 2] = letters.base[v * 3 + 2]! * h
    }
    attribute.needsUpdate = true
    letters.geometry.computeBoundingSphere()
  }

  private releaseLetters() { this.letters?.geometry.dispose(); this.letters = null }

  inspect() {
    return { text: this.view?.text ?? null, font: this.view?.font ?? null, textPhase: this.view?.phase ?? null, textProgress: this.view?.progress ?? null, swapBeat: this.view?.swapBeat ?? null, letterCount: this.letters?.count ?? 0 }
  }

  dispose() { this.releaseLetters(); this.mesh = null; this.beat.reset(); this.sequencer.reset() }
}

export const cinema2OpendecksModuleDefinition = createCinema2ThreeSceneModuleDefinition({
  typeId: CINEMA2_OPENDECKS_MODULE_TYPE_ID,
  resourceKey: 'opendecks:bridge',
  createModelController: library => new Cinema2OpendecksController(library),
})
