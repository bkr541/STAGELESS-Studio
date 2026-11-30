import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { BrandKit, BrandKitAssetWithMedia } from '../BrandKitTypes'

const db = vi.hoisted(() => ({
  updateBrandKit: vi.fn(),
  createBrandKit: vi.fn(),
  addBrandKitAsset: vi.fn(),
  listBrandKitAssets: vi.fn(),
}))
vi.mock('../brandKitDb', async importOriginal => ({ ...(await importOriginal<typeof import('../brandKitDb')>()), ...db }))

import { BRAND_KIT_EXPORT_FORMAT, duplicateBrandKitName, serializeBrandKitExport, useBrandKitStore } from '../brandKitStore'

const kit: BrandKit = {
  id: 'kit-a', userId: 'user-a', name: 'DVYDRM', palette: { primary: '#ff3366', secondary: '#20d6a7', accent: '#7c5cff', background: '#05070a', highlight: '#ffe66d', text: '#f7fafc' },
  extractedPalette: null, extractionMetadata: null, defaultStrength: .8, engineRules: { laserDmx: { mode: 'brand', strength: .5 } },
  presetRules: {}, useForAppAccent: true, autoApply: false, createdAt: '', updatedAt: '',
}
const asset: BrandKitAssetWithMedia = {
  id: 'asset-1', brandKitId: 'kit-a', mediaItemId: 'media-1', role: 'primaryLogo', sortOrder: 0, isPaletteSource: false, presentation: null,
  createdAt: '', updatedAt: '', media: { id: 'media-1', userId: 'user-a', name: 'logo.svg', storagePath: 'p', thumbnailPath: null, mimeType: 'image/svg+xml', mediaRole: 'image', metadata: {} },
}
const initial = useBrandKitStore.getState()

beforeEach(() => {
  Object.values(db).forEach(mock => mock.mockReset())
  useBrandKitStore.setState({ currentUserId: 'user-a', kits: [kit], activeKit: null, activeAssets: [], assetsByKitId: { [kit.id]: [asset] }, kitSync: {} })
})
afterEach(() => useBrandKitStore.setState(initial, true))

describe('Brand Library store', () => {
  it('names copies without colliding with existing kits', () => {
    expect(duplicateBrandKitName('DVYDRM', ['DVYDRM'])).toBe('DVYDRM copy')
    expect(duplicateBrandKitName('DVYDRM', ['DVYDRM', 'dvydrm copy', 'DVYDRM copy 2'])).toBe('DVYDRM copy 3')
  })

  it('exports settings and lists assets by role and name only', () => {
    const exported = serializeBrandKitExport(kit, [asset])
    expect(exported.format).toBe(BRAND_KIT_EXPORT_FORMAT)
    expect(exported.kit).toMatchObject({ name: 'DVYDRM', palette: kit.palette, autoApply: false })
    expect(exported.kit).not.toHaveProperty('id')
    expect(exported.assets).toEqual([{ role: 'primaryLogo', mediaName: 'logo.svg', isPaletteSource: false }])
  })

  it('tracks sync per kit: syncing while saving, then synced or failed with that kit’s error', async () => {
    let resolve!: (value: unknown) => void
    db.updateBrandKit.mockReturnValueOnce(new Promise(r => { resolve = r }))
    const pending = useBrandKitStore.getState().updateKit(kit.id, { name: 'Renamed' })
    expect(useBrandKitStore.getState().kitSync[kit.id]?.status).toBe('syncing')
    resolve({ value: { ...kit, name: 'Renamed' }, error: null })
    await pending
    expect(useBrandKitStore.getState().kitSync[kit.id]).toMatchObject({ status: 'synced', error: null })
    expect(useBrandKitStore.getState().kitSync[kit.id]?.lastSyncedAt).toBeTruthy()

    db.updateBrandKit.mockResolvedValueOnce({ value: null, error: 'Offline' })
    await useBrandKitStore.getState().updateKit(kit.id, { name: 'Again' })
    expect(useBrandKitStore.getState().kitSync[kit.id]).toMatchObject({ status: 'error', error: 'Offline' })
    expect(useBrandKitStore.getState().kitSync['other']).toBeUndefined()
  })

  it('duplicates settings and asset links into a new kit without activating it', async () => {
    db.createBrandKit.mockImplementationOnce(async (_user: string, payload: Record<string, unknown>) => ({ value: { ...kit, id: 'kit-b', name: payload.name as string }, error: null }))
    db.addBrandKitAsset.mockImplementationOnce(async (input: Record<string, unknown>) => ({ value: { ...asset, id: 'asset-2', brandKitId: input.brand_kit_id as string }, error: null }))
    const copy = await useBrandKitStore.getState().duplicateKit(kit.id)
    expect(copy?.name).toBe('DVYDRM copy')
    expect(db.createBrandKit).toHaveBeenCalledWith('user-a', expect.objectContaining({ name: 'DVYDRM copy', auto_apply: false, default_strength: .8, use_for_app_accent: true }))
    expect(db.addBrandKitAsset).toHaveBeenCalledWith(expect.objectContaining({ brand_kit_id: 'kit-b', media_item_id: 'media-1', asset_role: 'primaryLogo' }))
    const state = useBrandKitStore.getState()
    expect(state.assetsByKitId['kit-b']?.map(entry => entry.id)).toEqual(['asset-2'])
    expect(state.activeKit).toBeNull()
  })
})
