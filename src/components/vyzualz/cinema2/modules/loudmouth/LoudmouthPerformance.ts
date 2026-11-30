import type { Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { Cinema2BeatClock } from '../Cinema2BeatClock'
import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls'
import { CINEMA2_AFTERHOURS_TRIGGER_IDS, resolveCinema2AfterhoursTriggerEventIdentity, type Cinema2AfterhoursTriggerId } from '../Cinema2AfterhoursNativeModule'
import { Cinema2MainframePatternController, createCinema2MainframePatternCycle } from '../mainframe/Cinema2MainframePatternController'
import { DEFAULT_OVERDRIVE_LOOK, OVERDRIVE_COLORS, type OverdriveLook } from '../overdrive/OverdriveScene'
import { cinema2TextClockSec, cinema2TextTransitionsEnabled } from '../Cinema2TextChangeTransition'
import type { Cinema2Color } from '../../contracts/Cinema2NativePresetManifest'

export const LOUDMOUTH_PATTERNS = [
  { value: 'call-response', label: 'Call / Response' }, { value: 'cone-cascade', label: 'Cone Cascade' },
  { value: 'screen-fold', label: 'Screen Fold' }, { value: 'liquid-circuit', label: 'Liquid Circuit' },
  { value: 'crowd-chant', label: 'Crowd Chant' }, { value: 'stutter-step', label: 'Stutter Step' },
  { value: 'open-wide', label: 'Open Wide' }, { value: 'negative-space', label: 'Negative Space' },
] as const
export type LoudmouthPattern = typeof LOUDMOUTH_PATTERNS[number]['value']
export type LoudmouthLook = Omit<OverdriveLook, 'pattern' | 'pose' | 'musical' | 'musicalAuthoring'> & { pattern: LoudmouthPattern }
export const DEFAULT_LOUDMOUTH_LOOK: LoudmouthLook = { ...DEFAULT_OVERDRIVE_LOOK, pattern: 'call-response', text: 'LOUDMOUTH' }
const TAU = Math.PI * 2
const pulse = (phase: number) => Math.max(0, Math.sin(phase * TAU)) ** 4

/** Pure, addressable choreography; each program has a different spatial and
 * mechanical vocabulary. Input phase comes exclusively from the shared clock. */
export function loudmouthProgram(pattern: LoudmouthPattern, index: number, phase: number) {
  const side = index % 2 ? 1 : -1, row = Math.floor(index / 2), p = phase
  switch (pattern) {
    case 'call-response': { const answer = Math.sin(p * Math.PI / 2); return { depth: side * answer * .17, fold: side * answer * .13, lift: Math.cos(p * Math.PI / 2) * .035, light: .35 + .65 * Math.max(0, side * answer), flow: side * p * .45, spread: .02 } }
    case 'cone-cascade': { const wave = pulse(p * .5 - row * .17 - (side > 0 ? .12 : 0)); return { depth: wave * .29, fold: side * wave * .08, lift: wave * .07, light: .15 + wave * .85, flow: p * .65 - row * .2, spread: .01 } }
    case 'screen-fold': { const fan = Math.sin(p * .8 + row * .9); return { depth: Math.cos(p * .8 + row) * .06, fold: side * fan * .35, lift: Math.sin(p + row) * .04, light: .3 + .7 * Math.abs(fan), flow: -side * p * .3, spread: .08 } }
    case 'liquid-circuit': { const tide = Math.sin(p * .65 + index * .43); return { depth: tide * .055, fold: side * tide * .065, lift: Math.cos(p * .4 + row) * .035, light: .58 + .28 * tide, flow: p * .6 + index * .08, spread: Math.sin(p * .4) * .035 } }
    case 'crowd-chant': { const chant = pulse(p / 3 - (index % 3) / 3); return { depth: chant * .23, fold: side * chant * .13, lift: chant * .08, light: .25 + chant * .75, flow: Math.sin(p * Math.PI + index) * .4, spread: chant * .05 } }
    case 'stutter-step': { const step = Math.tanh(Math.sin(p * Math.PI * 2 + row * 1.3) * 3); return { depth: side * step * .13, fold: side * step * .19, lift: (row % 2 ? -1 : 1) * step * .045, light: .4 + .45 * (.5 + .5 * step * side), flow: step * .45 + row * .4, spread: step * .025 } }
    case 'open-wide': { const open = .5 + .5 * Math.sin(p * .55); return { depth: open * .2, fold: side * open * .4, lift: -open * .045, light: .5 + open * .5, flow: side * p * .8, spread: open * .22 } }
    case 'negative-space': { const aperture = pulse(p * .22 - row * .21); return { depth: -.05 * Math.sin(p * .35 + index), fold: side * Math.sin(p * .25 + row) * .09, lift: 0, light: .06 + aperture * .42, flow: -p * .2 + index * .18, spread: -.02 } }
  }
}

export class LoudmouthPerformance {
  private readonly clock = new Cinema2BeatClock()
  private readonly policy = new Cinema2PatternControlResolver<Cinema2AfterhoursTriggerId>()
  private readonly controller: Cinema2MainframePatternController<LoudmouthPattern>
  private identity = ''; private lastTime: number | null = null; private lastBeat: number | null = null; private lastPattern: LoudmouthPattern = 'call-response'
  private phase = 0; private basePattern: LoudmouthPattern = 'call-response'; private lastDrop: string | null = null; private lastBuild = false
  private dropAuthorized = false; private buildAuthorized = false
  look: LoudmouthLook = DEFAULT_LOUDMOUTH_LOOK
  poolFrame = { identity: '', event: null as string | null, reset: false, paused: true }
  constructor(sample: (index: number) => number) { this.controller = new Cinema2MainframePatternController(createCinema2MainframePatternCycle(sample, LOUDMOUTH_PATTERNS.map(p => p.value)), 'call-response') }
  reset() { this.clock.reset(); this.policy.reset(); this.controller.reset(); this.phase = 0; this.lastBeat = null; this.lastTime = null; this.lastDrop = null; this.lastBuild = false; this.dropAuthorized = false; this.buildAuthorized = false }
  update({ frame, parameters }: Cinema2ModuleUpdateContext) {
    const time = frame.transport?.timeSec ?? frame.audio?.upstream.timeSec ?? frame.elapsedTimeSec
    const identity = JSON.stringify([frame.contextGeneration, frame.transport?.trackId, frame.audio?.upstream.sourceId, frame.audio?.upstream.publisherId, frame.audio?.discontinuity.generation, frame.audio?.upstream.analysisRevision, frame.audio?.upstream.timelineRevision])
    const reset = identity !== this.identity || (this.lastTime != null && (time < this.lastTime - .035 || time - this.lastTime > Math.max(1, frame.deltaTimeSec * 6)))
    if (reset) this.reset()
    const n = (key: string, fallback: number, min = 0, max = 1) => { const v = parameters.get(key); return typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback }
    const str = (key: string, fallback: string) => { const v = parameters.get(key); return typeof v === 'string' ? v : fallback }
    const rgba = (key: keyof typeof OVERDRIVE_COLORS): Cinema2Color => { const v = parameters.get(key); return Array.isArray(v) && v.length === 4 && v.every(c => typeof c === 'number' && Number.isFinite(c)) ? [v[0], v[1], v[2], v[3]] : OVERDRIVE_COLORS[key] }
    const beat = this.clock.update(frame, parameters.get('bpmSync') !== false && frame.transport?.bpmSync !== false).beats
    const active = frame.transport?.playing === true && frame.transport.animationActive && !frame.transport.paused
    const paused = frame.transport?.paused === true && !reset
    const auto = parameters.get('autoPerformance') === true && frame.transport?.sourcePresent === true
    const silence = auto && (frame.mood?.silence ?? 0) > .5
    const authored = LOUDMOUTH_PATTERNS.find(p => p.value === parameters.get('pattern'))?.value ?? 'call-response'
    const manual = !reset && authored !== this.lastPattern
    const trigger = CINEMA2_AFTERHOURS_TRIGGER_IDS.find(v => v === parameters.get('trigger')) ?? 'bar4'
    const controls = this.policy.update({ saved: { patternChange: parameters.get('patternChange') === true, trigger }, mood: frame.mood, autoPerformance: auto && (active || paused) })
    this.basePattern = this.controller.update({ authoredPattern: authored, patternChange: controls.patternChange, trigger: controls.trigger, absoluteBeat: beat, reset, triggerEventId: active && !silence ? resolveCinema2AfterhoursTriggerEventIdentity(frame, controls.trigger, reset ? null : this.lastTime) : null }).activePattern
    if (active && !silence && this.lastBeat != null) this.phase += Math.max(0, Math.min(1, beat - this.lastBeat))
    const signal = (key: 'energy' | 'bass' | 'mid' | 'high' | 'vocal' | 'kick' | 'snare' | 'beat' | 'build' | 'drop' | 'phrase') => paused ? this.look[key] : active && !silence ? n(key, 0) : 0
    const build = signal('build'), drop = signal('drop'), buildHigh = build > .52
    const dropId = resolveCinema2AfterhoursTriggerEventIdentity(frame, 'drop', reset ? null : this.lastTime)
    if (manual || !auto) { this.dropAuthorized = false; this.buildAuthorized = false }
    else { if (dropId && dropId !== this.lastDrop) this.dropAuthorized = true; if (buildHigh && !this.lastBuild) this.buildAuthorized = true }
    if (drop <= .18) this.dropAuthorized = false
    if (!buildHigh) this.buildAuthorized = false
    const pattern = auto && this.dropAuthorized ? 'open-wide' : auto && this.buildAuthorized ? 'screen-fold' : this.basePattern
    this.look = { pattern, phase: this.phase, motion: n('motion', .65), intensity: n('intensity', .85, 0, 2), reactivity: n('reactivity', .75), size: n('size', 1, .7, 1.35), separation: n('separation', .15), rotation: n('rotation', .45, 0, 1.5), compression: n('compression', .1), piston: n('piston', .45), speaker: n('speaker', .7), aperture: n('aperture', .35), relay: n('relay', .65), radialLighting: n('radialLighting', .8, 0, 1.5), reactorLighting: n('reactorLighting', .7, 0, 1.5), blackoutDepth: n('blackoutDepth', .25), brightness: n('brightness', 1.1, 0, 2), roughness: n('roughness', .36, .12, .9), reflection: n('reflection', .85, 0, 1.5), spill: n('spill', .65, 0, 1.5), key: n('key', .7, 0, 2), detail: n('detail', 1), mode: str('mode', 'auto'), style: str('style', 'raster'), text: str('text', 'LOUDMOUTH'), textClockSec: cinema2TextClockSec(frame), animateText: cinema2TextTransitionsEnabled(frame), mediaScale: n('mediaScale', 1, .5, 1.5), mediaRotation: n('mediaRotation', 0, -180, 180), bearingLeds: false, colors: { background: rgba('background'), metal: rgba('metal'), titanium: rgba('titanium'), carbon: rgba('carbon'), core: rgba('core'), conduit: rgba('conduit'), rim: rgba('rim'), accent: rgba('accent') }, energy: signal('energy'), bass: signal('bass'), mid: signal('mid'), high: signal('high'), vocal: signal('vocal'), kick: signal('kick'), snare: signal('snare'), beat: signal('beat'), build, drop, phrase: signal('phrase') }
    const poolTrigger = CINEMA2_AFTERHOURS_TRIGGER_IDS.find(v => v === parameters.get('poolTrigger')) ?? 'bar4'
    this.poolFrame = { identity, reset, paused: !active, event: active && !silence ? resolveCinema2AfterhoursTriggerEventIdentity(frame, poolTrigger, reset ? null : this.lastTime) : null }
    this.identity = identity; this.lastTime = time; this.lastBeat = beat; this.lastPattern = authored; this.lastDrop = dropId; this.lastBuild = buildHigh
  }
  inspect() { return { ...this.policy.inspect(), activePattern: this.look.pattern, basePattern: this.basePattern, phase: this.phase, drop: this.look.drop } }
}
