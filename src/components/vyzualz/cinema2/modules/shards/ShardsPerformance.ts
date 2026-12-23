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
  SH_GROUPS, SHARDS_GLASS_MODES, SHARDS_MEDIA_FILLS, SHARDS_PALETTE, SHARDS_PATTERN_CYCLE, SHARDS_PATTERNS, SHARDS_PRESET_KEY,
  type ShardsGlassMode, type ShardsMediaFill, type ShardsPalette, type ShardsPattern,
} from './ShardsDomain'
import { SHARDS_MUSICAL_AUTHORING } from './ShardsMusicalAuthoring'

const SIGNALS = ['sub', 'bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section'] as const
type Signal = (typeof SIGNALS)[number]

/** The glass's life: whole, flying apart, floating in a formation, closing again. */
export type ShardsStage = 'intact' | 'breaking' | 'floating' | 'closing'
/** Beats the burst takes before the shards settle into their formation. */
export const SH_BREAK_BEATS = 2
export const SH_SETTLE_BEATS = 3
/** Beats of play alone that break the glass, when the track gives no hits to count. */
const BEATS_TO_BREAK = 48

/** The frame-by-frame state of the window. The scene only reads it; no buffers are allocated per frame. */
export class ShardsPerformance {
  stage: ShardsStage = 'intact'
  /** Beats spent in the current stage. */
  stageBeats = 0
  /** 0 untouched to 1 ready to give way. */
  damage = 0
  /** How far the cracks have spread from the impact point (0 to 1). */
  reveal = 0
  flash = 0
  punch = 0
  /** Formation clock: runs with the music, holds on pause. */
  time = 0
  /** Turn of the formation blend after a pattern change (1 = arrived). */
  morph = 1
  pattern: ShardsPattern = 'burst'
  previousPattern: ShardsPattern = 'burst'
  /** Rises toward 1 while the shards float: how many large shards have become their own screens. */
  screens = 0
  glitchStep = 0
  glitch = 0
  /** Advances once per break, so the pool can bring new pictures. */
  cycle = 0
  readonly light = new Float32Array(SH_GROUPS)
  heroLight = 0
  crackLight = 0
  readonly palette: ShardsPalette = { ...SHARDS_PALETTE }
  readonly signals = Object.fromEntries(SIGNALS.map(key => [key, 0])) as Record<Signal, number>
  glassMode: ShardsGlassMode = 'music'
  fill: ShardsMediaFill = 'both'
  intensity = 0.9
  motion = 0.7
  spread = 1
  blur = 0.4
  brightness = 1
  edgeGlow = 1
  reflections = 0.5
  backdrop = 0.14
  glitchStrength = 0.7
  reassemblyBeats = 4
  musical: MusicalPerformance | null = null
  melodicAvailable = false
  breaks = 0
  /** True while playing or idling on a held glass mode: the video feeds play. */
  running = false
  resetCount = 0

  private readonly clock = new Cinema2BeatClock()
  private readonly policy = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private readonly controller = new Cinema2MainframePatternController<ShardsPattern>(SHARDS_PATTERN_CYCLE, 'burst')
  private identity = ''
  private lastTime: number | null = null
  private lastBeat: number | null = null
  private lastEdit: number | undefined
  private lastPlaying = false
  private suppressedEvent: string | null = null
  private manualChapter: string | null = null
  private last = { kick: 0, snare: 0, drop: 0, downbeat: 0, phrase: 0, section: 0 }
  private glitchSlot = 0

  inspect() {
    return {
      ...this.policy.inspect(), stage: this.stage, stageBeats: this.stageBeats, damage: this.damage, reveal: this.reveal, pattern: this.pattern,
      screens: this.screens, glitchStep: this.glitchStep, cycle: this.cycle, breaks: this.breaks, melodicAvailable: this.melodicAvailable, musical: this.musical,
    }
  }

  reset() {
    this.clock.reset(); this.policy.reset(); this.controller.reset()
    this.stage = 'intact'; this.stageBeats = 0; this.damage = 0; this.reveal = 0; this.flash = 0; this.punch = 0; this.time = 0; this.morph = 1
    this.screens = 0; this.glitch = 0; this.glitchStep = 0; this.glitchSlot = 0; this.light.fill(0); this.heroLight = 0; this.crackLight = 0
    this.lastTime = null; this.lastBeat = null; this.lastPlaying = false; this.suppressedEvent = null; this.manualChapter = null
    this.last = { kick: 0, snare: 0, drop: 0, downbeat: 0, phrase: 0, section: 0 }
    this.resetCount++
  }

