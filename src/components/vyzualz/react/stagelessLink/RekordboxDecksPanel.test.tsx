// @vitest-environment jsdom
;(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { REKORDBOX_LINK_IDLE, useRekordboxLinkStore, type RekordboxLinkDeck } from '../../../../features/stagelessLink/rekordboxLinkStore'
import { RekordboxDecksPanel } from './RekordboxDecksPanel'

vi.mock('../../../../features/stagelessLink/linkDeckAnalysis', async importOriginal => ({
  ...await importOriginal<object>(),
  useLinkDeckAnalysis: (trackId: string | null) => trackId ? { status: 'ready', analysis: {
    detail: { durationSec: 100.6, peaks: [0.4, 0.8], cues: [], sections: [{ id: 's', label: 'Intro', type: 'intro', startSec: 0, endSec: 20 }], beatGrid: Array.from({ length: 200 }, (_, i) => ({ timeSec: i * 0.4, confidence: 1, isDownbeat: i % 4 === 0 })) },
    lyrics: [],
  } } : { status: 'idle' },
}))

const deck: RekordboxLinkDeck = {
  deck: 1, loaded: true, playing: true, title: 'Track One', artist: 'Artist One', elapsed: 10.4, remaining: 90.2,
  trackBpm: 150, currentBpm: 153, key: '4A', pitchPercent: 2, pitchRange: '±6', beatSync: true, syncMode: 'bpm',
  libraryTrackId: 'track-1', mixer: { fader: 75, trim: null, eqHigh: null, eqMid: null, eqLow: null, killHigh: null, killMid: null, killLow: null },
}
let host: HTMLDivElement | undefined
let root: ReturnType<typeof createRoot> | undefined
afterEach(() => {
  act(() => root?.unmount())
  host?.remove()
  root = undefined
  host = undefined
  useRekordboxLinkStore.setState({ state: REKORDBOX_LINK_IDLE, testLogActive: false })
})

describe('RekordboxDecksPanel', () => {
  it('mirrors live store updates, distinguishes missing data, and hides invalid or disconnected telemetry', () => {
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
    act(() => root?.render(<RekordboxDecksPanel />))
    expect(host.textContent).toContain('Not connected')
    expect(host.querySelector('[aria-label="Deck 1"]')).toBeNull()
    act(() => useRekordboxLinkStore.setState({ state: { ...REKORDBOX_LINK_IDLE, status: 'connected', layoutSupported: true, layout: '2Deck Horizontal', mode: 'PERFORMANCE', decks: [deck, { ...deck, deck: 2, loaded: false, playing: false }], readMs: 47 } }))
    const first = host.querySelector('[aria-label="Deck 1"]')!
    const second = host.querySelector('[aria-label="Deck 2"]')!
    for (const value of ['Track One', 'Artist One', '153.0', '150.0', '00:10.4', '-01:30.2', '4A', '+2.00%', 'BPM Sync', '75', 'INTRO', 'BAR 7 / BEAT 3']) expect(first.textContent).toContain(value)
    expect(second.textContent).toContain('No track loaded')
    expect(second.textContent).not.toContain('Track One')
    expect(second.querySelector('[role="progressbar"]')).toBeNull()
    expect(host.querySelector('[aria-label="Master"]')!.textContent).toContain('Library matches · 1')
    act(() => useRekordboxLinkStore.setState(store => ({ state: { ...store.state, decks: [{ ...deck, elapsed: 11.4, currentBpm: null }] } })))
    expect(host.textContent).toContain('00:11.4')
    expect(host.textContent).not.toContain('153.0')
    expect(host.textContent).toContain('Deck data unavailable')
    act(() => useRekordboxLinkStore.setState(store => ({ state: { ...store.state, layoutSupported: false } })))
    expect(host.textContent).toContain('Unsupported Rekordbox layout')
    expect(host.textContent).not.toContain('Track One')
    act(() => useRekordboxLinkStore.setState(store => ({ state: { ...store.state, status: 'permission-missing', message: 'Accessibility permission required' } })))
    expect(host.textContent).toContain('Accessibility permission required')
    expect(host.textContent).not.toContain('Track One')
  })
})
