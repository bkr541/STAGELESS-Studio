import { beforeEach, describe, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ user: 'user-one', page: vi.fn() }))
vi.mock('../lib/supabase', () => ({ supabaseConfigured: true, supabase: { auth: { getUser: async () => ({ data: { user: { id: mocks.user } } }) } } }))
vi.mock('../lib/mediaDb', async original => ({ ...await original<typeof import('../lib/mediaDb')>(), listMediaItemsPage: mocks.page }))
import { useMediaStore } from './mediaStore'
import type { CanonicalMediaItem } from '../lib/mediaDb'

const canonical = (id: string) => ({ id, name: `${id}.svg`, storage_path: `${id}.svg`, type: 'image', media_role: 'svg', mime_type: 'image/svg+xml', tags: [], collection_ids: [], metadata: {}, revision: 1, lifecycle_status: 'complete' }) as unknown as CanonicalMediaItem
const page = (id: string, more = false) => ({ ok: true, page: { items: [canonical(id)], hasMore: more, nextCursor: more ? { createdAt: '2026-12-04', id } : null } })
beforeEach(() => { useMediaStore.getState().clear(); mocks.user = 'user-one'; mocks.page.mockReset() })

describe('SVG selector library', () => {
  it('loads all SVG pages into the shared cache without replacing the browser query, results or cursor', async () => {
    const query = { search: 'my videos', filter: 'videos', scope: 'all', collectionId: 'collection', sort: 'created_desc' } as const
    useMediaStore.setState({ libraryQuery: query, queryItemIds: ['video'], cursor: { createdAt: 'old', id: 'video' }, hasMore: true })
    mocks.page.mockResolvedValueOnce(page('one', true)).mockResolvedValueOnce(page('two'))
    await Promise.all([useMediaStore.getState().loadSvgLibrary(), useMediaStore.getState().loadSvgLibrary()])
    const state = useMediaStore.getState()
    expect(state.items.map(item => item.id)).toEqual(['db-one', 'db-two'])
    expect(state).toMatchObject({ libraryQuery: query, queryItemIds: ['video'], cursor: { createdAt: 'old', id: 'video' }, hasMore: true })
    expect(mocks.page).toHaveBeenCalledTimes(2)
    expect(mocks.page.mock.calls[0][0]).toEqual({ search: '', filter: 'svg', scope: 'all', collectionId: null, sort: 'created_desc' })
  })
  it('discards a late response after the account cache is cleared', async () => {
    let resolve!: (value: ReturnType<typeof page>) => void
    mocks.page.mockImplementation(() => new Promise(r => { resolve = r }))
    const request = useMediaStore.getState().loadSvgLibrary()
    await vi.waitFor(() => expect(mocks.page).toHaveBeenCalledTimes(1))
    useMediaStore.getState().clear()
    resolve(page('private'))
    await request
    expect(useMediaStore.getState().items).toEqual([])
  })
  it('surfaces failures and allows another load to retry', async () => {
    mocks.page.mockResolvedValueOnce({ ok: false, message: 'Network unavailable' }).mockResolvedValueOnce(page('recovered'))
    await expect(useMediaStore.getState().loadSvgLibrary()).rejects.toThrow('Network unavailable')
    await useMediaStore.getState().loadSvgLibrary()
    expect(useMediaStore.getState().items[0].id).toBe('db-recovered')
  })
})
