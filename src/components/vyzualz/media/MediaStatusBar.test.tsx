// @vitest-environment jsdom
;(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true

import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  mediaState: {} as Record<string, unknown>,
  audioState: { loadError: null, clearError: vi.fn() } as Record<string, unknown>,
}))

vi.mock('../../../stores/mediaStore', () => ({ useMediaStore: () => mocks.mediaState }))
vi.mock('../../../stores/audioStore', () => ({
  useAudioStore: (selector: (state: Record<string, unknown>) => unknown) => selector(mocks.audioState),
}))

import { MediaStatusBar, describeUploadCleanup } from './MediaStatusBar'

let container: HTMLDivElement
let root: ReturnType<typeof createRoot>

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  mocks.mediaState = {
    loading: false, loadError: null, deleteError: null, authRequired: false,
    storageAvailable: true,
    clearLoadError: vi.fn(), clearDeleteError: vi.fn(),
    mutationStates: {}, collectionOrderMutations: {},
    retryMediaMutation: vi.fn(), reapplyMediaMutation: vi.fn(), clearMediaMutation: vi.fn(),
    retryCollectionReorder: vi.fn(), clearCollectionReorderError: vi.fn(),
  }
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

describe('MediaStatusBar mutation recovery', () => {

  it('does not show a success card for an ordinary successful library state', () => {
    act(() => root.render(<MediaStatusBar />))

    expect(container.textContent).toBe('')
    expect(container.querySelector('[role="status"]')).toBeNull()
  })
  it('shows a revision conflict and deliberately reapplies the preserved operation', () => {
    mocks.mediaState.mutationStates = {
      'db-media-1:edit': {
        itemId: 'db-media-1', operation: 'edit', status: 'conflict',
        message: 'Changed in another session.', attempted: {}, updatedAt: 10,
      },
    }

    act(() => root.render(<MediaStatusBar />))

    expect(container.textContent).toContain('Media edit: Changed in another session.')
    const button = Array.from(container.querySelectorAll('button')).find(item => item.textContent === 'Reapply')
    act(() => button?.click())
    expect(mocks.mediaState.reapplyMediaMutation).toHaveBeenCalledWith('db-media-1', 'edit')
  })

  it('uses the canonical action button for upload cleanup and preserves retry', () => {
    mocks.mediaState.uploadCleanupStates = {
      'upload-1': { jobId: 'upload-1', status: 'pending', message: 'Upload has not been finalized.', updatedAt: 30, displayName: 'Night Drive', createdAt: 30, storagePaths: [], completedPaths: [] },
    }
    mocks.mediaState.retryUploadCleanup = vi.fn()
    act(() => root.render(<MediaStatusBar />))
    const button = container.querySelector<HTMLButtonElement>('.dv-notice-action button.dv-icon-chip')!
    expect(button?.textContent).toBe('Retry cleanup')
    expect(button.classList.contains('vz-media-status-action')).toBe(false)
    act(() => button.click())
    expect(mocks.mediaState.retryUploadCleanup).toHaveBeenCalledWith('upload-1')
  })

  it('names the interrupted upload and shows retry progress on the card', () => {
    mocks.mediaState.uploadCleanupStates = {
      'upload-1': { jobId: 'upload-1', status: 'pending', message: null, updatedAt: 30, displayName: 'Night Drive', createdAt: 30, storagePaths: [], completedPaths: [], retrying: true },
    }
    mocks.mediaState.retryUploadCleanup = vi.fn()
    act(() => root.render(<MediaStatusBar />))
    expect(container.textContent).toContain('Interrupted upload needs cleanup')
    expect(container.textContent).toContain('Cleaning up “Night Drive”…')
    const button = container.querySelector<HTMLButtonElement>('.dv-notice-action button.dv-icon-chip')!
    expect(button.textContent).toBe('Retrying…')
    expect(button.disabled).toBe(true)
  })

  it('shows rejected collection order with a retry action', () => {
    mocks.mediaState.collectionOrderMutations = {
      'collection-1': {
        collectionId: 'collection-1', status: 'failed', message: 'Foreign item.',
        attemptedOrder: [], previousOrder: [], updatedAt: 20,
      },
    }

    act(() => root.render(<MediaStatusBar />))

    expect(container.textContent).toContain('Collection order: Foreign item.')
    const button = Array.from(container.querySelectorAll('button')).find(item => item.textContent === 'Retry')
    act(() => button?.click())
    expect(mocks.mediaState.retryCollectionReorder).toHaveBeenCalledWith('collection-1')
  })
})

describe('describeUploadCleanup', () => {
  const base = { jobId: 'j', operationId: 'o', status: 'pending' as const, message: 'Upload has not been finalized.', completedPaths: [], updatedAt: 1, createdAt: Date.UTC(2026, 10, 23, 12) }
  it('names the media, or else the start date and file type', () => {
    expect(describeUploadCleanup({ ...base, displayName: 'Night Drive', storagePaths: [] }).body)
      .toBe('“Night Drive” didn\'t finish uploading. Retry cleanup removes anything it left in storage.')
    const unnamed = describeUploadCleanup({ ...base, displayName: null, storagePaths: ['u/uploads/o/original.mp4', 'u/uploads/o/thumbnail.jpg'] }).body
    expect(unnamed).toMatch(/^An upload started .*2026 \(MP4 file\) didn't finish uploading\./)
  })
  it('reports a failed cleanup as an error with its reason', () => {
    expect(describeUploadCleanup({ ...base, status: 'failed', message: 'Storage is offline.', displayName: 'Night Drive', storagePaths: [] }))
      .toEqual({ tone: 'error', body: '“Night Drive” could not be cleaned up: Storage is offline.' })
  })
})

it('names the failed media edit and keeps its saved ID when the item is gone', () => {
  mocks.mediaState.items = [{ id: 'media-1', title: 'Stage Logo', name: 'logo.png' }]
  mocks.mediaState.mutationStates = { edit: { itemId: 'media-1', operation: 'edit', status: 'failed', message: 'Offline.', attempted: {}, updatedAt: 1 } }
  act(() => root.render(<MediaStatusBar />))
  expect(container.querySelector('.dv-notice-body')?.textContent).toContain('Media “Stage Logo”:')
  mocks.mediaState.items = []
  act(() => root.render(<MediaStatusBar />))
  expect(container.querySelector('.dv-notice-body')?.textContent).toContain('Media media-1:')
})
