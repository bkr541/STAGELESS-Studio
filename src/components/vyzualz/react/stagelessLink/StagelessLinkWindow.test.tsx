// @vitest-environment jsdom
;(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true

import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import { REKORDBOX_LINK_IDLE, useRekordboxLinkStore, type RekordboxLinkDeck } from '../../../../features/stagelessLink/rekordboxLinkStore'
import { StagelessLinkWindow } from './StagelessLinkWindow'

vi.mock('../../../../features/stagelessLink/linkDeckAnalysis', async importOriginal => ({
  ...await importOriginal<object>(),
  useLinkDeckAnalysis: (trackId: string | null) => trackId ? { status: 'ready', analysis: {
    detail: { durationSec: 112.3, peaks: [0.2, 0.9, 0.4], cues: [{ kind: 'memory_cue', startSec: 4 }, { kind: 'hot_cue', slot: 'B', startSec: 41, color: '#e5484d' }], sections: [{ id: 's1', label: 'Intro', type: 'intro', startSec: 0, endSec: 30 }],
      beatGrid: Array.from({ length: 200 }, (_, i) => ({ timeSec: i * 0.5, confidence: 1, isDownbeat: i % 4 === 0 })) },
    lyrics: [{ id: 'l1', startSec: 8, endSec: 10, text: 'first line' }],
  } } : { status: 'idle' },
}))

const deck = (n: 1 | 2, over: Partial<RekordboxLinkDeck> = {}): RekordboxLinkDeck => ({
  deck: n, loaded: true, playing: n === 1, title: `Track ${n}`, artist: '', elapsed: 11.4, remaining: 100.9, trackBpm: 126, currentBpm: 110, key: '11A', pitchPercent: -12.7, pitchRange: 'WIDE', beatSync: true, syncMode: 'bpm', keySync: false, slip: false, headphoneCue: true,
  hotCues: n === 2 ? [{ slot: 'A', time: '00:48' }] : [], mixer: { fader: 57, trim: 0, eqHigh: 15, eqMid: 11, eqLow: -23, killHigh: false, killMid: false, killLow: true }, ...over,
})

describe('StagelessLinkWindow', () => {
  it('shows nothing invented while disconnected, then every value the reader read, and follows each update', () => {
    localStorage.clear()
    useRekordboxLinkStore.setState({ state: { ...REKORDBOX_LINK_IDLE, status: 'not-running', message: 'Rekordbox is not running.' } })
    const host = document.createElement('div'); document.body.append(host)
    const root = createRoot(host)
    act(() => root.render(<StagelessLinkWindow />))
    expect(host.textContent).toContain('Rekordbox is not running.')
    expect(host.textContent).toContain('No track loaded')
    expect(host.textContent).not.toMatch(/Sample|\d{2}:\d{2}\.\d/)

    act(() => useRekordboxLinkStore.setState({ state: { status: 'connected', message: null, layout: '2Deck Horizontal', mode: 'PERFORMANCE', layoutSupported: true, master: { volume: 80, crossfader: 0, headphoneMix: 0, headphoneLevel: 50 }, decks: [deck(1), deck(2)], readMs: 47, updatedAt: 1 } }))
    const decks = () => [...host.querySelectorAll<HTMLElement>('.sl-decks > section')]
    const masterPanel = () => host.querySelector('[aria-label="Master"]')!.textContent
    const [one, two] = decks().map(section => section.textContent ?? '')
    // Deck 1 is focused to begin with and shows everything read about it.
    expect(decks().map(section => section.dataset.focused)).toEqual(['true', 'false'])
    for (const value of ['Selected', 'Track 1', '00:11.4', '-01:40.9', '110.0', '126.00', '11A', '−12.70%', 'WIDE', 'BPM sync', 'Headphone cue', 'Channel fader', '57', '-23', 'LOW', 'PLAYING', 'BAR — / BEAT —']) expect(one).toContain(value)
    // Deck 2 stays visible in its compact state.
    for (const value of ['Track 2', '00:11.4', '110.0', 'PAUSED', '11A']) expect(two).toContain(value)
    expect(two).not.toContain('Selected')
    for (const value of ['MASTER 80', 'CROSSFADER 0', 'HEADPHONE MIX 0', 'HP LEVEL 50', '2Deck Horizontal', 'PERFORMANCE', 'LIBRARY MATCHES · 0']) expect(masterPanel()).toContain(value)
    expect(host.querySelector('.sl-status')?.getAttribute('title')).toContain('read 47 ms')

    act(() => useRekordboxLinkStore.setState(s => ({ state: { ...s.state, decks: [deck(1, { elapsed: 12.4 }), deck(2)] } })))
    expect(host.textContent).toContain('00:12.4')

    // The focused deck with a library track shows every lane and the bar counter.
    act(() => useRekordboxLinkStore.setState(s => ({ state: { ...s.state, decks: [deck(1, { libraryTrackId: 'lib' }), deck(2, { libraryTrackId: 'lib' })] } })))
    const [first, second] = decks()
    expect(first!.textContent).toContain('BAR 6 / BEAT 3') // 11.4 s on a 120 BPM grid
    expect(first!.textContent).toContain('INTRO')
    for (const lane of ['Time', 'Bar grid', 'Sections', 'Waveform', 'Hot cue positions', 'Memory cues and loops', 'Lyrics']) expect(first!.querySelector(`[aria-label="${lane}"]`)).not.toBeNull()
    expect(first!.querySelector('[aria-label="Lyrics"] span')?.getAttribute('title')).toBe('first line')
    expect(first!.querySelectorAll('[aria-label="Memory cues and loops"] i')).toHaveLength(1)
    expect(first!.querySelector('[aria-label="Hot cue positions"]')?.textContent).toBe('B')
    expect(first!.querySelector('button')).toBeNull() // nothing on it seeks Rekordbox
    expect(second!.querySelector('[aria-label="Waveform"]')).not.toBeNull()
    expect(second!.querySelector('[aria-label="Sections"]')).toBeNull()
    expect(masterPanel()).toContain('LIBRARY MATCHES · 2')

    // Clicking the compact deck focuses it, and the choice is remembered.
    act(() => host.querySelector<HTMLButtonElement>('[aria-label="Focus Deck 2"]')!.click())
    expect(decks().map(section => section.dataset.focused)).toEqual(['false', 'true'])
    expect(decks()[1]!.querySelector('[aria-label="Hot cues"]')?.textContent).toContain('A00:48')
    expect(host.querySelector('[aria-label="Focus Deck 1"]')).not.toBeNull()
    expect(localStorage.getItem('stageless.link.focusedDeck')).toBe('2')
    act(() => root.unmount()); host.remove()
    useRekordboxLinkStore.setState({ state: REKORDBOX_LINK_IDLE })
  })
})
