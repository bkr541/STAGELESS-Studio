import type { FinalBossArmorStage, FinalBossImpactEvent } from './FinalBossCombat'
import type { FinalBossColor, FinalBossColorKey } from './FinalBossDomain'
import {
  FINAL_BOSS_SAFETY_FACTORS,
  FinalBossCameraPunch,
  FinalBossFlashBudget,
  finalBossBackgroundAccent,
  type FinalBossAccent,
  type FinalBossMotionSafety,
} from './FinalBossEffects'
import {
  FinalBossHudCombo,
  FinalBossHudTrail,
  buildFinalBossHud,
  deriveFinalBossHudColors,
  finalBossUiScale,
  type FinalBossHudColors,
  type FinalBossHudDetail,
  type FinalBossHudModel,
} from './FinalBossHud'
import { FinalBossLabelTracker, type FinalBossLabelFrame } from './FinalBossTypography'

/**
 * Composes the 2D arcade presentation of one frame (Phase 5): the HUD model, the impact words, the camera punch, the flash light and the
 * background accents. It reads the encounter's authoritative state and its confirmed impacts and nothing else; it cannot change a number the
 * encounter owns. All clocks are the encounter's simulation seconds, so a paused battle holds every word, trail and punch.
 */

export interface FinalBossPresentationControls {
  readonly hudVisible: boolean
  readonly hudDetail: FinalBossHudDetail
  readonly impactText: boolean
  /** 0..1 Impact Flash. Zero turns the localized flashes off; the beam, the armor and the shake still play. */
  readonly impactFlash: number
  readonly screenShake: number
  /** Motion control (0..1). */
  readonly motion: number
  readonly motionSafety: FinalBossMotionSafety
  readonly trailAmount: number
  readonly backgroundDetail: number
}

export interface FinalBossPresentationInput {
  readonly simTime: number
  readonly epoch: number
  readonly bossHp: number
  readonly armorStage: FinalBossArmorStage
  readonly combo: number
  readonly charge: number
  readonly phase: string
  /** The decayed strike light of the pose (after the budget and Impact Flash). */
  readonly light: number
  readonly impacts: readonly FinalBossImpactEvent[]
  readonly dropAgeSec: number | null
  readonly energy: number
  readonly rest: boolean
  readonly controls: FinalBossPresentationControls
  readonly colors: Readonly<Record<FinalBossColorKey, FinalBossColor>>
  readonly width: number
  readonly height: number
}

export interface FinalBossPresentationFrame {
  readonly arena: { readonly shiftX: number; readonly shiftY: number; readonly scale: number }
  /** A localized, low-opacity highlight at the last impact; `amount` 0 draws nothing. Capped far below a full-frame flash. */
  readonly flash: { readonly x: number; readonly y: number; readonly amount: number }
  readonly trail: number
  readonly accent: FinalBossAccent
  readonly hud: FinalBossHudModel
  readonly hudColors: FinalBossHudColors
  readonly uiScale: number
  readonly labels: readonly FinalBossLabelFrame[]
}

/** The most the localized highlight may cover its spot: a glint, never a wash. */
export const FINAL_BOSS_FLASH_MAX_ALPHA = 0.32

export class FinalBossPresentation {
  /** Handed to the encounter as its flash gate. */
  readonly budget = new FinalBossFlashBudget()
  private readonly labels = new FinalBossLabelTracker()
  private readonly trail = new FinalBossHudTrail()
  private readonly combo = new FinalBossHudCombo()
  private readonly camera = new FinalBossCameraPunch()
  private epoch = -1
  private lastImpactSeq = 0
  private lastImpact: { x: number; y: number } = { x: 1167, y: 440 }

  reset(): void {
    this.labels.reset()
    this.trail.reset()
    this.combo.reset()
    this.camera.reset()
    this.budget.reset()
    this.epoch = -1
    this.lastImpactSeq = 0
  }

  get labelStats(): { readonly shown: number; readonly suppressed: number; readonly koActive: boolean } {
    return { shown: this.labels.shown, suppressed: this.labels.suppressed, koActive: this.labels.koActive }
  }

  frame(input: FinalBossPresentationInput): FinalBossPresentationFrame {
    const { controls } = input
    const safety = FINAL_BOSS_SAFETY_FACTORS[controls.motionSafety]
    const motion = controls.motion * safety.motion
    this.budget.gain = controls.impactFlash * safety.flash

    // A reset (a new epoch, or HP back above zero while a K.O. stands) restores the HUD and clears every word at once.
    if (input.epoch !== this.epoch) {
      this.epoch = input.epoch
      this.labels.clear()
      this.trail.reset(input.bossHp / 100)
      this.combo.reset()
      this.camera.reset()
    }
    if (this.labels.koActive && input.bossHp > 0) this.labels.clear()

    this.labels.uiScale = finalBossUiScale(input.width, input.height)
    for (const event of input.impacts) {
      // The frame may be built more than once per update (preview and output): an impact is only ever noted once.
      if (event.seq <= this.lastImpactSeq) continue
      this.lastImpactSeq = event.seq
      this.lastImpact = { x: event.x, y: event.y }
      this.camera.note(event, event.simTime)
    }
    this.labels.ingest(input.impacts, input.simTime, controls.impactText)
    if (!controls.impactText) this.labels.clear()

    const comboView = this.combo.update(input.simTime, input.combo)
    const hud = buildFinalBossHud({
      visible: controls.hudVisible,
      detail: controls.hudDetail,
      bossHp: input.bossHp,
      delayedFraction: this.trail.update(input.simTime, input.bossHp / 100),
      armorStage: input.armorStage,
      combo: comboView,
      charge: input.charge,
      defeated: input.phase === 'defeated' || input.phase === 'resetting',
    })
    const punch = this.camera.sample(input.simTime, controls.screenShake, motion)
    return Object.freeze({
      arena: { shiftX: punch.x, shiftY: punch.y, scale: punch.scale },
      flash: { x: this.lastImpact.x, y: this.lastImpact.y, amount: Math.min(FINAL_BOSS_FLASH_MAX_ALPHA, Math.max(0, input.light) * FINAL_BOSS_FLASH_MAX_ALPHA) },
      trail: controls.trailAmount,
      accent: finalBossBackgroundAccent({ energy: input.energy, rest: input.rest, dropAgeSec: input.dropAgeSec, simTime: input.simTime, motion, backgroundDetail: controls.backgroundDetail }),
      hud,
      hudColors: deriveFinalBossHudColors(input.colors),
      uiScale: finalBossUiScale(input.width, input.height),
      labels: this.labels.frames(input.simTime, motion),
    })
  }
}