  private enter(stage: ShardsStage) {
    this.stage = stage
    this.stageBeats = 0
    if (stage === 'breaking') { this.breaks++; this.cycle++; this.damage = 1; this.reveal = 1; this.flash = 1; this.punch = 1 }
    if (stage === 'closing') { this.glitch = Math.max(this.glitch, this.screens > 0 ? 1 : 0); this.screens = 0 }
    if (stage === 'intact') { this.damage = 0; this.reveal = 0; this.flash = 0.6 }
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

    for (const key of Object.keys(this.palette) as (keyof ShardsPalette)[]) {
      const value = parameters.get(`${key}-color`)
      this.palette[key] = Array.isArray(value) && value.length === 4 && value.every(c => typeof c === 'number' && Number.isFinite(c))
        ? [value[0], value[1], value[2], value[3]] as Cinema2Color : SHARDS_PALETTE[key]
    }
    this.glassMode = SHARDS_GLASS_MODES.find(m => m.value === parameters.get('glass'))?.value ?? 'music'
    this.fill = SHARDS_MEDIA_FILLS.find(m => m.value === parameters.get('media-fill'))?.value ?? 'both'
    this.intensity = number('intensity', 0.9)
    this.motion = number('motion', 0.7)
    this.spread = number('spread', 1, 0.6, 1.4)
    this.blur = number('glass-blur', 0.4)
    this.brightness = number('media-brightness', 1, 0, 2)
    this.edgeGlow = number('edge-glow', 1, 0, 2)
    this.reflections = number('reflections', 0.5)
    this.backdrop = number('backdrop', 0.14)
    this.glitchStrength = number('glitch-strength', 0.7)
    this.reassemblyBeats = Math.round(number('reassembly-beats', 4, 1, 16))

    const reactivity = number('reactivity', 0.8)
    if (active) for (const key of SIGNALS) this.signals[key] = number(key, 0)
    else if (!paused) for (const key of SIGNALS) this.signals[key] = 0

    const auto = parameters.get('auto-performance') === true && present && (active || paused)
    const authored = SHARDS_PATTERNS.find(p => p.value === parameters.get('pattern'))?.value ?? 'burst'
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

    const musical = resolveMusicalPerformance(frame, SHARDS_MUSICAL_AUTHORING, SHARDS_PRESET_KEY, auto && reactivity > 0, bpmSync)
    this.musical = musical?.performance ?? null
    if (musical) publishMusicalPerformance(musical)
    if (edited && this.musical) this.manualChapter = this.musical.chapterId
    const scored = this.musical && this.musical.chapterId !== this.manualChapter
      ? SHARDS_PATTERNS.find(p => p.value === this.musical!.pattern)?.value : undefined
    const next = scored ?? selected
    if (next !== this.pattern) {
      this.previousPattern = this.pattern
      this.pattern = next
      this.morph = reset || this.stage !== 'floating' ? 1 : 0
    }

    const delta = Math.max(0, Math.min(0.1, frame.deltaTimeSec || 0)) || 1 / 60
    // A held glass mode animates without a source so the shard views can be set up in silence.
    const held = this.glassMode !== 'music'
    this.running = active || (held && !present)
    const beats = active ? (this.lastBeat == null || reset ? 0 : Math.max(0, Math.min(1, beat - this.lastBeat))) : this.running ? delta * 2 : 0
    const seconds = this.running ? delta : 0

    const { sub, bass, mid, high, vocal, kick, snare, downbeat, drop, build, phrase, section, energy, bar } = this.signals
    const edge = (name: keyof typeof this.last, value: number) => { const fired = active && value - this.last[name] > 0.12; this.last[name] = value; return fired }
    const kickEdge = edge('kick', kick), snareEdge = edge('snare', snare), dropEdge = edge('drop', drop), downbeatEdge = edge('downbeat', downbeat)
    const phraseEdge = edge('phrase', phrase), sectionEdge = edge('section', section)

    this.stageBeats += beats
    const crackSpeed = number('crack-speed', 1, 0.25, 3)
    if (this.glassMode === 'shattered' && (this.stage === 'intact' || this.stage === 'closing')) {
      this.enter('breaking')
    } else if (this.stage === 'intact') {
      const before = this.damage
      this.damage += (beats / BEATS_TO_BREAK) * crackSpeed
      this.damage += ((kickEdge ? 0.05 : 0) + (snareEdge ? 0.035 : 0) + build * beats * 0.08) * crackSpeed * reactivity
      // Held intact, it cracks but never gives way.
      this.damage = Math.min(this.glassMode === 'intact' ? 0.8 : 1, this.damage)
      if (kickEdge && this.damage > before) this.flash = Math.max(this.flash, 0.5 * reactivity)
      const newBeat = this.lastBeat != null && Math.floor(beat) !== Math.floor(this.lastBeat)
      if (this.glassMode === 'music' && active && ((dropEdge && reactivity > 0 && this.stageBeats >= 2) || (this.damage >= 1 && newBeat))) this.enter('breaking')
    } else if (this.stage === 'breaking') {
      if (this.glassMode === 'intact') this.enter('closing')
      else if (this.stageBeats >= SH_BREAK_BEATS + SH_SETTLE_BEATS) this.enter('floating')
    } else if (this.stage === 'floating') {
      const floatBeats = Math.round(number('float-bars', 8, 2, 16)) * 4
      const spent = this.stageBeats >= floatBeats || (this.stageBeats >= Math.max(8, floatBeats / 2) && (phraseEdge || sectionEdge) && reactivity > 0)
      if (this.glassMode === 'intact' || (spent && this.glassMode === 'music')) this.enter('closing')
      else if (dropEdge) this.punch = 1
    } else if (this.stageBeats >= this.reassemblyBeats) this.enter('intact')

    // Cracks spread in steps behind the damage, so each hit visibly extends them.
    const target = this.stage === 'intact' ? this.damage : this.stage === 'closing' ? 0 : 1
    this.reveal = this.stage === 'closing' ? this.reveal : reset ? target : this.reveal + (target - this.reveal) * (1 - Math.exp(-delta * (this.running ? 14 : 0)))

    this.flash = paused ? this.flash : this.flash * Math.exp(-delta * 5)
    this.punch = paused ? this.punch : this.punch * Math.exp(-delta * 4)
    if (kickEdge && this.stage === 'floating') this.punch = Math.max(this.punch, number('punch', 0.6) * reactivity)
    this.time += seconds * number('spin-speed', 1, 0, 3) * this.motion * (1 + 0.5 * energy * reactivity) * (1 - 0.4 * vocal * reactivity)
    this.morph = Math.min(1, this.morph + beats / 2)

    // Pictures: large shards become screens a moment into the float; Glitch Swap flips them on the beat grid and jolts on snares.
    if (this.stage === 'floating') this.screens = Math.min(1, this.screens + (this.stageBeats > 2 ? beats / 3 : 0))
    if (this.fill === 'glitch' && this.stage !== 'intact') {
      const slot = Math.floor((active ? beat : this.time * 2) * number('glitch-rate', 1, 0.5, 4) / 2)
      if (slot !== this.glitchSlot && this.running) { this.glitchStep++; this.glitch = 1 }
      this.glitchSlot = slot
      if (snareEdge) this.glitch = Math.max(this.glitch, 0.6 * reactivity)
    }
    this.glitch = paused ? this.glitch : this.glitch * Math.exp(-delta * 8)

    const blend = reset ? 1 : 1 - Math.exp(-delta * 12)
    for (let i = 0; i < SH_GROUPS; i++) {
      // A bar's sweep runs round the sectors as its envelope falls; hits and bands lift the rest.
      const sweep = bar > 0 ? Math.max(0, 1 - Math.abs(i - (1 - bar) * (SH_GROUPS - 1))) : 0
      const wanted = paused ? this.light[i]! : Math.min(1.5, 0.22 + reactivity * (0.35 * sub + 0.25 * bass + 0.5 * sweep + 0.4 * downbeat + (i % 2 ? 0.45 * snare + 0.3 * high : 0.5 * kick + 0.25 * mid)))
      this.light[i] = this.light[i]! + (wanted - this.light[i]!) * blend
    }
    if (!paused) {
      this.heroLight = reactivity * Math.max(high, downbeat)
      this.crackLight = 0.55 + reactivity * (0.3 * Math.max(sub, bass) + 0.2 * build) + this.flash
    }
    this.applyNotes(frame, active || paused)
    this.applyScore()

    this.identity = identity; this.lastTime = time; this.lastBeat = beat; this.lastPlaying = active; this.lastEdit = edit
  }

  /** Loaded-file notes, when available: a sounding pitch class lights its sector for as long as the note lasts. */
  private applyNotes(frame: Cinema2ModuleUpdateContext['frame'], engaged: boolean) {
    const selected = frame.transport ? selectCinema2MelodicAudio(frame.audio, frame.transport) : null
    const melodic = selected?.melodic?.value ?? null
    this.melodicAvailable = !!melodic
    if (!melodic || !engaged) return
    for (const note of melodic.active) {
      const i = (((Math.round(note.midi) % 12) + 12) % 12) % SH_GROUPS
      this.light[i] = Math.max(this.light[i]!, Math.max(0.7, Math.min(1.2, note.strength * 1.2)))
    }
  }

  private applyScore() {
    const score = this.musical
    if (!score) return
    const level = (id: string) => score.targetLevels[id] ?? 0
    const floor = score.rest ? 0.45 : 0.85
    for (let i = 0; i < SH_GROUPS; i++) this.light[i] = Math.min(1.6, this.light[i]! * floor + 0.9 * level(`group:${i}`))
    this.heroLight = Math.min(1.5, this.heroLight + level('hero'))
    this.crackLight = Math.min(2.5, this.crackLight + 0.6 * level('cracks'))
  }
}
