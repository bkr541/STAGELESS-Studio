import { selectCinema2MelodicAudio } from '../../audio/Cinema2MelodicAudioDelivery'
import { publishMusicalPerformance, resolveMusicalPerformance } from '../../choreography/musical/integration'
import type { MusicalPerformance } from '../../choreography/musical/types'
import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls'
import type { Cinema2Color } from '../../contracts/Cinema2NativePresetManifest'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity, type Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'
import { Cinema2BeatClock } from '../Cinema2BeatClock'
import type { Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { Cinema2MainframePatternController } from '../mainframe/Cinema2MainframePatternController'
import {
  TF_BLOCK_GROUPS, TF_DEFAULT_TEXT, TF_FLOOR_BARS, TF_MAX_LETTERS, TYPEFAULT_PALETTE, TYPEFAULT_PATTERN_CYCLE, TYPEFAULT_PATTERNS, TYPEFAULT_PRESET_KEY, typefaultHash,
  type TypefaultPalette, type TypefaultPattern,
} from './TypefaultDomain'
import { typefaultLetters } from './TypefaultGlyphs'
import { TYPEFAULT_MUSICAL_AUTHORING } from './TypefaultMusicalAuthoring'

const SIGNALS = ['sub', 'bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section'] as const
type Signal = (typeof SIGNALS)[number]
const DARK = 0.03
const HOP_SEC = 0.55

/** Which letters a pattern lights at a musical step: 1 lit, near 0 dark. */
export function typefaultPatternLevel(pattern: TypefaultPattern, i: number, n: number, step: number, bands: readonly number[]): number {
  if (n <= 0) return 0
  switch (pattern) {
    case 'faultline': return [1, 1, 0, 1, 0, 0, 1][(i + Math.floor(step / 4)) % 7] ? 1 : DARK
    case 'relay': { const head = step % n; return i === head ? 1.15 : i === (head + n - 1) % n ? 0.4 : DARK }
    case 'spell': return i < step % (n + 2) ? 1 : DARK
    case 'counter': return (i + step) % 2 === 0 ? 1 : DARK
    case 'surge': return Math.abs(i - (n - 1) / 2) <= step % (Math.ceil((n - 1) / 2) + 2) ? 1 : DARK
    case 'shatter': return typefaultHash(i + 1, step % 64) > 0.5 ? 1.1 : DARK
    case 'ignition': return 0.8 + 0.4 * (bands[1] ?? 0)
    case 'spectrum': return DARK + 1.25 * Math.min(1, (bands[Math.min(bands.length - 1, Math.floor(i * bands.length / n))] ?? 0) * 1.25)
  }
}

/** The frame-by-frame light and movement of the word. The scene only reads it; no buffers are allocated per frame. */
export class TypefaultPerformance {
  /** `random` is the engine's own draw (0 to 1) for the n-th time the text changes. */
  constructor(private readonly random: (index: number) => number = index => typefaultHash(index, 101)) {}

  /** Per letter: face light (0 dark, 1 full), knock away from its support (0 to 1) and hop height in world units. */
  readonly level = new Float32Array(TF_MAX_LETTERS)
  readonly knock = new Float32Array(TF_MAX_LETTERS)
  readonly hop = new Float32Array(TF_MAX_LETTERS)
  /** The stage's own lights, 0 dark to 1 full: floor bars and the block groups behind, each left to right. */
  readonly bars = new Float32Array(TF_FLOOR_BARS)
  readonly blocks = new Float32Array(TF_BLOCK_GROUPS)
  readonly palette: TypefaultPalette = { ...TYPEFAULT_PALETTE }
  readonly signals = Object.fromEntries(SIGNALS.map(key => [key, 0])) as Record<Signal, number>
  text = TF_DEFAULT_TEXT
  /** Which deal of the letters is standing: 0 is each view's authored staging, and every change of the text deals another. */
  arrangement = 0
  private typedText: string | null = null
  private deals = 0
  count = TF_DEFAULT_TEXT.length
  intensity = 0.9
  illumination = 1
  spill = 1
  fault = 1
  faultLevel = 0.6
  lean = 1
  letterSize = 1
  engage = 0
  step = 0
  pattern: TypefaultPattern = 'faultline'
  musical: MusicalPerformance | null = null
  melodicAvailable = false
  hops = 0
  knocks = 0

  private readonly clock = new Cinema2BeatClock()
  private readonly policy = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private readonly controller = new Cinema2MainframePatternController<TypefaultPattern>(TYPEFAULT_PATTERN_CYCLE, 'faultline')
  private readonly hopAge = new Float32Array(TF_MAX_LETTERS).fill(99)
  private identity = ''
  private lastTime: number | null = null
  private lastEdit: number | undefined
  private lastPlaying = false
  private suppressedEvent: string | null = null
  private manualChapter: string | null = null
  private lastKick = 0
  private lastSnare = 0
  private lastDrop = 0
  private lastDownbeat = 0
  private snares = 0
  private burstAge = 99
  private idleTime = 0

  inspect() {
    return {
      ...this.policy.inspect(), pattern: this.pattern, engage: this.engage, count: this.count, step: this.step, hops: this.hops, knocks: this.knocks,
      lit: Array.from(this.level.slice(0, this.count), value => value > 0.5 ? 1 : 0).join(''), melodicAvailable: this.melodicAvailable, musical: this.musical,
    }
  }

  reset() {
    this.clock.reset(); this.policy.reset(); this.controller.reset()
    this.level.fill(0); this.bars.fill(0); this.blocks.fill(0); this.knock.fill(0); this.hop.fill(0); this.hopAge.fill(99); this.signals.drop = 0
    this.lastTime = null; this.lastPlaying = false; this.suppressedEvent = null; this.manualChapter = null
    this.lastKick = 0; this.lastSnare = 0; this.lastDrop = 0; this.lastDownbeat = 0; this.snares = 0; this.burstAge = 99; this.idleTime = 0
    this.engage = 0; this.step = 0
  }

  update({ frame, parameters }: Cinema2ModuleUpdateContext) {
    const transport = frame.transport
    const number = (key: string, fallback: number, min = 0, max = 1) => {
      const value = parameters.get(key)
      return typeof value === 'number' && Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback
    }
    const time = transport?.timeSec ?? frame.audio?.upstream.timeSec ?? frame.elapsedTimeSec
    const identity = JSON.stringify([frame.contextGeneration, transport?.trackId, frame.audio?.upstream.sourceId, frame.audio?.discontinuity.generation, frame.audio?.upstream.analysisRevision, frame.audio?.upstream.timelineRevision])
    const reset = identity !== this.identity || (this.lastTime != null && (time < this.lastTime - 0.035 || time - this.lastTime > Math.max(1, frame.deltaTimeSec * 6)))
    if (reset) this.reset()

    const present = transport?.sourcePresent === true
    const paused = transport?.paused === true
    const active = transport?.playing === true && transport.animationActive && !paused
    const bpmSync = parameters.get('bpm-sync') !== false && transport?.bpmSync !== false
    const beat = this.clock.update(frame, bpmSync).beats

    for (const key of Object.keys(this.palette) as (keyof TypefaultPalette)[]) {
      const value = parameters.get(`${key}-color`)
      this.palette[key] = Array.isArray(value) && value.length === 4 && value.every(c => typeof c === 'number' && Number.isFinite(c))
        ? [value[0], value[1], value[2], value[3]] as Cinema2Color : TYPEFAULT_PALETTE[key]
    }
    const typed = parameters.get('letters')
    this.text = typeof typed === 'string' ? typed : TF_DEFAULT_TEXT
    if (this.typedText !== null && this.text !== this.typedText) this.arrangement = 1 + Math.floor(this.random(++this.deals) * 9973)
    this.typedText = this.text
    const n = typefaultLetters(this.text, TF_MAX_LETTERS).length
    this.count = n

    const reactivity = number('reactivity', 0.8), motion = number('motion', 0.6), knockAmount = number('knock', 0.6)
    if (active) for (const key of SIGNALS) this.signals[key] = number(key, 0)
    else if (!paused) for (const key of SIGNALS) this.signals[key] = 0

    const auto = parameters.get('auto-performance') === true && present && (active || paused)
    const authored = TYPEFAULT_PATTERNS.find(p => p.value === parameters.get('pattern'))?.value ?? 'faultline'
    const trigger = CINEMA2_AFTERHOURS_TRIGGER_IDS.find(value => value === parameters.get('trigger')) ?? 'bar4'
    const controls = this.policy.update({ saved: { patternChange: parameters.get('pattern-change') === true, trigger }, mood: frame.mood, autoPerformance: auto })
    const edit = parameters.getEditRevision?.('pattern')
    const edited = this.lastEdit !== undefined && edit !== this.lastEdit
    const event = active ? resolveCinema2AfterhoursTriggerEventIdentity(frame, controls.trigger, reset || !this.lastPlaying ? null : this.lastTime) : null
    if (active && !this.lastPlaying) this.suppressedEvent = event
    if (event !== this.suppressedEvent) this.suppressedEvent = null
    const selected = this.controller.update({
      authoredPattern: authored, patternChange: controls.patternChange, trigger: controls.trigger, absoluteBeat: beat, reset, reselect: edited,
      triggerEventId: event === this.suppressedEvent ? null : event,
    }).activePattern

    const musical = resolveMusicalPerformance(frame, TYPEFAULT_MUSICAL_AUTHORING, TYPEFAULT_PRESET_KEY, auto && reactivity > 0, bpmSync)
    this.musical = musical?.performance ?? null
    if (musical) publishMusicalPerformance(musical)
    if (edited && this.musical) this.manualChapter = this.musical.chapterId
    const scored = this.musical && this.musical.chapterId !== this.manualChapter
      ? TYPEFAULT_PATTERNS.find(p => p.value === this.musical!.pattern)?.value : undefined
    this.pattern = scored ?? selected

    const delta = Math.max(0, Math.min(0.1, frame.deltaTimeSec || 0))
    const idleDelta = delta > 0 ? delta : 1 / 60
    const stepSec = paused ? 0 : idleDelta
    const blend = (speed: number) => reset ? 1 : 1 - Math.exp(-idleDelta * speed)
    this.engage += ((present && (active || paused) ? 1 : 0) - this.engage) * blend(5)

    const { sub, bass, mid, high, vocal, kick, snare, downbeat, bar, drop, build, phrase, section, energy } = this.signals
    const kickEdge = active && kick - this.lastKick > 0.12
    const snareEdge = active && snare - this.lastSnare > 0.12
    const dropEdge = active && drop - this.lastDrop > 0.12
    const downbeatEdge = active && downbeat - this.lastDownbeat > 0.12
    this.lastKick = kick; this.lastSnare = snare; this.lastDrop = drop; this.lastDownbeat = downbeat
    if (snareEdge) this.snares++

    // Movement: a kick rocks alternate letters off their supports and they fall back; a drop throws the whole word up.
    const moves = motion * (reactivity > 0 ? 1 : 0)
    if (kickEdge && moves > 0) { this.knocks++; for (let i = this.knocks % 2; i < n; i += 2) this.knock[i] = Math.min(1, knockAmount * moves * 1.6) }
    if (dropEdge && moves > 0) { this.hops++; this.burstAge = 0; for (let i = 0; i < n; i++) this.hopAge[i] = -0.05 * (i % 4) }
    if (dropEdge) this.burstAge = 0
    if (downbeatEdge && moves > 0 && n) this.hopAge[Math.floor(n / 2)] = 0
    this.burstAge = Math.min(99, this.burstAge + stepSec)
    const burst = this.burstAge < 0.12 ? this.burstAge / 0.12 : Math.max(0, 1 - (this.burstAge - 0.12) / 1.8) ** 2

    const speed = number('light-speed', 1, 0.25, 4)
    this.idleTime += present && (active || paused) ? 0 : stepSec
    const clockStep = present && (active || paused) ? Math.floor(beat * speed) : Math.floor(this.idleTime * 0.5)
    this.step = clockStep + (this.pattern === 'faultline' || this.pattern === 'counter' ? this.snares : 0)
    const bands = [sub, bass, mid, high, energy]
    // Without music the spectrum has nothing to show: keep a quiet standing look.
    const pattern = this.pattern === 'spectrum' && !(present && (active || paused)) ? 'faultline' : this.pattern

    this.intensity = number('intensity', 0.9)
    this.illumination = number('illumination', 1, 0, 2)
    this.spill = number('spill', 1, 0, 2)
    this.fault = number('fault', 1, 0, 2)
    this.lean = number('lean', 1, 0.6, 1.4)
    this.letterSize = number('letter-size', 1, 0.7, 1.25)
    this.faultLevel = this.fault * (0.5 + 0.55 * Math.max(sub, bass) * reactivity + 0.3 * downbeat * reactivity + 0.6 * burst)

    for (let i = 0; i < TF_MAX_LETTERS; i++) {
      let target = typefaultPatternLevel(pattern, i, n, this.step, bands)
      if (i >= n) target = 0
      else {
        const lit = target > 0.5
        // Hits strengthen what is already lit, so the choice of letters stays selective.
        if (lit) target += (0.3 * kick + 0.15 * high) * reactivity
        target += 0.2 * downbeat * reactivity * (lit ? 1 : 0.5)
        // A build charges the word from left to right.
        if (i < Math.ceil(build * reactivity * n)) target = Math.max(target, 0.45 + 0.55 * build)
        if (!lit) target += 0.12 * Math.max(phrase, section) * reactivity
        else target *= 1 - 0.2 * vocal * reactivity
        // Each bar a soft light crosses the word as its envelope falls away.
        if (bar > 0) target = Math.max(target, 0.5 * reactivity * Math.max(0, 1 - Math.abs(i - (1 - bar) * (n - 1)) / 1.5))
        target = Math.max(target, 1.35 * burst * (0.4 + 0.6 * reactivity))
      }
      const rise = target > this.level[i]!
      this.level[i] = this.level[i]! + (target - this.level[i]!) * (reset ? 1 : blend(rise ? 30 : 8))

      this.knock[i] = paused ? this.knock[i]! : this.knock[i]! * Math.exp(-idleDelta * 9)
      this.hopAge[i] = Math.min(99, this.hopAge[i]! + stepSec)
      const t = this.hopAge[i]! / HOP_SEC
      const height = (this.burstAge < 1 ? 1.5 : 0.4) * moves
      this.hop[i] = t > 0 && t < 1 ? 4 * t * (1 - t) * height : 0
    }

    // The floor takes the low end, the skyline the top end; both run the same pattern as the letters.
    const r = reactivity
    this.lightRow(this.bars, pattern, bands, 0.45 * kick + 0.3 * Math.max(sub, bass), 0.3 * kick, 0, burst, r, reset, blend)
    this.lightRow(this.blocks, pattern, bands, 0.35 * high + 0.2 * mid, 0, snare, burst, r, reset, blend)

    this.applyNotes(frame, active || paused, n)
    this.applyScore(n)

    this.identity = identity; this.lastTime = time; this.lastPlaying = active; this.lastEdit = edit
  }

  /**
   * One row of stage lights. `hit` strengthens what the pattern has lit, `pulse` also reaches the dark ones, and `flash` strikes every other
   * light, swapping sides on each snare.
   */
  private lightRow(row: Float32Array, pattern: TypefaultPattern, bands: readonly number[], hit: number, pulse: number, flash: number,
    burst: number, reactivity: number, reset: boolean, blend: (speed: number) => number) {
    const { build, phrase, section, vocal, bar, downbeat } = this.signals
    const n = row.length
    for (let i = 0; i < n; i++) {
      let target = typefaultPatternLevel(pattern, i, n, this.step, bands)
      if (target > 0.5) target = target * (1 - 0.2 * vocal * reactivity) + hit * reactivity
      else target = 0.06 + (pulse + 0.15 * Math.max(phrase, section)) * reactivity
      target += 0.25 * downbeat * reactivity
      if (flash > 0 && (i + this.snares) % 2 === 0) target = Math.max(target, 0.9 * flash * reactivity)
      if (i < Math.ceil(build * reactivity * n)) target = Math.max(target, 0.45 + 0.55 * build)
      if (bar > 0) target = Math.max(target, 0.9 * reactivity * Math.max(0, 1 - Math.abs(i - (1 - bar) * (n - 1)) / 1.5))
      target = Math.min(1.5, Math.max(target, 1.35 * burst * (0.4 + 0.6 * reactivity)))
      row[i] = row[i]! + (target - row[i]!) * (reset ? 1 : blend(target > row[i]! ? 30 : 8))
    }
  }

  /** Loaded-file notes, when available: a sounding pitch class holds its letter and its block lit for exactly as long as the note lasts. */
  private applyNotes(frame: Cinema2ModuleUpdateContext['frame'], engaged: boolean, n: number) {
    const selected = frame.transport ? selectCinema2MelodicAudio(frame.audio, frame.transport) : null
    const melodic = selected?.melodic?.value ?? null
    this.melodicAvailable = !!melodic
    if (!melodic || !engaged) return
    for (const note of melodic.active) {
      const pitch = ((Math.round(note.midi) % 12) + 12) % 12, lit = Math.max(0.7, Math.min(1.2, note.strength * 1.2)) * this.engage
      this.blocks[pitch] = Math.max(this.blocks[pitch]!, lit)
      if (n) this.level[pitch % n] = Math.max(this.level[pitch % n]!, lit)
    }
  }

  private applyScore(n: number) {
    const score = this.musical
    if (!score) return
    const level = (id: string) => (score.targetLevels[id] ?? 0) * this.engage
    const floor = score.rest ? 0.45 : 0.85
    for (let i = 0; i < n; i++) this.level[i] = Math.min(1.5, this.level[i]! * floor + 0.9 * level(`letter:${i}`) + (i === 0 ? 0.6 * level('hero') : 0))
    this.faultLevel = Math.min(2.5, this.faultLevel + 0.6 * level('fault'))
    for (let i = 0; i < TF_BLOCK_GROUPS; i++) this.blocks[i] = Math.min(1.5, this.blocks[i]! * floor + 0.9 * level(`letter:${i}`))
    for (let i = 0; i < TF_FLOOR_BARS; i++) this.bars[i] = Math.min(1.5, this.bars[i]! + 0.6 * level('fault'))
  }
}
