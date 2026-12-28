import { beforeEach, describe, expect, it, vi } from 'vitest'

const dbMocks = vi.hoisted(() => ({
  load: vi.fn(),
  save: vi.fn(),
}))

vi.mock('./presetOrganizationDb', () => ({
  loadPresetOrganizations: dbMocks.load,
  savePresetOrganization: dbMocks.save,
}))

import { normalizeSceneDisplayName, usePresetOrganizationStore } from './presetOrganizationStore'

beforeEach(() => {
  dbMocks.load.mockReset().mockResolvedValue({})
  dbMocks.save.mockReset().mockResolvedValue(true)
  usePresetOrganizationStore.setState({ records: {}, status: 'idle', error: null })
})

describe('preset organization store', () => {
  it('loads user-authored preset tags and collections independently', async () => {
    dbMocks.load.mockResolvedValue({
      'cinema2:afterhours': { tags: ['club'], collectionIds: ['collection-1'] },
    })

    await usePresetOrganizationStore.getState().load()

    expect(usePresetOrganizationStore.getState().records['cinema2:afterhours']).toEqual({
      tags: ['club'],
      collectionIds: ['collection-1'],
    })
  })

  it('optimistically updates and persists organization by preset key', async () => {
    usePresetOrganizationStore.setState({ status: 'ready' })
    const organization = { tags: ['laser'], collectionIds: ['collection-2'] }

    await expect(usePresetOrganizationStore.getState().update('cinema2:afterhours', organization)).resolves.toBe(true)

    expect(usePresetOrganizationStore.getState().records['cinema2:afterhours']).toEqual(organization)
    expect(dbMocks.save).toHaveBeenCalledWith('cinema2:afterhours', organization)
  })

  it('reports why a load failed, saves nothing until it loads, and retries on its own', async () => {
    vi.useFakeTimers()
    // The shape Supabase returns for a failed query: a plain object, not an Error.
    dbMocks.load.mockRejectedValueOnce({ code: '42703', message: 'column display_name does not exist' })

    await usePresetOrganizationStore.getState().load()

    expect(usePresetOrganizationStore.getState()).toMatchObject({ status: 'failed', error: { action: 'load', reason: 'column display_name does not exist' } })
    await expect(usePresetOrganizationStore.getState().update('cinema2:afterburn', { tags: [], collectionIds: [] })).resolves.toBe(false)
    expect(dbMocks.save).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(2_000)

    expect(usePresetOrganizationStore.getState()).toMatchObject({ status: 'ready', error: null })
    vi.useRealTimers()
  })

  it('reports the scene and the reason when a save fails', async () => {
    usePresetOrganizationStore.setState({ status: 'ready' })
    dbMocks.save.mockRejectedValue({ message: 'permission denied' })

    await expect(usePresetOrganizationStore.getState().update('cinema2:afterburn', { tags: [], collectionIds: [] }, 'AFTERBURN')).resolves.toBe(false)

    expect(usePresetOrganizationStore.getState().error).toEqual({ action: 'save', sceneName: 'AFTERBURN', reason: 'permission denied' })
  })
})

describe('scene display names', () => {
  it('saves nothing for a blank name or the scene\'s own name', () => {
    expect(normalizeSceneDisplayName('  My Opener  ', 'Afterburn')).toBe('My Opener')
    expect(normalizeSceneDisplayName('   ', 'Afterburn')).toBeNull()
    expect(normalizeSceneDisplayName('Afterburn', 'Afterburn')).toBeNull()
    expect(normalizeSceneDisplayName('x'.repeat(200), 'Afterburn')).toHaveLength(80)
  })

  it('keeps the display name when it is saved with the tags and collections', async () => {
    usePresetOrganizationStore.setState({ status: 'ready' })
    const organization = { tags: ['club'], collectionIds: [], displayName: 'My Opener' }
    await usePresetOrganizationStore.getState().update('cinema2:afterburn', organization)
    expect(usePresetOrganizationStore.getState().records['cinema2:afterburn']).toEqual(organization)
    expect(dbMocks.save).toHaveBeenCalledWith('cinema2:afterburn', organization)
  })
})
