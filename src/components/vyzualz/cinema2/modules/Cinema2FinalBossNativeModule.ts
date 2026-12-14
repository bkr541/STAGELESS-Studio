import { FullscreenPass } from '../../react/shaders/runtime/FullscreenPass'
import type { Cinema2ModuleManifest } from '../contracts/Cinema2NativePresetManifest'
import type { Cinema2DispatchedTargetAction } from '../parameters/Cinema2TargetRuntime'
import { Cinema2BeatClock } from './Cinema2BeatClock'
import type {
  Cinema2ModuleCreateContext,
  Cinema2ModuleDiagnostic,
  Cinema2ModuleInstance,
  Cinema2ModuleRenderExecutionContext,
  Cinema2ModuleTypeDefinition,
  Cinema2ModuleUpdateContext,
} from './Cinema2ModuleContracts'
import {
  FINAL_BOSS_CHANNELS,
  FINAL_BOSS_GRID_INTENTS,
  FINAL_BOSS_ZERO_SIGNALS,
  FinalBossIntentQueue,
  FinalBossMusicCoordinator,
  applyFinalBossLook,
  parseFinalBossIntent,
  readFinalBossSignals,
  type FinalBossIntentKind,
  type FinalBossLook,
  type FinalBossSignals,
} from './finalBoss/FinalBossAudio'
import { FinalBossPerformance, type FinalBossPatternState } from './finalBoss/FinalBossPerformance'
import { FinalBossBattleDirector, resolveFinalBossBuild } from './finalBoss/FinalBossBattleDirector'
import { finalBossHeroName } from './finalBoss/FinalBossHeroName'
import { FINAL_BOSS_NEUTRAL_STANCE, FINAL_BOSS_PATTERN_POLICIES } from './finalBoss/FinalBossPatterns'
import { FinalBossProgression, type FinalBossProgressionView } from './finalBoss/FinalBossProgression'
import { FINAL_BOSS_MAX_CATCH_UP_SEC, type FinalBossImpactEvent, type FinalBossLayout } from './finalBoss/FinalBossCombat'
import { FinalBossPresentation } from './finalBoss/FinalBossPresentation'
import { FINAL_BOSS_SAFETY_FACTORS } from './finalBoss/FinalBossEffects'
import type { FinalBossHudModel } from './finalBoss/FinalBossHud'
import {
  CINEMA2_FINAL_BOSS_MODULE_TYPE_ID,
  FINAL_BOSS_NEUTRAL_POSE,
  FINAL_BOSS_PALETTE,
  readFinalBossColor,
  finalBossClamp,
  readFinalBossControls,
  type FinalBossColor,
  type FinalBossColorKey,
  type FinalBossControls,
  type FinalBossPose,
} from './finalBoss/FinalBossDomain'
import { FinalBossEncounter, type FinalBossCombatState, type FinalBossCommand, type FinalBossPhase, type FinalBossSnapshot } from './finalBoss/FinalBossEncounter'
import { FinalBossPreviewDriver } from './finalBoss/FinalBossPreview'
import { createFinalBossProgram, setFinalBossUniforms } from './finalBoss/FinalBossRenderer'
import { FinalBossTransportGuard, type FinalBossTransportMode } from './finalBoss/FinalBossTransport'

export { CINEMA2_FINAL_BOSS_MODULE_TYPE_ID }
export const CINEMA2_FINAL_BOSS_MODULE_VERSION = 1 as const

/** Every module parameter the preset binds to an inspector control (or a hidden permission). Auto Performance, Pattern, Pattern Change and Trigger are read by the pattern authority. */
export const FINAL_BOSS_MODULE_PARAMETERS = Object.freeze([
  'heroName',
  'intensity', 'musicReactivity', 'motion', 'previewCombat', 'previewMove', 'bpmSync', 'autoPerformance', 'pattern', 'patternChange', 'trigger',
  'playerScale', 'bossScale', 'platformDetail', 'backgroundDetail', 'beamWidth', 'projectileAmount',
  'glow', 'impactStrength', 'screenShake', 'scanlines',
  'motionSafety', 'hudVisibility', 'hudDetail', 'impactTextVisibility', 'impactFlash', 'trailAmount',
  'background', 'panel', 'player', 'boss', 'platform', 'impact',
] as const)

