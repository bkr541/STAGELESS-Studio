import { FINAL_BOSS_ARMOR_INDEX, FINAL_BOSS_COMBO_TIMEOUT_SEC, FINAL_BOSS_MAX_HP, type FinalBossArmorStage } from './FinalBossCombat'
import type { FinalBossColor, FinalBossColorKey } from './FinalBossDomain'

/**
 * FINAL BOSS HUD (Phase 5): pure layout and formatting. Every number on the HUD comes from the authoritative encounter state: the health bar is
 * `bossHp / 100`, the combo is the encounter's own combo, the stage is the armor stage and the charge is the cannon charge. There is no score, no
 * BPM readout and no synthetic health. The HUD is laid out in static screen coordinates (the 960 x 540 artboard) and never moves with the arena's
 * shake or punch. Nothing here reads audio, the transport or the wall clock.
 */

export const FINAL_BOSS_HUD_LAYOUT = Object.freeze({
  title: Object.freeze({ x: 462, y: 45, cell: 3, text: 'FINAL BOSS' }),
  /** The small identifier after the title. */
  tag: Object.freeze({ x: 653, y: 52, cell: 2, text: 'BOSS 01' }),
  health: Object.freeze({ x0: 462, x1: 930, y: 90, height: 16, segments: 24, gap: 2 }),
  combo: Object.freeze({ right: 400, y: 45, cell: 4.4, maxDigits: 3 }),
  /** The expanded detail row: three stage pips and the segmented cannon charge. */
  detail: Object.freeze({ y: 116, pip: 10, pipGap: 6, chargeX0: 532, chargeX1: 720, chargeHeight: 8, chargeSegments: 10, chargeGap: 2 }),
  /** The dark plate behind the HUD text and meters that keeps them readable on any arena color. */
  plate: Object.freeze({ x0: 450, y0: 32, x1: 948, y1: 130, expandedY1: 140, comboWidth: 150, comboHeight: 56 }),
})

export const FINAL_BOSS_HUD_DELAY = Object.freeze({ holdSec: 0.12, shrinkSec: 0.13 })
export type FinalBossHudDetail = 'simple' | 'expanded'

/** Clamps to [min, max]; a value that is not a finite number becomes `min`, so a bad input never reaches the renderer as NaN. */
const clamp = (value: number, min: number, max: number) => (Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : min)
const smooth = (t: number) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u) }

/** Segments of the health bar that are lit for an HP value: empty only at an actual 0, and never empty while any HP remains. */
export function finalBossHealthSegments(hp: number, segments = FINAL_BOSS_HUD_LAYOUT.health.segments): number {
  if (!Number.isFinite(hp) || hp <= 0) return 0
  return clamp(Math.ceil((clamp(hp, 0, FINAL_BOSS_MAX_HP) / FINAL_BOSS_MAX_HP) * segments - 1e-9), 1, segments)
}

/** The combo text; `x` is the multiplication sign of the font. Capped at three digits like the encounter's own counter. */
export const formatFinalBossCombo = (combo: number): string => `×${Math.min(999, Math.max(0, Math.floor(combo)))}`

/**
 * The delayed-damage overlay: when HP falls, the old value stays for 120 ms and then shrinks onto the new one over 130 ms, so the whole trail is
 * done within 250 ms. HP that rises (a reset) snaps. It runs on simulation time, so a pause holds it.
 */
export class FinalBossHudTrail {
  private target = 1
  private from = 1
  private holdUntil = 0
  private lastTime = 0
  private shown = 1

  reset(fraction = 1): void { this.target = fraction; this.from = fraction; this.shown = fraction; this.holdUntil = 0; this.lastTime = 0 }

  update(simTime: number, fraction: number): number {
    const next = clamp(fraction, 0, 1)
    if (simTime < this.lastTime || next > this.target + 1e-9) { this.reset(next); this.lastTime = simTime; return this.shown }
    this.lastTime = simTime
    if (next < this.target - 1e-9) {
      this.from = Math.max(this.shown, next)
      this.holdUntil = simTime + FINAL_BOSS_HUD_DELAY.holdSec
      this.target = next
    }
    const t = (simTime - this.holdUntil) / FINAL_BOSS_HUD_DELAY.shrinkSec
    this.shown = simTime < this.holdUntil ? this.from : this.from + (this.target - this.from) * smooth(t)
    if (t >= 1) this.shown = this.target
    return this.shown
  }
}

/** The combo as the HUD shows it: the encounter's own count, a short pop on each confirmed impact, and a fade that ends at the encounter's own timeout. */
export class FinalBossHudCombo {
  private count = 0
  private lastRiseAt = -1e9

  reset(): void { this.count = 0; this.lastRiseAt = -1e9 }

  update(simTime: number, combo: number): { readonly count: number; readonly alpha: number; readonly pop: number } {
    const next = Math.max(0, Math.floor(combo))
    if (next > this.count) this.lastRiseAt = simTime
    if (next < this.count && next === 0) this.lastRiseAt = -1e9
    this.count = next
    if (next < 2) return { count: next, alpha: 0, pop: 0 }
    const remaining = FINAL_BOSS_COMBO_TIMEOUT_SEC - (simTime - this.lastRiseAt)
    const alpha = clamp(remaining / 0.5, 0, 1)
    const pop = 1 - smooth((simTime - this.lastRiseAt) / 0.18)
    return { count: next, alpha, pop }
  }
}

export interface FinalBossHudInput {
  readonly visible: boolean
  readonly detail: FinalBossHudDetail
  readonly bossHp: number
  readonly delayedFraction: number
  readonly armorStage: FinalBossArmorStage
  readonly combo: { readonly count: number; readonly alpha: number; readonly pop: number }
  readonly charge: number
  readonly defeated: boolean
}

