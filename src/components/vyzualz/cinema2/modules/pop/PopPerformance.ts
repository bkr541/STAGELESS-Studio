import { publishMusicalPerformance, resolveMusicalPerformance } from '../../choreography/musical/integration'
import type { MusicalPerformance } from '../../choreography/musical/types'
import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls'
import type { Cinema2Color } from '../../contracts/Cinema2NativePresetManifest'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity, type Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'
import { Cinema2BeatClock } from '../Cinema2BeatClock'
import type { Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { Cinema2MainframePatternController, createCinema2MainframePatternCycle } from '../mainframe/Cinema2MainframePatternController'
import {
  POP_DEFAULT_WORDS, POP_LOOKS, POP_MAX_WORDS, POP_PALETTE, POP_PATTERNS, popLayout, popLookIndex, popWords,
  type PopPalette, type PopPattern, type PopSticker,
} from './PopDomain'
import { POP_MUSICAL_AUTHORING } from './PopMusicalAuthoring'

export const POP_PRESET_KEY = 'drmvyz.cinema2.pop'
const SIGNALS = ['bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section'] as const
type Signal = (typeof SIGNALS)[number]
const TIMINGS = { beat: 1, beat2: 2, beat4: 4, bar: 4, kick: 2 } as const
export type PopTiming = keyof typeof TIMINGS
/** Without any music playing, the typed words still take turns. */
export const POP_IDLE_STEP_SEC = 2.6

export interface PopVisibleSticker extends PopSticker { text: string; look: number; level: number }

/** The frame-by-frame state of the page. The scene only reads it. */
export class PopPerformance {
  readonly signals = Object.fromEntries(SIGNALS.map(key => [key, 0])) as Record<Signal, number>
  readonly palette: PopPalette = { ...POP_PALETTE }
  usePalette = false
  intensity = 0.75
  wordSize = 1
  layerSpread = 0.45
  burstSize = 1
  burstSpin = 0.35
  accentAmount = 0.7
  letterBounce = 0.6
  words: readonly string[] = []
  stickers: PopVisibleSticker[] = []
  pattern: PopPattern = 'solo'
  engage = 0
  beat = 0
  /** Music-clock seconds: stands still while paused. */
  time = 0
  spin = 0
  /** 1 right after a drop, decaying: layers and accents fly apart. */
  explode = 0
  accentBoost = 0
  layerBoost = 0
  musical: MusicalPerformance | null = null

  private readonly clock = new Cinema2BeatClock()
  private readonly policy = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private controller: Cinema2MainframePatternController<PopPattern>
  private step = 0
  private lookOffset = 0
  private popAt = -10
  private holdUntil = 0
  private stepKey: string | null = null
  private identity = ''
  private lastTime: number | null = null
  private lastEdit: number | undefined
  private lastPlaying = false
  private suppressedEvent: string | null = null
  private manualChapter: string | null = null
  private lastKick: string | null = null
  private lastKickBeat: number | null = null
  private readonly latched = { drop: false, section: false, phrase: false }

  constructor(private readonly sample: (index: number) => number) {
    this.controller = this.createController()
  }

  private createController() {
    return new Cinema2MainframePatternController<PopPattern>(createCinema2MainframePatternCycle(this.sample, POP_PATTERNS.map(p => p.value)), 'solo')
  }

  inspect() {
    return {
      ...this.policy.inspect(), pattern: this.pattern, step: this.step, words: [...this.words], engage: this.engage, explode: this.explode,
      looks: this.stickers.map(sticker => POP_LOOKS[sticker.look]!.id), musical: this.musical,
    }
  }

  reset() {
    this.clock.reset(); this.policy.reset(); this.controller.reset()
    this.step = 0; this.lookOffset = 0; this.popAt = -10; this.holdUntil = 0; this.stepKey = null; this.time = 0; this.spin = 0
    this.lastTime = null; this.lastPlaying = false; this.suppressedEvent = null; this.manualChapter = null
    this.lastKick = null; this.lastKickBeat = null; this.engage = 0; this.explode = 0; this.accentBoost = 0; this.layerBoost = 0
    this.latched.drop = false; this.latched.section = false; this.latched.phrase = false
  }

  private pop(steps = 1) { this.step += steps; this.popAt = this.time }

  private rising(name: keyof typeof this.latched) {
    if (this.signals[name] > 0.35 && !this.latched[name]) { this.latched[name] = true; return true }
    if (this.signals[name] < 0.1) this.latched[name] = false
    return false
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
    const active = present && transport.playing === true && transport.animationActive && !paused
    const delta = Math.max(0, Math.min(0.1, frame.deltaTimeSec || 0))
    if (!paused) this.time += delta
    const bpmSync = parameters.get('bpm-sync') !== false && transport?.bpmSync !== false
    const beat = this.clock.update(frame, bpmSync).beats
    this.beat = beat

    this.usePalette = parameters.get('color-mode') === 'palette'
    for (const key of Object.keys(this.palette) as (keyof PopPalette)[]) {
      const value = parameters.get(`${key}-color`)
      this.palette[key] = Array.isArray(value) && value.length === 4 && value.every(c => typeof c === 'number' && Number.isFinite(c))
        ? [value[0], value[1], value[2], value[3]] as Cinema2Color : POP_PALETTE[key]
    }
    this.intensity = number('intensity', 0.75)
    this.wordSize = number('word-size', 1, 0.6, 1.3)
    this.layerSpread = number('layer-spread', 0.45)
    this.burstSize = number('burst-size', 1, 0.6, 1.4)
    this.burstSpin = number('burst-spin', 0.35)
    this.accentAmount = number('accents', 0.7)
    this.letterBounce = number('letter-bounce', 0.6)

    const reactivity = number('reactivity', 0.65)
    // A pause holds the last musical pose; a stop or a missing source clears it.
    if (active) for (const key of SIGNALS) this.signals[key] = number(key, 0)
    else if (!paused) for (const key of SIGNALS) this.signals[key] = 0

    // ── Words ───────────────────────────────────────────────────────────────
    const countValue = ['one', 'two', 'three', 'four', 'five'].indexOf(String(parameters.get('line-mode')))
    const fields = Array.from({ length: countValue < 0 ? POP_MAX_WORDS : countValue + 1 }, (_, i) => parameters.get(`line-${i + 1}`) ?? POP_DEFAULT_WORDS[i])
    const words = popWords(fields)
    if (words.join(' ') !== this.words.join(' ')) {
      // A typed change shows the edited word at once and holds it briefly, so what was typed can be read.
      if (this.words.length && words.length) {
        const changed = Math.max(0, words.findIndex((word, i) => word !== this.words[i]))
        const jump = (changed - (this.step % words.length) + words.length) % words.length
        if (jump) this.pop(jump)
        this.holdUntil = this.time + 2
      }
      this.words = words
    }

    // ── Pattern ─────────────────────────────────────────────────────────────
    const auto = parameters.get('auto-performance') === true && present && (active || paused)
    const authored = POP_PATTERNS.find(p => p.value === parameters.get('pattern'))?.value ?? 'solo'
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
    const musical = resolveMusicalPerformance(frame, POP_MUSICAL_AUTHORING, POP_PRESET_KEY, auto && reactivity > 0, bpmSync)
    this.musical = musical?.performance ?? null
    if (musical) publishMusicalPerformance(musical)
    // A hand-picked pattern outranks the arrangement score until the next chapter.
    if (edited && this.musical) this.manualChapter = this.musical.chapterId
    const scored = this.musical && this.musical.chapterId !== this.manualChapter
      ? POP_PATTERNS.find(p => p.value === this.musical!.pattern)?.value : undefined
    this.pattern = scored ?? selected

    // ── When the next word pops ─────────────────────────────────────────────
    const timing = (Object.keys(TIMINGS) as PopTiming[]).find(key => key === parameters.get('pop-timing')) ?? 'beat2'
    if (active) {
      const kick = frame.audio?.rhythm.kick ?? null
      const freshKick = !!kick && kick.id !== this.lastKick
      this.lastKick = kick?.id ?? this.lastKick
      if (freshKick) this.lastKickBeat = beat
      const drop = this.rising('drop')
      const section = this.rising('section'), phrase = this.rising('phrase')
      if (drop || section || phrase) this.lookOffset++
      // Kick timing falls back to the beat grid when the track has no kick to follow.
      const byKick = timing === 'kick' && this.lastKickBeat != null && beat - this.lastKickBeat < 4
      const key = `${timing}:${Math.floor(beat / TIMINGS[timing])}`
      const gridStep = this.stepKey !== null && this.stepKey !== key && this.stepKey.startsWith(`${timing}:`)
      this.stepKey = key
      if (drop) { this.explode = 1; this.pop() }
      else if (this.time >= this.holdUntil && (byKick ? freshKick && this.time - this.popAt > 0.2 : gridStep)) this.pop()
    } else if (!paused) {
      const key = `idle:${Math.floor(this.time / POP_IDLE_STEP_SEC)}`
      if (this.stepKey?.startsWith('idle:') && this.stepKey !== key && this.time >= this.holdUntil) this.pop()
      this.stepKey = key
    }

    const reseat = reset || delta === 0
    const blend = (speed: number) => reseat ? 1 : 1 - Math.exp(-delta * speed)
    if (!paused) {
      this.engage += ((active ? 1 : 0) - this.engage) * blend(5)
      this.explode *= Math.exp(-delta * 2.6)
      this.spin += delta * this.burstSpin * (0.05 + 0.45 * this.signals.energy * this.engage)
    }

    const score = this.musical
    const level = (id: string) => score ? (score.targetLevels[id] ?? 0) * this.engage : 0
    this.accentBoost = level('accents')
    this.layerBoost = level('layers')
    const count = words.length
    this.stickers = popLayout({ pattern: this.pattern, count, step: this.step, age: this.time - this.popAt, time: this.time })
      .map(sticker => ({
        ...sticker,
        text: words[sticker.word]!,
        look: this.lookFor(parameters.get('look'), sticker.turn),
        level: level(`word:${sticker.word}`),
      }))

    this.identity = identity; this.lastTime = time; this.lastPlaying = active; this.lastEdit = edit
  }

  /** A fixed look, or in Mix a new one for every pop, shifted again at each phrase, section and drop. */
  private lookFor(choice: unknown, turn: number) {
    const fixed = popLookIndex(choice)
    return fixed >= 0 ? fixed : (turn + this.lookOffset) % POP_LOOKS.length
  }
}
