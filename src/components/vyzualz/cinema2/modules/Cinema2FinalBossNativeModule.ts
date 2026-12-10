import { FullscreenPass } from '../../react/shaders/runtime/FullscreenPass'
import type { Cinema2ModuleManifest } from '../contracts/Cinema2NativePresetManifest'
import type {
  Cinema2ModuleCreateContext,
  Cinema2ModuleDiagnostic,
  Cinema2ModuleInstance,
  Cinema2ModuleRenderExecutionContext,
  Cinema2ModuleTypeDefinition,
  Cinema2ModuleUpdateContext,
} from './Cinema2ModuleContracts'
import {
  CINEMA2_FINAL_BOSS_MODULE_TYPE_ID,
  FINAL_BOSS_PALETTE,
  readFinalBossColor,
  readFinalBossControls,
  type FinalBossColor,
  type FinalBossColorKey,
} from './finalBoss/FinalBossDomain'
import { FINAL_BOSS_MAX_CATCH_UP_SEC, type FinalBossLayout } from './finalBoss/FinalBossCombat'
import { FINAL_BOSS_NEUTRAL_POSE, type FinalBossControls, type FinalBossPose } from './finalBoss/FinalBossDomain'
import { FinalBossEncounter, type FinalBossCombatState, type FinalBossPhase } from './finalBoss/FinalBossEncounter'
import { FinalBossPreviewDriver } from './finalBoss/FinalBossPreview'
import { createFinalBossProgram, setFinalBossUniforms } from './finalBoss/FinalBossRenderer'

export { CINEMA2_FINAL_BOSS_MODULE_TYPE_ID }
export const CINEMA2_FINAL_BOSS_MODULE_VERSION = 1 as const

/** Every module parameter the preset binds. The module reads all of them; the two reserved permissions are recorded but never change the picture. */
export const FINAL_BOSS_MODULE_PARAMETERS = Object.freeze([
  'intensity', 'motion', 'previewCombat', 'previewMove', 'bpmSync', 'autoPerformance',
  'playerScale', 'bossScale', 'platformDetail', 'backgroundDetail', 'beamWidth', 'projectileAmount',
  'glow', 'impactStrength', 'screenShake', 'scanlines',
  'background', 'panel', 'player', 'boss', 'platform', 'impact',
] as const)

const PALETTE_KEYS = Object.keys(FINAL_BOSS_PALETTE) as readonly FinalBossColorKey[]
/** Largest translation of the arena for a full-strength impact, in art units; the control scales it down from there. */
const MAX_SHAKE_ART_UNITS = 9
/** How far ahead of the simulation the preview script hands out commands; they are queued, never executed early. */
const COMMAND_LOOKAHEAD_SEC = 0.05

/** Diagnostics for tests and the module inspector. It is read-only and never part of a render. */
export interface FinalBossModuleInspection {
  readonly previewActive: boolean
  readonly previewMove: string | null
  readonly simTime: number
  readonly epoch: number
  readonly phase: FinalBossPhase | null
  readonly bossHp: number | null
  readonly combo: number | null
  readonly armorStage: string | null
  readonly combat: FinalBossCombatState | null
  readonly stalls: number
}
export interface FinalBossModuleInstance extends Cinema2ModuleInstance { inspect(): FinalBossModuleInspection }

const layoutOf = (controls: FinalBossControls): FinalBossLayout => ({ playerScale: controls.playerScale, bossScale: controls.bossScale, motion: controls.motion })