/** The action the choreography's single trigger parameter is bound to. */
export const FINAL_BOSS_INTENT_ACTION = 'queueCombatIntent'

const PALETTE_KEYS = Object.keys(FINAL_BOSS_PALETTE) as readonly FinalBossColorKey[]
/** How far ahead of the simulation the development preview hands out commands; they are queued, never executed early. */
const COMMAND_LOOKAHEAD_SEC = 0.05
const LOG_CAPACITY = 64
const TRACE_CAPACITY = 128
/** Intents that arrive on one frame are planned in this order, so a drop coincident with a kick wins deterministically and a boundary finisher comes before a kick. */
const INTENT_ORDER: readonly FinalBossIntentKind[] = ['drop', 'phrase', 'bar', 'section', 'kick', 'snare', 'downbeat', 'transient', 'beat']
/** Music at rest: the energy channels stay below this for this long, and attacks become sparse. */
const REST_ENERGY = 0.08
const REST_AFTER_SEC = 1

export interface FinalBossIntentLogEntry {
  readonly simTime: number
  readonly eventId: string
  readonly kind: string
  readonly outcome: 'accepted' | 'cosmetic' | 'ignored'
  readonly reason: string
  readonly commands: readonly string[]
}

/** Diagnostics for tests, the capture log and the module inspector. It is read-only and never part of a render. */
export interface FinalBossModuleInspection {
  /** `preview` is the explicit development preview; `music` is a live source; `neutral` is the idle arena with no source. */
  readonly source: 'neutral' | 'music' | 'preview'
  readonly mode: FinalBossTransportMode
  readonly previewMove: string | null
  readonly simTime: number
  readonly epoch: number
  readonly resets: number
  readonly phase: FinalBossPhase | null
  readonly bossHp: number | null
  readonly combo: number | null
  readonly armorStage: string | null
  readonly combat: FinalBossCombatState | null
  readonly stalls: number
  readonly intents: { readonly received: number; readonly accepted: number; readonly cosmetic: number; readonly ignored: number; readonly duplicate: number; readonly stale: number; readonly invalid: number; readonly suppressed: number }
  readonly counts: { readonly bars: number; readonly phrases: number; readonly sections: number; readonly rateLimited: number }
  readonly log: readonly FinalBossIntentLogEntry[]
  readonly signals: FinalBossSignals
  readonly buildCharge: number
  /** Saved and effective pattern, trigger and override; null with no music source. */
  readonly pattern: Readonly<FinalBossPatternState> | null
  readonly progression: Readonly<FinalBossProgressionView> | null
  readonly damageFloor: number | null
  readonly rest: boolean
  readonly resetReason: string | null
  /** Why the encounter reset itself last, the transitions of pattern, stage, phase and finish gate, newest last (bounded). */
  readonly trace: readonly FinalBossTraceEntry[]
  /** The presentation as the output would draw it at 1920 x 1080: the HUD model, the impact words alive, the arena punch, the flash light and the budget counters. */
  readonly presentation: FinalBossPresentationInspection
}
export interface FinalBossPresentationInspection {
  readonly hud: FinalBossHudModel
  readonly words: readonly { readonly kind: string; readonly text: string; readonly impactSeq: number; readonly alpha: number; readonly x: number; readonly y: number }[]
  readonly arena: { readonly shiftX: number; readonly shiftY: number; readonly scale: number }
  readonly flash: number
  readonly accent: { readonly trace: number; readonly drift: number; readonly sweep: number }
  readonly budget: { readonly prominent: number; readonly merged: number; readonly limited: number }
  readonly impacts: number
}
export interface FinalBossTraceEntry {
  readonly simTime: number
  readonly epoch: number
  readonly why: string
  readonly authored: string
  readonly effective: string
  readonly override: string | null
  readonly savedTrigger: string
  readonly effectiveTrigger: string
  readonly savedPatternChange: boolean
  readonly effectivePatternChange: boolean
  readonly stage: string
  readonly floor: number
  readonly hp: number
  readonly phase: string
  readonly finishOpen: boolean
}
export interface FinalBossModuleInstance extends Cinema2ModuleInstance { inspect(): FinalBossModuleInspection }

