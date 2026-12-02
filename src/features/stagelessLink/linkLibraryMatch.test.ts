import { describe, expect, it } from 'vitest'
import { applyLibraryMatches, createLinkLibraryIndex } from './linkLibraryMatch'
import type { RekordboxLinkDeck, RekordboxLinkState } from './rekordboxLinkStore'

const library = [
  { id: 'a', title: 'GOODIES (CHEYENNE GILES X NXSTY VIP REMIX)', artist: null, bpm: 126 },
  { id: 'b', title: 'Yebbas Heartbreak (NXSTY EDIT)', artist: "It's Different", bpm: 120 },
  { id: 'c1', title: 'Intro', artist: 'One', bpm: 100 },
  { id: 'c2', title: 'Intro', artist: 'Two', bpm: 128 },
]
const deck = (over: Partial<RekordboxLinkDeck>): RekordboxLinkDeck => ({ deck: 1, loaded: true, playing: true, title: '', artist: '', elapsed: 1, remaining: 100, trackBpm: null, currentBpm: null, key: '', pitchPercent: 0, pitchRange: '', beatSync: null, ...over })
const apply = (d: RekordboxLinkDeck) => applyLibraryMatches({ status: 'connected', message: null, layout: '', mode: '', layoutSupported: true, decks: [d], readMs: 1, updatedAt: 1 } as RekordboxLinkState, createLinkLibraryIndex(library)).decks[0]!

describe('live deck to library track', () => {
  it('links by name, whatever the case or punctuation, and gets the BPM from it when the window gave none', () => {
    const linked = apply(deck({ title: 'Goodies (Cheyenne Giles x NXSTY VIP Remix)', pitchPercent: -12.7 }))
    expect([linked.libraryTrackId, linked.libraryBpm, linked.trackBpm, linked.currentBpm]).toEqual(['a', 126, 126, 110])
  })
  it('keeps the values Rekordbox shows ahead of the library’s', () => {
    const linked = apply(deck({ title: 'Yebbas Heartbreak (NXSTY EDIT)', trackBpm: 121, currentBpm: 118.5, pitchPercent: -2 }))
    expect([linked.libraryTrackId, linked.trackBpm, linked.currentBpm]).toEqual(['b', 121, 118.5])
  })
  it('uses the artist to tell same-named tracks apart, and links nothing when it cannot', () => {
    expect(apply(deck({ title: 'Intro', artist: 'Two' })).libraryTrackId).toBe('c2')
    const unsure = apply(deck({ title: 'Intro' }))
    expect([unsure.libraryTrackId, unsure.libraryBpm]).toEqual([null, null])
  })
  it('leaves an unknown track and an empty deck unlinked', () => {
    expect(apply(deck({ title: 'Not in the library' })).libraryTrackId).toBeNull()
    expect(apply(deck({ loaded: false })).libraryBpm).toBeNull()
  })
})
