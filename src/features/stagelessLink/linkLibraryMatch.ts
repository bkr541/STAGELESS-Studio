import type { RekordboxLibraryTrack } from '../trackManager/rekordboxLibraryTracks'
import type { RekordboxLinkDeck, RekordboxLinkState } from './rekordboxLinkStore'

/**
 * Links a live deck to the track in the user's imported Rekordbox library, by the name Rekordbox shows for it. The match gives STAGELESS the
 * track's id (and through it the beat grid, cues and phrases) and its original BPM. The playing tempo is that BPM moved by the live pitch.
 *
 * Rekordbox's window gives only a title and an artist, no id, so a name held by several library tracks is not linked to any one of them
 * (their BPM is still used when they all agree). The caller passes identical copies in as one track.
 */

export interface LinkLibraryMatch { trackId: string | null; bpm: number | null }

const normalize = (value: string | null | undefined) => (value ?? '').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

export function createLinkLibraryIndex(tracks: readonly Pick<RekordboxLibraryTrack, 'id' | 'title' | 'artist' | 'bpm'>[]) {
  const byTitle = new Map<string, Pick<RekordboxLibraryTrack, 'id' | 'title' | 'artist' | 'bpm'>[]>()
  for (const track of tracks) {
    const key = normalize(track.title)
    if (key) byTitle.set(key, [...(byTitle.get(key) ?? []), track])
  }
  return function find(title: string, artist: string): LinkLibraryMatch | null {
    let candidates = byTitle.get(normalize(title)) ?? []
    // The artist narrows it when Rekordbox shows one and some candidate has it.
    const byArtist = normalize(artist) ? candidates.filter(track => normalize(track.artist) === normalize(artist)) : []
    if (byArtist.length > 0) candidates = byArtist
    if (candidates.length === 0) return null
    const bpm = candidates[0]!.bpm
    return { trackId: candidates.length === 1 ? candidates[0]!.id : null, bpm: candidates.every(track => track.bpm === bpm) ? bpm : null }
  }
}

/** Adds each loaded deck's library link; fills the track BPM and playing tempo from the library only where the window did not give them. */
export function applyLibraryMatches(state: RekordboxLinkState, find: ReturnType<typeof createLinkLibraryIndex>): RekordboxLinkState {
  const decks = state.decks.map((deck): RekordboxLinkDeck => {
    if (!deck.loaded) return { ...deck, libraryTrackId: null, libraryBpm: null }
    const match = find(deck.title, deck.artist)
    const libraryBpm = match?.bpm ?? null
    // The pitch is relative to the BPM Rekordbox holds for the loaded track, so the window's own figure comes first.
    const trackBpm = deck.trackBpm ?? libraryBpm
    const currentBpm = deck.currentBpm ?? (trackBpm !== null && deck.pitchPercent !== null ? Math.round(trackBpm * (1 + deck.pitchPercent / 100) * 100) / 100 : null)
    return { ...deck, trackBpm, currentBpm, libraryTrackId: match?.trackId ?? null, libraryBpm }
  })
  return { ...state, decks }
}