const layoutOf = (controls: FinalBossControls): FinalBossLayout => ({ playerScale: controls.playerScale, bossScale: controls.bossScale, motion: controls.motion * FINAL_BOSS_SAFETY_FACTORS[controls.motionSafety].motion })

function validate(module: Readonly<Cinema2ModuleManifest>): readonly Cinema2ModuleDiagnostic[] {
  const diagnostics: Cinema2ModuleDiagnostic[] = []
  for (const property of [...FINAL_BOSS_MODULE_PARAMETERS, ...FINAL_BOSS_CHANNELS]) {
    if (module.parameters?.[property] === undefined) diagnostics.push(Object.freeze({
      code: 'CINEMA2_FINAL_BOSS_PARAMETER_MISSING',
      path: `$.parameters.${property}`,
      message: `FINAL BOSS native module requires the "${property}" parameter.`,
    }))
  }
  return Object.freeze(diagnostics)
}

export const cinema2FinalBossNativeModuleDefinition: Readonly<Cinema2ModuleTypeDefinition> = Object.freeze({
  typeId: CINEMA2_FINAL_BOSS_MODULE_TYPE_ID,
  version: CINEMA2_FINAL_BOSS_MODULE_VERSION,
  validate,
  create: (context: Cinema2ModuleCreateContext): FinalBossModuleInstance => {
    const guard = new FinalBossTransportGuard()
    const queue = new FinalBossIntentQueue()
    const coordinator = new FinalBossMusicCoordinator()
    const battle = new FinalBossBattleDirector()
    const performance = new FinalBossPerformance()
    const progression = new FinalBossProgression()
    const trace: FinalBossTraceEntry[] = []
    let patternState: FinalBossPatternState | null = null
    let progressionView: FinalBossProgressionView | null = null
    let restSec = 0
    let lastTrace = ''
    const beatClock = new Cinema2BeatClock()
    const log: FinalBossIntentLogEntry[] = []
    const tally = { received: 0, accepted: 0, cosmetic: 0, ignored: 0, duplicate: 0, stale: 0, invalid: 0, suppressed: 0 }

    /** The live-music encounter, or the explicit development preview, or neither (the neutral arena). They never run together. */
    let encounter: FinalBossEncounter | null = null
    let driver: FinalBossPreviewDriver | null = null
    let source: FinalBossModuleInspection['source'] = 'neutral'
    let mode: FinalBossTransportMode = 'inactive'
    let epoch = 0
    let lastTimestampMs: number | null = null
    let ambientSec = 0
    let pose: FinalBossPose = FINAL_BOSS_NEUTRAL_POSE
    let look: FinalBossLook | null = null
    let signals: FinalBossSignals = FINAL_BOSS_ZERO_SIGNALS
    let stalls = 0
    /** The 2D presentation (HUD, impact words, camera punch, flash budget, background accents): it reads the encounter and never writes it. */
    const presentation = new FinalBossPresentation()
    const impactLog: FinalBossImpactEvent[] = []
    let hudState = { simTime: 0, epoch: 0, bossHp: 100, armorStage: 'full' as FinalBossSnapshot['armorStage'], combo: 0, charge: 0, phase: 'ready' as string }
    let dropAtSim: number | null = null
    let dropSimNow = 0

    /** Takes what the presentation needs from the encounter after it advanced: its state and the confirmed impacts since the last frame. */
    const observe = (enc: FinalBossEncounter, snapshot: FinalBossSnapshot) => {
      hudState = { simTime: snapshot.simTime, epoch: snapshot.epoch, bossHp: snapshot.bossHp, armorStage: snapshot.armorStage, combo: snapshot.combo, charge: snapshot.charge, phase: snapshot.phase }
      for (const event of enc.drainImpacts()) { impactLog.push(event); if (impactLog.length > 16) impactLog.shift() }
    }
    const attach = (enc: FinalBossEncounter): FinalBossEncounter => { enc.setFlashGate(presentation.budget); return enc }

    const record = (entry: FinalBossIntentLogEntry) => { log.push(Object.freeze(entry)); if (log.length > LOG_CAPACITY) log.shift() }

    /** One presentation frame from the current encounter state. Idempotent per update: an impact is only ever noted once, so a preview and an output may both build it. */
    const buildPresentation = (authored: FinalBossControls, controls: FinalBossControls, colors: Readonly<Record<FinalBossColorKey, FinalBossColor>>, width: number, height: number) => presentation.frame({
      simTime: hudState.simTime, epoch: hudState.epoch, bossHp: hudState.bossHp, armorStage: hudState.armorStage, combo: hudState.combo, charge: hudState.charge, phase: hudState.phase,
      light: pose.light, impacts: impactLog, dropAgeSec: dropAtSim === null ? null : dropSimNow - dropAtSim, energy: Math.max(signals.energy, signals.directorIntensity), rest: restSec >= REST_AFTER_SEC,
      controls: {
        hudVisible: authored.hudVisible, hudDetail: authored.hudDetail, impactText: authored.impactText, impactFlash: authored.impactFlash,
        // The director's impact lifts the punch a little, as it lifted the shake before; Screen Shake zero still holds the arena still.
        screenShake: Math.min(1, controls.screenShake * (1 + (look?.shakeBoost ?? 0) * 0.35)), motion: controls.motion, motionSafety: authored.motionSafety,
        trailAmount: controls.trailAmount, backgroundDetail: controls.backgroundDetail,
      },
      colors, width, height,
    })
    const paletteOf = () => Object.fromEntries(PALETTE_KEYS.map(key => [key, readFinalBossColor(context.parameters.get(key), FINAL_BOSS_PALETTE[key])])) as Record<FinalBossColorKey, FinalBossColor>

    const provider = Object.freeze({
      id: `${context.module.id}:final-boss`,
      moduleId: context.module.id,
      intent: 'fullscreen' as const,
      execute: ({ target, width, height }: Cinema2ModuleRenderExecutionContext) => {
        const program = context.resources.acquire('final-boss-program', 'WebGLProgram', gl => createFinalBossProgram(gl), value => value.dispose())
        const pass = context.resources.acquire('final-boss-pass', 'FullscreenPass', gl => new FullscreenPass(gl), value => value.dispose())
        const authored = readFinalBossControls(name => context.parameters.get(name))
        const controls = look?.controls ?? authored
        const colors = paletteOf()
        const visualTimeSec = encounter?.simTime ?? 0
        const frame = buildPresentation(authored, controls, colors, width, height)
        setFinalBossUniforms(program, {
          heroName: finalBossHeroName(context.parameters.get('heroName')),
          width,
          height,
          timeSec: visualTimeSec,
          ambientSec,
          controls,
          pose,
          colors,
          buildCharge: look?.buildCharge ?? 0,
          presentation: frame,
        })
        pass.run(program, target, width, height, [])
      },
    })

    const dropEncounter = () => { presentation.reset(); impactLog.length = 0; hudState = { simTime: 0, epoch: 0, bossHp: 100, armorStage: 'full', combo: 0, charge: 0, phase: 'ready' }; dropAtSim = null; patternState = null; progressionView = null; restSec = 0; lastTrace = ''; encounter = null; driver = null; pose = FINAL_BOSS_NEUTRAL_POSE; look = null; signals = FINAL_BOSS_ZERO_SIGNALS; ambientSec = 0; source = 'neutral' }

    /** The explicit development preview (Phase 2 scripts): only with no music source and the hidden Preview Combat switch on. */
    const updatePreview = (frame: Cinema2ModuleUpdateContext['frame'], controls: FinalBossControls) => {
      const delta = lastTimestampMs == null ? 0 : Math.max(0, (frame.timestampMs - lastTimestampMs) / 1000)
      if (!encounter || !driver || source !== 'preview' || driver.move !== controls.previewMove) {
        encounter = attach(new FinalBossEncounter())
        driver = new FinalBossPreviewDriver(controls.previewMove)
        source = 'preview'
      }
      driver.volley = controls.projectileAmount
      // A stall is not replayed (the encounter clears its transients), so the script must not hand out commands for the skipped time.
      const stalled = delta > FINAL_BOSS_MAX_CATCH_UP_SEC
      if (stalled) stalls += 1
      const until = stalled ? encounter.simTime : encounter.simTime + delta + COMMAND_LOOKAHEAD_SEC
      const stepped = encounter.advance(delta, layoutOf(controls), driver.commandsUntil(until))
      pose = stepped.pose
      observe(encounter, stepped)
      ambientSec = encounter.simTime * controls.motion
      look = null
      signals = FINAL_BOSS_ZERO_SIGNALS
    }

    return {
      lifecycle: {
        update: ({ frame, parameters }: Cinema2ModuleUpdateContext) => {
          const controls = readFinalBossControls(name => parameters.get(name))
          // The flash budget is read by the strikes of this very update, so its gain is set here and not only when a frame is drawn.
          presentation.budget.gain = controls.impactFlash * FINAL_BOSS_SAFETY_FACTORS[controls.motionSafety].flash
          const view = guard.observe(frame)
          mode = view.mode
          const previewEligible = controls.previewCombat && view.mode === 'inactive' && (frame.transport?.trackId ?? null) === null && frame.audio == null

          if (view.reset) {
            epoch += 1
            queue.clear()
            coordinator.reset()
            battle.reset()
            performance.reset()
            progression.reset()
            beatClock.reset()
            ambientSec = 0
            if (source === 'music' || view.mode !== 'inactive') {
              record({ simTime: encounter?.simTime ?? 0, eventId: '', kind: 'reset', outcome: 'accepted', reason: view.reason ?? 'reset', commands: [] })
            }
            dropEncounter()
          }

          if (view.mode === 'inactive') {
            queue.clear()
            if (previewEligible) updatePreview(frame, controls)
            else if (source !== 'neutral') dropEncounter()
            lastTimestampMs = frame.timestampMs
            return
          }

          // A live source always wins over the development preview.
          if (source !== 'music') { dropEncounter(); encounter = attach(new FinalBossEncounter()); source = 'music' }
          const live = encounter!
          const layout = layoutOf(controls)
          const gridAllowed = parameters.get('bpmSync') !== false && frame.transport?.bpmSync !== false
          const accepting = view.mode === 'live' && controls.musicReactivity > 0
          signals = readFinalBossSignals(name => parameters.get(name), controls.musicReactivity, view.mode === 'live')
          const build = controls.musicReactivity <= 0 ? 0 : view.mode === 'paused' ? look?.buildCharge ?? 0 : resolveFinalBossBuild(frame, signals, controls.musicReactivity, view.mode === 'live')
          look = { ...applyFinalBossLook(controls, signals), buildCharge: build }
          if (view.resumed) battle.reset()
          battle.updateBuild(frame, accepting)

          // Beat-locked background motion (the fans): the shared beat clock follows the grid while BPM Sync is on, otherwise it free-runs.
          const running = view.mode !== 'paused'
          const timing = { ...frame, deltaTimeSec: running ? frame.deltaTimeSec : 0, transport: { ...frame.transport!, animationActive: running } }
          const beatState = beatClock.update(timing, gridAllowed)
          ambientSec = (beatState.beats / 2) * controls.motion

          // The pattern authority: saved Pattern / Pattern Change / Trigger -> base -> Auto Performance's temporary override. It runs through a pause
          // and through silence too (a manual edit shows at once; the selection is held), and never writes the saved values.
          const channel = (name: string) => { const value = parameters.get(name); return typeof value === 'number' && Number.isFinite(value) ? finalBossClamp(value, 0, 1) : 0 }
          patternState = performance.update({
            frame, parameters, beat: beatState.beats, live: view.mode === 'live', paused: view.mode === 'paused', silent: view.mode === 'silent', reset: view.reset,
            buildCharge: Math.max(channel('build'), channel('directorBuild')), deltaSec: frame.deltaTimeSec, reactivity: controls.musicReactivity, identity: view.identity,
          })
          const stance = FINAL_BOSS_PATTERN_POLICIES[patternState.effective].stance
          live.setStance(stance, patternState.immediate)
          coordinator.setPattern(patternState.effective)

          if (view.mode === 'paused') {
            // Pause holds the pose, HP and effect clocks; rendering stays live, and nothing that arrives now is ever replayed.
            queue.discard()
            const held = live.snapshot(layout)
            pose = held.pose
            observe(live, held)
            progressionView = progression.view()
            lastTimestampMs = frame.timestampMs
            return
          }

          progression.tick({ deltaSec: frame.deltaTimeSec, live: view.mode === 'live', beatPosition: beatState.beats, locked: beatState.locked })
          restSec = view.mode === 'live' && Math.max(channel('energy'), channel('directorIntensity')) < REST_ENERGY ? restSec + Math.min(0.1, frame.deltaTimeSec) : 0
          const rest = restSec >= REST_AFTER_SEC

          const intents = [...queue.drain(epoch)].sort((a, b) => INTENT_ORDER.indexOf(a.kind) - INTENT_ORDER.indexOf(b.kind))
          const commands: FinalBossCommand[] = []
          const combat = live.combatState()
          let scored = battle.plan({ view: { ...combat, simTime: live.simTime, epoch: live.currentEpoch }, beat: beatState.beats, live: accepting && !view.reset && !view.resumed, rest, build, pattern: patternState.effective, projectileAmount: controls.projectileAmount, finishOpen: progression.view().finishOpen })
          let attackReserved = scored !== null || combat.phase !== 'ready'
          for (const intent of intents) {
            tally.received += 1
            const entry = { simTime: live.simTime, eventId: intent.eventId, kind: intent.kind }
            if (guard.isSuppressed(intent.eventId)) { tally.suppressed += 1; record({ ...entry, outcome: 'ignored', reason: 'already present at start or resume', commands: [] }); continue }
            if (!accepting) { tally.ignored += 1; record({ ...entry, outcome: 'ignored', reason: controls.musicReactivity > 0 ? 'silence' : 'Music Reactivity is zero', commands: [] }); continue }
            if (FINAL_BOSS_GRID_INTENTS.has(intent.kind) && !gridAllowed) { tally.ignored += 1; record({ ...entry, outcome: 'ignored', reason: 'BPM Sync is off: grid events are not used', commands: [] }); continue }
            // Evidence for the finish gate first, so a gate that opens on this very event can finish on it.
            progression.note(intent.kind)
            if (intent.kind === 'drop') dropAtSim = live.simTime
            const state = live.combatState()
            const plan = coordinator.plan(intent.kind, { simTime: live.simTime, epoch: live.currentEpoch, bossHp: state.bossHp, phase: state.phase, activeAttack: state.activeAttack }, signals.energy, controls, { pattern: patternState.effective, finishOpen: progression.view().finishOpen, rest })
            const finish = combat.phase === 'ready' && plan.commands.some(command => command.kind === 'finisher')
            if (combat.phase === 'ready' && scored && (finish || intent.kind === 'drop')) { scored = null; attackReserved = false }
            const selected = plan.commands.filter(command => command.kind === 'charge' || !attackReserved || (finish && command.kind === 'finisher'))
            if (selected.some(command => command.kind !== 'charge')) attackReserved = true
            if (selected.some(command => command.kind === 'finisher')) progression.consumeFinish()
            for (const cosmetic of plan.cosmetics) live.cosmetic(cosmetic.kind, cosmetic.strength, layout)
            commands.push(...selected)
            for (const command of selected) if (command.kind !== 'charge') battle.note(command, beatState.beats)
            if (plan.outcome === 'accepted') tally.accepted += 1; else if (plan.outcome === 'cosmetic') tally.cosmetic += 1; else tally.ignored += 1
            // Outcome counts musical intent admission; the command list records what can actually enter this exchange.
            record({ ...entry, outcome: plan.outcome, reason: plan.commands.length > selected.length ? 'exchange in progress or reserved battle turn' : plan.reason, commands: selected.map(command => `${command.kind}#${command.id}`) })
          }
          if (scored) {
            commands.push(scored)
            if (scored.kind === 'finisher') progression.consumeFinish()
            record({ simTime: live.simTime, eventId: scored.id, kind: 'battle-score', outcome: 'accepted', reason: scored.kind === 'finisher' ? 'finisher after a musical finish gate opened' : `musical exchange: ${scored.kind}`, commands: [`${scored.kind}#${scored.id}`] })
          }
          progressionView = progression.view()
          const reset = coordinator.tick({ simTime: live.simTime, epoch: live.currentEpoch, bossHp: live.combatState().bossHp, phase: live.combatState().phase, activeAttack: null }, progressionView)
          if (reset) {
            battle.reset()
            commands.push(reset)
            record({ simTime: live.simTime, eventId: '', kind: 'reset', outcome: 'accepted', reason: coordinator.resetReason ?? 'reset', commands: [] })
            // A new fight starts its own budget and its own sequence at the reset.
            progression.reset()
            progressionView = progression.view()
          }
          live.setDamageFloor(progressionView.floor)
          // The encounter only moves while the host animates (playing, including through silence), by the runtime's own capped frame delta.
          const advanced = live.advance(frame.deltaTimeSec, layout, commands)
          pose = advanced.pose
          observe(live, advanced)
          dropSimNow = live.simTime
          const after = live.combatState()
          // The trace: one line whenever the pattern, the override, the stage, the phase or the finish gate changes.
          const key = JSON.stringify([patternState.authored, patternState.effective, patternState.override, patternState.effectiveTrigger, patternState.effectivePatternChange, progressionView.stage, after.phase === 'defeated' || after.phase === 'resetting' ? after.phase : 'fighting', progressionView.finishOpen])
          if (key !== lastTrace) {
            lastTrace = key
            trace.push(Object.freeze({
              simTime: live.simTime, epoch, why: patternState.advanced ? 'trigger advanced the pattern' : reset ? (coordinator.resetReason ?? 'reset') : 'state change',
              authored: patternState.authored, effective: patternState.effective, override: patternState.override, savedTrigger: patternState.savedTrigger, effectiveTrigger: patternState.effectiveTrigger,
              savedPatternChange: patternState.savedPatternChange, effectivePatternChange: patternState.effectivePatternChange,
              stage: progressionView.stage, floor: progressionView.floor, hp: after.bossHp, phase: after.phase, finishOpen: progressionView.finishOpen,
            }))
            if (trace.length > TRACE_CAPACITY) trace.shift()
          }
          lastTimestampMs = frame.timestampMs
        },
        dispose: () => {
          guard.forget()
          queue.clear()
          coordinator.reset()
          battle.reset()
          performance.reset()
          progression.reset()
          trace.length = 0
          beatClock.reset()
          log.length = 0
          dropEncounter()
          lastTimestampMs = null
        },
      },
      render: { providers: Object.freeze([provider]) },
      handleAction: (action: string, event: Readonly<Cinema2DispatchedTargetAction>) => {
        if (action !== FINAL_BOSS_INTENT_ACTION) return
        const kind: FinalBossIntentKind | null = parseFinalBossIntent(event.payload)
        if (!kind) { tally.invalid += 1; return }
        if (queue.push(event.eventId, kind, epoch) === 'duplicate') tally.duplicate += 1
      },
      inspect: (): FinalBossModuleInspection => {
        const combat = encounter ? encounter.combatState() : null
        return {
          source,
          mode,
          previewMove: driver?.move ?? null,
          simTime: encounter?.simTime ?? 0,
          epoch,
          resets: guard.resets,
          phase: combat?.phase ?? null,
          bossHp: combat?.bossHp ?? null,
          combo: combat?.combo ?? null,
          armorStage: combat?.armorStage ?? null,
          combat,
          stalls: stalls + (encounter?.diagnostics.stalls ?? 0),
          intents: { ...tally, stale: tally.stale + queue.droppedStale },
          counts: { ...coordinator.counts },
          log: [...log],
          signals,
          buildCharge: look?.buildCharge ?? 0,
          pattern: patternState,
          progression: progressionView,
          damageFloor: encounter?.currentDamageFloor ?? null,
          rest: restSec >= REST_AFTER_SEC,
          resetReason: coordinator.resetReason,
          trace: [...trace],
          presentation: (() => {
            const authored = readFinalBossControls(name => context.parameters.get(name))
            const view = buildPresentation(authored, look?.controls ?? authored, paletteOf(), 1920, 1080)
            return {
              hud: view.hud,
              words: view.labels.map(label => ({ kind: label.kind, text: label.text, impactSeq: label.impactSeq, alpha: label.alpha, x: label.x, y: label.y })),
              arena: view.arena, flash: view.flash.amount, accent: view.accent,
              budget: { prominent: presentation.budget.prominent, merged: presentation.budget.merged, limited: presentation.budget.limited },
              impacts: impactLog.length,
            }
          })(),
        }
      },
    }
  },
})
