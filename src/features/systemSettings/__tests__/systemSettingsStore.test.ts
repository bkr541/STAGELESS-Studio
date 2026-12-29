import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SystemSettings } from '../systemSettingsTypes'

const readSystemSettings = vi.fn()
const saveSystemSettings = vi.fn()
vi.mock('../systemSettingsDb', () => ({
  readSystemSettings: (...args: unknown[]) => readSystemSettings(...args),
  saveSystemSettings: (...args: unknown[]) => saveSystemSettings(...args),
}))

import { useVisualStore } from '../../../stores/visualStore'
import { readLocalSystemSettings, useSystemSettingsStore } from '../systemSettingsStore'

const LOCAL: SystemSettings = { autoPerformanceDefault: false, arrangementChoreographyEnabled: false, autoEnableBpmSync: false, transitionsEnabled: false, transitionStyle: 'dissolve', textInputPauseEnabled: true, textTransitionsEnabled: true }

beforeEach(() => {
  vi.useFakeTimers()
  readSystemSettings.mockReset()
  saveSystemSettings.mockReset().mockResolvedValue({ error: null })
  useVisualStore.setState(LOCAL)
})
afterEach(() => {
  useSystemSettingsStore.getState().clearForSignedOut()
  vi.useRealTimers()
})

describe('System Settings account sync', () => {
  it('covers every System Settings value of the visual store', () => {
    expect(Object.keys(readLocalSystemSettings()).sort()).toEqual(Object.keys(LOCAL).sort())
  })

  it('applies the account\'s values on sign-in and uploads nothing when every setting is saved', async () => {
    const remote: SystemSettings = { autoPerformanceDefault: true, arrangementChoreographyEnabled: true, autoEnableBpmSync: true, transitionsEnabled: true, transitionStyle: 'random', textInputPauseEnabled: false, textTransitionsEnabled: false }
    readSystemSettings.mockResolvedValue({ settings: remote, error: null })
    await useSystemSettingsStore.getState().initializeForUser('u1')
    expect(readLocalSystemSettings()).toEqual(remote)
    expect(saveSystemSettings).not.toHaveBeenCalled()
  })

  it('uploads this device\'s value for a setting the account has never saved, and keeps the account\'s other values', async () => {
    useVisualStore.setState({ autoEnableBpmSync: true, renderQuality: 'Medium' })
    readSystemSettings.mockResolvedValue({ settings: { transitionStyle: 'random' }, error: null })
    await useSystemSettingsStore.getState().initializeForUser('u1')
    expect(useVisualStore.getState().transitionStyle).toBe('random')
    // Quality belongs to this device: it is neither replaced by the account nor uploaded.
    expect(useVisualStore.getState().renderQuality).toBe('Medium')
    expect(saveSystemSettings).toHaveBeenCalledTimes(1)
    expect(saveSystemSettings).toHaveBeenCalledWith('u1', { ...LOCAL, transitionStyle: 'random', autoEnableBpmSync: true })
  })

  it('saves each later change to the account, once, after a short pause', async () => {
    readSystemSettings.mockResolvedValue({ settings: LOCAL, error: null })
    await useSystemSettingsStore.getState().initializeForUser('u1')
    useVisualStore.getState().setAutoPerformanceDefault(true)
    useVisualStore.getState().setRenderQuality('Low')
    expect(saveSystemSettings).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(500)
    expect(saveSystemSettings).toHaveBeenCalledTimes(1)
    expect(saveSystemSettings).toHaveBeenCalledWith('u1', { ...LOCAL, autoPerformanceDefault: true })
  })

  it('saves the Transitions settings to the account, and an account that never saved them gets this device\'s values', async () => {
    readSystemSettings.mockResolvedValue({ settings: LOCAL, error: null })
    await useSystemSettingsStore.getState().initializeForUser('u1')
    useVisualStore.getState().setTransitionsEnabled(true)
    useVisualStore.getState().setTransitionStyle('flash')
    await vi.advanceTimersByTimeAsync(500)
    expect(saveSystemSettings).toHaveBeenCalledTimes(1)
    expect(saveSystemSettings).toHaveBeenCalledWith('u1', { ...LOCAL, transitionsEnabled: true, transitionStyle: 'flash' })

    useSystemSettingsStore.getState().clearForSignedOut()
    saveSystemSettings.mockClear()
    const { transitionsEnabled: _a, transitionStyle: _b, ...older } = LOCAL
    readSystemSettings.mockResolvedValue({ settings: older, error: null })
    await useSystemSettingsStore.getState().initializeForUser('u2')
    expect(useVisualStore.getState().transitionStyle).toBe('flash')
    expect(saveSystemSettings).toHaveBeenCalledWith('u2', { ...LOCAL, transitionsEnabled: true, transitionStyle: 'flash' })
  })

  it('does not save changes to other visual state, or while signed out', async () => {
    useVisualStore.getState().setRenderQuality('Low')
    await vi.advanceTimersByTimeAsync(500)
    readSystemSettings.mockResolvedValue({ settings: LOCAL, error: null })
    await useSystemSettingsStore.getState().initializeForUser('u1')
    useVisualStore.setState({ bpm: 133 })
    await vi.advanceTimersByTimeAsync(500)
    expect(saveSystemSettings).not.toHaveBeenCalled()
  })

  it('syncs the arrangement gate and backfills older accounts without enabling it', async () => {
    const { arrangementChoreographyEnabled: _missing, ...older } = LOCAL
    readSystemSettings.mockResolvedValue({ settings: older, error: null })
    await useSystemSettingsStore.getState().initializeForUser('u1')
    expect(saveSystemSettings).toHaveBeenLastCalledWith('u1', LOCAL)
    useVisualStore.getState().setArrangementChoreographyEnabled(true)
    await vi.advanceTimersByTimeAsync(500)
    expect(saveSystemSettings).toHaveBeenLastCalledWith('u1', { ...LOCAL, arrangementChoreographyEnabled: true })
  })

  it('never overwrites the account when it could not be read', async () => {
    readSystemSettings.mockResolvedValue({ settings: {}, error: 'offline' })
    await useSystemSettingsStore.getState().initializeForUser('u1')
    useVisualStore.getState().setAutoPerformanceDefault(true)
    await vi.advanceTimersByTimeAsync(500)
    expect(saveSystemSettings).not.toHaveBeenCalled()
    expect(useSystemSettingsStore.getState().error).toBe('offline')
  })

  it('does not echo the account\'s own values back as a save', async () => {
    readSystemSettings.mockResolvedValue({ settings: { ...LOCAL, transitionStyle: 'random' }, error: null })
    await useSystemSettingsStore.getState().initializeForUser('u1')
    await vi.advanceTimersByTimeAsync(500)
    expect(saveSystemSettings).not.toHaveBeenCalled()
  })
})
