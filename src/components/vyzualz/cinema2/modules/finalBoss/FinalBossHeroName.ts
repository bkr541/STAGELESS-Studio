import { FINAL_BOSS_ANCHORS } from './FinalBossCombat'
import { FINAL_BOSS_ART_UNITS_PER_LOGICAL, type FinalBossPose } from './FinalBossDomain'
import { ITALIC_SHEAR, finalBossTextCells } from './FinalBossTypography'

export const FINAL_BOSS_DEFAULT_HERO_NAME = 'HERO'
/** Matches the shared Source Text field's character budget. */
export const FINAL_BOSS_HERO_NAME_LIMIT = 256
export const FINAL_BOSS_HERO_NAME_MATRICES = FINAL_BOSS_HERO_NAME_LIMIT / 16

export function finalBossHeroName(value: unknown): string {
  const text = typeof value === 'string' ? value : FINAL_BOSS_DEFAULT_HERO_NAME
  return text.replace(/\s+/gu, ' ').trim().normalize('NFKD').replace(/\p{M}/gu, '').toUpperCase().slice(0, FINAL_BOSS_HERO_NAME_LIMIT)
}

export function finalBossHeroNameLayout(text: string, pose: Pick<FinalBossPose, 'playerTravel' | 'lift' | 'bob'>, scale: number, uiScale: number) {
  const cells = finalBossTextCells(text) + 7 * ITALIC_SHEAR
  const cell = Math.min(2.5 * uiScale, 260 / Math.max(cells, 1))
  const width = text.length ? cells * cell : 0
  const center = (FINAL_BOSS_ANCHORS.player.x + pose.playerTravel * scale) / FINAL_BOSS_ART_UNITS_PER_LOGICAL
  return {
    x: Math.max(18, Math.min(942 - width, center - width / 2)),
    y: (FINAL_BOSS_ANCHORS.player.y - (160 + pose.lift + pose.bob) * scale) / FINAL_BOSS_ART_UNITS_PER_LOGICAL - 7 * cell - 10,
    cell, width, count: text.length,
  }
}
