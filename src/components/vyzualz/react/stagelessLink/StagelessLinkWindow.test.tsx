// @vitest-environment jsdom
;(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true

import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it } from 'vitest'
import { LINK_SAMPLE_DECKS, StagelessLinkWindow } from './StagelessLinkWindow'

describe('StagelessLinkWindow', () => {
  it('shows two decks with only the values the Rekordbox reader can supply, and says the values are samples', () => {
    const host = document.createElement('div'); document.body.append(host)
    const root = createRoot(host)
    act(() => root.render(<StagelessLinkWindow />))
    expect(host.querySelectorAll('.sl-deck')).toHaveLength(2)
    const text = host.textContent ?? ''
    for (const label of ['ELAPSED', 'REMAINING', 'TRACK BPM', 'CURRENT BPM', 'KEY', 'PITCH', 'PITCH RANGE', 'BEAT SYNC']) expect(text).toContain(label)
    // Not readable from Rekordbox's window, so not drawn as deck values.
    expect(host.querySelector('.sl-deck')?.textContent).not.toMatch(/MASTER|PHRASE|BAR\b/)
    expect(text).toContain('Not connected · sample values')
    expect(text).toContain('01:19.2'); expect(text).toContain('-01:44.1')
    expect(LINK_SAMPLE_DECKS.map(d => d.deck)).toEqual([1, 2])
    act(() => root.unmount()); host.remove()
  })
})