export interface FinalBossHudModel {
  readonly visible: boolean
  readonly expanded: boolean
  readonly hp: number
  readonly fraction: number
  readonly litSegments: number
  readonly delayedFraction: number
  readonly delayedSegments: number
  readonly stage: 0 | 1 | 2
  readonly chargeSegments: number
  readonly comboText: string
  readonly comboAlpha: number
  readonly comboPop: number
  readonly critical: boolean
  readonly defeated: boolean
}

export function buildFinalBossHud(input: FinalBossHudInput): FinalBossHudModel {
  const hp = clamp(Number.isFinite(input.bossHp) ? input.bossHp : FINAL_BOSS_MAX_HP, 0, FINAL_BOSS_MAX_HP)
  const segments = FINAL_BOSS_HUD_LAYOUT.health.segments
  const delayed = clamp(Math.max(input.delayedFraction, hp / FINAL_BOSS_MAX_HP), 0, 1)
  const chargeSegments = Math.round(clamp(input.charge, 0, 1) * FINAL_BOSS_HUD_LAYOUT.detail.chargeSegments)
  const showCombo = input.combo.count >= 2 && input.combo.alpha > 0
  return Object.freeze({
    visible: input.visible,
    expanded: input.detail === 'expanded',
    hp,
    fraction: hp / FINAL_BOSS_MAX_HP,
    litSegments: finalBossHealthSegments(hp),
    delayedFraction: delayed,
    delayedSegments: delayed <= 0 ? 0 : clamp(Math.ceil(delayed * segments - 1e-9), 0, segments),
    stage: FINAL_BOSS_ARMOR_INDEX[input.armorStage],
    chargeSegments,
    comboText: showCombo ? formatFinalBossCombo(input.combo.count) : '',
    comboAlpha: showCombo ? input.combo.alpha : 0,
    comboPop: showCombo ? input.combo.pop : 0,
    critical: input.armorStage === 'critical' && hp > 0,
    defeated: input.defeated,
  })
}

// ── Contrast ──────────────────────────────────────────────────────────────────────────────────────

type Rgb = readonly [number, number, number]
const srgbToLinear = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
export const finalBossLuminance = (color: Rgb): number => 0.2126 * srgbToLinear(color[0]) + 0.7152 * srgbToLinear(color[1]) + 0.0722 * srgbToLinear(color[2])
export function finalBossContrastRatio(a: Rgb, b: Rgb): number {
  const la = finalBossLuminance(a), lb = finalBossLuminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const WHITE: Rgb = [1, 1, 1]

/** Lightens a role color toward white until it reaches `min` contrast against the HUD plate; the hue is kept as long as it can. */
export function finalBossEnsureContrast(color: Rgb, against: Rgb, min: number): Rgb {
  let result: Rgb = [color[0], color[1], color[2]]
  for (let step = 0; step <= 10 && finalBossContrastRatio(result, against) < min; step += 1) result = mix(color, WHITE, step / 10)
  return result
}

export interface FinalBossHudColors {
  /** The dark plate behind the HUD: derived from the Background role, always dark. */
  readonly plate: Rgb
  readonly text: Rgb
  readonly shadow: Rgb
  readonly fill: Rgb
  readonly delayed: Rgb
  readonly charge: Rgb
  readonly combo: Rgb
  readonly hit: Rgb
  readonly shield: Rgb
  readonly critical: Rgb
  readonly comboWord: Rgb
  readonly ko: Rgb
}

/**
 * The HUD and lettering colors, derived from the six palette roles so that each stays a separate role (health from Boss, charge and CLANG from
 * Player, hit and combo from Impact) while text and meters keep a readable contrast on the dark plate whatever the palette is.
 */
export function deriveFinalBossHudColors(colors: Readonly<Record<FinalBossColorKey, FinalBossColor>>): FinalBossHudColors {
  const rgb = (key: FinalBossColorKey): Rgb => [colors[key][0], colors[key][1], colors[key][2]]
  const bg = rgb('background')
  const plate = mix(bg, [0, 0, 0], 0.82)
  const lift = (color: Rgb, min: number) => finalBossEnsureContrast(color, plate, min)
  const text = lift(mix(rgb('player'), WHITE, 0.82), 7)
  return Object.freeze({
    plate,
    text,
    shadow: mix(plate, [0, 0, 0], 0.5),
    fill: lift(rgb('boss'), 3.2),
    delayed: lift(mix(rgb('impact'), WHITE, 0.25), 3.2),
    charge: lift(rgb('player'), 3.2),
    combo: lift(mix(rgb('impact'), WHITE, 0.2), 4.5),
    hit: lift(rgb('impact'), 4.5),
    shield: lift(rgb('player'), 4.5),
    critical: lift(mix(rgb('impact'), WHITE, 0.55), 7),
    comboWord: lift(mix(rgb('impact'), WHITE, 0.35), 5),
    ko: lift(mix(rgb('boss'), WHITE, 0.45), 6),
  })
}

/**
 * Boost for HUD and lettering so a font cell stays at least 2 device pixels in a small or narrow output (never below 1, never above 2).
 * `width` and `height` are the output's size in pixels.
 */
export function finalBossUiScale(width: number, height: number): number {
  const artboardScale = Math.min(Math.max(1, width) / 960, Math.max(1, height) / 540)
  return clamp(2.2 / (FINAL_BOSS_HUD_LAYOUT.title.cell * artboardScale), 1, 2)
}
