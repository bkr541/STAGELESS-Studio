// @vitest-environment jsdom
;(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true

import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it } from 'vitest'
import { REKORDBOX_LINK_IDLE, useRekordboxLinkStore, type RekordboxLinkDeck } from '../../../../features/stagelessLink/rekordboxLinkStore'
import { StagelessLinkWindow } from './StagelessLinkWindow'

const deck = (n: 1 | 2, over: Partial<RekordboxLinkDeck> = {}): RekordboxLinkDeck => ({
  deck: n, loaded: true, playing: n === 1, title: `Track ${n}`, artist: '', elapsed: 11.4, remaining: 100.9, trackBpm: 126, currentBpm: 110, key: '11A', pitchPercent: -12.7, pitchRange: 'WIDE', beatSync: true, syncMode: 'bpm', keySync: false, slip: false, headphoneCue: true,
  hotCues: n === 2 ? [{ slot: 'A', time: '00:48' }] : [], mixer: { fader: 57, trim: 0, eqHigh: 15, eqMid: 11, eqLow: -23, killHigh: false, killMid: false, killLow: true }, ...over,
})

describe('StagelessLinkWindow', () => {
  it('shows nothing invented while disconnected, then every value the reader read, and follows each update', () => {
    useRekordboxLinkStore.setState({ state: { ...REKORDBOX_LINK_IDLE, status: 'not-running', message: 'Rekordbox is not running.' } })
    const host = document.createElement('div'); document.body.append(host)
    const root = createRoot(host)
    act(() => root.render(<StagelessLinkWindow />))
    expect(host.textContent).toContain('Rekordbox is not running.')
    expect(host.textContent).toContain('No track loaded')
    expect(host.textContent).not.toMatch(/Sample|\d{2}:\d{2}\.\d/)

    act(() => useRekordboxLinkStore.setState({ state: { status: 'connected', message: null, layout: '2Deck Horizontal', mode: 'PERFORMANCE', layoutSupported: true, master: { volume: 80, crossfader: 0, headphoneMix: 0, headphoneLevel: 50 }, decks: [deck(1), deck(2)], readMs: 47, updatedAt: 1 } }))
    const [one, master, two] = [...host.querySelectorAll('.sl-decks > section')].map(section => section.textContent ?? '')
    for (const value of ['Track 1', '00:11.4', '-01:40.9', '110.00', '126.00', '11A', '−12.70%', 'WIDE', 'BPM SYNC', 'HEADPHONE CUE', 'CHANNEL FADER', '57', '-23', 'LOW', 'None shown']) expect(one).toContain(value)
    for (const value of ['MASTER VOLUME', '80', 'CROSSFADER', 'HEADPHONE MIX', 'HEADPHONE LEVEL', '50', '2Deck Horizontal', 'PERFORMANCE']) expect(master).toContain(value)
    expect(two).toContain('Track 2'); expect(two).toContain('A00:48')
    expect(host.textContent).toContain('read 47 ms')

    act(() => useRekordboxLinkStore.setState(s => ({ state: { ...s.state, decks: [deck(1, { elapsed: 12.4 }), deck(2)] } })))
    expect(host.textContent).toContain('00:12.4')
    act(() => root.unmount()); host.remove()
    useRekordboxLinkStore.setState({ state: REKORDBOX_LINK_IDLE })
  })
})
