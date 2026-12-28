import { describe, expect, it } from 'vitest'
import { migrateReactStore, sanitizeRetiredLaserDmxState } from './reactStore'

describe('retired LaserDMX saved data', () => {
  const saved = {
    laserDmxSettings: { fixtures: [] },
    activeLaserDmxBeamMatrixPresetId: 'matrix-rising-crown',
    reactIntensity: 0.4,
    reactPresets: [
      { id: 'preset-laser-dmx-beam-matrix', engine: 'laserDmx' },
      { id: 'my-laser-look', engine: 'laserDmx' },
      { id: 'my-grid-look', engine: 'pixGrid' },
    ],
    performancePads: [
      { id: 'pad-1', presetId: 'my-laser-look', label: 'Mine' },
      { id: 'pad-2', presetId: null, destination: { engineId: 'laserDmx', presetId: 'x' }, label: 'Linked' },
      { id: 'pad-3', presetId: 'my-grid-look', label: 'Grid' },
    ],
    presetAutomationCuesByTrackId: {
      'track-1': [{ id: 'gone', presetId: 'preset-laser-dmx-beam-matrix' }, { id: 'kept', presetId: 'my-grid-look' }],
    },
  }

  it('drops LaserDMX settings, presets, pads and cues and keeps everything else', () => {
    const state = sanitizeRetiredLaserDmxState(saved)

    expect(Object.keys(state).filter(key => /laserDmx/i.test(key))).toEqual([])
    expect(state.reactIntensity).toBe(0.4)
    expect((state.reactPresets as { id: string }[]).map(preset => preset.id)).toEqual(['my-grid-look'])
    expect(state.performancePads).toEqual([
      expect.objectContaining({ id: 'pad-1', presetId: null, label: 'Empty' }),
      expect.objectContaining({ id: 'pad-2', destination: null, label: 'Empty' }),
      expect.objectContaining({ id: 'pad-3', presetId: 'my-grid-look', label: 'Grid' }),
    ])
    expect(state.presetAutomationCuesByTrackId).toEqual({ 'track-1': [expect.objectContaining({ id: 'kept' })] })
  })

  it('sends a saved LaserDMX selection to Cinema during migration', () => {
    const migrated = migrateReactStore({ activeReactEngineId: 'laserDmx', activeReactPresetId: 'preset-laser-dmx-beam-matrix' }, 86)

    expect(migrated.activeReactEngineId).not.toBe('laserDmx')
    expect(migrated.activeReactPresetId).not.toBe('preset-laser-dmx-beam-matrix')
  })
})
