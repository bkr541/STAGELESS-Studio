import { useRekordboxLinkStore, type RekordboxLinkDeck } from '../../../../features/stagelessLink/rekordboxLinkStore'
import { barBeatAt, trackPosition, useLinkDeckAnalysis } from '../../../../features/stagelessLink/linkDeckAnalysis'

const HOT_CUE_SLOTS = ['A', 'B', 'C', 'D']

/** One deck's live reading joined with what the library holds about its track; the Link window and the React view's decks panel both draw from it. */
export function useLinkDeckView(deck: RekordboxLinkDeck) {
  const library = useRekordboxLinkStore(store => store.libraryTracks)
  const trackId = deck.loaded ? deck.libraryTrackId ?? null : null
  const result = useLinkDeckAnalysis(trackId, library)
  const analysis = result.status === 'ready' ? result.analysis : null
  const hasTime = deck.loaded && deck.elapsed !== null && deck.remaining !== null
  const total = hasTime ? deck.elapsed! + deck.remaining! : 0
  const position = deck.loaded ? trackPosition(deck.elapsed, deck.remaining, analysis?.detail.durationSec ?? null) : null
  const live = deck.loaded ? deck.hotCues ?? [] : []
  return {
    analysis,
    track: trackId ? library.find(item => item.id === trackId) : undefined,
    position,
    barBeat: analysis && position !== null ? barBeatAt(analysis.detail.beatGrid, position) : null,
    progress: hasTime && total > 0 ? deck.elapsed! / total : null,
    /** A to D always, then any further slot Rekordbox shows. */
    hotCues: [...new Set([...HOT_CUE_SLOTS, ...live.map(cue => cue.slot)])].map(slot => ({ slot, time: live.find(cue => cue.slot === slot)?.time ?? null })),
    /** What the track view says when it has nothing to draw. */
    message: !deck.loaded ? 'No track loaded'
      : !trackId ? 'No single match in your library'
      : result.status === 'error' ? result.message
      : result.status === 'ready' ? 'No analysis imported for this track' : 'Reading your library…',
  }
}