function validate(module: Readonly<Cinema2ModuleManifest>): readonly Cinema2ModuleDiagnostic[] {
  const diagnostics: Cinema2ModuleDiagnostic[] = []
  for (const property of FINAL_BOSS_MODULE_PARAMETERS) {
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
    // The encounter starts at zero when Preview Combat turns on (or the move changes), so a preset switched to mid-session always begins at the
    // top of its script. It advances on the host frame timestamp, not on `elapsedTimeSec`: the runtime freezes that clock while no track is
    // playing, and the preview must move (and look identical) with no track, a paused track or a playing one. Nothing here reads audio.
    let lastTimestampMs: number | null = null
    let encounter: FinalBossEncounter | null = null
    let driver: FinalBossPreviewDriver | null = null
    let pose: FinalBossPose = FINAL_BOSS_NEUTRAL_POSE
    let stalls = 0

    const provider = Object.freeze({
      id: `${context.module.id}:final-boss`,
      moduleId: context.module.id,
      intent: 'fullscreen' as const,
      execute: ({ target, width, height }: Cinema2ModuleRenderExecutionContext) => {
        const program = context.resources.acquire('final-boss-program', 'WebGLProgram', gl => createFinalBossProgram(gl), value => value.dispose())
        const pass = context.resources.acquire('final-boss-pass', 'FullscreenPass', gl => new FullscreenPass(gl), value => value.dispose())
        const controls = readFinalBossControls(name => context.parameters.get(name))
        const colors = Object.fromEntries(PALETTE_KEYS.map(key => [key, readFinalBossColor(context.parameters.get(key), FINAL_BOSS_PALETTE[key])])) as Record<FinalBossColorKey, FinalBossColor>
        // A deterministic decaying offset: it follows the impact energy, never a random draw, and Motion = 0 holds the arena still.
        const energy = pose.impact * controls.screenShake * controls.motion * MAX_SHAKE_ART_UNITS
        const demoTimeSec = encounter?.simTime ?? 0
        setFinalBossUniforms(program, {
          width,
          height,
          timeSec: demoTimeSec,
          // The fans turn only while the preview plays and Motion allows it, so Preview Combat off is a truly static composition.
          ambientSec: controls.previewCombat ? demoTimeSec * controls.motion : 0,
          controls,
          pose,
          colors,
          shake: [Math.sin(demoTimeSec * 83) * energy, Math.cos(demoTimeSec * 67) * energy],
        })
        pass.run(program, target, width, height, [])
      },
    })

    return {
      lifecycle: {
        update: ({ frame, parameters }: Cinema2ModuleUpdateContext) => {
          const controls = readFinalBossControls(name => parameters.get(name))
          const delta = lastTimestampMs == null ? 0 : Math.max(0, (frame.timestampMs - lastTimestampMs) / 1000)
          lastTimestampMs = frame.timestampMs
          if (!controls.previewCombat) {
            // Off is the neutral, static composition: nothing is simulated and nothing is remembered.
            encounter = null
            driver = null
            pose = FINAL_BOSS_NEUTRAL_POSE
            return
          }
          if (!encounter || !driver || driver.move !== controls.previewMove) {
            encounter = new FinalBossEncounter()
            driver = new FinalBossPreviewDriver(controls.previewMove)
          }
          driver.volley = controls.projectileAmount
          // A stall is not replayed (the encounter clears its transients), so the script must not hand out commands for the skipped time.
          const stalled = delta > FINAL_BOSS_MAX_CATCH_UP_SEC
          if (stalled) stalls += 1
          const until = stalled ? encounter.simTime : encounter.simTime + delta + COMMAND_LOOKAHEAD_SEC
          pose = encounter.advance(delta, layoutOf(controls), driver.commandsUntil(until)).pose
        },
        dispose: () => {
          lastTimestampMs = null
          encounter = null
          driver = null
          pose = FINAL_BOSS_NEUTRAL_POSE
        },
      },
      render: { providers: Object.freeze([provider]) },
      inspect: (): FinalBossModuleInspection => ({
        previewActive: encounter != null,
        previewMove: driver?.move ?? null,
        simTime: encounter?.simTime ?? 0,
        epoch: encounter?.currentEpoch ?? 0,
        phase: encounter ? encounter.combatState().phase : null,
        bossHp: encounter ? encounter.combatState().bossHp : null,
        combo: encounter ? encounter.combatState().combo : null,
        armorStage: encounter ? encounter.combatState().armorStage : null,
        combat: encounter ? encounter.combatState() : null,
        stalls: stalls + (encounter?.diagnostics.stalls ?? 0),
      }),
    }
  },
})
