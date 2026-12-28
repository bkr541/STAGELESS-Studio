import { beforeEach, describe, expect, it } from 'vitest'
import { useReactStore } from '../../../../stores/reactStore'
import { DEFAULT_PERFORMANCE_PADS, DEFAULT_REACT_PRESETS } from '../ReactTypes'
import type { ReactPreset, ReactPresetAutomationCue, ReactTrackSection } from '../ReactTypes'

const manualSection = {
  id: 'manual-1',
  source: 'manual',
  label: 'Custom Drop',
  type: 'drop',
  startSec: 10,
  endSec: 20,
  intensity: 1,
  confidence: 1,
} as unknown as ReactTrackSection

const automationCue = {
  id: 'automation-1',
  timeSec: 10,
  presetId: DEFAULT_REACT_PRESETS[0].id,
} as ReactPresetAutomationCue

function seedAuthoredState() {
  const customPreset: ReactPreset = {
    ...DEFAULT_REACT_PRESETS[0],
    id: 'custom-preset',
    name: 'Custom Preset',
  }
  useReactStore.setState({
    activeReactPresetId: customPreset.id,
    activeReactEngineId: 'cinematicPortal',
    reactPresets: [...DEFAULT_REACT_PRESETS, customPreset],
    manualTrackSectionsByTrackId: { 'track-1': [manualSection] },
    selectedSectionId: manualSection.id,
    selectedSectionByTrackId: { 'track-1': manualSection.id },
    suppressedAutoSectionsByTrackId: { 'track-1': ['auto-1'] },
    presetAutomationCuesByTrackId: { 'track-1': [automationCue] },
    performancePads: DEFAULT_PERFORMANCE_PADS.map((pad, index) =>
      index === 0 ? { ...pad, label: 'Edited Pad', transitionTimeMs: 1337 } : pad,
    ),
    activePadId: DEFAULT_PERFORMANCE_PADS[0].id,
    reactIntensity: 0.11,
    reactMotion: 0.22,
    reactGlow: 0.33,
    reactBassReactivity: 0.44,
    reactTrailDecay: 0.55,
    reactFogDensity: 0.66,
    reactParticleDensity: 0.77,
  })
}

beforeEach(() => {
  useReactStore.setState({
    activeReactPresetId: 'preset-singularity-crown',
    activeReactEngineId: 'cinematicPortal',
    reactPresets: DEFAULT_REACT_PRESETS,
    manualTrackSectionsByTrackId: {},
    selectedSectionId: null,
    selectedSectionByTrackId: {},
    suppressedAutoSectionsByTrackId: {},
    presetAutomationCuesByTrackId: {},
    performancePads: DEFAULT_PERFORMANCE_PADS,
    activePadId: null,
  })
})

describe('scoped React reset actions', () => {

  it('resets React-view preferences while preserving authored content and engine programs', () => {
    seedAuthoredState()
    const before = useReactStore.getState()

    before.resetReactViewPreferences()
    const after = useReactStore.getState()

    expect(after.activeReactPresetId).toBeNull()
    expect(after.activeReactEngineId).toBe('cinema2')
    expect(after.selectedSectionId).toBeNull()
    expect(after.selectedSectionByTrackId).toEqual({})
    expect(after.activePadId).toBeNull()
    expect(after.manualTrackSectionsByTrackId).toEqual(before.manualTrackSectionsByTrackId)
    expect(after.suppressedAutoSectionsByTrackId).toEqual(before.suppressedAutoSectionsByTrackId)
    expect(after.presetAutomationCuesByTrackId).toEqual(before.presetAutomationCuesByTrackId)
    expect(after.performancePads).toEqual(before.performancePads)
    expect(after.reactPresets).toEqual(before.reactPresets)
  })

  it('clears only the authored project-content boundary', () => {
    seedAuthoredState()
    const before = useReactStore.getState()

    before.clearReactProjectContent()
    const after = useReactStore.getState()

    expect(after.reactPresets).toEqual(DEFAULT_REACT_PRESETS)
    expect(after.manualTrackSectionsByTrackId).toEqual({})
    expect(after.suppressedAutoSectionsByTrackId).toEqual({})
    expect(after.presetAutomationCuesByTrackId).toEqual({})
    expect(after.performancePads).toEqual(DEFAULT_PERFORMANCE_PADS)
    expect(after.reactIntensity).toBe(0.11)
  })
})
