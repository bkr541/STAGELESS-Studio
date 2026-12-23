import { selectCinema2MelodicAudio } from '../../audio/Cinema2MelodicAudioDelivery'
import { publishMusicalPerformance, resolveMusicalPerformance } from '../../choreography/musical/integration'
import type { MusicalPerformance } from '../../choreography/musical/types'
import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls'
import type { Cinema2Color } from '../../contracts/Cinema2NativePresetManifest'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity, type Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'
import { Cinema2BeatClock, resolveCinema2EffectiveBpm } from '../Cinema2BeatClock'
import type { Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { Cinema2MainframePatternController } from '../mainframe/Cinema2MainframePatternController'
import {
  RAWR_BITES, RAWR_CHOMP_MODES, RAWR_GROUPS, RAWR_HOLD_SEC, RAWR_LIGHTS, RAWR_PALETTE, RAWR_PATTERN_CYCLE, RAWR_PATTERNS, RAWR_PRESET_KEY,
  RAWR_PROWL, RAWR_RELEASE_SEC, RAWR_WINDUP_BEATS, type RawrChompMode, type RawrLight, type RawrPalette, type RawrPattern,
} from './RawrDomain'
import { RAWR_MUSICAL_AUTHORING } from './RawrMusicalAuthoring'

const SIGNALS = ['sub', 'bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section'] as const
type Signal = (typeof SIGNALS)[number]

const DROP_TYPES = new Set(['drop', 'drop_impact'])
const IMPACT_TYPES = new Set(['major_impact', 'high_impact'])
/** Headings it turns through, one per phrase or section, in radians away from facing the lens. */
const HEADINGS = [0, 0.55, -0.5, 0.85, -0.75, 0.25, -0.25]

export interface RawrChomp {
  readonly kind: 'big' | 'snap'
  /** Track time the wind-up starts and the jaws shut. */
  readonly startAt: number
  readonly shutAt: number
  /** Clip seconds the wind-up plays through. */
  readonly from: number
  readonly shut: number
}

/** How the body is held: everything the scene needs beyond the clip itself. Angles are relative to the camera. */
export interface RawrStance {
  body: number
  head: number
  /** How firmly the head tracks the lens (0 leaves it to the clip). */
  lock: number
  crouch: number
  /** Steps toward the lens, world units. */
  creep: number
  roar: number
}

const ease = (v: number) => { const x = Math.max(0, Math.min(1, v)); return x * x * (3 - 2 * x) }

/** The frame-by-frame state of the clearing. The scene only reads it; no buffers are allocated per frame. */
export class RawrPerformance {
  pattern: RawrPattern = 'prowl'
  chompMode: RawrChompMode = 'impacts'
  light: RawrLight = 'dusk'
  chomp: RawrChomp | null = null
  /** Clip time of the bite, how much it replaces the prowl, and how far the T-Rex has lunged at the lens (all 0..1 but the time). */
  biteTime = 0
  biteWeight = 0
  lunge = 0
  chomps = 0
  prowlTime: number = RAWR_PROWL.from
  /** Motion clock: runs with the music (slowly in silence), holds on pause. */
  time = 0
  flash = 0
  shake = 0
  stomp = 0
  readonly stance: RawrStance = { body: 0, head: 0, lock: 0.6, crouch: 0, creep: 0, roar: 0 }
  readonly groups = new Float32Array(RAWR_GROUPS)
  heroLight = 0
  mist = 0.3
  readonly palette: RawrPalette = { ...RAWR_PALETTE }
  readonly signals = Object.fromEntries(SIGNALS.map(key => [key, 0])) as Record<Signal, number>
  intensity = 0.9
  motion = 0.7
  aggression = 0.7
  reach = 0.8
  size = 1
  density = 0.8
  mistAmount = 0.5
  shafts = 0.6
  pollen = 0.5
  rimLight = 0.6
  /** A slow side-to-side orbit of the camera, radians (0 with Camera Motion off). */
  sway = 0
  musical: MusicalPerformance | null = null
  melodicAvailable = false
  /** True while something should move: the transport plays, or there is no source (idle). */
  running = false
  resetCount = 0

  private readonly clock = new Cinema2BeatClock()
  private readonly policy = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private readonly controller = new Cinema2MainframePatternController<RawrPattern>(RAWR_PATTERN_CYCLE, 'prowl')
  private identity = ''
  private lastTime: number | null = null
  private lastEdit: number | undefined
  private lastPlaying = false
  private suppressedEvent: string | null = null
  private manualChapter: string | null = null
  private last = { kick: 0, snare: 0, drop: 0, downbeat: 0, phrase: 0, section: 0 }
  private readonly handled = new Set<string>()
  private lastShutAt = -Infinity
  private snapBeat = -1
  private snapIndex = 0
  private headingIndex = 0
  private prowlPhase = 0

  inspect() {
    return {
      ...this.policy.inspect(), pattern: this.pattern, chomp: this.chomp, chomps: this.chomps, biteTime: this.biteTime, biteWeight: this.biteWeight, lunge: this.lunge,
      stance: { ...this.stance }, flash: this.flash, shake: this.shake, melodicAvailable: this.melodicAvailable, musical: this.musical,
    }
  }

  reset() {
    this.clock.reset(); this.policy.reset(); this.controller.reset()
    this.chomp = null; this.biteTime = 0; this.biteWeight = 0; this.lunge = 0; this.flash = 0; this.shake = 0; this.stomp = 0
    this.sway = 0; this.time = 0; this.prowlPhase = 0; this.prowlTime = RAWR_PROWL.from; this.headingIndex = 0
    Object.assign(this.stance, { body: 0, head: 0, lock: 0.6, crouch: 0, creep: 0, roar: 0 })
    this.groups.fill(0); this.heroLight = 0; this.mist = 0.3
    this.handled.clear(); this.lastShutAt = -Infinity; this.snapBeat = -1; this.snapIndex = 0
    this.lastTime = null; this.lastPlaying = false; this.suppressedEvent = null; this.manualChapter = null
    this.last = { kick: 0, snare: 0, drop: 0, downbeat: 0, phrase: 0, section: 0 }
    this.resetCount++
  }

  private schedule(kind: RawrChomp['kind'], now: number, shutAt: number) {
    const bite = kind === 'big' ? RAWR_BITES.big : RAWR_BITES.snaps[this.snapIndex++ % RAWR_BITES.snaps.length]!
    this.chomp = { kind, startAt: now, shutAt, from: bite.from, shut: bite.shut }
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
    const beatSec = 60 / ((bpmSync ? resolveCinema2EffectiveBpm(frame) : null) ?? 120)

    for (const key of Object.keys(this.palette) as (keyof RawrPalette)[]) {
      const value = parameters.get(`${key}-color`)
      this.palette[key] = Array.isArray(value) && value.length === 4 && value.every(c => typeof c === 'number' && Number.isFinite(c))
        ? [value[0], value[1], value[2], value[3]] as Cinema2Color : RAWR_PALETTE[key]
    }
    this.chompMode = RAWR_CHOMP_MODES.find(m => m.value === parameters.get('chomp-on'))?.value ?? 'impacts'
    this.light = RAWR_LIGHTS.find(m => m.value === parameters.get('light'))?.value ?? 'dusk'
    this.intensity = number('intensity', 0.9)
    this.motion = number('motion', 0.7)
    this.aggression = number('aggression', 0.7)
    this.reach = number('lunge', 0.8)
    this.size = number('trex-size', 1, 0.8, 1.2)
    this.density = number('density', 0.8, 0.3, 1)
    this.mistAmount = number('mist', 0.5)
    this.shafts = number('sun-shafts', 0.6)
    this.pollen = number('pollen', 0.5)
    this.rimLight = number('rim-light', 0.6)

    const reactivity = number('reactivity', 0.8)
    if (active) for (const key of SIGNALS) this.signals[key] = number(key, 0)
    else if (!paused) for (const key of SIGNALS) this.signals[key] = 0

    const auto = parameters.get('auto-performance') === true && present && (active || paused)
    const authored = RAWR_PATTERNS.find(p => p.value === parameters.get('pattern'))?.value ?? 'prowl'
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

    const musical = resolveMusicalPerformance(frame, RAWR_MUSICAL_AUTHORING, RAWR_PRESET_KEY, auto && reactivity > 0, bpmSync)
    this.musical = musical?.performance ?? null
    if (musical) publishMusicalPerformance(musical)
    if (edited && this.musical) this.manualChapter = this.musical.chapterId
    const scored = this.musical && this.musical.chapterId !== this.manualChapter
      ? RAWR_PATTERNS.find(p => p.value === this.musical!.pattern)?.value : undefined
    this.pattern = scored ?? selected

    const delta = Math.max(0, Math.min(0.1, frame.deltaTimeSec || 0)) || 1 / 60
    this.running = active || (!present && !paused)
    const seconds = this.running ? delta : 0

    const { sub, bass, mid, high, vocal, kick, snare, downbeat, drop, build, phrase, section, energy, bar } = this.signals
    const edge = (name: keyof typeof this.last, value: number) => { const fired = active && value - this.last[name] > 0.12; this.last[name] = value; return fired }
    const kickEdge = edge('kick', kick), snareEdge = edge('snare', snare), dropEdge = edge('drop', drop), downbeatEdge = edge('downbeat', downbeat)
    const phraseEdge = edge('phrase', phrase), sectionEdge = edge('section', section)

    if (active && reactivity > 0) this.scheduleChomps(frame, time, beat, beatSec, dropEdge, phraseEdge)
    // Paused, a bite holds where it is.
    if (!paused) this.evaluateChomp(time, reactivity)
    if (phraseEdge || sectionEdge) this.headingIndex++

    this.time += seconds * (active ? 1 + 0.4 * energy * reactivity : 0.6) * (1 - 0.35 * vocal * reactivity)
    // The calm part of the clip is played back and forth.
    this.prowlPhase += seconds * number('prowl-speed', 1, 0, 2) * this.motion * (active ? 1 + 0.5 * energy * reactivity : 0.6)
    this.sway = parameters.get('camera-motion') === false ? 0 : Math.sin(this.time * 0.23) * 0.3 * number('camera-motion-intensity', 0.35)
    const span = RAWR_PROWL.to - RAWR_PROWL.from
    const fold = ((this.prowlPhase % (span * 2)) + span * 2) % (span * 2)
    this.prowlTime = RAWR_PROWL.from + (fold <= span ? fold : span * 2 - fold)

    this.stand(beat, delta, active, paused, reset, reactivity)

    if (!paused) {
      if (kickEdge) this.stomp = Math.max(this.stomp, 0.7 * reactivity)
      if (downbeatEdge) this.stomp = Math.max(this.stomp, reactivity)
      if (snareEdge) this.flash = Math.max(this.flash, 0.3 * reactivity)
      this.stomp *= Math.exp(-delta * 6)
      this.shake *= Math.exp(-delta * 4.5)
      this.flash *= Math.exp(-delta * 4)
      this.mist = 0.3 + reactivity * (0.5 * sub + 0.3 * bass)
      this.heroLight = reactivity * Math.max(0.6 * high, downbeat)
    }
    const blend = reset ? 1 : 1 - Math.exp(-delta * 12)
    for (let i = 0; i < RAWR_GROUPS; i++) {
      // A bar's sweep runs round the clearing as its envelope falls; hits and bands lift the rest.
      const sweep = bar > 0 ? Math.max(0, 1 - Math.abs(i - (1 - bar) * (RAWR_GROUPS - 1))) : 0
      const wanted = paused ? this.groups[i]! : Math.min(1.5, 0.3 + reactivity * (0.3 * sub + 0.2 * bass + 0.5 * sweep + 0.3 * downbeat + (i % 2 ? 0.45 * snare + 0.3 * high : 0.5 * kick + 0.25 * mid) + 0.2 * build))
      this.groups[i] = this.groups[i]! + (wanted - this.groups[i]!) * blend
    }
    this.applyNotes(frame, active || paused)
    this.applyScore()

    this.identity = identity; this.lastTime = time; this.lastPlaying = active; this.lastEdit = edit
  }

  /**
   * Books the next bite. An analyzed track says when its drops and impacts are, so the wind-up starts early and the jaws shut on the moment
   * itself; live input only reports a drop as it happens, so they shut on the following beat.
   */
  private scheduleChomps(frame: Cinema2ModuleUpdateContext['frame'], now: number, beat: number, beatSec: number, dropEdge: boolean, phraseEdge: boolean) {
    const windup = Math.max(0.8, Math.min(1.8, RAWR_WINDUP_BEATS * beatSec))
    const signal = frame.audio?.structure.semanticMoments
    const moments = signal?.available ? signal.value ?? [] : []
    const wanted = (type: string) => DROP_TYPES.has(type) || (this.chompMode !== 'drops' && IMPACT_TYPES.has(type))
    const analyzed = moments.some(m => DROP_TYPES.has(m.type) || IMPACT_TYPES.has(m.type))
    const nextBeat = () => { const left = (Math.floor(beat) + 1 - beat) * beatSec; return now + (left < 0.25 ? left + beatSec : left) }
    const free = this.chomp?.kind !== 'big' && now - this.lastShutAt > beatSec * 4

    let next: { id: string; timeSec: number } | null = null
    for (const moment of moments) {
      if (!wanted(moment.type) || this.handled.has(moment.id) || moment.timeSec < now + 0.05 || moment.timeSec - now > windup) continue
      if (!next || moment.timeSec < next.timeSec) next = moment
    }
    if (next && this.chomp?.kind !== 'big') {
      this.handled.add(next.id)
      this.schedule('big', now, next.timeSec)
    } else if (!analyzed && dropEdge && free) this.schedule('big', now, nextBeat())
    else if (this.chompMode === 'phrases' && phraseEdge && free) this.schedule('big', now, nextBeat())
    else if (this.pattern === 'snaps' && !this.chomp) {
      // Snap Series bites on every second beat.
      const target = (Math.floor(beat / 2) + 1) * 2
      const shutAt = now + (target - beat) * beatSec
      if (target !== this.snapBeat && shutAt - now <= Math.min(0.55, beatSec * 1.2)) { this.snapBeat = target; this.schedule('snap', now, shutAt) }
    }
  }

  private evaluateChomp(now: number, reactivity: number) {
    const chomp = this.chomp
    if (!chomp) { this.biteWeight = 0; this.lunge = 0; return }
    const windup = Math.max(0.05, chomp.shutAt - chomp.startAt)
    const strength = chomp.kind === 'big' ? 1 : 0.45
    if (now < chomp.shutAt) {
      const p = Math.max(0, (now - chomp.startAt) / windup)
      this.biteTime = chomp.from + (chomp.shut - chomp.from) * Math.min(1, p)
      this.biteWeight = ease((now - chomp.startAt) / Math.min(0.25, windup * 0.4))
      const rush = Math.min(windup, 0.65)
      this.lunge = ease((now - (chomp.shutAt - rush)) / rush) * strength
      return
    }
    // The frame the jaws cross shut: the hit.
    if (this.lastShutAt !== chomp.shutAt) {
      this.lastShutAt = chomp.shutAt
      this.chomps++
      this.shake = Math.max(this.shake, strength)
      this.flash = Math.max(this.flash, strength * Math.max(0.3, reactivity))
    }
    // A snap pulls back fast, so the next one gets its full wind-up.
    const snap = chomp.kind === 'snap'
    const release = (now - chomp.shutAt - (snap ? 0.06 : RAWR_HOLD_SEC)) / (snap ? 0.25 : RAWR_RELEASE_SEC)
    if (release >= 1) { this.chomp = null; this.biteWeight = 0; this.lunge = 0; return }
    const back = 1 - ease(release)
    this.biteTime = chomp.shut + Math.max(0, release) * 0.2
    this.biteWeight = back
    this.lunge = back * strength
  }

  /** Eases the body into the current pattern's stance. */
  private stand(beat: number, delta: number, active: boolean, paused: boolean, reset: boolean, reactivity: number) {
    if (paused) return
    const heading = HEADINGS[this.headingIndex % HEADINGS.length]!
    const target: RawrStance = { body: heading, head: heading * 0.25, lock: 0.45 + 0.45 * this.aggression, crouch: 0, creep: 0, roar: 0 }
    const phase = (beats: number) => ((beat % beats) + beats) % beats / beats
    switch (this.pattern) {
      case 'stare': target.body = heading * 0.4; target.head = 0; target.lock = 1; target.crouch = 0.35; break
      case 'snaps': target.body = heading * 0.5; target.head = 0; target.lock = 0.95; target.crouch = 0.15; break
      case 'roar': {
        // Head up and jaws wide for two beats of every eight.
        const p = phase(8)
        target.roar = active ? ease(p / 0.08) * (1 - ease((p - 0.25) / 0.1)) * Math.max(0.3, reactivity) : 0
        target.head = 0; target.lock = 0.8; target.crouch = -0.3
        break
      }
      case 'sweep': target.head = Math.sin((active ? beat : this.time) * Math.PI / 4) * 0.85; target.lock = 0.9; target.crouch = 0.25; break
      case 'hunt': target.body = heading * 0.6; target.head = Math.sin((active ? beat : this.time) * Math.PI / 8) * 0.2; target.lock = 0.95; target.crouch = 1; target.creep = 1.6 * (0.5 - 0.5 * Math.cos(phase(16) * Math.PI * 2)); break
      case 'flank': target.body = heading >= 0 ? 1.25 : -1.25; target.head = 0; target.lock = 1; break
      case 'charge': target.body = heading * 0.35; target.head = 0; target.lock = 1; target.crouch = 0.4; target.creep = active ? 2.6 * Math.pow(Math.sin(phase(4) * Math.PI), 4) * reactivity : 0; break
    }
    const slow = reset ? 1 : 1 - Math.exp(-delta * 2.2), quick = reset ? 1 : 1 - Math.exp(-delta * 9)
    const stance = this.stance
    stance.body += (target.body - stance.body) * slow
    stance.head += (target.head - stance.head) * quick * 0.6
    stance.lock += (target.lock - stance.lock) * slow
    stance.crouch += (target.crouch - stance.crouch) * slow
    stance.creep += (target.creep * this.motion - stance.creep) * quick
    stance.roar += (target.roar - stance.roar) * quick
  }

  /** Loaded-file notes, when available: a sounding pitch class lights its sector for as long as the note lasts. */
  private applyNotes(frame: Cinema2ModuleUpdateContext['frame'], engaged: boolean) {
    const selected = frame.transport ? selectCinema2MelodicAudio(frame.audio, frame.transport) : null
    const melodic = selected?.melodic?.value ?? null
    this.melodicAvailable = !!melodic
    if (!melodic || !engaged) return
    for (const note of melodic.active) {
      const i = (((Math.round(note.midi) % 12) + 12) % 12) % RAWR_GROUPS
      this.groups[i] = Math.max(this.groups[i]!, Math.max(0.7, Math.min(1.2, note.strength * 1.2)))
    }
  }

  private applyScore() {
    const score = this.musical
    if (!score) return
    const level = (id: string) => score.targetLevels[id] ?? 0
    const floor = score.rest ? 0.45 : 0.85
    for (let i = 0; i < RAWR_GROUPS; i++) this.groups[i] = Math.min(1.6, this.groups[i]! * floor + 0.9 * level(`group:${i}`))
    this.heroLight = Math.min(1.5, this.heroLight + level('hero'))
    this.mist = Math.min(1.5, this.mist + 0.6 * level('mist'))
  }
}
