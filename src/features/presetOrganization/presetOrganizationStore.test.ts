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
    const organization = { tags: ['laser'], collectionIds: ['collection-2'] }

    await expect(usePresetOrganizationStore.getState().update('cinema2:afterhours', organization)).resolves.toBe(true)

    expect(usePresetOrganizationStore.getState().records['cinema2:afterhours']).toEqual(organization)
    expect(dbMocks.save).toHaveBeenCalledWith('cinema2:afterhours', organization)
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
    const organization = { tags: ['club'], collectionIds: [], displayName: 'My Opener' }
    await usePresetOrganizationStore.getState().update('cinema2:afterburn', organization)
    expect(usePresetOrganizationStore.getState().records['cinema2:afterburn']).toEqual(organization)
    expect(dbMocks.save).toHaveBeenCalledWith('cinema2:afterburn', organization)
  })
})
