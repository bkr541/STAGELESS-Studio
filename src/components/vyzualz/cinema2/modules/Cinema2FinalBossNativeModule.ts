import { FullscreenPass } from '../../react/shaders/runtime/FullscreenPass'
import type { Cinema2ModuleManifest } from '../contracts/Cinema2NativePresetManifest'
import type {
  Cinema2ModuleCreateContext,
  Cinema2ModuleDiagnostic,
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
import { FINAL_BOSS_NEUTRAL_POSE, sampleFinalBossPreview, type FinalBossPose } from './finalBoss/FinalBossPreview'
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
const MAX_FRAME_STEP_SEC = 0.1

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
  create: (context: Cinema2ModuleCreateContext) => {
    // The demo clock starts at zero when this instance is created, so a preset switched to mid-session always begins at the top of the loop. It
    // advances on the host frame timestamp, not on `elapsedTimeSec`: the runtime freezes that clock while no track is playing, and the preview
    // must move (and look identical) with no track, a paused track or a playing one.
    let lastTimestampMs: number | null = null
    let demoTimeSec = 0
    let pose: FinalBossPose = FINAL_BOSS_NEUTRAL_POSE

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
          // Host frame time only: no timers, no audio. A stall (a hidden tab) advances the demo by at most a tenth of a second.
          const step = lastTimestampMs == null ? 0 : Math.min(MAX_FRAME_STEP_SEC, Math.max(0, (frame.timestampMs - lastTimestampMs) / 1000))
          lastTimestampMs = frame.timestampMs
          demoTimeSec += step
          pose = sampleFinalBossPreview(demoTimeSec, readFinalBossControls(name => parameters.get(name)))
        },
        dispose: () => {
          lastTimestampMs = null
          demoTimeSec = 0
          pose = FINAL_BOSS_NEUTRAL_POSE
        },
      },
      render: { providers: Object.freeze([provider]) },
    }
  },
})
