// @vitest-environment jsdom
;(globalThis as Record<string, unknown>)['IS_REACT_ASSERT_ENV'] = true
;(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true

import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useRekordboxLinkRuntime, useRekordboxLinkStore, REKORDBOX_LINK_IDLE, type RekordboxLinkState } from './rekordboxLinkStore'
import { writeStagelessLinkIntegrationEnabled } from './stagelessLinkSettings'

function Runtime() { useRekordboxLinkRuntime(); return null }

describe('Rekordbox link runtime', () => {
  let push: ((state: RekordboxLinkState) => void) | null = null
  const bridge = { start: vi.fn(async () => REKORDBOX_LINK_IDLE), stop: vi.fn(async () => REKORDBOX_LINK_IDLE), getState: vi.fn(), onState: vi.fn((callback: (state: RekordboxLinkState) => void) => { push = callback; return () => { push = null } }) }
  beforeEach(() => {
    localStorage.clear(); bridge.start.mockClear(); bridge.stop.mockClear(); push = null
    ;(window as unknown as { drmvyzNative: unknown }).drmvyzNative = { rekordboxLink: bridge }
    useRekordboxLinkStore.setState({ state: REKORDBOX_LINK_IDLE })
  })
  afterEach(() => { delete (window as unknown as { drmvyzNative?: unknown }).drmvyzNative })

  it('reads Rekordbox whenever Integration is on, with no Link window or page involved, and stops when it is turned off', async () => {
    const host = document.createElement('div'); document.body.append(host)
    const root = createRoot(host)
    await act(async () => root.render(<Runtime />)) // the app's root only: no STAGELESS Link window, no React page
    expect(bridge.start).not.toHaveBeenCalled() // Integration is off by default

    await act(async () => writeStagelessLinkIntegrationEnabled(true))
    expect(bridge.start).toHaveBeenCalledTimes(1)
    await act(async () => push?.({ ...REKORDBOX_LINK_IDLE, status: 'connected', decks: [{ deck: 1, loaded: true, playing: true, title: 'T', artist: '', elapsed: 1, remaining: 2, trackBpm: 120, currentBpm: 120, key: '1A', pitchPercent: 0, pitchRange: '±6%', beatSync: true }] }))
    expect(useRekordboxLinkStore.getState().state.decks[0]?.title).toBe('T') // the values are in the store for anything to use

    await act(async () => writeStagelessLinkIntegrationEnabled(false))
    expect(bridge.stop).toHaveBeenCalledTimes(1)
    expect(useRekordboxLinkStore.getState().state.status).toBe('off')
    await act(async () => root.unmount()); host.remove()
  })
})
