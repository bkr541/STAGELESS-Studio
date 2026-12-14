import { describe, expect, it } from 'vitest'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { CINEMA2_FINAL_BOSS_PRESET_MANIFEST, finalBossParameterId } from '../presets/Cinema2FinalBossPreset'
import { finalBossHeroName, finalBossHeroNameLayout } from '../modules/finalBoss/FinalBossHeroName'

describe('FINAL BOSS hero name', () => {
  it('uses uppercase arcade copy, folds accents, and keeps one line while allowing an empty name', () => {
    expect(finalBossHeroName('  Café\nHero  ')).toBe('CAFE HERO')
    expect(finalBossHeroName('')).toBe('')
    expect(finalBossHeroName(undefined)).toBe('HERO')
    expect(finalBossHeroName('a'.repeat(256))).toHaveLength(256)
  })

  it('follows the moving hero and fits the complete input budget inside the artboard', () => {
    const body = { playerTravel: 0, lift: 0, bob: 0 }
    const name = finalBossHeroNameLayout('NEON', body, 1, 1)
    const moved = finalBossHeroNameLayout('NEON', { ...body, playerTravel: 50, lift: 40 }, 1, 1)
    expect(moved.x - name.x).toBeCloseTo(30)
    expect(moved.y - name.y).toBeCloseTo(-24)
    const long = finalBossHeroNameLayout('A'.repeat(256), body, 1.25, 2)
    expect(long.count).toBe(256)
    expect(long.width).toBeLessThanOrEqual(260)
    expect(long.x).toBeGreaterThanOrEqual(18)
    expect(long.x + long.width).toBeLessThanOrEqual(942)
    expect(finalBossHeroNameLayout('', body, 1, 1).count).toBe(0)
  })

  it('restores existing revision-5 settings with the default name and round-trips a custom name', () => {
    const compiled = compileCinema2NativePreset(CINEMA2_FINAL_BOSS_PRESET_MANIFEST)
    if (!compiled.ok) throw new Error('compile')
    const state = new Cinema2ParameterState(compiled.plan.parameters)
    state.setPersistentValue(finalBossParameterId('beamWidth'), 0.86)
    const old = JSON.parse(state.serialize())
    delete old.values[finalBossParameterId('heroName')]
    expect(state.restore(old).ok).toBe(true)
    expect(state.getValue(finalBossParameterId('heroName'))).toBe('HERO')
    expect(state.getValue(finalBossParameterId('beamWidth'))).toBe(0.86)
    state.setPersistentValue(finalBossParameterId('heroName'), 'Neon')
    const restored = new Cinema2ParameterState(compiled.plan.parameters)
    expect(restored.restore(state.serialize()).ok).toBe(true)
    expect(restored.getValue(finalBossParameterId('heroName'))).toBe('Neon')
  })
})
